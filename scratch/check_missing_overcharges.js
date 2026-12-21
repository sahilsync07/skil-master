const fs = require('fs');
const path = require('path');

const t = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_tally_21dec.json'), 'utf8'));

// All (Invoice#, Pairs, MRP) tuples from user's pasted table
// Plus normalized match by (invoice#, qty, mrp, approx landed) or substring key!
const userRows = [
  // August
  ['1900402693', 'PUL 979E/CH+MR', 229.75, 151.83, 30, -247.2],
  ['1900402722', '1CG 40 SKY', 290, 193.59, 24, -296.16],
  ['1900402797', 'PGA 1907E/4', 199.75, 132.01, 30, -215.1],
  ['1900403625', 'CEL 111 MAGENTA', 127, 80.06, 60, -40.8],
  ['1900404091', 'PUG 8482E/9', 309.75, 204.69, 30, -333],
  ['1900404927', 'CEL 111 C.BLUE', 127, 80.06, 60, -40.8],
  ['1900404927', 'CEL 111 S.GREEN', 127, 80.06, 60, -40.8],
  ['1900405158', 'CEL 1023 MAGENTA', 120, 75.65, 60, -39],
  ['1900405158', 'CEL 1023 S.GREEN', 120, 75.65, 60, -39],
  ['1900405893', 'CG 21028/4', 259, 199.38, 36, -1350],
  // September
  ['1900412399', 'L-ORTHO SOFT 01 BROWN', 160, 100.86, 60, -51.6],
  ['1900412399', 'L-ORTHO SOFT 01 WINE', 160, 100.86, 60, -51.6],
  ['1900416622', 'CEL 1023 MAGENTA', 120, 75.65, 60, -39],
  ['1900416634', 'LMB 07 ONION', 165, 104.02, 60, -54],
  ['1900416912', 'CEL 1023 MAGENTA', 120, 75.65, 60, -39],
  // October
  ['1900422215', 'CARINA/2 03/06', 128, 80.69, 120, -82.8],
  ['1900422215', 'CARINA/2 03/07', 128, 80.69, 300, -207],
  ['1900422215', 'CARINA/2 04/07', 128, 80.69, 120, -82.8],
  ['1900422215', 'CARINA/2 05/08', 128, 80.69, 120, -82.8],
  ['1900422215', 'CEL 1023 DP.S.BLUE', 120, 75.65, 180, -117],
  ['1900422215', 'CEL 1023 S.GRN', 120, 75.65, 180, -117],
  ['1900422215', 'CEL 1026 S.GRN', 120, 75.65, 60, -39],
  ['1900422215', 'CEL 103 DP.BLUE', 127, 80.06, 60, -40.8],
  ['1900422215', 'CEL 105 MAGENTA', 127, 80.06, 180, -122.4],
  ['1900422215', 'CEL 108 MAGENTA', 127, 80.06, 120, -81.6],
  ['1900422215', 'CEL 108 ONION', 127, 80.06, 120, -81.6],
  ['1900422215', 'CEL 108 S.GRN', 127, 80.06, 60, -40.8],
  ['1900422215', 'CEL 110 ONION', 127, 80.06, 180, -122.4],
  ['1900422215', 'CEL 110 S.GRN', 127, 80.06, 60, -40.8],
  ['1900422215', 'CEL PLUS 01', 134, 84.47, 60, -43.2],
  ['1900422215', 'FEMINA NP 55', 126, 79.43, 120, -81.6],
  ['1900422215', 'FEMINA NP 60', 126, 79.43, 120, -81.6],
  ['1900422215', 'FEMINA NP 75', 140, 88.26, 60, -45.6],
  ['1900422215', 'FEMINA NP 76', 140, 88.26, 120, -91.2],
  ['1900422215', 'FEMINA NP 86 WINE 03/06', 140, 88.26, 60, -45.6],
  ['1900422215', 'FEMINA NP 86 WINE 05/07', 140, 88.26, 120, -91.2],
  ['1900422215', 'FEMINA NP 77', 140, 88.26, 120, -91.2],
  ['1900424231', 'CEL 1023 MAGENTA', 120, 75.65, 60, -39],
  // November
  ['1900426153', 'CEL 1028', 120, 75.65, 60, -39],
  ['1900426153', 'CPL 88', 133, 83.84, 60, -42.6],
  ['1900426153', 'FEMINA NP 85', 140, 88.26, 60, -45.6],
  ['1900428077', 'CPL 1001 S.GRN', 133, 83.84, 120, -85.2],
  ['1900428077', 'CPL 1001 ONION', 133, 83.84, 120, -85.2],
  ['1900428078', 'CPL 1001 ONION', 133, 83.84, 180, -127.8],
  ['1900428078', 'CPL 1001 S.GRN', 133, 83.84, 180, -127.8],
  ['1900428079', 'CPL 1001 S.GRN', 133, 83.84, 60, -42.6],
  ['1900428079', 'CPL 87', 133, 83.84, 60, -42.6],
  ['1900428079', 'DIVA 108', 122, 76.91, 60, -39.6],
  ['1900428206', 'CPL 77', 133, 83.84, 60, -42.6],
  ['1900428080', 'CPL 1001', 133, 83.84, 60, -42.6],
  ['1900429137', 'PUG 8482', 309.75, 204.69, 90, -999],
];

