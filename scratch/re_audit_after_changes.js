const fs = require('fs');
const path = require('path');
const { PDFParse } = require('../sync-engine/node_modules/pdf-parse');

const snap = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_snapshot.json'), 'utf8'));
const vouchers = snap.vouchers;
const ledgers = snap.ledgers;
const stockItems = snap.stockItems;
const stockClosing = snap.stockClosing;

function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function cleanNum(no) {
  const m = String(no || '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
function parsePairs(qtyStr) {
  const m = String(qtyStr || '').match(/(-?\d+(?:\.\d+)?)\s*(?:Pairs|Pair|Pcs)/i);
  return m ? parseFloat(m[1]) : 0;
}
function parseBoxes(qtyStr) {
  const m = String(qtyStr || '').match(/=\s*(-?\d+(?:\.\d+)?)\s*(?:Box|Boxes|CTN)/i);
  return m ? parseFloat(m[1]) : 0;
}
function parseRate(r) {
  const m = String(r || '').match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

// Compute summed party amount from ledgerEntries (handles multi-line receipts/payments!)
function getPartySum(v) {
  const p = (v.partyName || '').toLowerCase();
  const matches = (v.ledgerEntries || []).filter(le => le.isPartyLedger || (p && (le.ledgerName || '').toLowerCase() === p));
  if (matches.length > 0) {
    return round2(matches.reduce((s, le) => s + Math.abs(Number(le.amount) || 0), 0));
  }
  return round2(v.amount);
}

async function main() {
  const out = [];
  const log = (s = '') => out.push(s);

  log(`Total Vouchers: ${vouchers.length} | Ledgers: ${ledgers.length} | Stock Items: ${stockItems.length}`);
  const byType = {};
  vouchers.forEach(v => { byType[v.voucherType] = (byType[v.voucherType] || 0) + 1; });
  log('By Type: ' + JSON.stringify(byType));

  // 1. ALL RECEIPTS & PAYMENTS (Multi-line breakdown + 2-step ledger verification)
  log('\n=== 1. ALL RECEIPTS (SHOWING MULTI-LINE SPLITS) ===');
  vouchers.filter(v => v.voucherType === 'Receipt')
    .sort((a, b) => a.date.localeCompare(b.date) || cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber))
    .forEach(v => {
      const partyLines = (v.ledgerEntries || []).filter(le => (le.ledgerName || '').toLowerCase() === (v.partyName || '').toLowerCase());
      const bankLines = (v.ledgerEntries || []).filter(le => (le.ledgerName || '').toLowerCase() !== (v.partyName || '').toLowerCase());
      const sumParty = round2(partyLines.reduce((s, le) => s + Math.abs(le.amount || 0), 0));
      const sumBank = round2(bankLines.reduce((s, le) => s + Math.abs(le.amount || 0), 0));
      const splitNote = partyLines.length > 1 ? ` [MULTI-LINE x${partyLines.length}: ${partyLines.map(x => Math.abs(x.amount)).join('+')}]` : '';
      log(`  Rcpt #${String(v.voucherNumber).padEnd(2)} | ${v.date} | ${v.partyName.padEnd(42)} | SumParty=₹${sumParty} | SumBank=₹${sumBank}${splitNote}`);
    });

  log('\n=== 2. ALL PAYMENTS FROM OCT 1 (SHOWING MULTI-LINE SPLITS) ===');
  vouchers.filter(v => v.voucherType === 'Payment' && v.date >= '20261001')
    .sort((a, b) => a.date.localeCompare(b.date) || cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber))
    .forEach(v => {
      const partyLines = (v.ledgerEntries || []).filter(le => (le.ledgerName || '').toLowerCase() === (v.partyName || '').toLowerCase());
      const otherLines = (v.ledgerEntries || []).filter(le => (le.ledgerName || '').toLowerCase() !== (v.partyName || '').toLowerCase());
      const sumParty = round2(partyLines.reduce((s, le) => s + Math.abs(le.amount || 0), 0));
      const splitNote = partyLines.length > 1 ? ` [MULTI-LINE x${partyLines.length}: ${partyLines.map(x => Math.abs(x.amount)).join('+')}]` : '';
      log(`  Pmt  #${String(v.voucherNumber).padEnd(2)} | ${v.date} | ${v.partyName.padEnd(42)} | Sum=₹${sumParty} | Other=[${otherLines.map(x => `${x.ledgerName}:${Math.abs(x.amount)}`).join(', ')}]${splitNote}`);
    });

  // 3. 2-STEP LEDGER BALANCE VERIFICATION (Computed from all ledgerEntries vs Live Tally Ledger ClosingBalance)
  log('\n=== 3. 2-STEP LEDGER BALANCE VERIFICATION (DEBTORS & CREDITORS) ===');
  ledgers.filter(l => l.parent === 'Sundry Debtors' || l.parent === 'Sundry Creditors').forEach(l => {
    const pName = l.name;
    let dr = l.openingBalance < 0 ? Math.abs(l.openingBalance) : 0;
    let cr = l.openingBalance > 0 ? l.openingBalance : 0;
    let rcptTotal = 0, pmtTotal = 0, salesTotal = 0, purTotal = 0;
    vouchers.forEach(v => {
      (v.ledgerEntries || []).forEach(le => {
        if ((le.ledgerName || '').toLowerCase() === pName.toLowerCase()) {
          if (le.amount < 0) dr += Math.abs(le.amount);
          else if (le.amount > 0) cr += le.amount;
          if (v.voucherType === 'Receipt') rcptTotal += Math.abs(le.amount);
          if (v.voucherType === 'Payment') pmtTotal += Math.abs(le.amount);
          if (v.voucherType === 'Sales') salesTotal += Math.abs(le.amount);
          if (v.voucherType === 'Purchase') purTotal += Math.abs(le.amount);
        }
      });
    });
    const calcSigned = round2(cr - dr); // Tally convention: + = Cr, - = Dr
    const tallyClosing = round2(l.closingBalance);
    const diff = round2(calcSigned - tallyClosing);
    const flag = Math.abs(diff) > 0.5 ? ` ❌ MISMATCH diff=${diff}` : ' ✅ MATCH';
    log(`  ${pName.padEnd(45)} | TallyClos=${tallyClosing} | CalcClos=${calcSigned} | Sales=${round2(salesTotal)} Rcpt=${round2(rcptTotal)} Pur=${round2(purTotal)} Pmt=${round2(pmtTotal)}${flag}`);
  });

  // 4. UNION BANK STATEMENT FULL DEPOSIT & WITHDRAWAL MATCHING
  const bankPdf = path.resolve(__dirname, '..', 'user-documents-read-only-access', 'Bank - last updated on 24-11-2026 at 21-20 hrs', 'OpTransactionHistoryUX3_PDF24-11-2026.pdf');
  const buf = fs.readFileSync(bankPdf);
  const parser = new PDFParse({ data: buf });
  const bankRes = await parser.getText();
  const bText = bankRes.text;

  // Parse all bank transactions
  const bLines = bText.split(/\r?\n/);
  const bankTxns = [];
  for (let i = 0; i < bLines.length; i++) {
    const dm = bLines[i].match(/^(\d{2}-\d{2}-\d{4})$/);
    if (dm) {
      const dateStr = dm[1]; // DD-MM-YYYY
      const iso = dateStr.slice(6, 10) + dateStr.slice(3, 5) + dateStr.slice(0, 2);
      let block = [];
      let j = i + 1;
      while (j < bLines.length && !/^\d{2}-\d{2}-\d{4}$/.test(bLines[j]) && !/^Records from|^Page No|^--\s*\d+ of/i.test(bLines[j])) {
        block.push(bLines[j]);
        j++;
      }
      const joined = block.join(' ');
      // Find money amounts: format "- <amt> <bal>" for withdrawal or "<amt> <bal>" for deposit
      // Note: some deposits in UPIAB have "- <amt> <bal>" in Union Bank PDF! Wait let's check sign/balance delta!
      const lastLine = block[block.length - 1] || '';
      const nums = [...joined.matchAll(/([\d,]+\.\d{2})/g)].map(m => parseFloat(m[1].replace(/,/g, '')));
      if (nums.length >= 2) {
        const bal = nums[nums.length - 1];
        const amt = nums[nums.length - 2];
        bankTxns.push({ date: dateStr, iso, amt, bal, desc: joined.replace(/\s+/g, ' ').slice(0, 90) });
      }
    }
  }
  log('\n=== 4. UNION BANK STATEMENT vs TALLY MATCHING (USING BALANCE DELTA) ===');
  for (let i = 0; i < bankTxns.length; i++) {
    const t = bankTxns[i];
    const prevBal = i > 0 ? bankTxns[i - 1].bal : 0;
    const isDeposit = round2(t.bal - prevBal) > 0;
    const kind = isDeposit ? 'DEPOSIT' : 'WITHDRAWAL';
    // Match against Tally Receipt/Payment on same date or within 2 days with matching amount (or part of split!)
    const tallyType = isDeposit ? 'Receipt' : 'Payment';
    // Check individual bank-side ledger entries in Union Bank Current A/c!
    const sameDayVchs = vouchers.filter(v => (v.voucherType === tallyType || v.voucherType === 'Contra') && Math.abs(parseInt(v.date, 10) - parseInt(t.iso, 10)) <= 2);
    let matched = false;
    for (const v of sameDayVchs) {
      // Check if any single ledger line or total equals t.amt
      const tot = getPartySum(v);
      const anyLine = (v.ledgerEntries || []).some(le => Math.abs(Math.abs(le.amount) - t.amt) < 0.05);
      if (Math.abs(tot - t.amt) < 0.05 || anyLine) { matched = true; break; }
    }
    if (!matched) {
      log(`  ❌ UNMATCHED BANK ${kind}: ${t.date} | ₹${t.amt} | ${t.desc}`);
    }
  }

  // 5. CHECK ALL PREVIOUSLY FLAGGED ERRORS (FIXED vs PENDING)
  log('\n=== 5. STATUS OF PREVIOUSLY FLAGGED ERRORS ===');

  // 5a. Ledger typos & GSTIN
  log('5a. Ledgers:');
  ledgers.filter(l => l.parent === 'Sundry Debtors').forEach(l => {
    if (/0/.test(l.name) || !l.gstin) log(`  - "${l.name}" | GSTIN="${l.gstin}" | State="${l.state}"`);
  });

  // 5b. Pur #101 cartons & color
  const p101 = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === '101');
  const p101Boxes = (p101?.inventoryEntries || []).reduce((s, ie) => s + parseBoxes(ie.billedQty), 0);
  log(`5b. Pur #101 (1900429264): Total Boxes = ${p101Boxes} | Lines: ${(p101?.inventoryEntries || []).map(x => `${x.stockItemName} (${x.billedQty})`).join('; ')}`);

  // 5c. Pur #102 & #103 & any other purchases without sales
  const salesRefs = new Set(vouchers.filter(v => v.voucherType === 'Sales').map(v => (v.reference || '').trim()));
  const unbilledPur = vouchers.filter(v => v.voucherType === 'Purchase' && !salesRefs.has((v.reference || '').trim()));
  log(`5c. Purchases WITHOUT Sales (${unbilledPur.length}): ${unbilledPur.map(p => `Pur #${p.voucherNumber} (${p.reference}, ₹${p.amount})`).join(', ')}`);

  // 5d. Non-zero stock closing
  const nonZero = stockClosing.filter(sc => (sc.closingBalance || '').trim() && !/^0\s*Pairs/i.test(sc.closingBalance.trim()));
  log(`5d. Non-zero stock items (${nonZero.length}): ${nonZero.map(x => `${x.name} [${x.closingBalance}]`).join('; ')}`);

  // 5e. Pur #89 size check & Stock Master typos
  const p89 = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === '89');
  log(`5e. Pur #89 CPL 1001 lines: ${(p89?.inventoryEntries || []).filter(x => /CPL/i.test(x.stockItemName)).map(x => x.stockItemName).join('; ')}`);
  const missingSize = stockItems.filter(si => !/\b\d{2}(?:\/\d{2})?\s+MRP\d+/i.test(si.name)).map(si => si.name);
  const spellTypos = stockItems.filter(si => /MEGENTA|MEROON|FO0T/i.test(si.name)).map(si => si.name);
  log(`5f. Stock items missing size (${missingSize.length}): ${missingSize.join(', ')}`);
  log(`5g. Stock items spelling (${spellTypos.length}): ${spellTypos.join(', ')}`);

  // 5h. Check Ajanta 93081 missing items (1900429796, 160007955, 140015138)
  const has429796 = vouchers.some(v => (v.reference || '').includes('1900429796'));
  const has160007955 = vouchers.some(v => (v.narration || '').includes('160007955') || (v.reference || '').includes('160007955'));
  const has2L = vouchers.some(v => v.voucherType === 'Payment' && v.date >= '20261123' && Math.abs(getPartySum(v) - 200000) < 1);
  log(`5h. Ajanta missing items check: 1900429796=${has429796 ? 'FOUND' : 'MISSING'}, 160007955=${has160007955 ? 'FOUND' : 'MISSING'}, Nov23-2L-Pmt=${has2L ? 'FOUND' : 'MISSING'}`);

  // 5i. What are the newest vouchers (or any modified > #106)?
  log('\n=== 6. RECENT PURCHASES (#100+) & SALES (SKIL-100+) & DEBIT/CREDIT NOTES (#10+) ===');
  vouchers.filter(v => (v.voucherType === 'Purchase' && cleanNum(v.voucherNumber) >= 100) || (v.voucherType === 'Sales' && cleanNum(v.voucherNumber) >= 100) || ((v.voucherType === 'Debit Note' || v.voucherType === 'Credit Note') && cleanNum(v.voucherNumber) >= 10))
    .sort((a, b) => a.voucherType.localeCompare(b.voucherType) || cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber))
    .forEach(v => log(`  ${v.voucherType} #${v.voucherNumber} | ${v.date} | Ref:${v.reference} | ${v.partyName} | ₹${getPartySum(v)} | ${v.narration}`));

  fs.writeFileSync(path.join(__dirname, 're_audit_output.txt'), out.join('\n'));
  console.log('Re-audit complete. Lines:', out.length);
}

main().catch(err => { console.error(err); process.exit(1); });
