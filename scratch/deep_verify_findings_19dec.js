const fs = require('fs');
const path = require('path');

const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_tally_audit_19dec.json'), 'utf8'));
const getText = v => (v === null || v === undefined) ? '' : (typeof v === 'object' ? (v['#text'] !== undefined ? String(v['#text']).trim() : '') : String(v).trim());
const getNum = v => { const n = parseFloat(getText(v).replace(/,/g, '')); return isNaN(n) ? 0 : n; };
const arr = v => !v ? [] : (Array.isArray(v) ? v : [v]);
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtD = d => (d && d.length === 8) ? `${d.slice(6,8)}-${d.slice(4,6)}-${d.slice(0,4)}` : d;

const vouchers = data.vouchers;

console.log('=== 1. OUTPUT CGST vs OUTPUT SGST DEBIT ENTRIES (THE ₹12,136.00 MISMATCH!) ===');
for (const v of vouchers) {
  const les = arr(v['ALLLEDGERENTRIES.LIST']);
  const oc = les.filter(l => /output cgst/i.test(getText(l.LEDGERNAME)));
  const os = les.filter(l => /output sgst/i.test(getText(l.LEDGERNAME)));
  const ocAmt = r2(oc.reduce((s, l) => s + getNum(l.AMOUNT), 0));
  const osAmt = r2(os.reduce((s, l) => s + getNum(l.AMOUNT), 0));
  if (Math.abs(ocAmt - osAmt) > 0.005) {
    console.log(`!! ${fmtD(getText(v.DATE))} | ${getText(v.VOUCHERTYPENAME)} #${getText(v.VOUCHERNUMBER)} | ${getText(v.PARTYLEDGERNAME)} | Ref:${getText(v.REFERENCE)}`);
    console.log(`   Narration: "${getText(v.NARRATION)}"`);
    for (const l of les) console.log(`   LE: ${getText(l.LEDGERNAME)} = ${getNum(l.AMOUNT)}`);
  }
}

console.log('\n=== 2. CHECK ALL 17 DEBIT NOTES & 17 CREDIT NOTES (TAX LEDGERS & INPUT/OUTPUT) ===');
for (const v of vouchers.filter(x => ['Debit Note', 'Credit Note'].includes(getText(x.VOUCHERTYPENAME))).sort((a,b) => getText(a.DATE).localeCompare(getText(b.DATE)))) {
  const les = arr(v['ALLLEDGERENTRIES.LIST']);
  const taxLes = les.filter(l => /gst|tax/i.test(getText(l.LEDGERNAME)) && !/purchase|sales/i.test(getText(l.LEDGERNAME)));
  if (taxLes.some(l => /output/i.test(getText(l.LEDGERNAME))) || getText(v.VOUCHERTYPENAME) === 'Debit Note') {
    console.log(`${fmtD(getText(v.DATE))} | ${getText(v.VOUCHERTYPENAME).padEnd(11)} #${getText(v.VOUCHERNUMBER).padEnd(3)} | ${getText(v.PARTYLEDGERNAME).slice(0,25).padEnd(25)} | ${les.map(l => `${getText(l.LEDGERNAME)}=${getNum(l.AMOUNT)}`).join(' | ')}`);
  }
}

