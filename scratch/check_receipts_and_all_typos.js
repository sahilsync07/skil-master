const fs = require('fs');
const path = require('path');

const snap = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_snapshot.json'), 'utf8'));
const vouchers = snap.vouchers;
const ledgers = snap.ledgers;
const stockItems = snap.stockItems;

function cleanNum(no) {
  const m = String(no || '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}
function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function parsePairs(qtyStr) {
  const m = String(qtyStr || '').match(/(-?\d+(?:\.\d+)?)\s*(?:Pairs|Pair|Pcs)/i);
  return m ? parseFloat(m[1]) : 0;
}
function parseRate(r) {
  const m = String(r || '').match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

const out = [];
const log = (s = '') => out.push(s);

// 1. All Receipts and Payments in Tally from Oct 1, 2026
log('=== 1. ALL TALLY RECEIPTS & PAYMENTS (01-10-2026 ONWARDS) ===');
vouchers.filter(v => (v.voucherType === 'Receipt' || v.voucherType === 'Payment') && v.date >= '20261001')
  .sort((a, b) => a.date.localeCompare(b.date) || cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber))
  .forEach(v => {
    log(`  ${v.voucherType.padEnd(7)} #${String(v.voucherNumber).padEnd(3)} | ${v.date} | ${v.partyName.padEnd(42)} | ₹${String(v.amount).padStart(9)} | ${v.narration}`);
  });

// 2. Stock Item Naming Typos & Missing Size Ranges
log('\n=== 2. STOCK ITEM NAMING: MISSING SIZE / SPELLING / FORMAT CHECKS ===');
const missingSize = [];
const spellingTypos = [];
stockItems.forEach(si => {
  const n = si.name;
  // Check if size range XX/XX or single size XX exists before MRP
  if (!/\b\d{2}(?:\/\d{2})?\s+MRP\d+/i.test(n)) {
    missingSize.push(n);
  }
  if (/MEGENTA|MEROON|BLUB|FOOTWARE|FAMOUSE|0VER|FO0T/i.test(n)) {
    spellingTypos.push(n);
  }
});
log(`Stock items missing standard 2-digit size before MRP: ${missingSize.length}`);
missingSize.forEach(n => log(`  - ${n}`));
log(`Stock items with spelling variants/typos: ${spellingTypos.length}`);
spellingTypos.forEach(n => log(`  - ${n}`));

// 3. Monthly Ajanta Purchases (Basic & Gross) vs Backend Scheme Credits Received
log('\n=== 3. AJANTA MONTHLY PURCHASES vs BACKEND SCHEMES (AUG - NOV 2026) ===');
const ajPur = vouchers.filter(v => v.voucherType === 'Purchase' && /ajanta/i.test(v.partyName));
const byMonth = {};
ajPur.forEach(p => {
  const ym = p.date.slice(0, 6);
  if (!byMonth[ym]) byMonth[ym] = { count: 0, basic: 0, gst: 0, gross: 0, underMarginBasic: 0, underMarginIncl: 0, underLines: [] };
  const b = (p.inventoryEntries || []).reduce((s, ie) => s + Math.abs(ie.amount || 0), 0);
  const g = (p.ledgerEntries || []).filter(le => /IGST/i.test(le.ledgerName)).reduce((s, le) => s + Math.abs(le.amount || 0), 0);
  byMonth[ym].count++;
  byMonth[ym].basic += b;
  byMonth[ym].gst += g;
  byMonth[ym].gross += p.amount;

  (p.inventoryEntries || []).forEach(ie => {
    const mrpM = ie.stockItemName.match(/MRP(\d+(?:\.\d+)?)/i);
    if (!mrpM) return;
    const mrp = parseFloat(mrpM[1]);
    const rate = parseRate(ie.rate);
    const pairs = parsePairs(ie.billedQty);
    const landed = rate * 1.05;
    const discPct = (1 - landed / mrp) * 100;
    if (discPct < 37.40) {
      const expBasic = (mrp * 0.625) / 1.05;
      const diffB = round2((rate - expBasic) * pairs);
      const diffI = round2((landed - mrp * 0.625) * pairs);
      byMonth[ym].underMarginBasic += diffB;
      byMonth[ym].underMarginIncl += diffI;
      byMonth[ym].underLines.push({ vch: p.voucherNumber, ref: p.reference, item: ie.stockItemName, mrp, rate, discPct: round2(discPct), pairs, diffI });
    }
  });
});

Object.keys(byMonth).sort().forEach(ym => {
  const m = byMonth[ym];
  log(`\nMonth ${ym}: ${m.count} bills | Basic: ₹${round2(m.basic)} | GST: ₹${round2(m.gst)} | Gross: ₹${round2(m.gross)}`);
  log(`  • Entitled 3% CD (on Basic): ₹${round2(m.basic * 0.03)} (incl 5% GST: ₹${round2(m.basic * 0.03 * 1.05)})`);
  log(`  • Entitled 3.78% Retail (on Basic): ₹${round2(m.basic * 0.0378)} (incl 5% GST: ₹${round2(m.basic * 0.0378 * 1.05)})`);
  log(`  • Target ₹10L Basic Check: ${m.basic >= 1000000 ? '✅ MET (3% Target Bonus = ₹' + round2(m.basic * 0.03) + ' basic)' : '❌ NOT MET (short by ₹' + round2(1000000 - m.basic) + ')'}`);
  log(`  • Under-Margin (<37.50%): ${m.underLines.length} lines | Basic ₹${round2(m.underMarginBasic)} | Incl GST ₹${round2(m.underMarginIncl)}`);
});

// 4. Recent Sales (#77 to #105) detailed check: check if any Sales invoice has wrong discount, wrong MRP, wrong customer state GST, or missing narration
log('\n=== 4. ALL SALES SKIL-077 TO SKIL-105 LINE & TAX SUMMARY ===');
const recentSales = vouchers.filter(v => v.voucherType === 'Sales' && cleanNum(v.voucherNumber) >= 77).sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
recentSales.forEach(s => {
  const p = vouchers.find(pv => pv.voucherType === 'Purchase' && (pv.reference || '').trim() === (s.reference || '').trim());
  const taxable = round2((s.ledgerEntries || []).filter(l => /GST Sales/i.test(l.ledgerName)).reduce((sum, l) => sum + Math.abs(l.amount), 0));
  const cgst = round2((s.ledgerEntries || []).filter(l => /Output CGST/i.test(l.ledgerName)).reduce((sum, l) => sum + Math.abs(l.amount), 0));
  const sgst = round2((s.ledgerEntries || []).filter(l => /Output SGST/i.test(l.ledgerName)).reduce((sum, l) => sum + Math.abs(l.amount), 0));
  const igst = round2((s.ledgerEntries || []).filter(l => /Output IGST/i.test(l.ledgerName)).reduce((sum, l) => sum + Math.abs(l.amount), 0));
  const discs = [...new Set((s.inventoryEntries || []).map(ie => ie.discount))];
  log(`  ${s.voucherNumber} | ${s.date} | Ref: ${s.reference} (Pur #${p ? p.voucherNumber : '?'}) | ${s.partyName} | Taxbl: ₹${taxable} | CGST/SGST: ${cgst}/${sgst} | IGST: ${igst} | Gross: ₹${s.amount} | Disc%: [${discs.join(',')}]`);
});

// 5. Check all Cubix & Xpania discounts across entire dataset
log('\n=== 5. CHECK PUR #104, #105, #106 vs ROOT PDFs (94, 95, 93) ===');
['104', '105', '106'].forEach(n => {
  const pv = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === n);
  const sv = vouchers.find(v => v.voucherType === 'Sales' && (v.reference || '').trim() === (pv.reference || '').trim());
  log(`Pur #${n} (${pv.reference}) -> Sales ${sv.voucherNumber}:`);
  pv.inventoryEntries.forEach(ie => log(`  Pur: ${ie.stockItemName} | ${ie.billedQty} | Rate=${ie.rate} | Amt=${ie.amount}`));
  sv.inventoryEntries.forEach(ie => log(`  Sal: ${ie.stockItemName} | ${ie.billedQty} | Rate=${ie.rate} | Disc=${ie.discount}% | Amt=${ie.amount}`));
});

fs.writeFileSync(path.join(__dirname, 'check_receipts_output.txt'), out.join('\n'));
console.log('Written lines:', out.length);
