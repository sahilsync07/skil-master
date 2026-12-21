const fs = require('fs');
const path = require('path');

const t = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_tally_21dec.json'), 'utf8'));

function parseQty(str) {
  if (!str) return 0;
  // Tally format e.g. "60 Pairs=Box" or "60.00 Pairs" or "48 Pcs"
  const m = String(str).match(/([\d.,]+)/);
  return m ? parseFloat(m[1].replace(/,/g, '')) : 0;
}

function parseRate(str) {
  if (!str) return 0;
  const m = String(str).match(/([\d.,]+)/);
  return m ? parseFloat(m[1].replace(/,/g, '')) : 0;
}

function fmtDate(iso) {
  if (!iso || iso.length !== 8) return iso || '';
  return `${iso.slice(6, 8)}-${iso.slice(4, 6)}-${iso.slice(0, 4)}`;
}

function money(n) {
  return Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getTaxableAndTax(v) {
  // Sum inventory entries as taxable (exact item value)
  const invTotal = (v.inventoryEntries || []).reduce((s, ie) => s + Math.abs(ie.amount || 0), 0);
  // Also check GST / Round Off / Sales / Purchase ledger entries
  let partyAmt = 0, gstAmt = 0, roAmt = 0, tradeLedAmt = 0;
  for (const le of (v.ledgerEntries || [])) {
    if (le.ledgerName === v.partyLedgerName) partyAmt += Math.abs(le.amount || 0);
    else if (/igst|cgst|sgst|gst/i.test(le.ledgerName) && !/purchase|sales/i.test(le.ledgerName)) gstAmt += Math.abs(le.amount || 0);
    else if (/round/i.test(le.ledgerName)) roAmt += le.amount || 0;
    else tradeLedAmt += Math.abs(le.amount || 0);
  }
  return { invTotal, tradeLedAmt, gstAmt, roAmt, partyAmt: partyAmt || Math.abs(v.amount || 0) };
}

const active = t.vouchers.filter(v => v.isCancelled !== 'Yes' && v.isOptional !== 'Yes' && v.isDeleted !== 'Yes');
const ajantaPurchases = active
  .filter(v => v.voucherTypeName === 'Purchase' && /ajanta/i.test(v.partyLedgerName))
  .sort((a, b) => a.date.localeCompare(b.date) || (parseInt(a.voucherNumber, 10) - parseInt(b.voucherNumber, 10)));

const allSales = active.filter(v => v.voucherTypeName === 'Sales');
const salesByRef = new Map();
for (const s of allSales) {
  const r = (s.reference || '').trim();
  if (!r) continue;
  if (!salesByRef.has(r)) salesByRef.set(r, []);
  salesByRef.get(r).push(s);
}

console.log(`Total Ajanta Purchases: ${ajantaPurchases.length}`);

// Check if any Ajanta purchase has 0 or >1 sales vouchers
const noSales = ajantaPurchases.filter(p => !(salesByRef.get((p.reference || '').trim()) || []).length);
const multiSales = ajantaPurchases.filter(p => (salesByRef.get((p.reference || '').trim()) || []).length > 1);
console.log(`No linked Sales: ${noSales.length} | Multiple linked Sales: ${multiSales.length}\n`);

const billResults = [];
const lineDiffs = [];
const missingItems = [];
const qtyMismatches = [];

for (const p of ajantaPurchases) {
  const ref = (p.reference || '').trim();
  const sList = salesByRef.get(ref) || [];
  if (!sList.length) continue;

  const pTax = getTaxableAndTax(p);
  const pQty = (p.inventoryEntries || []).reduce((s, ie) => s + parseQty(ie.billedQty || ie.actualQty), 0);

  // Aggregate sales (in case >1 sales voucher for same ref)
  let sInvTotal = 0, sPartyAmt = 0, sGstAmt = 0, sQty = 0;
  const sAggItems = new Map();
  const sParties = [];
  const sVchNos = [];
  for (const s of sList) {
    const st = getTaxableAndTax(s);
    sInvTotal += st.invTotal;
    sPartyAmt += st.partyAmt;
    sGstAmt += st.gstAmt;
    sVchNos.push(s.voucherNumber);
    if (!sParties.includes(s.partyLedgerName)) sParties.push(s.partyLedgerName);
    for (const ie of (s.inventoryEntries || [])) {
      const q = parseQty(ie.billedQty || ie.actualQty);
      const amt = Math.abs(ie.amount || 0);
      const r = parseRate(ie.rate);
      sQty += q;
      const cur = sAggItems.get(ie.stockItemName) || { qty: 0, amt: 0, rates: new Set() };
      cur.qty += q;
      cur.amt += amt;
      if (r) cur.rates.add(r);
      sAggItems.set(ie.stockItemName, cur);
    }
  }

  // Aggregate purchase items
  const pAggItems = new Map();
  for (const ie of (p.inventoryEntries || [])) {
    const q = parseQty(ie.billedQty || ie.actualQty);
    const amt = Math.abs(ie.amount || 0);
    const r = parseRate(ie.rate);
    const cur = pAggItems.get(ie.stockItemName) || { qty: 0, amt: 0, rates: new Set() };
    cur.qty += q;
    cur.amt += amt;
    if (r) cur.rates.add(r);
    pAggItems.set(ie.stockItemName, cur);
  }

  const taxDiff = sInvTotal - pTax.invTotal;
  const grossDiff = sPartyAmt - pTax.partyAmt;
  const taxPct = pTax.invTotal ? (taxDiff / pTax.invTotal) * 100 : 0;

  billResults.push({
    pVch: p.voucherNumber,
    pDate: p.date,
    ref,
    sVch: sVchNos.join(','),
    sDate: sList[0].date,
    customer: sParties.join(' / '),
    pQty,
    sQty,
    pTaxable: pTax.invTotal,
    sTaxable: sInvTotal,
    taxDiff,
    taxPct,
    pGross: pTax.partyAmt,
    sGross: sPartyAmt,
    grossDiff,
    pLines: pAggItems.size,
    sLines: sAggItems.size
  });

  if (Math.abs(pQty - sQty) > 0.001) {
    qtyMismatches.push({ ref, pVch: p.voucherNumber, sVch: sVchNos.join(','), customer: sParties.join('/'), pQty, sQty, pDate: p.date });
  }

  // Line-by-line comparison
  const allItemNames = new Set([...pAggItems.keys(), ...sAggItems.keys()]);
  for (const name of allItemNames) {
    const pi = pAggItems.get(name);
    const si = sAggItems.get(name);
    if (!pi || !si) {
      missingItems.push({
        ref, pVch: p.voucherNumber, pDate: p.date, sVch: sVchNos.join(','), customer: sParties.join('/'),
        item: name,
        pQty: pi ? pi.qty : 0, pAmt: pi ? pi.amt : 0,
        sQty: si ? si.qty : 0, sAmt: si ? si.amt : 0
      });
      continue;
    }
    const pRateEff = pi.qty ? pi.amt / pi.qty : 0;
    const sRateEff = si.qty ? si.amt / si.qty : 0;
    const rateDiff = sRateEff - pRateEff;
    const rateDiffPct = pRateEff ? (rateDiff / pRateEff) * 100 : 0;
    const lineAmtDiff = si.amt - pi.amt;
    lineDiffs.push({
      ref, pVch: p.voucherNumber, pDate: p.date, sVch: sVchNos.join(','), sDate: sList[0].date, customer: sParties.join('/'),
      item: name, pQty: pi.qty, sQty: si.qty,
      pRate: pRateEff, sRate: sRateEff, rateDiff, rateDiffPct,
      pAmt: pi.amt, sAmt: si.amt, lineAmtDiff,
      pRatesListed: [...pi.rates], sRatesListed: [...si.rates]
    });
  }
}

// Totals
const totPTax = billResults.reduce((s, b) => s + b.pTaxable, 0);
const totSTax = billResults.reduce((s, b) => s + b.sTaxable, 0);
const totPGross = billResults.reduce((s, b) => s + b.pGross, 0);
const totSGross = billResults.reduce((s, b) => s + b.sGross, 0);
console.log('=== OVERALL AJANTA TOTALS ===');
console.log(`Linked Ajanta Bills: ${billResults.length}`);
console.log(`Purchase Taxable: ₹${money(totPTax)} | Sales Taxable: ₹${money(totSTax)} | Net Diff: ₹${money(totSTax - totPTax)} (${((totSTax - totPTax) / totPTax * 100).toFixed(3)}%)`);
console.log(`Purchase Gross:   ₹${money(totPGross)} | Sales Gross:   ₹${money(totSGross)} | Net Diff: ₹${money(totSGross - totPGross)} (${((totSGross - totPGross) / totPGross * 100).toFixed(3)}%)`);

// Count by bill-level diff buckets
const negBills = billResults.filter(b => b.taxDiff < -1);
const posBills = billResults.filter(b => b.taxDiff > 1);
const flatBills = billResults.filter(b => Math.abs(b.taxDiff) <= 1);
const majorBills = billResults.filter(b => Math.abs(b.taxDiff) >= 500 || Math.abs(b.taxPct) >= 1);
const bigNegBills = billResults.filter(b => b.taxDiff <= -100);
console.log(`\nBill Taxable Diff Distribution:`);
console.log(`  Flat (±₹1): ${flatBills.length}`);
console.log(`  Positive (>+₹1): ${posBills.length}`);
console.log(`  Negative (<-₹1): ${negBills.length}`);
console.log(`  Major (|diff| >= ₹500 or |%| >= 1%): ${majorBills.length}`);
console.log(`  Loss <= -₹100: ${bigNegBills.length}`);

console.log('\n=== QTY MISMATCHES (BILL LEVEL) ===');
console.log(`Count: ${qtyMismatches.length}`);
for (const q of qtyMismatches) console.log(q);

console.log('\n=== ITEM NAME MISMATCHES / MISSING ON ONE SIDE ===');
console.log(`Count: ${missingItems.length}`);
for (const mi of missingItems) {
  console.log(`  P#${mi.pVch} (${fmtDate(mi.pDate)}) Ref:${mi.ref} <-> ${mi.sVch} [${mi.customer}] | ${mi.item} | P:${mi.pQty} (₹${money(mi.pAmt)}) | S:${mi.sQty} (₹${money(mi.sAmt)})`);
}

console.log('\n=== ALL MAJOR BILL-LEVEL DIFFERENCES (|TaxDiff| >= ₹500 OR |%| >= 1%, sorted by TaxDiff asc) ===');
for (const b of [...majorBills].sort((a, b) => a.taxDiff - b.taxDiff)) {
  console.log(`  P#${b.pVch.padStart(3)} ${fmtDate(b.pDate)} -> ${b.sVch.padEnd(8)} | Ref:${b.ref} | ${b.customer.slice(0,28).padEnd(28)} | P:₹${money(b.pTaxable).padStart(11)} | S:₹${money(b.sTaxable).padStart(11)} | Diff:${b.taxDiff >= 0 ? '+' : ''}₹${money(b.taxDiff).padStart(9)} (${b.taxPct >= 0 ? '+' : ''}${b.taxPct.toFixed(2)}%)`);
}

console.log('\n=== ALL NEGATIVE BILLS (TaxDiff < -₹100, sorted worst first) ===');
for (const b of [...bigNegBills].sort((a, b) => a.taxDiff - b.taxDiff)) {
  console.log(`  P#${b.pVch.padStart(3)} ${fmtDate(b.pDate)} -> ${b.sVch.padEnd(8)} | Ref:${b.ref} | ${b.customer.slice(0,28).padEnd(28)} | P:₹${money(b.pTaxable).padStart(11)} | S:₹${money(b.sTaxable).padStart(11)} | Diff:₹${money(b.taxDiff).padStart(9)} (${b.taxPct.toFixed(2)}%)`);
}

console.log('\n=== ALL LINE-ITEM RATE DIFFERENCES >= ₹2.00/PAIR OR >= 1.5% (sorted by |rateDiff| desc) ===');
const majorLines = lineDiffs.filter(l => Math.abs(l.rateDiff) >= 2 || Math.abs(l.rateDiffPct) >= 1.5);
console.log(`Total matched lines: ${lineDiffs.length} | Lines with |rateDiff| >= ₹2/pair or >= 1.5%: ${majorLines.length}`);
const negMajorLines = majorLines.filter(l => l.rateDiff < 0).sort((a, b) => a.lineAmtDiff - b.lineAmtDiff);
const posMajorLines = majorLines.filter(l => l.rateDiff > 0).sort((a, b) => b.lineAmtDiff - a.lineAmtDiff);

console.log(`\n--- NEGATIVE MAJOR LINE RATE DIFFS (Sales Rate < Purchase Rate): ${negMajorLines.length} lines ---`);
for (const l of negMajorLines) {
  console.log(`  P#${l.pVch.padStart(3)} ${fmtDate(l.pDate)} -> ${l.sVch.padEnd(8)} | ${l.customer.slice(0,22).padEnd(22)} | ${l.item.padEnd(36)} | Qty P:${l.pQty}/S:${l.sQty} | P@₹${l.pRate.toFixed(2)} -> S@₹${l.sRate.toFixed(2)} (Δ${l.rateDiff.toFixed(2)} / ${l.rateDiffPct.toFixed(2)}%) | AmtΔ:₹${money(l.lineAmtDiff)}`);
}

console.log(`\n--- POSITIVE MAJOR LINE RATE DIFFS (Sales Rate > Purchase Rate): ${posMajorLines.length} lines ---`);
for (const l of posMajorLines.slice(0, 60)) {
  console.log(`  P#${l.pVch.padStart(3)} ${fmtDate(l.pDate)} -> ${l.sVch.padEnd(8)} | ${l.customer.slice(0,22).padEnd(22)} | ${l.item.padEnd(36)} | Qty P:${l.pQty}/S:${l.sQty} | P@₹${l.pRate.toFixed(2)} -> S@₹${l.sRate.toFixed(2)} (Δ+${l.rateDiff.toFixed(2)} / +${l.rateDiffPct.toFixed(2)}%) | AmtΔ:+₹${money(l.lineAmtDiff)}`);
}
if (posMajorLines.length > 60) console.log(`  ... and ${posMajorLines.length - 60} more positive lines`);

// Also show negative line qty mismatch check even when rate diff small
console.log('\n=== LINE-LEVEL QTY MISMATCHES (on matched item names) ===');
const lQtyMis = lineDiffs.filter(l => Math.abs(l.pQty - l.sQty) > 0.001);
console.log(`Count: ${lQtyMis.length}`);
for (const l of lQtyMis) {
  console.log(`  P#${l.pVch} ${fmtDate(l.pDate)} -> ${l.sVch} | ${l.customer} | ${l.item} | PQty:${l.pQty} (₹${money(l.pAmt)}) vs SQty:${l.sQty} (₹${money(l.sAmt)})`);
}

// Monthly breakdown of Ajanta Purchase vs Sales taxable diff
console.log('\n=== MONTHLY BREAKDOWN (AJANTA PURCH vs SALES TAXABLE) ===');
const byMonth = new Map();
for (const b of billResults) {
  const ym = b.pDate.slice(0, 6);
  const cur = byMonth.get(ym) || { bills: 0, pTax: 0, sTax: 0, pGross: 0, sGross: 0 };
  cur.bills++;
  cur.pTax += b.pTaxable;
  cur.sTax += b.sTaxable;
  cur.pGross += b.pGross;
  cur.sGross += b.sGross;
  byMonth.set(ym, cur);
}
for (const [ym, m] of [...byMonth.entries()].sort()) {
  const diff = m.sTax - m.pTax;
  console.log(`  ${ym.slice(0,4)}-${ym.slice(4,6)} | ${String(m.bills).padStart(2)} bills | P:₹${money(m.pTax).padStart(12)} | S:₹${money(m.sTax).padStart(12)} | Diff:${diff >= 0 ? '+' : ''}₹${money(diff).padStart(10)} (${(diff / m.pTax * 100).toFixed(2)}%)`);
}

// Customer breakdown
console.log('\n=== CUSTOMER BREAKDOWN (AJANTA PURCH vs SALES TAXABLE) ===');
const byCust = new Map();
for (const b of billResults) {
  const cur = byCust.get(b.customer) || { bills: 0, pTax: 0, sTax: 0 };
  cur.bills++;
  cur.pTax += b.pTaxable;
  cur.sTax += b.sTaxable;
  byCust.set(b.customer, cur);
}
for (const [cust, c] of [...byCust.entries()].sort((a, b) => (a[1].sTax - a[1].pTax) - (b[1].sTax - b[1].pTax))) {
  const diff = c.sTax - c.pTax;
  console.log(`  ${cust.padEnd(42)} | ${String(c.bills).padStart(2)} bills | P:₹${money(c.pTax).padStart(12)} | S:₹${money(c.sTax).padStart(12)} | Diff:${diff >= 0 ? '+' : ''}₹${money(diff).padStart(10)} (${(diff / c.pTax * 100).toFixed(2)}%)`);
}

// Also check ALL top 25 negative line diffs regardless of % threshold (e.g. ₹0.50-₹2/pair on high qty!)
console.log('\n=== TOP 25 NEGATIVE LINE AMOUNT DIFFS (EVEN SMALL ₹/PAIR) ===');
for (const l of [...lineDiffs].filter(x => x.lineAmtDiff < -10).sort((a, b) => a.lineAmtDiff - b.lineAmtDiff).slice(0, 25)) {
  console.log(`  P#${l.pVch.padStart(3)} ${fmtDate(l.pDate)} -> ${l.sVch.padEnd(8)} | ${l.customer.slice(0,22).padEnd(22)} | ${l.item.padEnd(36)} | Qty:${String(l.pQty).padStart(4)} | P@₹${l.pRate.toFixed(2)} -> S@₹${l.sRate.toFixed(2)} (Δ${l.rateDiff.toFixed(2)}) | AmtΔ:₹${money(l.lineAmtDiff)}`);
}
