const fs = require('fs');
const path = require('path');
const db = require('./database');

// Verified explicit CN -> Sales invoice list mapping (from Tally Credit Notes)
const CN_INVOICE_MAP = {
  '1': ['SKIL-004', 'SKIL-005', 'SKIL-006'],
  '2': ['SKIL-011', 'SKIL-012', 'SKIL-013', 'SKIL-014', 'SKIL-015', 'SKIL-016', 'SKIL-017', 'SKIL-018', 'SKIL-019', 'SKIL-020'],
  '3': ['SKIL-002'],
  '4': ['SKIL-001', 'SKIL-003', 'SKIL-007', 'SKIL-008', 'SKIL-009', 'SKIL-010', 'SKIL-021', 'SKIL-022'],
  '5': ['SKIL-038', 'SKIL-039', 'SKIL-044', 'SKIL-045', 'SKIL-046'],
  '6': ['SKIL-031', 'SKIL-032', 'SKIL-033', 'SKIL-034', 'SKIL-036', 'SKIL-037', 'SKIL-049', 'SKIL-051', 'SKIL-053'],
  '7': ['SKIL-035', 'SKIL-054'],
  '9': ['SKIL-041'],
  '10': ['SKIL-057', 'SKIL-070', 'SKIL-073', 'SKIL-074', 'SKIL-075', 'SKIL-076'],
  '11': ['SKIL-059', 'SKIL-060', 'SKIL-061'],
  '12': ['SKIL-048', 'SKIL-050', 'SKIL-052'],
  '13': ['SKIL-058'],
  '14': ['SKIL-024', 'SKIL-025', 'SKIL-026', 'SKIL-030']
};

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Parse bill numbers (and ranges like "SKIL-024 to 026 and SKIL-030" or "SKIL-031 to 034")
 * from a Credit Note narration, falling back to CN_INVOICE_MAP or exact reference/amount match.
 */
function resolveCreditNoteTargetBills(cr, bills) {
  const vchNo = String(cr.voucherNumber || '').trim();
  const activeBills = bills.filter(b => b.status !== 'CANCELLED');
  const byNo = new Map(activeBills.map(b => [b.voucherNumber.toUpperCase(), b]));

  // 1. Explicit verified map
  if (CN_INVOICE_MAP[vchNo]) {
    const matched = CN_INVOICE_MAP[vchNo].map(no => byNo.get(no.toUpperCase())).filter(Boolean);
    if (matched.length > 0) return matched;
  }

  // 2. Reference match
  const ref = String(cr.reference || '').trim();
  if (ref) {
    const refHits = activeBills.filter(b => b.reference && b.reference === ref);
    if (refHits.length > 0) return refHits;
  }

  // 3. Parse narration ranges: e.g. "SKIL-024 to 026", "SKIL-007 to 010", "SKIL-044 to 046"
  const nar = String(cr.narration || '');
  const foundSet = new Set();

  const rangeRe = /SKIL[-\s]?(\d{1,4})\s*(?:to|-)\s*(?:SKIL[-\s]?)?(\d{1,4})/gi;
  let rm;
  while ((rm = rangeRe.exec(nar)) !== null) {
    const start = parseInt(rm[1], 10);
    const end = parseInt(rm[2], 10);
    if (start > 0 && end >= start && (end - start) <= 60) {
      for (let n = start; n <= end; n++) {
        const key = `SKIL-${String(n).padStart(3, '0')}`;
        if (byNo.has(key)) foundSet.add(key);
      }
    }
  }

  // Individual mentions: "SKIL-030", "SKIL-041", or comma/and list after SKIL
  const singleRe = /SKIL[-\s]?(\d{1,4})/gi;
  let sm;
  while ((sm = singleRe.exec(nar)) !== null) {
    const key = `SKIL-${String(parseInt(sm[1], 10)).padStart(3, '0')}`;
    if (byNo.has(key)) foundSet.add(key);
  }

  // "to 026 and SKIL-030" or ", 034, 036" following SKIL-xxx
  if (foundSet.size > 0) {
    const bareNumRe = /\b(0\d{2}|\d{3})\b/g;
    let bm;
    while ((bm = bareNumRe.exec(nar)) !== null) {
      const n = parseInt(bm[1], 10);
      if (n > 0 && n < 500) {
        const key = `SKIL-${String(n).padStart(3, '0')}`;
        if (byNo.has(key)) foundSet.add(key);
      }
    }
    return activeBills.filter(b => foundSet.has(b.voucherNumber.toUpperCase()));
  }

  // 4. Match exact bill gross amount mentioned in narration (e.g. "65,029/-")
  const amtMatches = [...nar.matchAll(/([\d,]{4,10})(?:\.\d+)?\s*(?:\/-)?/g)];
  for (const m of amtMatches) {
    const val = Number(m[1].replace(/,/g, ''));
    if (val > 500) {
      const billMatch = activeBills.find(b => Math.abs(b.amount - val) <= 1);
      if (billMatch) return [billMatch];
    }
  }

  return [];
}