console.log('\n=== 3. CHECK RAW STOCKITEM GSTDETAILS (VERIFY 0% FALSE POSITIVE vs REAL ISSUE) ===');
const sampleNames = ['AJ CUSHION 024 BLUE 04/05 MRP137/-', 'AJ PUG 8500/73 06/10 MRP309/-', 'AJ CG 21020/73 06/09 MRP300/-', 'AJ CG 50 MOSS GREEN 06/10 MRP290/-'];
for (const n of sampleNames) {
  const si = data.stockItems.find(s => getText(s['@_NAME'] || s.NAME) === n);
  if (si) {
    console.log(`ITEM: ${n} | Parent: ${getText(si.PARENT)} | BaseUnits: ${getText(si.BASEUNITS)} | AddUnits: ${getText(si.ADDITIONALUNITS)} | GSTApp: ${getText(si.GSTAPPLICABLE)} | Type: ${getText(si.GSTTYPEOFSUPPLY)}`);
    console.log('  HSNDETAILS:', JSON.stringify(si['HSNDETAILS.LIST']));
    console.log('  GSTDETAILS:', JSON.stringify(si['GSTDETAILS.LIST']));
  }
}
// Also find items whose GSTDETAILS actually specify "Specify Details Here" with rate != 5%
const explicitBadGst = [];
const explicitBadHsnSrc = [];
for (const si of data.stockItems) {
  const name = getText(si['@_NAME'] || si.NAME);
  const gl = arr(si['GSTDETAILS.LIST']);
  const latestG = [...gl].sort((a,b) => getText(b.APPLICABLEFROM).localeCompare(getText(a.APPLICABLEFROM)))[0];
  if (latestG && getText(latestG.SRCOFGSTDETAILS) && !getText(latestG.SRCOFGSTDETAILS).toLowerCase().includes('company/stock group')) {
    const sw = arr(latestG['STATEWISEDETAILS.LIST']);
    const igst = sw.flatMap(s => arr(s['RATEDETAILS.LIST'])).find(r => getText(r.GSTRATEDUTYHEAD).includes('IGST'));
    const rate = igst ? getNum(igst.GSTRATE) : null;
    if (rate !== 5) explicitBadGst.push({ name, src: getText(latestG.SRCOFGSTDETAILS), taxability: getText(latestG.TAXABILITY), rate });
  }
  const hl = arr(si['HSNDETAILS.LIST']);
  const latestH = [...hl].sort((a,b) => getText(b.APPLICABLEFROM).localeCompare(getText(a.APPLICABLEFROM)))[0];
  if (latestH && getText(latestH.SRCOFHSNDETAILS).toLowerCase().includes('company/stock group')) {
    explicitBadHsnSrc.push({ name, parent: getText(si.PARENT), hsn: getText(latestH.HSNCODE), src: getText(latestH.SRCOFHSNDETAILS), closeBal: getText(si.CLOSINGBALANCE) });
  }
}
console.log(`Items with explicit non-inherited GST != 5%: ${explicitBadGst.length}`);
explicitBadGst.forEach(x => console.log('  !!', x));
console.log(`Items inheriting HSN from StockGroup ("As per Company/Stock Group"): ${explicitBadHsnSrc.length}`);
explicitBadHsnSrc.slice(0, 40).forEach(x => console.log(`  ** ${x.name} | Grp:${x.parent} | Close:${x.closeBal}`));

console.log('\n=== 4. CHECK AJANTA ₹0.50 DIFF (Tally 16-12-2026 = 25,59,136.03 vs Stmt 24,78,357.53 + 80,779 = 25,59,136.53) ===');
// List all Ajanta RoundOff vouchers & compare 01-10 to 16-12 against Ajanta Statement exact amounts!
const ajVchs = vouchers.filter(v => getText(v.PARTYLEDGERNAME).toUpperCase().includes('AJANTA') || arr(v['ALLLEDGERENTRIES.LIST']).some(l => getText(l.LEDGERNAME).toUpperCase().includes('AJANTA')))
  .sort((a,b) => getText(a.DATE).localeCompare(getText(b.DATE)));
const ajLed = data.ledgers.find(l => getText(l['@_NAME'] || l.NAME).toUpperCase().includes('AJANTA'));
let run = getNum(ajLed.OPENINGBALANCE);
let bal30Sep = 0;
for (const v of ajVchs) {
  const amt = arr(v['ALLLEDGERENTRIES.LIST']).filter(l => getText(l.LEDGERNAME).toUpperCase().includes('AJANTA')).reduce((s, l) => s + getNum(l.AMOUNT), 0);
  run = r2(run + amt);
  if (getText(v.DATE) <= '20260930') bal30Sep = run;
}
console.log(`Tally Ajanta closing as of 30-09-2026: ${bal30Sep.toFixed(2)} Cr (Ajanta Statement 01-10-2026 Opening: 89,727.07 Cr -> DIFF: ${r2(bal30Sep - 89727.07)})`);

