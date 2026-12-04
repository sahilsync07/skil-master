const fs = require('fs');
const path = require('path');

const snap = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_snapshot.json'), 'utf8'));
const pdfTexts = JSON.parse(fs.readFileSync(path.join(__dirname, 'recent_purchase_pdfs.json'), 'utf8'));
const rootTxt = fs.readFileSync(path.join(__dirname, 'root_invoices_93_95.txt'), 'utf8');
const ledgerTxt = fs.readFileSync(path.join(__dirname, 'ajanta_ledger_93081_nov25.txt'), 'utf8');

const vouchers = snap.vouchers;
const ledgers = snap.ledgers;
const stockItems = snap.stockItems;
const stockClosing = snap.stockClosing;

function parsePairs(qtyStr) {
  if (!qtyStr) return 0;
  if (typeof qtyStr === 'number') return qtyStr;
  const m = String(qtyStr).match(/(-?\d+(?:\.\d+)?)\s*(?:Pairs|Pair|Pcs)/i);
  if (m) return parseFloat(m[1]);
  const m2 = String(qtyStr).match(/-?\d+(?:\.\d+)?/);
  return m2 ? parseFloat(m2[0]) : 0;
}

function parseBoxes(qtyStr) {
  if (!qtyStr) return 0;
  const m = String(qtyStr).match(/=\s*(-?\d+(?:\.\d+)?)\s*(?:Box|Boxes|CTN)/i);
  return m ? parseFloat(m[1]) : 0;
}

function parseRate(rateStr) {
  if (typeof rateStr === 'number') return rateStr;
  const m = String(rateStr || '').match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

function cleanNum(no) {
  const m = String(no || '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

// 1. Parse PDF invoices (Ajanta / Cubix format)
function parseInvoicePdf(filename, text) {
  const isCubix = /CUBIX FOOTCARE/i.test(text);
  const isAjanta = /AJANTA SHOES/i.test(text);

  let invNo = '';
  let invDate = '';
  let shipTo = '';
  let grandTotal = 0;
  let taxableTotal = 0;
  let totalCartons = 0;
  let totalPairs = 0;
  const items = [];

  if (isAjanta) {
    const invM = text.match(/Inv\.\s*No\.\s*:\s*(\S+)/i);
    if (invM) invNo = invM[1].trim();
    const dtM = text.match(/Inv\.\s*Date\s*:\s*(\d{2}\.\d{2}\.\d{4})/i);
    if (dtM) invDate = dtM[1];
    const shipM = text.match(/Ship-To:\s*\n([^\n]+)/i);
    if (shipM) shipTo = shipM[1].trim();

    // Parse Ajanta line items:
    // Pattern: HSN/SAC: 640220 \n <pack> <carton> <pair> <mrp> <rate> <amount>
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+([\d,]+\.\d{2})$/);
      if (m) {
        // Look back up to 5 lines for article description
        let descLines = [];
        for (let j = Math.max(0, i - 5); j < i; j++) {
          if (/^HSN\/SAC:/i.test(lines[j]) || /^H\d|^S\d|^A\d|^1[A-Z]/i.test(lines[j]) || /SZ-|PK\)|\/B\d|\/J\d|\(\d+\)/i.test(lines[j])) {
            descLines.push(lines[j]);
          }
        }
        items.push({
          desc: descLines.join(' ').replace(/HSN\/SAC:\s*\d+/gi, '').trim(),
          pack: parseInt(m[1], 10),
          cartons: parseInt(m[2], 10),
          pairs: parseInt(m[3], 10),
          mrp: parseFloat(m[4]),
          rate: parseFloat(m[5]),
          amount: parseFloat(m[6].replace(/,/g, ''))
        });
      }
      // Total line in Ajanta PDF: e.g. Total 180 14,682.60 or Grand Total
      const totM = lines[i].match(/^Total\s+(\d+)\s+([\d,]+\.\d{2})/i);
      if (totM) {
        totalPairs = parseInt(totM[1], 10);
        taxableTotal = parseFloat(totM[2].replace(/,/g, ''));
      }
      const ctnM = lines[i].match(/Total\s+Cartons\s*:\s*(\d+)/i);
      if (ctnM) totalCartons = parseInt(ctnM[1], 10);
    }
    // Grand Total: look for Rounded Off / Grand Total / Net Payable / Invoice Value
    const gtM = text.match(/(?:Grand Total|Net\s*Amount|Total Invoice Value[^\d]*|Amount\s*Payable)[^\d\n]*([\d,]+\.\d{2})/i)
      || text.match(/IGST\s*@\s*5\.00%[\s\S]*?\n([\d,]+\.\d{2})\s*\n/);
    // Better: find line with "Total" and "5.00%" or last currency before Rupees
    const igstM = text.match(/IGST\s*@?\s*5(?:\.00)?%\s*\n?\s*([\d,]+\.\d{2})/i);
    // Find "Invoice Value" or "Grand Total" or number after Round Off
    const allMoney = [...text.matchAll(/(?:Grand\s*Total|Total\s*Value|Net\s*Payable|Round\s*Off[^\n]*\n)\s*([\d,]+\.\d{2})/gi)];
    // Let's also check lines near "Rupees"
    const rIdx = lines.findIndex(l => /Rupees|Amount Chargeable/i.test(l));
    for (let k = Math.max(0, lines.length - 25); k < lines.length; k++) {
      const gm = lines[k].match(/^([\d,]+\.00)$/);
      if (gm) {
        const val = parseFloat(gm[1].replace(/,/g, ''));
        if (val > taxableTotal && (!grandTotal || Math.abs(val - taxableTotal * 1.05) < 5)) {
          grandTotal = val;
        }
      }
    }
  } else if (isCubix) {
    const invM = text.match(/2026-27\/\d+/);
    if (invM) invNo = invM[0];
    const dtM = text.match(/\d{2}-[A-Za-z]{3}-\d{2}/);
    if (dtM) invDate = dtM[0];
  }

  return {
    filename,
    supplier: isAjanta ? 'Ajanta' : (isCubix ? 'Cubix' : 'Other'),
    invNo,
    invDate,
    shipTo,
    taxableTotal,
    grandTotal,
    totalCartons: totalCartons || items.reduce((s, x) => s + x.cartons, 0),
    totalPairs: totalPairs || items.reduce((s, x) => s + x.pairs, 0),
    items
  };
}