/**
 * Format compact bill range label e.g. "SKIL-024 to 026, SKIL-030" or "SKIL-048 to SKIL-052".
 */
function formatBillRangeLabel(billNumbers) {
  if (!billNumbers || billNumbers.length === 0) return '';
  if (billNumbers.length === 1) return billNumbers[0];
  const nums = billNumbers.map(no => {
    const m = String(no).match(/(\d+)$/);
    return { raw: no, num: m ? parseInt(m[1], 10) : NaN };
  });
  if (nums.some(x => isNaN(x.num))) return billNumbers.join(', ');
  nums.sort((a, b) => a.num - b.num);
  const parts = [];
  let runStart = nums[0], runPrev = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i].num === runPrev.num + 1) {
      runPrev = nums[i];
    } else {
      parts.push(runStart.num === runPrev.num ? runStart.raw : `${runStart.raw} to ${runPrev.raw}`);
      runStart = nums[i];
      runPrev = nums[i];
    }
  }
  parts.push(runStart.num === runPrev.num ? runStart.raw : `${runStart.raw} to ${runPrev.raw}`);
  return parts.join(', ');
}

/**
 * Resolve supplier invoice references in a Debit Note narration (e.g. "1900405893 & 1900402693", "1900412399 to 1900416912").
 */
function resolveDebitNoteTargetBills(dn, bills) {
  const nar = String(dn.narration || '');
  const activeBills = bills.filter(b => b.status !== 'CANCELLED');
  const rangeRe = /(\d{10})\s*(?:to|-)\s*(\d{10})/gi;
  const matched = new Set();
  let rm;
  while ((rm = rangeRe.exec(nar)) !== null) {
    const start = rm[1], end = rm[2];
    activeBills.forEach(b => {
      if (b.reference && b.reference >= start && b.reference <= end) matched.add(b.voucherNumber);
    });
  }
  const singleRe = /\b(\d{10})\b/g;
  let sm;
  while ((sm = singleRe.exec(nar)) !== null) {
    activeBills.forEach(b => {
      if (b.reference === sm[1]) matched.add(b.voucherNumber);
    });
  }
  return activeBills.filter(b => matched.has(b.voucherNumber));
}

class AgingService {
  /**
   * Calculate Debtors and Creditors aging analysis
   * @param {string|Date} asOfDateParam
   */
  calculateAging(asOfDateParam = null) {
    const asOf = asOfDateParam ? new Date(asOfDateParam) : new Date();
    const ledgersData = db.getLedgers({ limit: 500 }).items || [];
    const allVouchers = db.getVouchers({ limit: 1000 }).items || [];

    const debtors = ledgersData.filter(l => l.parent === 'Sundry Debtors');
    const creditors = ledgersData.filter(l => l.parent === 'Sundry Creditors');

    const debtorsAging = this.processPartiesAging(debtors, allVouchers, 'debtor', asOf);
    const creditorsAging = this.processPartiesAging(creditors, allVouchers, 'creditor', asOf);

    return {
      asOfDate: asOf.toISOString(),
      debtors: debtorsAging,
      creditors: creditorsAging
    };
  }

