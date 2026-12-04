const fs = require('fs');
const path = require('path');
const { PDFParse } = require('../sync-engine/node_modules/pdf-parse');

const snap = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_snapshot.json'), 'utf8'));
const pdfTexts = JSON.parse(fs.readFileSync(path.join(__dirname, 'recent_purchase_pdfs.json'), 'utf8'));
const rootTxt = fs.readFileSync(path.join(__dirname, 'root_invoices_93_95.txt'), 'utf8');

const vouchers = snap.vouchers;
const allPdfs = { ...pdfTexts };
const rootSections = rootTxt.split(/==================== (Invoice for -SKIL LIFESTYLE \(\d+\)\.PDF) ====================/).slice(1);
for (let i = 0; i < rootSections.length; i += 2) {
  allPdfs[rootSections[i]] = rootSections[i + 1];
}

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
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function parseAjantaItems(txt) {
  const lines = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+([\d,]+\.\d{2})$/);
    if (m) {
      let desc = [];
      for (let j = Math.max(0, i - 5); j < i; j++) {
        if (/^-{5,}/.test(lines[j]) || /^HSN\/SAC/i.test(lines[j]) || /^Brand\/Product/i.test(lines[j]) || /^e-Waybill/i.test(lines[j]) || /^[\d,]+\.\d{2}$/.test(lines[j])) continue;
        // Stop collecting if previous item's numeric line
        if (/^\d+\s+\d+\s+\d+\s+\d+/.test(lines[j])) { desc = []; continue; }
        desc.push(lines[j]);
      }
      items.push({ desc: desc.join(' '), pack: +m[1], ctn: +m[2], pairs: +m[3], mrp: +m[4], rate: +m[5], amt: parseFloat(m[6].replace(/,/g, '')) });
    }
  }
  return items;
}

const out = [];
const log = (s = '') => out.push(s);

// 1. Inspect Pur #101 & SKIL-102
log('=== 1. PUR #101 & SKIL-102 LINE ITEMS ===');
const p101 = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === '101');
const s102 = vouchers.find(v => v.voucherType === 'Sales' && v.voucherNumber === 'SKIL-102');
log('Pur #101 lines:');
p101.inventoryEntries.forEach(ie => log(`  ${ie.stockItemName} | actual="${ie.actualQty}" | billed="${ie.billedQty}" | rate=${ie.rate} | amt=${ie.amount}`));
log('SKIL-102 lines:');
s102.inventoryEntries.forEach(ie => log(`  ${ie.stockItemName} | actual="${ie.actualQty}" | billed="${ie.billedQty}" | rate=${ie.rate} | disc=${ie.discount}% | amt=${ie.amount}`));

// 2. Inspect Pur #89 vs SKIL-090, Pur #95 vs SKIL-096, Pur #97 vs SKIL-098, Pur #102..106 vs SKIL-103..105
log('\n=== 2. VARIANCE BILLS: PUR #89, #95, #97, #102-#106 vs SALES ===');
const pairsToCheck = [
  ['89', 'SKIL-090'],
  ['95', 'SKIL-096'],
  ['97', 'SKIL-098'],
  ['102', null],
  ['103', null],
  ['104', 'SKIL-103'],
  ['105', 'SKIL-104'],
  ['106', 'SKIL-105']
];
pairsToCheck.forEach(([pNo, sNo]) => {
  const pv = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === pNo);
  const sv = sNo ? vouchers.find(v => v.voucherType === 'Sales' && v.voucherNumber === sNo) : null;
  log(`\n--- Pur #${pNo} (${pv.reference}, ₹${pv.amount}) vs ${sNo || 'NO SALES'} (${sv ? '₹' + sv.amount : '-'}) ---`);
  pv.inventoryEntries.forEach(ie => {
    const sLine = sv ? sv.inventoryEntries.find(x => x.stockItemName === ie.stockItemName) : null;
    const mrpM = ie.stockItemName.match(/MRP(\d+(?:\.\d+)?)/i);
    const mrp = mrpM ? parseFloat(mrpM[1]) : 0;
    const pRate = parseRate(ie.rate);
    const pLandedDisc = mrp ? round2((1 - (pRate * 1.05) / mrp) * 100) : 0;
    const sRate = sLine ? parseRate(sLine.rate) * (1 - (sLine.discount || 0) / 100) : 0;
    const sInfo = sLine ? `Out=${round2(sRate)} (disc ${sLine.discount}%, amt ${sLine.amount})` : 'NO SALE';
    log(`  ${ie.stockItemName} | ${ie.billedQty} | In=${pRate} (${pLandedDisc}% landed disc, amt ${Math.abs(ie.amount)}) | ${sInfo}`);
  });
});