// Parse root 93/94/95 PDFs
const rootSections = rootTxt.split(/==================== (Invoice for -SKIL LIFESTYLE \(\d+\)\.PDF) ====================/).slice(1);
const allPdfList = [];
for (let i = 0; i < rootSections.length; i += 2) {
  allPdfList.push(parseInvoicePdf(rootSections[i], rootSections[i + 1]));
}
for (const [fn, txt] of Object.entries(pdfTexts)) {
  if (!fn.startsWith('CANCELLED')) {
    allPdfList.push(parseInvoicePdf(fn, txt));
  }
}

const out = [];
function log(s = '') { out.push(s); }

// ============ SECTION A: LEDGER & STOCK MASTER TYPOS ============
log('========================================================================');
log('1. MASTER DATA TYPOS & NAMING RULE AUDIT (LEDGERS & STOCK ITEMS)');
log('========================================================================');

log('\n--- 1A. Ledger Name Checks ---');
ledgers.forEach(l => {
  if (/0/.test(l.name) && /[A-Za-z]0[A-Za-z]/.test(l.name)) {
    log(`⚠️ LEDGER TYPO (Zero '0' instead of 'O'): "${l.name}" (Parent: ${l.parent})`);
  }
  if (/\s{2,}/.test(l.name)) {
    log(`⚠️ LEDGER TYPO (Double space): "${l.name}"`);
  }
  if (l.parent === 'Sundry Debtors') {
    if (!l.gstin) log(`⚠️ DEBTOR MISSING GSTIN: "${l.name}" (State: ${l.state})`);
    else {
      const stateCode = l.gstin.slice(0, 2);
      if (stateCode === '37' && !/andhra/i.test(l.state)) {
        log(`⚠️ DEBTOR STATE/GSTIN MISMATCH: "${l.name}" GSTIN=${l.gstin} (AP=37) vs State="${l.state}"`);
      }
      if (stateCode === '21' && !/odisha|orissa/i.test(l.state)) {
        log(`⚠️ DEBTOR STATE/GSTIN MISMATCH: "${l.name}" GSTIN=${l.gstin} (OD=21) vs State="${l.state}"`);
      }
    }
  }
});