const parseQty = s => { const m = String(s || '').match(/([\d.,]+)/); return m ? parseFloat(m[1].replace(/,/g, '')) : 0; };
const r2 = n => Math.round(n * 100) / 100;
const fmtDate = iso => `${iso.slice(6,8)}-${iso.slice(4,6)}-${iso.slice(0,4)}`;

const active = t.vouchers.filter(v => v.isCancelled !== 'Yes' && v.isOptional !== 'Yes' && v.isDeleted !== 'Yes');
const ajP = active.filter(v => v.voucherTypeName === 'Purchase' && /ajanta/i.test(v.partyLedgerName))
  .sort((a, b) => a.date.localeCompare(b.date) || (parseInt(a.voucherNumber) - parseInt(b.voucherNumber)));

// Check ALL lines with net margin < 37.45% (or diff < -0.05) AND also check <= 0 just for rounding!
const underMargin = [];
const tinyRounding = [];
const noMrp = [];

// Special known PDF MRP correction (verified from PDF 1900402722)
const mrpOverrides = {
  '1900402722|AJ CG 40 SKY 07/10 MRP319/-': 290
};

for (const p of ajP) {
  const ref = (p.reference || '').trim();
  for (const ie of (p.inventoryEntries || [])) {
    const qty = parseQty(ie.billedQty || ie.actualQty);
    if (!qty) continue;
    const taxRate = Math.abs(ie.amount || 0) / qty;
    const landed = r2(taxRate * 1.05);
    const m = ie.stockItemName.match(/MRP\s*([\d.]+)/i);
    if (!m) {
      noMrp.push({ ref, name: ie.stockItemName });
      continue;
    }
    const mrp = mrpOverrides[`${ref}|${ie.stockItemName}`] || parseFloat(m[1]);
    const exp = r2(mrp * 0.625);
    const diff = r2(exp - landed);
    const marginPct = ((mrp - landed) / mrp) * 100;
    const totDiff = r2(diff * qty);
    if (marginPct < 37.40 || diff <= -0.10) {
      underMargin.push({
        ym: p.date.slice(0, 6),
        pVch: p.voucherNumber,
        date: fmtDate(p.date),
        ref,
        item: ie.stockItemName,
        mrp,
        taxRate: r2(taxRate),
        landed,
        marginPct,
        exp,
        diff,
        qty,
        totDiff
      });
    } else if (diff < -0.01) {
      tinyRounding.push({ ref, item: ie.stockItemName, mrp, landed, exp, diff, qty, marginPct });
    }
  }
}

console.log(`Total Ajanta Purchase bills checked: ${ajP.length}`);
console.log(`Items without MRP in Tally name: ${noMrp.length}`);
if (noMrp.length) console.log(noMrp);
console.log(`Total lines with margin < 37.40% (or diff <= -₹0.10): ${underMargin.length}`);
console.log(`Tiny rounding lines (-₹0.10 < diff < -₹0.01): ${tinyRounding.length} (max diff: ${tinyRounding.length ? Math.min(...tinyRounding.map(x=>x.diff)) : 0})\n`);

// Match userRows against underMargin (check BOTH directions!)
const matchedUM = new Set();
const unmatchedUser = [];
for (const ur of userRows) {
  const [uRef, uKey, uMrp, uLanded, uQty, uTot] = ur;
  const idx = underMargin.findIndex((x, i) => {
    if (matchedUM.has(i)) return false;
    if (x.ref !== uRef) return false;
    if (Math.abs(x.qty - uQty) > 0.01) return false;
    if (Math.abs(x.mrp - uMrp) > 0.01) return false;
    if (Math.abs(x.landed - uLanded) > 0.02) return false;
    // Check approximate keyword tokens
    const tokens = uKey.replace(/0(\d)/g, '$1').split(/\s+/).filter(Boolean);
    const hay = x.item.toUpperCase().replace(/S\.GREEN/g, 'S.GRN').replace(/MEGENTA/g, 'MAGENTA').replace(/0(\d)/g, '$1');
    return tokens.every(tok => {
      const tNorm = tok.toUpperCase().replace(/S\.GREEN/g, 'S.GRN').replace(/MEGENTA/g, 'MAGENTA');
      return hay.includes(tNorm) || hay.includes(tNorm.replace('8482E', '8482'));
    });
  });
  if (idx >= 0) {
    matchedUM.add(idx);
  } else {
    // Try loose match by ref + qty + mrp + landed
    const loose = underMargin.findIndex((x, i) => !matchedUM.has(i) && x.ref === uRef && x.qty === uQty && Math.abs(x.mrp - uMrp) < 0.02 && Math.abs(x.landed - uLanded) < 0.03);
    if (loose >= 0) {
      matchedUM.add(loose);
      console.log(`  [LOOSE MATCH] User "${uKey}" (${uRef}, qty ${uQty}) <-> Tally "${underMargin[loose].item}"`);
    } else {
      unmatchedUser.push(ur);
    }
  }
}