const stmtTxt = fs.readFileSync(path.join(__dirname, 'ajanta_stmt_dec16.txt'), 'utf8');
// Parse Ajanta statement doc amounts for Oct-Dec
const stmtLines = stmtTxt.split('\n').map(l => l.trim());
const stmtEntries = [];
for (let i = 0; i < stmtLines.length; i++) {
  const m = stmtLines[i].match(/^(\d{2}\.\d{2}\.\d{4})\s+(1[469]00\d{5,6})\s+(RV|DG|DZ)\b(.*)$/);
  if (m) {
    // Gather lines until line ending with "1001 <closing>"
    let block = m[0];
    let j = i;
    while (j < i + 6 && !/\b1001\s+[\d,]+\.\d{2}-?$/.test(block)) {
      j++;
      if (stmtLines[j]) block += ' ' + stmtLines[j];
    }
    const amtM = block.match(/([\d,]+\.\d{2})\s+1001\s+([\d,]+\.\d{2})(-?)$/);
    stmtEntries.push({ date: m[1], docNo: m[2], type: m[3], amt: amtM ? parseFloat(amtM[1].replace(/,/g, '')) : null, runBal: amtM ? amtM[2] + amtM[3] : '' });
  }
}
// Compare net totals per docNo
const stmtByDoc = new Map();
for (const e of stmtEntries) {
  if (!stmtByDoc.has(e.docNo)) stmtByDoc.set(e.docNo, []);
  stmtByDoc.get(e.docNo).push(e);
}
console.log('Checking each Ajanta Statement RV/DG doc amount vs Tally (Oct-Dec):');
for (const [docNo, list] of stmtByDoc) {
  if (list[0].type === 'DZ') continue;
  const tv = ajVchs.find(v => getText(v.REFERENCE).trim() === docNo || getText(v.NARRATION).includes(docNo));
  if (!tv) {
    if (list.length === 2) console.log(`  [Reversed in SAP] ${docNo}: ${list.map(x => `${x.date} ${x.amt}`).join(' & ')}`);
    else console.log(`  [Check Ref in Narr] ${docNo} (${list[0].date} ${list[0].type} ₹${list[0].amt})`);
    continue;
  }
  const tAmt = r2(Math.abs(arr(tv['ALLLEDGERENTRIES.LIST']).filter(l => getText(l.LEDGERNAME).toUpperCase().includes('AJANTA')).reduce((s, l) => s + getNum(l.AMOUNT), 0)));
  const sAmt = list[0].amt;
  if (sAmt !== null && Math.abs(tAmt - sAmt) > 0.005) {
    console.log(`  !! AMT DIFF on ${docNo} (${list[0].date}): Stmt=₹${sAmt} vs Tally ${getText(tv.VOUCHERTYPENAME)}#${getText(tv.VOUCHERNUMBER)}=₹${tAmt} (diff=₹${r2(tAmt - sAmt)})`);
  }
}

// Check Ajanta Payments in Tally vs DZ in statement
console.log('Ajanta Payments in Tally (Oct-Dec):');
for (const v of ajVchs.filter(v => getText(v.VOUCHERTYPENAME) === 'Payment' && getText(v.DATE) >= '20261001')) {
  const amt = r2(Math.abs(arr(v['ALLLEDGERENTRIES.LIST']).filter(l => getText(l.LEDGERNAME).toUpperCase().includes('AJANTA')).reduce((s, l) => s + getNum(l.AMOUNT), 0)));
  console.log(`  Tally Pay #${getText(v.VOUCHERNUMBER)} | ${fmtD(getText(v.DATE))} | ₹${amt} | Narr:"${getText(v.NARRATION)}"`);
}
console.log('Ajanta DZ in Statement (Oct-Dec):');
for (const e of stmtEntries.filter(x => x.type === 'DZ')) console.log(`  Stmt DZ ${e.docNo} | ${e.date} | ₹${e.amt}`);

console.log('\n=== 5. INSPECT SALES BELOW PURCHASE FOR DEC 2026 (SKIL-128 -₹418, SKIL-116 -₹42, SKIL-131 -₹18, SKIL-126 -₹20) ===');
for (const ref of ['1900435056', '1900433445', '1900433970', '1900436144', '1900434930', '1900435542', '1900433465', '1900433863']) {
  const pv = vouchers.find(v => getText(v.VOUCHERTYPENAME) === 'Purchase' && getText(v.REFERENCE) === ref);
  const sv = vouchers.find(v => getText(v.VOUCHERTYPENAME) === 'Sales' && getText(v.REFERENCE) === ref);
  if (!pv || !sv) continue;
  console.log(`REF ${ref} | P#${getText(pv.VOUCHERNUMBER)} vs S#${getText(sv.VOUCHERNUMBER)} (${getText(sv.PARTYLEDGERNAME)}):`);
  const pItems = arr(pv['ALLINVENTORYENTRIES.LIST']);
  const sItems = arr(sv['ALLINVENTORYENTRIES.LIST']);
  for (const pi of pItems) {
    const nm = getText(pi.STOCKITEMNAME);
    const si = sItems.find(x => getText(x.STOCKITEMNAME) === nm);
    const pRate = parseFloat(getText(pi.RATE));
    const sRate = si ? parseFloat(getText(si.RATE)) : 0;
    const pAmt = Math.abs(getNum(pi.AMOUNT));
    const sAmt = si ? Math.abs(getNum(si.AMOUNT)) : 0;
    if (Math.abs(pAmt - sAmt) > 0.01) {
      console.log(`   "${nm}" | Qty ${getText(pi.BILLEDQTY)} | P.Rate=${pRate} (₹${pAmt}) vs S.Rate=${sRate} (₹${sAmt}) | Diff=₹${r2(sAmt - pAmt)}`);
    }
  }
}