log('\n--- 1B. Stock Item Naming Rules (Rule 4.5) ---');
const stockRuleViolations = [];
stockItems.forEach(si => {
  const n = si.name;
  const issues = [];
  if (!/^(AJ|XP|CUBIX|CB)\s+/i.test(n)) {
    issues.push('Missing standard prefix (AJ / XP / CUBIX)');
  } else if (/^(aj|xp)\s/.test(n)) {
    issues.push('Lowercase prefix');
  }
  if (!/MRP\d+(?:\.\d+)?\/-$/i.test(n)) {
    issues.push('Invalid MRP suffix (expected MRP<Price>/- at end)');
  } else if (!/MRP\d+(?:\.\d+)?\/-$/.test(n)) {
    issues.push('Lowercase mrp in suffix');
  }
  if (/\s{2,}/.test(n)) issues.push('Double space in name');
  if (issues.length > 0) {
    stockRuleViolations.push({ name: n, stockGroup: si.stockGroup, issues });
  }
});
log(`Total Stock Items: ${stockItems.length} | Rule 4.5 Violations: ${stockRuleViolations.length}`);
stockRuleViolations.forEach(v => log(`  - "${v.name}" [${v.stockGroup}] -> ${v.issues.join('; ')}`));

// Check near-duplicate stock items
const normMap = new Map();
stockItems.forEach(si => {
  const key = si.name.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!normMap.has(key)) normMap.set(key, []);
  normMap.get(key).push(si.name);
});
for (const [k, list] of normMap.entries()) {
  if (list.length > 1) {
    log(`⚠️ NEAR-DUPLICATE STOCK ITEMS: ${list.join('  <==>  ')}`);
  }
}

// ============ SECTION B: ALL VOUCHERS AUDIT (ESPECIALLY #77 - #106) ============
log('\n========================================================================');
log('2. GST LEDGER, ARITHMETIC & ENTRY MISTAKE AUDIT (ALL 288 VOUCHERS)');
log('========================================================================');

const ledgerByName = new Map(ledgers.map(l => [l.name.toLowerCase(), l]));
const purchases = vouchers.filter(v => v.voucherType === 'Purchase').sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
const sales = vouchers.filter(v => v.voucherType === 'Sales').sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
const debitNotes = vouchers.filter(v => v.voucherType === 'Debit Note').sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
const creditNotes = vouchers.filter(v => v.voucherType === 'Credit Note').sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));

log(`Purchases: ${purchases.length} | Sales: ${sales.length} | Debit Notes: ${debitNotes.length} | Credit Notes: ${creditNotes.length}`);

// Check every Purchase voucher
log('\n--- 2A. Purchase Voucher Audit (GST, Math, Item Sums, Ref) ---');
purchases.forEach(p => {
  const issues = [];
  const pLedger = ledgerByName.get((p.partyName || '').toLowerCase());
  const pState = pLedger?.state || '';
  const invSum = round2((p.inventoryEntries || []).reduce((s, it) => s + Math.abs(it.amount || 0), 0));
  let purchaseTaxable = 0, inputIgst = 0, inputCgst = 0, inputSgst = 0, outputGst = 0, roundOff = 0, otherLedgers = [];

  (p.ledgerEntries || []).forEach(le => {
    const ln = le.ledgerName || '';
    const amt = Number(le.amount || 0);
    if (ln.toLowerCase() === (p.partyName || '').toLowerCase()) return;
    if (/purchase/i.test(ln)) purchaseTaxable += Math.abs(amt);
    else if (/^Input IGST$/i.test(ln)) inputIgst += Math.abs(amt);
    else if (/^Input CGST$/i.test(ln)) inputCgst += Math.abs(amt);
    else if (/^Input SGST$/i.test(ln)) inputSgst += Math.abs(amt);
    else if (/Output/i.test(ln)) { outputGst += Math.abs(amt); issues.push(`WRONG TAX LEDGER: "${ln}" (${Math.abs(amt)})`); }
    else if (/Round Off/i.test(ln)) roundOff += amt; // negative = debit (added to purchase), positive = credit
    else otherLedgers.push(`${ln}:${amt}`);
  });

  if (otherLedgers.length) issues.push(`Other ledgers: ${otherLedgers.join(', ')}`);
  if (Math.abs(invSum - purchaseTaxable) > 0.5) {
    issues.push(`Inventory sum (${invSum}) != GST Purchase ledger (${round2(purchaseTaxable)})`);
  }
  const totalGst = round2(inputIgst + inputCgst + inputSgst);
  const expectedGst = round2(purchaseTaxable * 0.05);
  if (Math.abs(totalGst - expectedGst) > 1.5) {
    issues.push(`GST (${totalGst}) != 5% of taxable (${expectedGst})`);
  }
  // All 3 suppliers (Ajanta=WB, Cubix=KL, Xpania=WB/GJ) are Interstate -> should be Input IGST
  if (inputCgst > 0 || inputSgst > 0) {
    issues.push(`CGST/SGST (${inputCgst}/${inputSgst}) used on interstate supplier "${p.partyName}" (State: ${pState})`);
  }
  if (!p.reference) issues.push('Missing Reference No.');

  // Check item qty * rate == amount and rate/discount consistency
  (p.inventoryEntries || []).forEach((ie, idx) => {
    const qty = parsePairs(ie.billedQty || ie.actualQty);
    const rate = parseRate(ie.rate);
    const amt = Math.abs(ie.amount || 0);
    const disc = Number(ie.discount || 0);
    const calc = round2(qty * rate * (1 - disc / 100));
    if (Math.abs(calc - amt) > 1.0) {
      issues.push(`Line ${idx + 1} (${ie.stockItemName}): ${qty} * ${rate} * (1-${disc}%) = ${calc} != ${amt}`);
    }
    if (!ie.billedQty) issues.push(`Line ${idx + 1} (${ie.stockItemName}): Missing billedQty`);
  });

  if (issues.length > 0) {
    log(`❌ Pur #${p.voucherNumber} (${p.date}, Ref: ${p.reference}, ${p.partyName}, ₹${p.amount}):`);
    issues.forEach(is => log(`   - ${is}`));
  }
});

