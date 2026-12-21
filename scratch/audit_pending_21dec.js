const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const bankPath = path.join(ROOT, 'OpTransactionHistoryUX3_TXT21-12-2026.txt');
const tallyPath = path.join(__dirname, 'live_tally_21dec.json');
const prevPath = path.join(__dirname, 'live_tally_audit_19dec.json');

function parseBankTxt(filePath) {
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const txns = [];
  let cur = null;

  // Header line pattern from Union Bank UX3 TXT export
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (/TO AVAIL OUR LOAN PRODUCTS/i.test(raw) || /No more records available/i.test(raw)) continue;
    const m = raw.match(/^\s{5,15}(\d{2})\/(\d{2})\/(\d{4})\s{2,}(.+)$/);
    if (m) {
      if (cur) txns.push(cur);
      const dd = m[1], mm = m[2], yyyy = m[3];
      const dateIso = `${yyyy}${mm}${dd}`;
      const dateStr = `${dd}/${mm}/${yyyy}`;
      // Parse fixed-width-ish columns from original raw line
      // Find numeric amounts near the right side
      const amounts = [...raw.matchAll(/(\d{1,3}(?:,\d{2,3})*\.\d{2})/g)].map(x => ({
        val: parseFloat(x[1].replace(/,/g, '')),
        idx: x.index,
        raw: x[1]
      }));
      // Header positions from line 34:
      // Find Withdrawals, Deposits, Balance column positions dynamically
      cur = {
        idx: txns.length + 1,
        dateIso,
        dateStr,
        rawLines: [raw],
        remarks: raw.slice(24, 52).trim(),
        tranId: raw.slice(52, 69).trim(),
        utr: raw.slice(69, 90).trim(),
        withdrawal: 0,
        deposit: 0,
        balance: 0,
        amounts
      };
    } else if (cur && raw.trim() && !raw.includes('Date') && !raw.includes('Statement')) {
      cur.rawLines.push(raw);
      const rem = raw.slice(24, 68).trim();
      const utrExtra = raw.slice(69).trim();
      if (rem) cur.remarks += ' ' + rem;
      if (utrExtra && !utrExtra.startsWith('-')) cur.utr = (cur.utr === '-' ? '' : cur.utr + ' ') + utrExtra;
    }
  }
  if (cur) txns.push(cur);

  // Locate header line column starts
  const headerLine = lines.find(l => l.includes('Withdrawals') && l.includes('Deposits') && l.includes('Balance'));
  const wEnd = headerLine ? headerLine.indexOf('Withdrawals') + 'Withdrawals'.length : 0;
  const dEnd = headerLine ? headerLine.indexOf('Deposits') + 'Deposits'.length : 0;
  const bEnd = headerLine ? headerLine.indexOf('Balance') + 'Balance'.length : 0;

  let running = 0;
  for (const t of txns) {
    // Expect 2 amounts per txn: (withdrawal OR deposit) and balance
    const balAmt = t.amounts[t.amounts.length - 1];
    const movAmt = t.amounts.length >= 2 ? t.amounts[t.amounts.length - 2] : null;
    if (balAmt) t.balance = balAmt.val;
    if (movAmt) {
      const endPos = movAmt.idx + movAmt.raw.length;
      if (Math.abs(endPos - wEnd) <= Math.abs(endPos - dEnd)) {
        t.withdrawal = movAmt.val;
      } else {
        t.deposit = movAmt.val;
      }
      // Double-check against running balance!
      const expectedW = Math.round((running - movAmt.val) * 100) / 100;
      const expectedD = Math.round((running + movAmt.val) * 100) / 100;
      if (Math.abs(t.balance - expectedW) < 0.02) {
        t.withdrawal = movAmt.val;
        t.deposit = 0;
      } else if (Math.abs(t.balance - expectedD) < 0.02) {
        t.deposit = movAmt.val;
        t.withdrawal = 0;
      }
    }
    running = Math.round((running + t.deposit - t.withdrawal) * 100) / 100;
    t.runningCheck = Math.abs(running - t.balance) < 0.02;
    if (!t.runningCheck) {
      console.log(`BANK PARSE WARNING #${t.idx} ${t.dateStr}: running=${running} vs bal=${t.balance} | raw=${t.rawLines[0]}`);
    }
  }
  return { txns, headerLine, closingBalance: running };
}

