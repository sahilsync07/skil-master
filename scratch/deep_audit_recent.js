const fs = require('fs');
const path = require('path');

const snap = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_snapshot.json'), 'utf8'));
const pdfTexts = JSON.parse(fs.readFileSync(path.join(__dirname, 'recent_purchase_pdfs.json'), 'utf8'));
const rootTxt = fs.readFileSync(path.join(__dirname, 'root_invoices_93_95.txt'), 'utf8');
const ledgerTxt = fs.readFileSync(path.join(__dirname, 'ajanta_ledger_93081_nov25.txt'), 'utf8');

const vouchers = snap.vouchers;
const ledgers = snap.ledgers;
const stockClosing = snap.stockClosing;

function cleanNum(no) {
  const m = String(no || '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
function parsePairs(qtyStr) {
  if (!qtyStr) return 0;
  const m = String(qtyStr).match(/(-?\d+(?:\.\d+)?)\s*(?:Pairs|Pair|Pcs)/i);
  return m ? parseFloat(m[1]) : 0;
}
function parseBoxes(qtyStr) {
  if (!qtyStr) return 0;
  const m = String(qtyStr).match(/=\s*(-?\d+(?:\.\d+)?)\s*(?:Box|Boxes|CTN)/i);
  return m ? parseFloat(m[1]) : 0;
}
function parseRate(r) {
  const m = String(r || '').match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

const out = [];
const log = (s = '') => out.push(s);

// 1. Real Non-Zero Closing Balances
log('=== 1. REAL NON-ZERO STOCK CLOSING BALANCES ===');
stockClosing.forEach(sc => {
  const bal = (sc.closingBalance || '').trim();
  if (bal && !/^0\s*Pairs/i.test(bal)) {
    log(`  • ${sc.name} | Closing: ${bal} | Value: ₹${sc.closingValue}`);
  }
});

// 2. Inspect Pur #101 vs PDF 101 and Sales SKIL-102
log('\n=== 2. PUR #101 (1900429264) & SALES SKIL-102 DETAIL ===');
const p101 = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === '101');
const s102 = vouchers.find(v => v.voucherType === 'Sales' && v.voucherNumber === 'SKIL-102');
log('Pur #101:', JSON.stringify(p101, null, 2));
log('Sales SKIL-102:', JSON.stringify(s102, null, 2));
const pdf101Key = Object.keys(pdfTexts).find(k => k.startsWith('101 '));
log('PDF 101 raw:\n' + pdfTexts[pdf101Key]);

// 3. Inspect Cubix Purchases & Sales (#58, #77, #86, #90)
log('\n=== 3. CUBIX PURCHASES & SALES DETAIL ===');
['58', '77', '86', '90'].forEach(n => {
  const pv = vouchers.find(v => v.voucherType === 'Purchase' && cleanNum(v.voucherNumber) === parseInt(n, 10));
  const sv = vouchers.find(v => v.voucherType === 'Sales' && (v.reference || '').trim() === (pv?.reference || '').trim());
  log(`\n--- Cubix Pur #${n} (${pv?.reference}, ${pv?.date}, ₹${pv?.amount}) <-> Sales ${sv?.voucherNumber} (${sv?.partyName}, ₹${sv?.amount}) ---`);
  log('Purchase Lines:');
  (pv?.inventoryEntries || []).forEach(ie => log(`  ${ie.stockItemName} | ${ie.billedQty} | rate=${ie.rate} | disc=${ie.discount}% | amt=${ie.amount}`));
  log('Sales Lines:');
  (sv?.inventoryEntries || []).forEach(ie => log(`  ${ie.stockItemName} | ${ie.billedQty} | rate=${ie.rate} | disc=${ie.discount}% | amt=${ie.amount}`));
});

// Also dump Cubix PDFs 077 and 090 text
const pdf077 = Object.keys(pdfTexts).find(k => k.startsWith('077 '));
const pdf090 = Object.keys(pdfTexts).find(k => k.startsWith('090 '));
if (pdf077) log('\n--- PDF 077 (Cubix 2026-27/2383) ---\n' + pdfTexts[pdf077]);
if (pdf090) log('\n--- PDF 090 (Cubix 2026-27/2459) ---\n' + pdfTexts[pdf090]);

// 4. Recent Purchases (#77 to #106) and Sales (SKIL-077 to SKIL-105) full comparison
log('\n=== 4. RECENT PURCHASES (#77-#106) & MATCHING SALES AUDIT ===');
const purchases = vouchers.filter(v => v.voucherType === 'Purchase' && cleanNum(v.voucherNumber) >= 77).sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
const sales = vouchers.filter(v => v.voucherType === 'Sales').sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));