// Check every Sales voucher
log('\n--- 2B. Sales Voucher Audit (GST, State Tax Type, Math, Item Sums, Narration) ---');
sales.forEach(s => {
  const issues = [];
  const cLedger = ledgerByName.get((s.partyName || '').toLowerCase());
  const cState = cLedger?.state || '';
  const cGstin = cLedger?.gstin || '';
  const isAP = cGstin.startsWith('37') || /andhra/i.test(cState);
  const isOD = cGstin.startsWith('21') || /odisha|orissa/i.test(cState);

  const invSum = round2((s.inventoryEntries || []).reduce((sum, it) => sum + Math.abs(it.amount || 0), 0));
  let salesTaxable = 0, outIgst = 0, outCgst = 0, outSgst = 0, inputGst = 0, roundOff = 0, otherLedgers = [];

  (s.ledgerEntries || []).forEach(le => {
    const ln = le.ledgerName || '';
    const amt = Number(le.amount || 0);
    if (ln.toLowerCase() === (s.partyName || '').toLowerCase()) return;
    if (/sales/i.test(ln)) salesTaxable += Math.abs(amt);
    else if (/^Output IGST$/i.test(ln)) outIgst += Math.abs(amt);
    else if (/^Output CGST$/i.test(ln)) outCgst += Math.abs(amt);
    else if (/^Output SGST$/i.test(ln)) outSgst += Math.abs(amt);
    else if (/Input/i.test(ln)) { inputGst += Math.abs(amt); issues.push(`WRONG TAX LEDGER: "${ln}" (${Math.abs(amt)})`); }
    else if (/Round Off/i.test(ln)) roundOff += amt;
    else otherLedgers.push(`${ln}:${amt}`);
  });

  if (otherLedgers.length) issues.push(`Other ledgers: ${otherLedgers.join(', ')}`);
  if (Math.abs(invSum - salesTaxable) > 0.5) {
    issues.push(`Inventory sum (${invSum}) != GST Sales ledger (${round2(salesTaxable)})`);
  }
  const totalGst = round2(outIgst + outCgst + outSgst + inputGst);
  const expectedGst = round2(salesTaxable * 0.05);
  if (Math.abs(totalGst - expectedGst) > 1.5) {
    issues.push(`GST (${totalGst}) != 5% of taxable (${expectedGst})`);
  }
  if (isAP) {
    // SKIL is in AP (37). AP customer MUST be CGST + SGST!
    if (outIgst > 0) issues.push(`IGST (${outIgst}) charged to AP customer "${s.partyName}" (GSTIN: ${cGstin}) — should be CGST+SGST`);
    if (Math.abs(outCgst - outSgst) > 0.05 && outCgst > 0) issues.push(`CGST (${outCgst}) != SGST (${outSgst})`);
  } else if (isOD) {
    if (outCgst > 0 || outSgst > 0) issues.push(`CGST/SGST (${outCgst}/${outSgst}) charged to Odisha customer "${s.partyName}" (GSTIN: ${cGstin}) — should be IGST`);
  }
  if (!s.reference) issues.push('Missing Reference No.');

  // Check cartons in narration vs inventory boxes
  let totalBoxes = 0;
  (s.inventoryEntries || []).forEach((ie, idx) => {
    totalBoxes += parseBoxes(ie.billedQty || ie.actualQty);
    const qty = parsePairs(ie.billedQty || ie.actualQty);
    const rate = parseRate(ie.rate);
    const amt = Math.abs(ie.amount || 0);
    const disc = Number(ie.discount || 0);
    const calc = round2(qty * rate * (1 - disc / 100));
    if (Math.abs(calc - amt) > 1.0) {
      issues.push(`Line ${idx + 1} (${ie.stockItemName}): ${qty} * ${rate} * (1-${disc}%) = ${calc} != ${amt}`);
    }
  });
  const narM = (s.narration || '').match(/(\d+)\s*CTN/i);
  if (narM && totalBoxes > 0 && parseInt(narM[1], 10) !== totalBoxes) {
    issues.push(`Narration CTN (${narM[1]}) != Inventory Boxes (${totalBoxes})`);
  }

  if (issues.length > 0) {
    log(`❌ Sales ${s.voucherNumber} (${s.date}, Ref: ${s.reference}, ${s.partyName}, ₹${s.amount}):`);
    issues.forEach(is => log(`   - ${is}`));
  }
});