function fmtDate(iso) {
  if (!iso || iso.length !== 8) return iso || '';
  return `${iso.slice(6, 8)}-${iso.slice(4, 6)}-${iso.slice(0, 4)}`;
}

function toDayNum(iso) {
  const y = parseInt(iso.slice(0, 4), 10);
  const m = parseInt(iso.slice(4, 6), 10) - 1;
  const d = parseInt(iso.slice(6, 8), 10);
  return Math.floor(Date.UTC(y, m, d) / 86400000);
}

function money(n) {
  return Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function main() {
  const bank = parseBankTxt(bankPath);
  const tally = JSON.parse(fs.readFileSync(tallyPath, 'utf8'));
  const prev = fs.existsSync(prevPath) ? JSON.parse(fs.readFileSync(prevPath, 'utf8')) : null;

  console.log('===================================================================');
  console.log(`UNION BANK STATEMENT PARSED: ${bank.txns.length} transactions | Running Closing: ₹${money(bank.closingBalance)}`);
  const sumW = bank.txns.reduce((s, t) => s + t.withdrawal, 0);
  const sumD = bank.txns.reduce((s, t) => s + t.deposit, 0);
  console.log(`Total Deposits: ₹${money(sumD)} | Total Withdrawals: ₹${money(sumW)} | Diff: ₹${money(sumD - sumW)}`);
  console.log(`All running checks OK: ${bank.txns.every(t => t.runningCheck)}`);
  console.log('===================================================================\n');

  // Identify bank ledger in Tally
  const bankLedgers = tally.ledgers.filter(l => /bank|union/i.test(l.name) || /bank/i.test(l.parent));
  console.log('Bank Ledgers in Tally:', bankLedgers);
  const bankLedgerName = bankLedgers[0]?.name || 'Union Bank of India';

  const activeVouchers = tally.vouchers.filter(v => v.isCancelled !== 'Yes' && v.isOptional !== 'Yes' && v.isDeleted !== 'Yes');
  console.log(`Total Tally vouchers: ${tally.vouchers.length} | Active: ${activeVouchers.length} | Cancelled/Opt/Del: ${tally.vouchers.length - activeVouchers.length}\n`);

  // Step 2: Ledger Closing Balance Cross-Check (ALL ledgers, highlight Bank & mismatches)
  const ledgerAgg = new Map();
  for (const l of tally.ledgers) {
    ledgerAgg.set(l.name, { opening: l.openingBalance, tallyClosing: l.closingBalance, parent: l.parent, sumEntries: 0, count: 0 });
  }
  for (const v of activeVouchers) {
    for (const le of (v.ledgerEntries || [])) {
      if (!ledgerAgg.has(le.ledgerName)) {
        ledgerAgg.set(le.ledgerName, { opening: 0, tallyClosing: 0, parent: 'UNKNOWN', sumEntries: 0, count: 0 });
      }
      const a = ledgerAgg.get(le.ledgerName);
      a.sumEntries += le.amount;
      a.count++;
    }
  }
  // Tally sign convention: negative = Debit, positive = Credit
  console.log('--- STEP 2: BANK LEDGER CLOSING BALANCE CROSS-CHECK ---');
  const bAgg = ledgerAgg.get(bankLedgerName);
  const bComputed = bAgg.opening + bAgg.sumEntries;
  console.log(`Ledger: ${bankLedgerName}`);
  console.log(`  Opening (Tally sign, -Dr/+Cr): ${money(bAgg.opening)}`);
  console.log(`  Sum of ALL voucher lines (${bAgg.count} lines): ${money(bAgg.sumEntries)}`);
  console.log(`  Computed Closing (-Dr/+Cr): ${money(bComputed)}  |  Tally Live Closing: ${money(bAgg.tallyClosing)}  |  Diff: ${money(bComputed - bAgg.tallyClosing)}`);
  console.log(`  Bank Statement Closing (Dr asset): ₹${money(bank.closingBalance)}  |  Gap (BankStmt - TallyDr): ₹${money(bank.closingBalance - (-bAgg.tallyClosing))}\n`);

  // Check if any OTHER ledger has Opening + SumEntries !== TallyClosing
  const ledMismatches = [];
  for (const [name, a] of ledgerAgg.entries()) {
    const comp = a.opening + a.sumEntries;
    if (Math.abs(comp - a.tallyClosing) > 0.05) {
      ledMismatches.push({ name, comp, tallyClosing: a.tallyClosing, diff: comp - a.tallyClosing });
    }
  }
  console.log(`Ledger closing cross-check mismatches across all ${ledgerAgg.size} ledgers: ${ledMismatches.length}`);
  if (ledMismatches.length) console.log(ledMismatches);

  // Step 1: Voucher Line Aggregation for Bank Ledger
  // Extract individual bank-ledger lines across all vouchers
  const tallyBankLines = [];
  for (const v of activeVouchers) {
    const matchingBankLines = (v.ledgerEntries || []).filter(le => le.ledgerName === bankLedgerName);
    if (!matchingBankLines.length) continue;
    // Also sum counter-party lines for clarity
    const others = (v.ledgerEntries || []).filter(le => le.ledgerName !== bankLedgerName);
    const totalBankAmt = matchingBankLines.reduce((s, le) => s + le.amount, 0);
    // Notice: if a voucher has MULTIPLE bank lines (rare) vs multiple party lines (like KGN 4x25k!)
    if (matchingBankLines.length > 1) {
      for (const bl of matchingBankLines) {
        tallyBankLines.push({
          dateIso: v.date,
          vchType: v.voucherTypeName,
          vchNo: v.voucherNumber,
          party: v.partyLedgerName,
          narration: v.narration,
          amount: bl.amount, // negative = Dr (deposit), positive = Cr (withdrawal)
          lineCount: matchingBankLines.length,
          others: others.map(o => `${o.ledgerName}:${o.amount}`).join(' | '),
          matched: false
        });
      }
    } else {
      // Single bank line, maybe multiple party lines!
      const partyTotals = new Map();
      for (const o of others) {
        partyTotals.set(o.ledgerName, (partyTotals.get(o.ledgerName) || 0) + o.amount);
      }
      tallyBankLines.push({
        dateIso: v.date,
        vchType: v.voucherTypeName,
        vchNo: v.voucherNumber,
        party: v.partyLedgerName,
        narration: v.narration,
        amount: totalBankAmt,
        lineCount: matchingBankLines.length,
        otherLineCount: others.length,
        othersList: others,
        others: [...partyTotals.entries()].map(([k, val]) => `${k}:${val}`).join(' | '),
        matched: false
      });
    }
  }

  console.log(`\n--- STEP 1: MATCHING ${bank.txns.length} BANK TXNS vs ${tallyBankLines.length} TALLY BANK LINES ---`);
  // Track unmatched bank txns, handling multi-line voucher matching (e.g. 4 x 25k KGN -> 1 Receipt of 100k!)
  const tallyUsed = new Map(); // index -> remaining abs amount (signed)
  const bankMatched = new Map(); // bank idx -> match desc

  // Pass 1: exact single-line match (exact amount + direction + date within 3 days)
  for (const t of bank.txns) {
    const signedBank = t.deposit > 0 ? -t.deposit : t.withdrawal; // Tally sign: deposit=Dr(-), withdrawal=Cr(+)
    const tDay = toDayNum(t.dateIso);
    let bestIdx = -1, bestDiff = 999;
    for (let i = 0; i < tallyBankLines.length; i++) {
      const tb = tallyBankLines[i];
      if (tb.matched) continue;
      if (Math.abs(tb.amount - signedBank) < 0.01) {
        const dDiff = Math.abs(toDayNum(tb.dateIso) - tDay);
        if (dDiff <= 5 && dDiff < bestDiff) {
          bestDiff = dDiff;
          bestIdx = i;
        }
      }
    }
    if (bestIdx >= 0) {
      tallyBankLines[bestIdx].matched = true;
      bankMatched.set(t.idx, `${tallyBankLines[bestIdx].vchType} #${tallyBankLines[bestIdx].vchNo} (${fmtDate(tallyBankLines[bestIdx].dateIso)}) ${tallyBankLines[bestIdx].party}`);
    }
  }

  // Pass 2: Match individual party ledger lines inside multi-line Receipt/Payment vouchers!
  // E.g. bank has 4 separate 25,000 deposits while Tally has 1 Receipt with 1 bank line of -100,000 and 4 party lines of +25,000
  const multiLineBankConsumed = new Map(); // tallyIdx -> array of matched bank txns
  for (let i = 0; i < tallyBankLines.length; i++) {
    const tb = tallyBankLines[i];
    if (tb.matched) continue;
    if ((tb.otherLineCount || 0) > 1) {
      const availLines = tb.othersList.map((o, li) => ({ ...o, li, used: false }));
      for (const t of bank.txns) {
        if (bankMatched.has(t.idx)) continue;
        // For deposit (Dr bank), party line is Cr (+amt). For withdrawal (Cr bank), party line is Dr (-amt).
        const expectedOtherAmt = t.deposit > 0 ? t.deposit : -t.withdrawal;
        const dDiff = Math.abs(toDayNum(tb.dateIso) - toDayNum(t.dateIso));
        if (dDiff > 5) continue;
        const found = availLines.find(al => !al.used && Math.abs(al.amount - expectedOtherAmt) < 0.01);
        if (found) {
          found.used = true;
          bankMatched.set(t.idx, `MULTI-LINE ${tb.vchType} #${tb.vchNo} (${fmtDate(tb.dateIso)}) ${found.ledgerName} [line ${found.li + 1}/${availLines.length}]`);
          if (!multiLineBankConsumed.has(i)) multiLineBankConsumed.set(i, []);
          multiLineBankConsumed.get(i).push(t);
        }
      }
      if (availLines.every(al => al.used)) {
        tb.matched = true;
      }
    }
  }

  // Pass 3: Fallback match any exact amount regardless of date (flag date mismatch!)
  for (const t of bank.txns) {
    if (bankMatched.has(t.idx)) continue;
    const signedBank = t.deposit > 0 ? -t.deposit : t.withdrawal;
    const foundIdx = tallyBankLines.findIndex(tb => !tb.matched && Math.abs(tb.amount - signedBank) < 0.01);
    if (foundIdx >= 0) {
      tallyBankLines[foundIdx].matched = true;
      const tb = tallyBankLines[foundIdx];
      bankMatched.set(t.idx, `DATE-DIFF ${tb.vchType} #${tb.vchNo} (${fmtDate(tb.dateIso)}) ${tb.party}`);
    }
  }

  const unmatchedBank = bank.txns.filter(t => !bankMatched.has(t.idx));
  const unmatchedTally = tallyBankLines.filter(tb => !tb.matched);
  const dateDiffMatches = bank.txns.filter(t => (bankMatched.get(t.idx) || '').startsWith('DATE-DIFF'));

  console.log(`\nMatched Bank txns: ${bank.txns.length - unmatchedBank.length} / ${bank.txns.length}`);
  console.log(`Unmatched BANK txns (MISSING IN TALLY): ${unmatchedBank.length}`);
  for (const t of unmatchedBank) {
    console.log(`  [MISSING IN TALLY] #${t.idx} | ${t.dateStr} | ${t.deposit ? 'DEP +' + money(t.deposit) : 'WDR -' + money(t.withdrawal)} | ${t.remarks} | TranID: ${t.tranId} | UTR: ${t.utr}`);
  }
  console.log(`\nDate-diff matches (same amount, >5 days apart): ${dateDiffMatches.length}`);
  for (const t of dateDiffMatches) {
    console.log(`  [DATE-DIFF] #${t.idx} ${t.dateStr} ${t.deposit ? '+' + money(t.deposit) : '-' + money(t.withdrawal)} ${t.remarks} <-> ${bankMatched.get(t.idx)}`);
  }
  console.log(`\nUnmatched TALLY bank lines (NOT IN BANK STMT or partial multi-line): ${unmatchedTally.length}`);
  for (const tb of unmatchedTally) {
    console.log(`  [IN TALLY ONLY] ${fmtDate(tb.dateIso)} | ${tb.vchType} #${tb.vchNo} | ${tb.amount < 0 ? 'Dr +' + money(-tb.amount) : 'Cr -' + money(tb.amount)} | Party: ${tb.party} | Others: ${tb.others} | Narr: ${tb.narration}`);
  }

  // Also sum unmatched bank vs unmatched tally to verify gap mathematically!
  const unmBankNet = unmatchedBank.reduce((s, t) => s + t.deposit - t.withdrawal, 0);
  const unmTallyNet = unmatchedTally.reduce((s, tb) => s + (-tb.amount), 0); // Dr positive
  // Check any partially matched multi-line vouchers
  let partialMultiNet = 0;
  for (const [i, arr] of multiLineBankConsumed.entries()) {
    const tb = tallyBankLines[i];
    if (!tb.matched) {
      const matchedSum = arr.reduce((s, t) => s + t.deposit - t.withdrawal, 0);
      partialMultiNet += matchedSum;
    }
  }
  console.log(`\nGap Proof: UnmatchedBankNet (₹${money(unmBankNet)}) - UnmatchedTallyNet (₹${money(unmTallyNet)}) + PartialMultiMatched (₹${money(partialMultiNet)}) = ₹${money(unmBankNet - unmTallyNet + partialMultiNet)}`);
  console.log(`Actual Gap (BankStmt - TallyDr): ₹${money(bank.closingBalance - (-bAgg.tallyClosing))}`);

  // === VOUCHERS ADDED/CHANGED SINCE 19-DEC ===
  console.log('\n===================================================================');
  console.log('NEW / CHANGED VOUCHERS SINCE 19-12-2026 AUDIT SNAPSHOT');
  console.log('===================================================================');
  if (prev) {
    const prevGuids = new Set((prev.vouchers || []).map(v => {
      const g = v.GUID;
      return typeof g === 'object' ? (g['#text'] || '') : String(g || '');
    }));
    const newVchs = tally.vouchers.filter(v => !prevGuids.has(v.guid));
    console.log(`Previous snapshot: ${(prev.vouchers || []).length} vouchers | Live now: ${tally.vouchers.length} | New GUIDs: ${newVchs.length}`);
    for (const v of newVchs.sort((a, b) => a.date.localeCompare(b.date) || a.voucherTypeName.localeCompare(b.voucherTypeName))) {
      console.log(`  [NEW] ${fmtDate(v.date)} | ${v.voucherTypeName} #${v.voucherNumber} | Ref: "${v.reference}" | Party: ${v.partyLedgerName} | Amt: ₹${money(Math.abs(v.amount))} | Narr: ${v.narration}`);
      for (const le of (v.ledgerEntries || [])) {
        console.log(`         -> ${le.ledgerName}: ${le.amount < 0 ? 'Dr ' : 'Cr '}₹${money(Math.abs(le.amount))}` + (le.bills?.length ? ` [Bills: ${le.bills.map(b => `${b.billType}:${b.name}=${b.amount}`).join(', ')}]` : ''));
      }
    }
  }

  // === PURCHASES & LINKED SALES IN DECEMBER 2026 ===
  console.log('\n===================================================================');
  console.log('ALL DECEMBER 2026 PURCHASES vs LINKED SALES (PLUS CHECK 1900436992)');
  console.log('===================================================================');
  const allSales = activeVouchers.filter(v => v.voucherTypeName === 'Sales');
  const allPurchases = activeVouchers.filter(v => v.voucherTypeName === 'Purchase');
  const has1900436992 = allPurchases.find(v => (v.reference || '').includes('1900436992') || (v.narration || '').includes('1900436992'));
  console.log(`Is Ajanta Inv 1900436992 in Tally? ${has1900436992 ? 'YES -> Vch #' + has1900436992.voucherNumber : 'NO (PENDING ENTRY!)'}`);

  // Max purchase voucher number
  const maxPurchNo = Math.max(...allPurchases.map(p => parseInt(p.voucherNumber, 10) || 0));
  const maxSalesNo = Math.max(...allSales.map(s => parseInt(s.voucherNumber, 10) || 0));
  console.log(`Latest Purchase Vch#: ${maxPurchNo} | Latest Sales Vch#: ${maxSalesNo}`);

  // Check ALL purchases (not just Dec) for missing linked Sales voucher!
  const salesByRef = new Map();
  for (const s of allSales) {
    const r = (s.reference || '').trim();
    if (r) {
      if (!salesByRef.has(r)) salesByRef.set(r, []);
      salesByRef.get(r).push(s);
    }
  }

  console.log('\n--- ALL PURCHASES WITHOUT MATCHING SALES REF ---');
  for (const p of allPurchases.sort((a, b) => a.date.localeCompare(b.date) || (parseInt(a.voucherNumber) - parseInt(b.voucherNumber)))) {
    const r = (p.reference || '').trim();
    const linked = r ? (salesByRef.get(r) || []) : [];
    // Also check if narration/items match anything if no ref match
    if (linked.length === 0) {
      console.log(`  [NO LINKED SALES] Purch #${p.voucherNumber} | ${fmtDate(p.date)} | Ref: "${r}" | ${p.partyLedgerName} | ₹${money(Math.abs(p.amount))} | Narr: "${p.narration}"`);
    }
  }

  console.log('\n--- ALL DECEMBER 2026 PURCHASES ---');
  for (const p of allPurchases.filter(v => v.date >= '20261201').sort((a, b) => (parseInt(a.voucherNumber) - parseInt(b.voucherNumber)))) {
    const r = (p.reference || '').trim();
    const linked = r ? (salesByRef.get(r) || []) : [];
    const linkTxt = linked.length ? linked.map(s => `Sales #${s.voucherNumber} (${fmtDate(s.date)}, ${s.partyLedgerName}, ₹${money(Math.abs(s.amount))})`).join('; ') : 'PENDING SALES!';
    console.log(`  P#${p.voucherNumber} | ${fmtDate(p.date)} | Ref:${r} | ${p.partyLedgerName} | ₹${money(Math.abs(p.amount))} | Narr:"${p.narration}" -> ${linkTxt}`);
  }

  // Check ALL party closing balances (Sundry Debtors & Sundry Creditors)
  console.log('\n--- LIVE PARTY CLOSING BALANCES (DEBTORS & CREDITORS) ---');
  const debtors = tally.ledgers.filter(l => /debtor/i.test(l.parent) && Math.abs(l.closingBalance) > 0.01).sort((a, b) => a.closingBalance - b.closingBalance);
  console.log('Sundry Debtors (negative = Receivable Dr, positive = Advance Cr):');
  for (const d of debtors) {
    console.log(`  ${d.name.padEnd(42)} ${d.closingBalance < 0 ? 'Dr ₹' + money(-d.closingBalance) : 'Cr ₹' + money(d.closingBalance) + ' (ADVANCE)'}`);
  }
  const creditors = tally.ledgers.filter(l => /creditor/i.test(l.parent) && Math.abs(l.closingBalance) > 0.01).sort((a, b) => b.closingBalance - a.closingBalance);
  console.log('\nSundry Creditors (positive = Payable Cr, negative = Advance Dr):');
  for (const c of creditors) {
    console.log(`  ${c.name.padEnd(42)} ${c.closingBalance > 0 ? 'Cr ₹' + money(c.closingBalance) : 'Dr ₹' + money(-c.closingBalance) + ' (ADVANCE)'}`);
  }

  // Check Purchases folder PDFs vs Tally Purchase vouchers
  const userDocs = path.join(ROOT, 'user-documents-read-only-access');
  const purchasesDirName = fs.readdirSync(userDocs).find(n => n.startsWith('Purchases'));
  const pdfFiles = fs.readdirSync(path.join(userDocs, purchasesDirName)).filter(f => /\.pdf$/i.test(f) && !f.startsWith('CANCELLED'));
  const purchRefs = new Set(allPurchases.map(p => (p.reference || '').trim()));
  console.log(`\n--- PURCHASES FOLDER (${pdfFiles.length} non-cancelled PDFs) vs TALLY (${allPurchases.length} Purchase vchs) ---`);
  for (const p of allPurchases) {
    const r = (p.reference || '').trim();
    const hit = pdfFiles.find(f => r && f.includes(r));
    if (!hit) {
      console.log(`  [TALLY PURCH MISSING PDF] #${p.voucherNumber} | ${fmtDate(p.date)} | Ref: "${r}" | ${p.partyLedgerName} | ₹${money(Math.abs(p.amount))}`);
    }
  }
  for (const f of pdfFiles) {
    // Check if any purchase reference appears in filename
    const matchedRef = [...purchRefs].find(r => r && r.length >= 4 && f.includes(r));
    if (!matchedRef) {
      console.log(`  [PDF MISSING IN TALLY] ${f}`);
    }
  }
}

main();