// Build map of PDF ship-to & lines
const allPdfs = { ...pdfTexts };
const rootSections = rootTxt.split(/==================== (Invoice for -SKIL LIFESTYLE \(\d+\)\.PDF) ====================/).slice(1);
for (let i = 0; i < rootSections.length; i += 2) {
  allPdfs[rootSections[i]] = rootSections[i + 1];
}

function getPdfShipTo(invNo) {
  for (const [fn, txt] of Object.entries(allPdfs)) {
    if (txt.includes(invNo)) {
      const m = txt.match(/Ship-To:\s*\n([^\n]+)/i) || txt.match(/Consignee[^\n]*\n([^\n]+)/i);
      return { fn, shipTo: m ? m[1].trim() : '(check manually)', txt };
    }
  }
  return null;
}

purchases.forEach(p => {
  const ref = (p.reference || '').trim();
  const s = sales.find(sv => (sv.reference || '').trim() === ref);
  const pdfInfo = getPdfShipTo(ref);
  const pTax = round2((p.inventoryEntries || []).reduce((sum, x) => sum + Math.abs(x.amount || 0), 0));
  const pPairs = (p.inventoryEntries || []).reduce((sum, x) => sum + parsePairs(x.billedQty), 0);
  const pBoxes = (p.inventoryEntries || []).reduce((sum, x) => sum + parseBoxes(x.billedQty), 0);

  log(`\nPur #${p.voucherNumber} | ${p.date} | Ref: ${ref} | Supplier: ${p.partyName} | Gross: ₹${p.amount} | Taxbl: ₹${pTax} | ${pBoxes} ctn / ${pPairs} prs | Nar: "${p.narration}"`);
  if (pdfInfo) {
    log(`  PDF: ${pdfInfo.fn} | PDF Ship-To: ${pdfInfo.shipTo}`);
  } else {
    log(`  PDF: MISSING PHYSICAL PDF IN PURCHASES FOLDER`);
  }
  if (s) {
    const sTax = round2((s.inventoryEntries || []).reduce((sum, x) => sum + Math.abs(x.amount || 0), 0));
    const sPairs = (s.inventoryEntries || []).reduce((sum, x) => sum + parsePairs(x.billedQty), 0);
    const sBoxes = (s.inventoryEntries || []).reduce((sum, x) => sum + parseBoxes(x.billedQty), 0);
    const diffGross = round2(s.amount - p.amount);
    const gstLedgers = (s.ledgerEntries || []).filter(le => /CGST|SGST|IGST/i.test(le.ledgerName)).map(le => `${le.ledgerName}:${Math.abs(le.amount)}`).join(', ');
    log(`  Sales ${s.voucherNumber} | ${s.date} | Party: ${s.partyName} | Gross: ₹${s.amount} (vs Pur: ${diffGross >= 0 ? '+' : ''}${diffGross}) | Taxbl: ₹${sTax} | ${sBoxes} ctn / ${sPairs} prs | GST: [${gstLedgers}] | Nar: "${s.narration}"`);
  } else {
    log(`  Sales: ❌ NO SALES VOUCHER YET`);
  }
});