// ============ SECTION C: PURCHASE <-> SALES 1-TO-1 MATCHING (BY REF & BY NUMBER) ============
log('\n========================================================================');
log('3. PURCHASE vs SALES 1-TO-1 MATCHING & UNBILLED / MISMATCHED ITEMS');
log('========================================================================');

const salesByRef = new Map();
sales.forEach(s => {
  const r = (s.reference || '').trim();
  if (!salesByRef.has(r)) salesByRef.set(r, []);
  salesByRef.get(r).push(s);
});

const matchedSalesIds = new Set();
purchases.forEach(p => {
  const r = (p.reference || '').trim();
  const matches = salesByRef.get(r) || [];
  if (matches.length === 0) {
    log(`⚠️ PURCHASE WITHOUT SALES: Pur #${p.voucherNumber} (${p.date}, Ref: ${r}, ${p.partyName}, ₹${p.amount})`);
  } else {
    matches.forEach(s => matchedSalesIds.add(s.id));
    if (matches.length > 1) {
      log(`⚠️ DUPLICATE SALES FOR SAME REF ${r}: ${matches.map(m => m.voucherNumber).join(', ')}`);
    }
    const s = matches[0];
    // Compare voucher numbers (e.g. Pur #88 vs SKIL-088)
    const pNo = cleanNum(p.voucherNumber);
    const sNo = cleanNum(s.voucherNumber);
    if (pNo !== sNo) {
      log(`ℹ️ VCH NUMBER SHIFT: Pur #${p.voucherNumber} (${r}) <-> Sales ${s.voucherNumber} (${s.date}, ${s.partyName})`);
    }
    // Compare items & quantities
    const pItems = new Map();
    (p.inventoryEntries || []).forEach(ie => {
      const k = ie.stockItemName.trim();
      pItems.set(k, (pItems.get(k) || 0) + parsePairs(ie.billedQty || ie.actualQty));
    });
    const sItems = new Map();
    (s.inventoryEntries || []).forEach(ie => {
      const k = ie.stockItemName.trim();
      sItems.set(k, (sItems.get(k) || 0) + parsePairs(ie.billedQty || ie.actualQty));
    });
    const allKeys = new Set([...pItems.keys(), ...sItems.keys()]);
    const diffs = [];
    for (const k of allKeys) {
      const pq = pItems.get(k) || 0;
      const sq = sItems.get(k) || 0;
      if (Math.abs(pq - sq) > 0.01) diffs.push(`${k}: Pur=${pq} vs Sal=${sq}`);
    }
    if (diffs.length > 0) {
      log(`❌ ITEM/QTY MISMATCH Pur #${p.voucherNumber} <-> ${s.voucherNumber} (Ref ${r}):`);
      diffs.forEach(d => log(`   - ${d}`));
    }
  }
});