// 3. Proper 1-to-1 line matching for ALL Ajanta PDFs >= 070
log('\n=== 3. CLEAN 1-TO-1 PDF LINE vs TALLY LINE AUDIT (PUR #70-#106) ===');
const purchases = vouchers.filter(v => v.voucherType === 'Purchase' && cleanNum(v.voucherNumber) >= 70).sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
purchases.forEach(pv => {
  const ref = (pv.reference || '').trim();
  const pdfEntry = Object.entries(allPdfs).find(([, txt]) => txt.includes(ref));
  if (!pdfEntry || !/AJANTA/i.test(pdfEntry[1])) return;
  const [fn, txt] = pdfEntry;
  const pdfItems = parseAjantaItems(txt);
  const tItems = [...(pv.inventoryEntries || [])];
  const used = new Set();

  if (pdfItems.length !== tItems.length) {
    log(`⚠️ Pur #${pv.voucherNumber} (${ref}): Line count PDF=${pdfItems.length} vs Tally=${tItems.length}`);
    return;
  }

  for (const pi of pdfItems) {
    // Score best match among unused tItems
    let bestIdx = -1;
    let bestScore = -1;
    for (let j = 0; j < tItems.length; j++) {
      if (used.has(j)) continue;
      const ti = tItems[j];
      let score = 0;
      if (Math.abs(parseRate(ti.rate) - pi.rate) < 0.05) score += 4;
      if (parsePairs(ti.billedQty) === pi.pairs) score += 3;
      const tMrpM = ti.stockItemName.match(/MRP(\d+(?:\.\d+)?)/i);
      if (tMrpM && Math.abs(parseFloat(tMrpM[1]) - pi.mrp) < 0.05) score += 2;
      // article token match
      const artTokens = pi.desc.replace(/^1/, '').split(/\s+/).filter(w => w.length >= 3 && !/HSN|SZ|PK|B1|J1/i.test(w));
      for (const tok of artTokens) {
        if (ti.stockItemName.toUpperCase().includes(tok.toUpperCase())) score += 2;
      }
      if (score > bestScore) { bestScore = score; bestIdx = j; }
    }
    if (bestIdx === -1) continue;
    used.add(bestIdx);
    const ti = tItems[bestIdx];

    // Check MRP, Size, Carton, Pairs, Rate
    const tMrpM = ti.stockItemName.match(/MRP(\d+(?:\.\d+)?)/i);
    const tMrp = tMrpM ? parseFloat(tMrpM[1]) : 0;
    const tCtn = parseBoxes(ti.billedQty);
    const tPairs = parsePairs(ti.billedQty);
    const tRate = parseRate(ti.rate);

    const issues = [];
    if (Math.abs(tMrp - pi.mrp) > 0.01) issues.push(`MRP: PDF=${pi.mrp} vs Tally=${tMrp}`);
    if (tCtn !== pi.ctn) issues.push(`Cartons: PDF=${pi.ctn} vs Tally=${tCtn}`);
    if (tPairs !== pi.pairs) issues.push(`Pairs: PDF=${pi.pairs} vs Tally=${tPairs}`);
    if (Math.abs(tRate - pi.rate) > 0.05) issues.push(`Rate: PDF=${pi.rate} vs Tally=${tRate}`);

    const szPdfM = pi.desc.match(/SZ[-\s]*(\d{1,2})[X\-\/](\d{1,2})/i);
    const szTallyM = ti.stockItemName.match(/\b(\d{2})\/(\d{2})\b/);
    if (szPdfM && szTallyM) {
      const p1 = szPdfM[1].padStart(2, '0'), p2 = szPdfM[2].padStart(2, '0');
      if (p1 !== szTallyM[1] || p2 !== szTallyM[2]) {
        issues.push(`Size: PDF=${p1}/${p2} vs Tally=${szTallyM[1]}/${szTallyM[2]}`);
      }
    }
    if (issues.length > 0) {
      log(`⚠️ Pur #${pv.voucherNumber} (${ref}, ${fn}):`);
      log(`   PDF  : ${pi.desc} | ${pi.ctn} ctn, ${pi.pairs} prs, MRP ${pi.mrp}, Rate ${pi.rate}`);
      log(`   Tally: ${ti.stockItemName} | ${ti.billedQty}, Rate ${ti.rate}`);
      log(`   Diffs: ${issues.join(' | ')}`);
    }
  }
});

// 4. Recent Bank vs Tally Payments & Receipts (Nov 2026)
async function checkBank() {
  const bankPdf = path.resolve(__dirname, '..', 'user-documents-read-only-access', 'Bank - last updated on 24-11-2026 at 21-20 hrs', 'OpTransactionHistoryUX3_PDF24-11-2026.pdf');
  if (fs.existsSync(bankPdf)) {
    const buf = fs.readFileSync(bankPdf);
    const parser = new PDFParse({ data: buf });
    const res = await parser.getText();
    log('\n=== 4. UNION BANK STATEMENT (NOV 2026 EXCERPT) ===');
    log(res.text.slice(0, 4000));
  }
  log('\n=== 5. TALLY NOV 2026 RECEIPTS & PAYMENTS ===');
  vouchers.filter(v => (v.voucherType === 'Receipt' || v.voucherType === 'Payment') && v.date >= '20261101')
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach(v => log(`  ${v.voucherType} #${v.voucherNumber} | ${v.date} | ${v.partyName} | ₹${v.amount} | ${v.narration}`));

  fs.writeFileSync(path.join(__dirname, 'line_by_line_output.txt'), out.join('\n'));
  console.log('Done. Lines:', out.length);
}
checkBank().catch(console.error);