// 5. Compare Pur #77-#106 line items against PDF size/article/MRP
log('\n=== 5. LINE-LEVEL SIZE & ARTICLE TYPO CHECK AGAINST PDFs (#78-#106) ===');
purchases.forEach(p => {
  const ref = (p.reference || '').trim();
  const pdfInfo = getPdfShipTo(ref);
  if (!pdfInfo || !/AJANTA/i.test(pdfInfo.txt)) return;
  const pdfLines = pdfInfo.txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const pdfItems = [];
  for (let i = 0; i < pdfLines.length; i++) {
    const m = pdfLines[i].match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+([\d,]+\.\d{2})$/);
    if (m) {
      let desc = [];
      for (let j = Math.max(0, i - 5); j < i; j++) {
        if (!/^-{5,}/.test(pdfLines[j]) && !/^HSN\/SAC/i.test(pdfLines[j]) && !/^Brand\/Product/i.test(pdfLines[j]) && !/^e-Waybill/i.test(pdfLines[j])) {
          desc.push(pdfLines[j]);
        }
      }
      pdfItems.push({ desc: desc.join(' '), pack: +m[1], ctn: +m[2], pairs: +m[3], mrp: +m[4], rate: +m[5], amt: +m[6].replace(/,/g, '') });
    }
  }
  const tItems = p.inventoryEntries || [];
  if (pdfItems.length !== tItems.length) {
    log(`⚠️ Pur #${p.voucherNumber} (${ref}): Item count mismatch PDF=${pdfItems.length} vs Tally=${tItems.length}`);
    return;
  }
  for (let i = 0; i < pdfItems.length; i++) {
    const pi = pdfItems[i];
    const ti = tItems.find(x => Math.abs(parseRate(x.rate) - pi.rate) < 0.05 && parsePairs(x.billedQty) === pi.pairs) || tItems[i];
    // Check size in PDF desc (e.g. SZ-04X05, SZ-6X10, SZ 06X10, 5X8, etc.) vs Tally stockItemName
    const szPdfM = pi.desc.match(/(?:SZ[-\s]*)(\d{1,2})[X\-\/](\d{1,2})/i);
    const szTallyM = (ti.stockItemName || '').match(/\b(\d{2})\/(\d{2})\b/);
    if (szPdfM && szTallyM) {
      const p1 = szPdfM[1].padStart(2, '0'), p2 = szPdfM[2].padStart(2, '0');
      if (p1 !== szTallyM[1] || p2 !== szTallyM[2]) {
        log(`⚠️ SIZE TYPO in Pur #${p.voucherNumber} (${ref}): PDF="${pi.desc}" (SZ ${p1}/${p2}) vs Tally="${ti.stockItemName}" (${szTallyM[1]}/${szTallyM[2]})`);
      }
    }
    const ctnTally = parseBoxes(ti.billedQty);
    if (ctnTally !== pi.ctn) {
      log(`⚠️ CARTON MISMATCH in Pur #${p.voucherNumber} (${ref}): PDF=${pi.ctn} ctn vs Tally=${ctnTally} ctn on "${ti.stockItemName}"`);
    }
  }
});

// 6. Verify CN #1..#12 exact 5% Taxable math
log('\n=== 6. CREDIT NOTES (CN #1..#12) 5% TAXABLE MATH CHECK ===');
const CN_MAP = {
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
  '12': ['SKIL-048', 'SKIL-050', 'SKIL-052']
};
const cns = vouchers.filter(v => v.voucherType === 'Credit Note').sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
cns.forEach(cn => {
  const invs = CN_MAP[String(cn.voucherNumber)];
  if (!invs) {
    log(`CN #${cn.voucherNumber} (${cn.date}): ${cn.partyName} ₹${cn.amount} [Cancellation/Other: ${cn.narration}]`);
    return;
  }
  let sumTaxable = 0, sumGross = 0;
  invs.forEach(sno => {
    const sv = sales.find(x => x.voucherNumber === sno);
    if (sv) {
      const t = (sv.ledgerEntries || []).filter(l => /GST Sales/i.test(l.ledgerName)).reduce((s, l) => s + Math.abs(l.amount), 0);
      sumTaxable += t;
      sumGross += sv.amount;
    }
  });
  const expectedCd = round2(sumTaxable * 0.05);
  const diff = round2(cn.amount - expectedCd);
  log(`CN #${cn.voucherNumber} (${cn.date}, ${cn.partyName}): Given ₹${cn.amount} | Taxable Sum ₹${round2(sumTaxable)} (Gross ₹${round2(sumGross)}) | 5% of Taxable = ₹${expectedCd} | Diff = ₹${diff}`);
});