sales.forEach(s => {
  if (!matchedSalesIds.has(s.id)) {
    log(`⚠️ SALES WITHOUT PURCHASE: ${s.voucherNumber} (${s.date}, Ref: ${s.reference}, ${s.partyName}, ₹${s.amount})`);
  }
});

// Check live Tally stock closing balances
const nonZeroClosing = stockClosing.filter(sc => (sc.closingBalance || '').trim() !== '' || Math.abs(sc.closingValue) > 0.01);
log(`\n--- Live Tally Non-Zero Stock Closing Balances: ${nonZeroClosing.length} ---`);
nonZeroClosing.forEach(sc => {
  log(`  • "${sc.name}" | Closing: ${sc.closingBalance} | Value: ₹${sc.closingValue} | In: ${sc.inwardQty} | Out: ${sc.outwardQty}`);
});

// ============ SECTION D: DISCOUNTING & PRICING AUDIT (ALL PURCHASES & SALES) ============
log('\n========================================================================');
log('4. DISCOUNTING & PRICING RULES AUDIT (INWARD & OUTWARD)');
log('========================================================================');

log('\n--- 4A. Ajanta Inward Purchase Discount Audit (37.50% Landed Rule) ---');
let totalUnderMarginBasic = 0;
let totalUnderMarginInclGst = 0;
const underMarginList = [];

purchases.forEach(p => {
  if (!/ajanta/i.test(p.partyName)) return;
  (p.inventoryEntries || []).forEach(ie => {
    const name = ie.stockItemName || '';
    const mrpM = name.match(/MRP\s*(\d+(?:\.\d+)?)/i);
    if (!mrpM) return;
    const mrp = parseFloat(mrpM[1]);
    const rate = parseRate(ie.rate);
    const pairs = parsePairs(ie.billedQty || ie.actualQty);
    const landed = rate * 1.05;
    const landedDiscPct = (1 - landed / mrp) * 100;
    const expectedBasic = mrp * 0.5952; // 40.48% gap => 37.504% landed
    const expectedLanded = mrp * 0.625;

    // Flag if landed discount < 37.40% (i.e., overcharged relative to 37.5% landed)
    if (landedDiscPct < 37.40) {
      const diffBasicPerPair = rate - (expectedLanded / 1.05);
      const diffInclPerPair = landed - expectedLanded;
      const totalBasic = round2(diffBasicPerPair * pairs);
      const totalIncl = round2(diffInclPerPair * pairs);
      totalUnderMarginBasic += totalBasic;
      totalUnderMarginInclGst += totalIncl;
      underMarginList.push({
        vch: p.voucherNumber, date: p.date, ref: p.reference, name, mrp, rate, landed: round2(landed),
        discPct: round2(landedDiscPct), pairs, totalBasic, totalIncl
      });
    }
  });
});

log(`Under-Margin Ajanta Lines Found: ${underMarginList.length} | Total Basic Overcharge: ₹${round2(totalUnderMarginBasic)} | Incl 5% GST: ₹${round2(totalUnderMarginInclGst)}`);
// Print recent (>= #60) or all
log('Recent Under-Margin Lines (Pur #50 to #106):');
underMarginList.filter(x => cleanNum(x.vch) >= 50).forEach(x => {
  log(`  Pur #${x.vch} (${x.date}, ${x.ref}) | ${x.name} | MRP ${x.mrp} | Rate ${x.rate} (Landed ${x.landed}, Disc ${x.discPct}%) | ${x.pairs} prs | Overcharge ₹${x.totalIncl} incl. GST`);
});

log('\n--- 4B. Ajanta Outward Sales Discount Audit (Rate = MRP/1.05, Discount = 37.50%) ---');
sales.forEach(s => {
  // Check if corresponding purchase is Ajanta
  const p = purchases.find(px => (px.reference || '').trim() === (s.reference || '').trim());
  const isAjanta = p ? /ajanta/i.test(p.partyName) : (s.inventoryEntries || []).every(ie => /^AJ\s/i.test(ie.stockItemName));
  if (!isAjanta) return;

  (s.inventoryEntries || []).forEach(ie => {
    const name = ie.stockItemName || '';
    const mrpM = name.match(/MRP\s*(\d+(?:\.\d+)?)/i);
    if (!mrpM) {
      log(`⚠️ Sales ${s.voucherNumber}: Cannot extract MRP from "${name}"`);
      return;
    }
    const mrp = parseFloat(mrpM[1]);
    const rate = parseRate(ie.rate);
    const disc = Number(ie.discount || 0);
    const expectedRate = mrp / 1.05;
    if (Math.abs(disc - 37.5) > 0.01) {
      log(`❌ Sales ${s.voucherNumber} (${s.date}, ${s.partyName}): "${name}" Discount = ${disc}% (expected 37.50%)`);
    }
    if (Math.abs(rate - expectedRate) > 0.15) {
      log(`❌ Sales ${s.voucherNumber} (${s.date}, ${s.partyName}): "${name}" Rate = ${rate} (expected MRP/1.05 = ${round2(expectedRate)})`);
    }
  });
});