console.log(`\nMatched user rows: ${matchedUM.size} / ${userRows.length}`);
if (unmatchedUser.length) {
  console.log('USER ROWS NOT FOUND IN TALLY:');
  console.log(unmatchedUser);
}

const extraInTally = underMargin.filter((_, i) => !matchedUM.has(i));
console.log(`\n=== APART FROM YOUR LIST — ADDITIONAL OVERCHARGES FOUND: ${extraInTally.length} lines ===`);
const byYm = {};
for (const x of extraInTally) {
  byYm[x.ym] = byYm[x.ym] || [];
  byYm[x.ym].push(x);
}
for (const [ym, rows] of Object.entries(byYm).sort()) {
  const sum = r2(rows.reduce((s, x) => s + x.totDiff, 0));
  console.log(`\n--- ${ym.slice(0,4)}-${ym.slice(4,6)} (${rows.length} lines, Total Diff: ₹${sum.toFixed(2)}) ---`);
  for (const x of rows) {
    console.log(`  ${x.ref} (P#${x.pVch}, ${x.date}) | ${x.item} | MRP:₹${x.mrp} | Landed:₹${x.landed.toFixed(2)} (${x.marginPct.toFixed(2)}%) | Exp@37.5%:₹${x.exp.toFixed(2)} | Diff:₹${x.diff.toFixed(2)} | Pairs:${x.qty} | Total:₹${x.totDiff.toFixed(2)}`);
  }
}
const grandExtra = r2(extraInTally.reduce((s, x) => s + x.totDiff, 0));
console.log(`\nGRAND TOTAL ADDITIONAL DIFF: ₹${grandExtra.toFixed(2)}`);

// Also check ALL rounding-only lines if any have noticeable count or amount
if (tinyRounding.length) {
  const sumTR = r2(tinyRounding.reduce((s, x) => s + x.diff * x.qty, 0));
  console.log(`\nNote: Tiny rounding lines (< ₹0.10/pair): ${tinyRounding.length} lines, combined ₹${sumTR.toFixed(2)}`);
}
// Also double-check user's pasted subtotals
console.log('\n=== CHECK USER SUBTOTALS ===');
const byMonthU = { Aug: 0, Sep: 0, Oct: 0, Nov: 0 };
userRows.forEach((r, i) => {
  const k = i < 10 ? 'Aug' : i < 15 ? 'Sep' : i < 38 ? 'Oct' : 'Nov';
  byMonthU[k] = r2(byMonthU[k] + r[5]);
});
console.log(byMonthU);
// Also check P#1900428206 vs P#1900428080 date & ref!
console.log('\n=== CHECK ANY SALES-SIDE RATE ISSUE (e.g. if SKIL sold BELOW 37.5% on any OTHER line not in Ajanta overcharges) ===');
const salesByRef = new Map();
for (const s of active.filter(v => v.voucherTypeName === 'Sales' && v.voucherNumber !== 'SKIL-071')) {
  const r = (s.reference || '').trim();
  if (r) salesByRef.set(r, (salesByRef.get(r) || []).concat(s));
}
let soldBelow375 = 0;
for (const p of ajP) {
  const ref = (p.reference || '').trim();
  const s = (salesByRef.get(ref) || [])[0];
  if (!s) continue;
  for (const ie of p.inventoryEntries) {
    const si = s.inventoryEntries.find(x => x.stockItemName === ie.stockItemName);
    if (!si) continue;
    const qty = parseQty(ie.billedQty || ie.actualQty);
    const sLanded = r2((Math.abs(si.amount) / qty) * 1.05);
    const m = ie.stockItemName.match(/MRP\s*([\d.]+)/i);
    if (!m) continue;
    const mrp = mrpOverrides[`${ref}|${ie.stockItemName}`] || parseFloat(m[1]);
    const exp = r2(mrp * 0.625);
    if (sLanded - exp < -0.10) {
      soldBelow375++;
      console.log(`  [SOLD > 37.5% DISC] ${ref} -> ${s.voucherNumber} | ${ie.stockItemName} | MRP:${mrp} | SoldInclGST:₹${sLanded.toFixed(2)} (disc ${((1 - sLanded/mrp)*100).toFixed(2)}%)`);
    }
  }
}
console.log(`Total lines sold above 37.5% disc (other than MRP overrides): ${soldBelow375}`);