console.log('\n=== 6. CHECK M/S SRI BRUNDABANA ENTERPRISES, RAYAGADA (₹13,043.00 Cr ADVANCE) ===');
const sbeVchs = vouchers.filter(v => getText(v.PARTYLEDGERNAME).toLowerCase().includes('brundabana') || arr(v['ALLLEDGERENTRIES.LIST']).some(l => getText(l.LEDGERNAME).toLowerCase().includes('brundabana')))
  .sort((a,b) => getText(a.DATE).localeCompare(getText(b.DATE)));
let sbeRun = 0;
for (const v of sbeVchs) {
  const sbeAmt = r2(arr(v['ALLLEDGERENTRIES.LIST']).filter(l => getText(l.LEDGERNAME).toLowerCase().includes('brundabana')).reduce((s, l) => s + getNum(l.AMOUNT), 0));
  sbeRun = r2(sbeRun + sbeAmt);
  console.log(`  ${fmtD(getText(v.DATE))} | ${getText(v.VOUCHERTYPENAME).padEnd(11)} #${getText(v.VOUCHERNUMBER).padEnd(8)} | Ref:${getText(v.REFERENCE).padEnd(12)} | Amt:${sbeAmt.toFixed(2).padStart(11)} | Run:${sbeRun.toFixed(2).padStart(11)} | Narr:${getText(v.NARRATION).slice(0,45)}`);
}

console.log('\n=== 7. CHECK PAYMENT NUMBER GAPS (34, 35) & MULTI-LINE RECEIPT/PAYMENTS ===');
const pays = vouchers.filter(v => getText(v.VOUCHERTYPENAME) === 'Payment').sort((a,b) => parseInt(getText(a.VOUCHERNUMBER),10) - parseInt(getText(b.VOUCHERNUMBER),10));
for (const p of pays) {
  const n = parseInt(getText(p.VOUCHERNUMBER), 10);
  if (n >= 31 && n <= 38) {
    console.log(`  Pay #${n} | ${fmtD(getText(p.DATE))} | ${getText(p.PARTYLEDGERNAME)} | ₹${Math.abs(getNum(p.AMOUNT))} | Narr:"${getText(p.NARRATION)}"`);
  }
}

console.log('\n=== 8. CHECK PROFIT & LOSS A/C & BILL-WISE USAGE SUMMARY ===');
let salesCr = 0, directIncCr = 0, purchDr = 0, indExpDr = 0, closeStockDr = 0;
for (const l of data.ledgers) {
  const p = getText(l.PARENT);
  const cb = getNum(l.CLOSINGBALANCE);
  if (p === 'Sales Accounts') salesCr += cb;
  if (p === 'Direct Incomes') directIncCr += cb;
  if (p === 'Purchase Accounts') purchDr += -cb;
  if (p === 'Indirect Expenses') indExpDr += -cb;
}
for (const si of data.stockItems) closeStockDr += Math.abs(getNum(si.CLOSINGVALUE));
const calcPL = r2(salesCr + directIncCr + closeStockDr - purchDr - indExpDr);
console.log(`Sales(Cr): ${salesCr.toFixed(2)} + DirectInc(Cr): ${directIncCr.toFixed(2)} + CloseStock: ${closeStockDr.toFixed(2)} - Purch: ${purchDr.toFixed(2)} - IndExp: ${indExpDr.toFixed(2)} = Calc P&L: ${calcPL.toFixed(2)} (Tally P&L: 198974.73 Cr, Diff: ${r2(calcPL - 198974.73)})`);