log('\n--- 4C. Cubix & Xpania Inward vs Outward Discount Audit ---');
sales.forEach(s => {
  const p = purchases.find(px => (px.reference || '').trim() === (s.reference || '').trim());
  const isAjanta = p ? /ajanta/i.test(p.partyName) : (s.inventoryEntries || []).some(ie => /^AJ\s/i.test(ie.stockItemName));
  if (isAjanta) return;

  log(`Non-Ajanta Sale ${s.voucherNumber} (${s.date}, Ref: ${s.reference}, Party: ${s.partyName}, Supplier: ${p ? p.partyName : 'Unknown'}):`);
  (s.inventoryEntries || []).forEach(ie => {
    const name = ie.stockItemName || '';
    const mrpM = name.match(/MRP\s*(\d+(?:\.\d+)?)/i);
    const mrp = mrpM ? parseFloat(mrpM[1]) : 0;
    const rate = parseRate(ie.rate);
    const disc = Number(ie.discount || 0);
    const effRate = rate * (1 - disc / 100);
    const landedOut = effRate * 1.05;
    const outDiscPct = mrp ? round2((1 - landedOut / mrp) * 100) : 0;

    // Find purchase line
    const pLine = p ? (p.inventoryEntries || []).find(pie => pie.stockItemName.trim() === name.trim()) : null;
    const inRate = pLine ? parseRate(pLine.rate) * (1 - Number(pLine.discount || 0) / 100) : 0;
    const inDiscPct = (mrp && inRate) ? round2((1 - (inRate * 1.05) / mrp) * 100) : 0;
    const markupPct = inRate ? round2(((effRate - inRate) / inRate) * 100) : 0;

    log(`  • ${name} | MRP ${mrp} | InRate ${round2(inRate)} (${inDiscPct}% landed disc) | OutRate ${round2(effRate)} (disc ${disc}%, Landed ${round2(landedOut)}, ${outDiscPct}% off MRP) | Markup +${markupPct}%`);
  });
});

// ============ SECTION E: CREDIT NOTES (5% CD) & DEBIT NOTES AUDIT ============
log('\n========================================================================');
log('5. CREDIT NOTES (5% CD ON TAXABLE) & DEBIT NOTES AUDIT');
log('========================================================================');

creditNotes.forEach(cn => {
  const gstLedgers = (cn.ledgerEntries || []).filter(le => /GST/i.test(le.ledgerName) && !/GST Sales/i.test(le.ledgerName));
  const hasSales = (cn.ledgerEntries || []).some(le => /GST Sales/i.test(le.ledgerName));
  log(`CN #${cn.voucherNumber} (${cn.date}) | ${cn.partyName} | ₹${cn.amount} | Ledgers: ${(cn.ledgerEntries || []).map(l => `${l.ledgerName}:${l.amount}`).join(', ')} | Nar: ${cn.narration}`);
  if (gstLedgers.length > 0 && !hasSales) {
    log(`  ⚠️ WARNING: GST ledger used on Commercial CN!`);
  }
});

log('\nDebit Notes:');
debitNotes.forEach(dn => {
  log(`DN #${dn.voucherNumber} (${dn.date}) | Ref: ${dn.reference} | ${dn.partyName} | ₹${dn.amount} | Ledgers: ${(dn.ledgerEntries || []).map(l => `${l.ledgerName}:${l.amount}`).join(', ')} | Nar: ${dn.narration}`);
});

// ============ SECTION F: PDF VS TALLY PURCHASE RECONCILIATION (RECENT #70-#106) ============
log('\n========================================================================');
log('6. RECENT PHYSICAL PDFs (#70-#106) vs TALLY PURCHASE VOUCHERS');
log('========================================================================');