  processPartiesAging(parties, vouchers, partyType, asOf) {
    let totalOutstanding = 0;
    let totalBucketUnder30 = 0;
    let totalBucket31To45 = 0;
    let totalBucket46To60 = 0;
    let totalBucketOver60 = 0;
    let totalBucket30To60 = 0;
    let totalBucket61To90 = 0;
    let totalBucketOver90 = 0;
    let totalAdvance = 0;

    const items = parties.map(p => {
      const pVchs = vouchers.filter(v =>
        (v.partyName && v.partyName.toLowerCase() === p.name.toLowerCase()) ||
        v.ledgerEntries?.some(l => l.ledgerName.toLowerCase() === p.name.toLowerCase())
      );

      pVchs.sort((a, b) => (a.date || '').localeCompare(b.date || '') || String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, { numeric: true }));

      let totalDebits = 0;
      let totalCredits = 0;
      const bills = [];

      const getPartyAmount = (v) => {
        const matchingEntries = (v.ledgerEntries || []).filter(
          le => le.ledgerName && le.ledgerName.toLowerCase() === p.name.toLowerCase()
        );
        return matchingEntries.length > 0
          ? matchingEntries.reduce((sum, le) => sum + (Math.abs(Number(le.amount)) || 0), 0)
          : (Number(v.amount) || 0);
      };

      pVchs.forEach(v => {
        const vDate = this.parseTallyDate(v.date);
        const daysElapsed = vDate ? Math.max(0, Math.floor((asOf - vDate) / (1000 * 60 * 60 * 24))) : 0;
        const partyAmount = getPartyAmount(v);

        if (partyType === 'debtor') {
          if (v.voucherType === 'Sales') {
            const taxable = Math.abs(Number(v.ledgerEntries?.find(l => l.ledgerName && l.ledgerName.includes('Sales'))?.amount || (partyAmount / 1.05)));
            const ctnM = (v.narration || '').match(/(\d+)\s*(?:CTN|BOX|CS|CARTON)/i);
            const ctns = ctnM ? parseInt(ctnM[1], 10) : (v.inventoryEntries?.length || 1);
            const dueDateObj = vDate ? new Date(vDate.getTime() + 30 * 86400000) : null;

            bills.push({
              voucherType: v.voucherType,
              voucherNumber: v.voucherNumber,
              reference: (v.reference || '').trim(),
              date: v.date,
              formattedDate: this.formatDate(v.date),
              amount: round2(partyAmount),
              taxableAmount: round2(taxable),
              cartons: ctns,
              daysElapsed,
              bucket: this.getBucket(daysElapsed),
              dueDate: dueDateObj ? dueDateObj.toISOString().slice(0, 10) : '',
              formattedDueDate: dueDateObj ? this.formatDateObj(dueDateObj) : '',
              cdEligible: daysElapsed <= 30,
              cdAmount: round2(taxable * 0.05),
              cnApplied: 0,
              cashApplied: 0,
              cnRefs: [],
              paymentRefs: [],
              settledAmount: 0,
              unpaidAmount: round2(partyAmount),
              status: 'OPEN'
            });
            totalDebits += partyAmount;
          } else if (v.voucherType === 'Receipt' || v.voucherType === 'Credit Note') {
            totalCredits += partyAmount;
          } else if (v.voucherType === 'Payment' || v.voucherType === 'Debit Note') {
            totalDebits += partyAmount;
          }
        } else {
          if (v.voucherType === 'Purchase') {
            const taxable = Math.abs(Number(v.ledgerEntries?.find(l => l.ledgerName && l.ledgerName.includes('Purchase'))?.amount || (partyAmount / 1.05)));
            const dueDateObj = vDate ? new Date(vDate.getTime() + 30 * 86400000) : null;
            bills.push({
              voucherType: v.voucherType,
              voucherNumber: v.voucherNumber,
              reference: (v.reference || '').trim(),
              date: v.date,
              formattedDate: this.formatDate(v.date),
              amount: round2(partyAmount),
              taxableAmount: round2(taxable),
              daysElapsed,
              bucket: this.getBucket(daysElapsed),
              dueDate: dueDateObj ? dueDateObj.toISOString().slice(0, 10) : '',
              formattedDueDate: dueDateObj ? this.formatDateObj(dueDateObj) : '',
              cdEligible: daysElapsed <= 30,
              cdAmount: round2(taxable * 0.03),
              cnApplied: 0,
              cashApplied: 0,
              cnRefs: [],
              paymentRefs: [],
              settledAmount: 0,
              unpaidAmount: round2(partyAmount),
              status: 'OPEN'
            });
            totalCredits += partyAmount;
          } else if (v.voucherType === 'Payment' || v.voucherType === 'Debit Note') {
            totalDebits += partyAmount;
          } else if (v.voucherType === 'Receipt' || v.voucherType === 'Credit Note') {
            totalCredits += partyAmount;
          }
        }
      });

      const netDue = partyType === 'debtor' ? (totalDebits - totalCredits) : (totalCredits - totalDebits);

      // ----------------------------------------------------------------------
      // STEP 1: Handle Cancellations & Bill-Tagged Credit Notes / Debit Notes
      // ----------------------------------------------------------------------
      const noteVouchers = pVchs.filter(v =>
        partyType === 'debtor' ? v.voucherType === 'Credit Note' : v.voucherType === 'Debit Note'
      );
      const untaggedNotePool = [];

      for (const note of noteVouchers) {
        const noteAmt = round2(getPartyAmount(note));
        const nar = String(note.narration || '');
        const isCancellation = /cancelled/i.test(nar) || (note.ledgerEntries || []).some(le => /GST Sales|GST Purchase/i.test(le.ledgerName || ''));

        if (partyType === 'debtor' && isCancellation) {
          const ref = String(note.reference || '').trim();
          const cancelledBill = bills.find(b => (ref && b.reference === ref) || Math.abs(b.amount - noteAmt) <= 1);
          if (cancelledBill) {
            cancelledBill.status = 'CANCELLED';
            cancelledBill.cancelledBy = `CN #${note.voucherNumber}`;
            cancelledBill.cnApplied = round2(cancelledBill.amount);
            cancelledBill.settledAmount = round2(cancelledBill.amount);
            cancelledBill.unpaidAmount = 0;
            cancelledBill.cnRefs.push({
              id: `CN-${note.voucherNumber}`,
              no: `CN #${note.voucherNumber}`,
              date: this.formatDate(note.date),
              amount: round2(noteAmt),
              totalAmount: round2(noteAmt),
              billNumbers: [cancelledBill.voucherNumber],
              rangeLabel: cancelledBill.voucherNumber,
              type: 'CANCELLED',
              narration: nar
            });
            continue;
          }
        }

        const targetBills = partyType === 'debtor'
          ? resolveCreditNoteTargetBills(note, bills)
          : resolveDebitNoteTargetBills(note, bills);

        if (targetBills.length > 0) {
          // Distribute noteAmt across targetBills proportionally by taxableAmount (largest-remainder integer rounding)
          const totalBasis = targetBills.reduce((s, b) => s + (b.taxableAmount || b.amount || 0), 0);
          const shares = targetBills.map(b => {
            const exact = totalBasis > 0 ? (noteAmt * ((b.taxableAmount || b.amount || 0) / totalBasis)) : (noteAmt / targetBills.length);
            return { b, floor: Math.floor(exact), frac: exact - Math.floor(exact) };
          });
          const sumFloor = shares.reduce((s, x) => s + x.floor, 0);
          let rem = Math.round(noteAmt - sumFloor);
          const ranked = shares.map((x, idx) => ({ idx, frac: x.frac })).sort((a, b) => b.frac - a.frac);
          for (let k = 0; k < Math.abs(rem) && k < ranked.length; k++) {
            shares[ranked[k].idx].floor += (rem > 0 ? 1 : -1);
          }

          const billNums = targetBills.map(b => b.voucherNumber);
          const rangeLabel = formatBillRangeLabel(billNums);
          const prefix = partyType === 'debtor' ? 'CN' : 'DN';

          shares.forEach(({ b, floor }) => {
            const shareAmt = round2(floor);
            b.cnApplied = round2(b.cnApplied + shareAmt);
            b.cnRefs.push({
              id: `${prefix}-${note.voucherNumber}`,
              no: `${prefix} #${note.voucherNumber}`,
              date: this.formatDate(note.date),
              amount: shareAmt,
              totalAmount: round2(noteAmt),
              billNumbers: billNums,
              rangeLabel,
              type: /cash discount|cd/i.test(nar) ? 'CD' : 'NOTE',
              narration: nar
            });
          });
        } else {
          untaggedNotePool.push({
            voucherType: note.voucherType,
            voucherNumber: note.voucherNumber,
            date: note.date,
            formattedDate: this.formatDate(note.date),
            amount: noteAmt,
            remaining: noteAmt,
            narration: nar,
            isNote: true
          });
        }
      }

      // ----------------------------------------------------------------------
      // STEP 2: Strict Chronological FIFO Allocation for Payments/Receipts (Earliest Bill First!)
      // ----------------------------------------------------------------------
      const cashInVchs = pVchs.filter(v =>
        partyType === 'debtor' ? v.voucherType === 'Receipt' : v.voucherType === 'Payment'
      );
      const refundOutVchs = pVchs.filter(v =>
        partyType === 'debtor' ? (v.voucherType === 'Payment' || v.voucherType === 'Debit Note') : (v.voucherType === 'Receipt' || v.voucherType === 'Credit Note')
      );

      let refundToDeduct = round2(refundOutVchs.reduce((s, v) => s + getPartyAmount(v), 0));

      const paymentStream = cashInVchs.map(v => ({
        voucherType: v.voucherType,
        voucherNumber: v.voucherNumber,
        date: v.date,
        formattedDate: this.formatDate(v.date),
        amount: round2(getPartyAmount(v)),
        remaining: round2(getPartyAmount(v)),
        narration: (v.narration || '').trim(),
        isNote: false
      }));

      // Deduct refunds from earliest advance receipts (e.g. Brundabana ₹10L advance minus ₹4.1L refunds; Salim Khan ₹50k - ₹50k)
      for (const pmt of paymentStream) {
        if (refundToDeduct <= 0.005) break;
        const cut = round2(Math.min(pmt.remaining, refundToDeduct));
        pmt.remaining = round2(pmt.remaining - cut);
        pmt.amount = round2(pmt.amount - cut);
        refundToDeduct = round2(refundToDeduct - cut);
      }

      // Combine cash payments and any untagged DNs/CNs in chronological order
      const fifoStream = [...paymentStream, ...untaggedNotePool]
        .filter(x => x.remaining > 0.005)
        .sort((a, b) => (a.date || '').localeCompare(b.date || '') || String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, { numeric: true }));

      const activeBillsChron = bills.filter(b => b.status !== 'CANCELLED');

      for (const b of activeBillsChron) {
        let needCash = round2(Math.max(0, b.amount - b.cnApplied));
        for (const src of fifoStream) {
          if (needCash <= 0.005) break;
          if (src.remaining <= 0.005) continue;
          const alloc = round2(Math.min(needCash, src.remaining));
          src.remaining = round2(src.remaining - alloc);
          needCash = round2(needCash - alloc);
          b.cashApplied = round2(b.cashApplied + alloc);

          const labelPrefix = src.voucherType === 'Receipt' ? 'Rcpt'
            : (src.voucherType === 'Payment' ? 'Pay' : (src.voucherType === 'Debit Note' ? 'DN' : 'CN'));

          b.paymentRefs.push({
            no: `${labelPrefix} #${src.voucherNumber}`,
            date: src.formattedDate,
            amount: alloc,
            totalVoucherAmount: src.amount,
            narration: src.narration
          });
        }

        b.settledAmount = round2(b.cnApplied + b.cashApplied);
        b.unpaidAmount = round2(Math.max(0, b.amount - b.settledAmount));
        b.status = b.unpaidAmount <= 0.5 ? 'PAID' : (b.settledAmount > 0.5 ? 'PARTIAL' : 'OPEN');
      }

      // ----------------------------------------------------------------------
      // STEP 3: Build Sessions (for Settlement Modal quick selection) using settled/unpaid
      // ----------------------------------------------------------------------
      const sessions = [];
      bills.forEach(bill => {
        const bDate = this.parseTallyDate(bill.date);
        let sess = sessions.find(sn => Math.abs((bDate - sn.latestDate) / 86400000) <= 4);
        if (sess) {
          sess.bills.push(bill);
          if (bDate > sess.latestDate) {
            sess.latestDate = bDate;
            sess.latestDateStr = bill.date;
            sess.latestBillNo = bill.voucherNumber;
          }
        } else {
          sessions.push({
            sessionNumber: sessions.length + 1,
            earliestDate: bDate,
            latestDate: bDate,
            latestDateStr: bill.date,
            latestBillNo: bill.voucherNumber,
            bills: [bill]
          });
        }
      });

      sessions.forEach(sess => {
        const nonCancelled = sess.bills.filter(b => b.status !== 'CANCELLED');
        sess.grossAmount = round2(nonCancelled.reduce((sum, b) => sum + b.amount, 0));
        sess.taxableAmount = round2(nonCancelled.reduce((sum, b) => sum + (b.taxableAmount || (b.amount / 1.05)), 0));
        sess.cdAmount = round2(sess.taxableAmount * (partyType === 'debtor' ? 0.05 : 0.03));
        sess.cdDueDate = new Date(sess.latestDate.getTime() + 30 * 86400000);
        sess.cdDueDateFormatted = this.formatDateObj(sess.cdDueDate);
        sess.daysElapsed = Math.max(0, Math.floor((asOf - sess.latestDate) / 86400000));
        sess.daysToDueDate = Math.floor((sess.cdDueDate - asOf) / 86400000);
        sess.cdEligible = true;
        sess.creditsApplied = round2(nonCancelled.reduce((sum, b) => sum + (b.settledAmount || 0), 0));
        sess.unpaidAmount = round2(nonCancelled.reduce((sum, b) => sum + (b.unpaidAmount || 0), 0));
        sess.status = sess.unpaidAmount <= 0.5 ? 'PAID' : (sess.creditsApplied > 0.5 ? 'PARTIAL' : 'OPEN');
        sess.bills.forEach(b => {
          b.sessionId = `sess-${sess.sessionNumber}`;
          b.sessionDueDate = sess.cdDueDateFormatted;
        });
      });

      const openBills = bills.filter(b => b.status !== 'CANCELLED' && b.unpaidAmount > 0.5);
      const settledBills = bills.filter(b => b.status === 'PAID');

      let under30 = 0, d31to45 = 0, d46to60 = 0, d61to90 = 0, over60 = 0, d30to60 = 0, over90 = 0;
      let isAdvance = false;

      if (netDue > 0) {
        openBills.forEach(bill => {
          const amt = bill.unpaidAmount;
          if (bill.daysElapsed <= 30) under30 += amt;
          else if (bill.daysElapsed <= 45) d31to45 += amt;
          else if (bill.daysElapsed <= 60) d46to60 += amt;
          else if (bill.daysElapsed <= 90) {
            d61to90 += amt;
            over60 += amt;
          } else {
            over90 += amt;
            over60 += amt;
          }
          if (bill.daysElapsed > 30 && bill.daysElapsed <= 60) d30to60 += amt;
        });

        totalOutstanding += netDue;
        totalBucketUnder30 += under30;
        totalBucket31To45 += d31to45;
        totalBucket46To60 += d46to60;
        totalBucketOver60 += over60;
        totalBucket30To60 += d30to60;
        totalBucket61To90 += d61to90;
        totalBucketOver90 += over90;
      } else if (netDue < 0) {
        isAdvance = true;
        totalAdvance += Math.abs(netDue);
      }

      const oldestBill = openBills.length > 0 ? openBills[0] : (bills.length > 0 ? bills[0] : null);

      return {
        partyName: p.name,
        gstin: p.gstin || '',
        state: p.state || '',
        totalBilled: round2(partyType === 'debtor' ? totalDebits : totalCredits),
        totalPaid: round2(partyType === 'debtor' ? totalCredits : totalDebits),
        netDue: round2(netDue),
        isAdvance,
        advanceAmount: isAdvance ? Math.abs(round2(netDue)) : 0,
        under30: round2(under30),
        d31to45: round2(d31to45),
        d46to60: round2(d46to60),
        d61to90: round2(d61to90),
        over60: round2(over60),
        d30to60: round2(d30to60),
        d60to90: round2(d61to90),
        over90: round2(over90),
        oldestBillDays: oldestBill ? oldestBill.daysElapsed : 0,
        oldestBillDate: oldestBill ? oldestBill.formattedDate : '—',
        totalInvoices: bills.length,
        openBillsCount: openBills.length,
        settledBillsCount: settledBills.length,
        bills,
        sessions: sessions.map(sn => ({
          sessionNumber: sn.sessionNumber,
          earliestDate: this.formatDate(sn.latestDateStr),
          latestDate: this.formatDate(sn.latestDateStr),
          latestBillNo: sn.latestBillNo,
          billNumbers: sn.bills.map(b => b.voucherNumber),
          billsCount: sn.bills.length,
          totalCartons: sn.bills.reduce((sum, b) => sum + (b.cartons || 1), 0),
          grossAmount: sn.grossAmount,
          taxableAmount: sn.taxableAmount,
          cdAmount: sn.cdAmount,
          cdDueDate: sn.cdDueDateFormatted,
          daysElapsed: sn.daysElapsed,
          daysToDueDate: sn.daysToDueDate,
          creditsApplied: sn.creditsApplied,
          unpaidAmount: sn.unpaidAmount,
          status: sn.status
        }))
      };
    });

    items.sort((a, b) => b.netDue - a.netDue);

    return {
      summary: {
        totalOutstanding: round2(totalOutstanding),
        totalAdvance: round2(totalAdvance),
        under30: round2(totalBucketUnder30),
        d31to45: round2(totalBucket31To45),
        d46to60: round2(totalBucket46To60),
        d61to90: round2(totalBucket61To90),
        over60: round2(totalBucketOver60),
        d30to60: round2(totalBucket30To60),
        d60to90: round2(totalBucket61To90),
        over90: round2(totalBucketOver90),
        partiesCount: parties.length,
        openPartiesCount: items.filter(i => i.netDue > 0).length,
        clearedPartiesCount: items.filter(i => i.netDue <= 0).length
      },
      parties: items
    };
  }

  getBucket(days) {
    if (days <= 30) return '0-30';
    if (days <= 45) return '31-45';
    if (days <= 60) return '46-60';
    if (days <= 90) return '61-90';
    return '90+';
  }

  parseTallyDate(dStr) {
    if (!dStr || dStr.length !== 8) return null;
    const y = parseInt(dStr.slice(0, 4), 10);
    const m = parseInt(dStr.slice(4, 6), 10) - 1;
    const d = parseInt(dStr.slice(6, 8), 10);
    return new Date(Date.UTC(y, m, d));
  }

  formatDate(dStr) {
    if (!dStr || dStr.length !== 8) return dStr || '-';
    return `${dStr.slice(6, 8)}-${dStr.slice(4, 6)}-${dStr.slice(0, 4)}`;
  }

  formatDateObj(d) {
    if (!d) return '—';
    const day = String(d.getUTCDate()).padStart(2, '0');
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    const year = d.getUTCFullYear();
    return `${day}-${month}-${year}`;
  }

  saveAgingFiles(asOfParam = null) {
    const data = this.calculateAging(asOfParam);
    const jsonStr = JSON.stringify(data, null, 2);
    const paths = [
      path.join(__dirname, 'data', 'aging.json'),
      path.join(__dirname, 'public', 'data', 'aging.json'),
      path.join(__dirname, '..', 'android-app', 'www', 'data', 'aging.json'),
      path.join(__dirname, '..', 'web', 'data', 'aging.json'),
      path.join(__dirname, '..', 'data', 'aging.json')
    ];
    paths.forEach(p => {
      try {
        const dir = path.dirname(p);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(p, jsonStr, 'utf8');
      } catch (e) {
        console.error('Error writing aging file:', p, e.message);
      }
    });
    return data;
  }
}

module.exports = new AgingService();