// Check Purchase & Sales Bill-wise allocation summary
let purchOnAcc = 0, purchNewRef = 0, salesOnAcc = 0, salesNewRef = 0;
for (const v of vouchers) {
  const vt = getText(v.VOUCHERTYPENAME);
  if (vt !== 'Purchase' && vt !== 'Sales') continue;
  const pname = getText(v.PARTYLEDGERNAME).toUpperCase();
  const bas = arr(v['ALLLEDGERENTRIES.LIST']).filter(l => getText(l.LEDGERNAME).toUpperCase() === pname).flatMap(l => arr(l['BILLALLOCATIONS.LIST']));
  const isNew = bas.some(b => getText(b.BILLTYPE) === 'New Ref');
  const isOn = bas.some(b => getText(b.BILLTYPE) === 'On Account') || bas.length === 0;
  if (vt === 'Purchase') { if (isNew) purchNewRef++; else purchOnAcc++; }
  if (vt === 'Sales') { if (isNew) salesNewRef++; else salesOnAcc++; }
}
console.log(`Bill-wise refs -> Purchase: NewRef=${purchNewRef}, OnAccount/None=${purchOnAcc} | Sales: NewRef=${salesNewRef}, OnAccount/None=${salesOnAcc}`);

// Check ALL Sales vouchers where party is ODISHA (21) vs AP (37) and PlaceOfSupply
console.log('\n=== 9. CHECK PLACE OF SUPPLY / CONSIGNEE ON ALL PURCHASES & SALES ===');
const posIssues = [];
for (const v of vouchers.filter(x => ['Purchase', 'Sales'].includes(getText(x.VOUCHERTYPENAME)))) {
  const pos = getText(v.PLACEOFSUPPLY);
  const pGstin = getText(v.PARTYGSTIN);
  const vt = getText(v.VOUCHERTYPENAME);
  const les = arr(v['ALLLEDGERENTRIES.LIST']);
  const hasIgst = les.some(l => /igst/i.test(getText(l.LEDGERNAME)));
  const hasCS = les.some(l => /cgst|sgst/i.test(getText(l.LEDGERNAME)));
  if (vt === 'Sales' && pos && pGstin) {
    const sc = pGstin.slice(0, 2);
    if (sc === '37' && !pos.toLowerCase().includes('andhra')) posIssues.push(`Sales #${getText(v.VOUCHERNUMBER)} ${getText(v.PARTYLEDGERNAME)} PoS=${pos} GSTIN=${pGstin}`);
    if (sc === '21' && !pos.toLowerCase().includes('odisha') && !pos.toLowerCase().includes('orissa')) posIssues.push(`Sales #${getText(v.VOUCHERNUMBER)} ${getText(v.PARTYLEDGERNAME)} PoS=${pos} GSTIN=${pGstin}`);
    if (sc === '37' && hasIgst) posIssues.push(`Sales #${getText(v.VOUCHERNUMBER)} ${getText(v.PARTYLEDGERNAME)} AP(37) has IGST!`);
    if (sc !== '37' && hasCS) posIssues.push(`Sales #${getText(v.VOUCHERNUMBER)} ${getText(v.PARTYLEDGERNAME)} (${sc}) has CGST/SGST!`);
  }
}
console.log(`PoS / GST head mismatches: ${posIssues.length}`);
posIssues.forEach(x => console.log('  !!', x));

// Check 1900423838 (Sales SKIL-071 & SKIL-078 & Credit Note #8)
console.log('\n=== 10. CHECK REF 1900423838 (DOUBLE SALES + CREDIT NOTE #8) ===');
for (const v of vouchers.filter(x => getText(x.REFERENCE) === '1900423838' || getText(x.NARRATION).includes('1900423838'))) {
  console.log(`  ${fmtD(getText(v.DATE))} | ${getText(v.VOUCHERTYPENAME)} #${getText(v.VOUCHERNUMBER)} | ${getText(v.PARTYLEDGERNAME)} | Amt: ${getNum(v.AMOUNT)} | Narr:"${getText(v.NARRATION)}"`);
}

// Check ALL Sales/Purchase vouchers for narration/party typos or ledger name typos
console.log('\n=== 11. CHECK NON-STANDARD LEDGER NAMES & TYPOS ===');
for (const l of data.ledgers) {
  const nm = getText(l['@_NAME'] || l.NAME);
  if (/renumeration|footware|chappels|sadar/i.test(nm)) {
    console.log(`  Ledger spelling note: "${nm}" (${getText(l.PARENT)})`);
  }
}