const purByRef = new Map();
purchases.forEach(p => purByRef.set((p.reference || '').trim(), p));

allPdfList.sort((a, b) => a.filename.localeCompare(b.filename)).forEach(pdf => {
  if (!pdf.invNo) {
    log(`ℹ️ Skipped/Unparsed PDF: ${pdf.filename}`);
    return;
  }
  const pv = purByRef.get(pdf.invNo);
  if (!pv) {
    log(`❌ PDF NOT IN TALLY: ${pdf.filename} | Inv ${pdf.invNo} (${pdf.invDate}) | ShipTo: ${pdf.shipTo} | Taxable: ${pdf.taxableTotal} | Grand: ${pdf.grandTotal}`);
    return;
  }
  const pvInvSum = round2((pv.inventoryEntries || []).reduce((s, x) => s + Math.abs(x.amount || 0), 0));
  const pvPairs = (pv.inventoryEntries || []).reduce((s, x) => s + parsePairs(x.billedQty || x.actualQty), 0);
  const pvBoxes = (pv.inventoryEntries || []).reduce((s, x) => s + parseBoxes(x.billedQty || x.actualQty), 0);

  const diffs = [];
  if (pdf.taxableTotal && Math.abs(pdf.taxableTotal - pvInvSum) > 0.5) {
    diffs.push(`Taxable PDF=${pdf.taxableTotal} vs Tally=${pvInvSum}`);
  }
  if (pdf.grandTotal && Math.abs(pdf.grandTotal - pv.amount) > 1.0) {
    diffs.push(`GrandTotal PDF=${pdf.grandTotal} vs Tally=${pv.amount}`);
  }
  if (pdf.totalPairs && pdf.totalPairs !== pvPairs) {
    diffs.push(`Pairs PDF=${pdf.totalPairs} vs Tally=${pvPairs}`);
  }
  if (pdf.totalCartons && pdf.totalCartons !== pvBoxes) {
    diffs.push(`Cartons PDF=${pdf.totalCartons} vs Tally=${pvBoxes}`);
  }

  // Line-by-line MRP and Rate check against PDF
  if (pdf.items.length > 0) {
    const pvLines = pv.inventoryEntries || [];
    if (pdf.items.length !== pvLines.length) {
      diffs.push(`Line count PDF=${pdf.items.length} vs Tally=${pvLines.length}`);
    } else {
      // Match by pairs & rate & mrp
      for (let i = 0; i < pdf.items.length; i++) {
        const pi = pdf.items[i];
        // Find matching tally line by rate+pairs or index
        const ti = pvLines.find(x => Math.abs(parseRate(x.rate) - pi.rate) < 0.05 && parsePairs(x.billedQty) === pi.pairs) || pvLines[i];
        const tMrpM = (ti.stockItemName || '').match(/MRP\s*(\d+(?:\.\d+)?)/i);
        const tMrp = tMrpM ? parseFloat(tMrpM[1]) : 0;
        const tRate = parseRate(ti.rate);
        const tPairs = parsePairs(ti.billedQty);
        if (tMrp && Math.abs(tMrp - pi.mrp) > 0.01) {
          diffs.push(`MRP MISMATCH in "${ti.stockItemName}": PDF MRP=${pi.mrp} vs Tally Name MRP=${tMrp} (PDF desc: ${pi.desc})`);
        }
        if (Math.abs(tRate - pi.rate) > 0.05) {
          diffs.push(`Rate mismatch in "${ti.stockItemName}": PDF=${pi.rate} vs Tally=${tRate}`);
        }
        if (tPairs !== pi.pairs) {
          diffs.push(`Pairs mismatch in "${ti.stockItemName}": PDF=${pi.pairs} vs Tally=${tPairs}`);
        }
      }
    }
  }

  if (diffs.length > 0) {
    log(`⚠️ PDF vs TALLY DISCREPANCY: ${pdf.filename} <-> Pur #${pv.voucherNumber} (${pv.date}):`);
    diffs.forEach(d => log(`   - ${d}`));
  } else {
    log(`✅ OK: ${pdf.filename} <-> Pur #${pv.voucherNumber} (${pv.date}, ₹${pv.amount}, ${pvPairs} prs, ${pvBoxes} ctn)`);
  }
});

fs.writeFileSync(path.join(__dirname, 'audit_output.txt'), out.join('\n'));
console.log('Audit complete. Lines written:', out.length);