// 7. Reconcile Ajanta Ledger 93081 (1).pdf (01.10.2026 to 25.11.2026) vs Tally
log('\n=== 7. AJANTA LEDGER 93081 (01.10.2026 to 25.11.2026) vs TALLY ===');
const lLines = ledgerTxt.split(/\r?\n/);
const docRe = /^(\d{2}\.\d{2}\.\d{4})\s+(\d+)\s+(RV|DG|DZ|AB)\b(.*)$/;
const ajDocs = [];
for (let i = 0; i < lLines.length; i++) {
  const m = lLines[i].match(docRe);
  if (m) {
    // find amount in same or next 5 lines
    let block = m[4];
    for (let j = 1; j <= 5 && i + j < lLines.length; j++) {
      if (docRe.test(lLines[i + j]) || /Period Activity/i.test(lLines[i + j])) break;
      block += ' ' + lLines[i + j];
    }
    const nums = [...block.matchAll(/([\d,]+\.\d{2})/g)].map(x => parseFloat(x[1].replace(/,/g, '')));
    ajDocs.push({ date: m[1], docNo: m[2], type: m[3], amt: nums[0] || 0, raw: block.trim() });
  }
}

const tallyAjPurchases = vouchers.filter(v => v.voucherType === 'Purchase' && /ajanta/i.test(v.partyName));
const tallyAjDns = vouchers.filter(v => v.voucherType === 'Debit Note' && /ajanta/i.test(v.partyName));
const tallyAjPmts = vouchers.filter(v => v.voucherType === 'Payment' && /ajanta/i.test(v.partyName));

ajDocs.forEach(d => {
  if (d.type === 'RV') {
    const found = tallyAjPurchases.find(p => (p.reference || '').trim() === d.docNo);
    if (!found) {
      log(`❌ AJANTA INVOICE IN LEDGER NOT IN TALLY: ${d.docNo} dt ${d.date} | ₹${d.amt}`);
    } else if (Math.abs(found.amount - d.amt) > 1.0) {
      log(`⚠️ AJANTA INVOICE AMOUNT MISMATCH: ${d.docNo} dt ${d.date} | Ajanta=₹${d.amt} vs Tally Pur #${found.voucherNumber}=₹${found.amount}`);
    }
  } else if (d.type === 'DG') {
    const found = tallyAjDns.find(dn => (dn.narration || '').includes(d.docNo) || (dn.reference || '').includes(d.docNo));
    if (!found) {
      log(`❌ AJANTA CREDIT NOTE (DG) NOT IN TALLY: ${d.docNo} dt ${d.date} | ₹${d.amt} | ${d.raw}`);
    } else if (Math.abs(found.amount - d.amt) > 1.0) {
      log(`⚠️ AJANTA CN AMOUNT MISMATCH: ${d.docNo} | Ajanta=₹${d.amt} vs Tally DN #${found.voucherNumber}=₹${found.amount}`);
    }
  } else if (d.type === 'DZ') {
    const found = tallyAjPmts.find(pm => Math.abs(pm.amount - d.amt) < 1 && (pm.date.slice(6,8)+'.'+pm.date.slice(4,6)+'.'+pm.date.slice(0,4)) === d.date);
    if (!found) {
      log(`❌ AJANTA PAYMENT (DZ) NOT IN TALLY: ${d.docNo} dt ${d.date} | ₹${d.amt} | ${d.raw}`);
    }
  }
});

fs.writeFileSync(path.join(__dirname, 'deep_audit_output.txt'), out.join('\n'));
console.log('Deep audit complete. Lines:', out.length);
