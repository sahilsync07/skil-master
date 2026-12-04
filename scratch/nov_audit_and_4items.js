const fs = require('fs');
const path = require('path');
const TallyClient = require('../sync-engine/tally-client');
const normalizer = require('../sync-engine/normalizer');
const folderUpdater = require('../sync-engine/folder-updater');
const { PDFParse } = require('../sync-engine/node_modules/pdf-parse');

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

async function extractPdfText(filePath) {
  const parser = new PDFParse({ data: fs.readFileSync(filePath) });
  const res = await parser.getText();
  return res.text || '';
}

async function main() {
  const tc = new TallyClient({ timeout: 60000 });
  const h = await tc.checkHealth();
  const comp = normalizer.normalizeCompanies(h)[0].name;
  const vXml = await tc.getVouchers(comp, 0);
  const vouchers = normalizer.normalizeVouchers(vXml);
  const lXml = await tc.getLedgers(comp, 0);
  const ledgers = normalizer.normalizeLedgers(lXml);
  const sXml = await tc.getStockItems(comp, 0);
  const stockItems = normalizer.normalizeStockItems(sXml);

  const ledgerMap = new Map(ledgers.map(l => [l.name.toLowerCase(), l]));
  const purchasesDir = folderUpdater.getPurchasesDir();
  const pdfFiles = fs.readdirSync(purchasesDir).filter(f => f.toLowerCase().endsWith('.pdf') && !f.startsWith('CANCELLED'));

  // Build map from ref/prefix -> pdfPath & lazy text
  const pdfByPrefix = new Map();
  pdfFiles.forEach(f => {
    const m = f.match(/^(\d{3})\s*-\s*([^\s]+)\s*-/);
    if (m) pdfByPrefix.set(parseInt(m[1], 10), { file: f, ref: m[2], path: path.join(purchasesDir, f) });
  });

  const out = [];
  const log = (s = '') => out.push(s);

  log(`Live Tally: ${vouchers.length} vouchers | ${ledgers.length} ledgers | ${stockItems.length} stockItems`);
  const byType = {};
  vouchers.forEach(v => byType[v.voucherType] = (byType[v.voucherType] || 0) + 1);
  log('Voucher counts: ' + JSON.stringify(byType));

  // 1. Check the 4 stock items with missing/non-standard size in name
  const targetItems = [
    'AJ FITNESS 101 B.GREEN MRP144/-',
    'AJ FITNESS PLUS 106 L.BRN MRP159/-',
    'AJ PUB 452/9 08/10 KIDS MRP279/-',
    'AJ SSL 5130/83 PEACH MRP699/-'
  ];
  log('\n=== 1. CHECK 4 STOCK ITEMS IN VOUCHERS & SOURCE SUPPLIER PDFs ===');
  for (const itemName of targetItems) {
    const usedIn = vouchers.filter(v => (v.inventoryEntries || []).some(ie => ie.stockItemName === itemName));
    log(`\nItem: "${itemName}" (Used in ${usedIn.length} vouchers)`);
    for (const v of usedIn) {
      log(`  - ${v.voucherType} #${v.voucherNumber} (${v.date}, Ref: ${v.reference}, ${v.partyName})`);
      if (v.voucherType === 'Purchase') {
        const pNo = cleanNum(v.voucherNumber);
        const pdfMeta = pdfByPrefix.get(pNo) || pdfFiles.map(f => ({ file: f, path: path.join(purchasesDir, f) })).find(x => x.file.includes(v.reference));
        if (pdfMeta) {
          const txt = await extractPdfText(pdfMeta.path);
          const lines = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
          // Print lines mentioning FITNESS / PUB / SSL / 5130 / 452 / 106 / 101
          const kw = itemName.includes('FITNESS 101') ? /FITNESS/i
            : itemName.includes('FITNESS PLUS') ? /FITNESS\s*PLUS|106/i
            : itemName.includes('PUB 452') ? /452/i
            : /5130/i;
          for (let i = 0; i < lines.length; i++) {
            if (kw.test(lines[i])) {
              const snippet = lines.slice(Math.max(0, i - 1), Math.min(lines.length, i + 4)).join(' | ');
              log(`    PDF (${pdfMeta.file}): ${snippet}`);
            }
          }
        }
      }
    }
  }

  // 2. Check Pur #89, #91, #107 (1900429796), DN #13 (160007955)
  log('\n=== 2. SPECIFIC CHECKS (#89, #91, 1900429796, 160007955) ===');
  const p89 = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === '89');
  const s90 = vouchers.find(v => v.voucherType === 'Sales' && v.voucherNumber === 'SKIL-090');
  log('Pur #89 CPL lines:', (p89?.inventoryEntries || []).filter(x => /CPL/i.test(x.stockItemName)).map(x => x.stockItemName).join(' | '));
  log('Pur #89 CPL lines: ' + (p89?.inventoryEntries || []).filter(x => /CPL/i.test(x.stockItemName)).map(x => x.stockItemName).join(' | '));
  log('SKIL-090 CPL lines: ' + (s90?.inventoryEntries || []).filter(x => /CPL/i.test(x.stockItemName)).map(x => x.stockItemName).join(' | '));
  const p91 = vouchers.find(v => v.voucherType === 'Purchase' && v.voucherNumber === '91');
  log(`Pur #91 narration: "${p91?.narration}" | Party: ${p91?.partyName} | Amt: ${p91?.amount}`);
  const has429796 = vouchers.find(v => (v.reference || '').includes('1900429796'));
  const has160007955 = vouchers.find(v => (v.narration || '').includes('160007955') || (v.reference || '').includes('160007955'));
  log(`1900429796 in Tally: ${has429796 ? `${has429796.voucherType} #${has429796.voucherNumber}` : 'MISSING'}`);
  log(`160007955 in Tally: ${has160007955 ? `${has160007955.voucherType} #${has160007955.voucherNumber}` : 'MISSING'}`);

  // 3. ALL NOVEMBER 2026 PURCHASES vs SALES COMPLETE AUDIT
  log('\n=== 3. ALL NOVEMBER 2026 PURCHASES vs SALES AUDIT ===');
  const novPurchases = vouchers.filter(v => v.voucherType === 'Purchase' && v.date >= '20261101')
    .sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));
  const allSales = vouchers.filter(v => v.voucherType === 'Sales');
  const novSales = allSales.filter(v => v.date >= '20261101').sort((a, b) => cleanNum(a.voucherNumber) - cleanNum(b.voucherNumber));

  log(`Nov Purchases count: ${novPurchases.length} | Nov Sales count: ${novSales.length}`);

  const matchedSaleIds = new Set();
  for (const pv of novPurchases) {
    const ref = (pv.reference || '').trim();
    const sv = allSales.find(s => (s.reference || '').trim() === ref);
    if (sv) matchedSaleIds.add(sv.id);

    const pNo = cleanNum(pv.voucherNumber);
    const pdfMeta = pdfByPrefix.get(pNo) || pdfFiles.map(f => ({ file: f, path: path.join(purchasesDir, f) })).find(x => x.file.includes(ref));
    let pdfShipTo = 'N/A', pdfGrand = null, pdfPairs = null, pdfCtn = null;
    if (pdfMeta) {
      const txt = await extractPdfText(pdfMeta.path);
      const stM = txt.match(/(?:Ship-To:|Consignee \(Ship to\))\s*\n([^\n]+)/i);
      if (stM) pdfShipTo = stM[1].trim();
      const lines = txt.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (/AJANTA/i.test(txt)) {
        for (const l of lines) {
          const tm = l.match(/^(\d+)\s+(\d+)\s+([\d,]+\.\d{2})$/);
          if (tm) { pdfCtn = +tm[1]; pdfPairs = +tm[2]; }
        }
        for (let k = Math.max(0, lines.length - 20); k < lines.length; k++) {
          const gm = lines[k].match(/^([\d,]+\.00)$/);
          if (gm) pdfGrand = parseFloat(gm[1].replace(/,/g, ''));
        }
      } else if (/CUBIX/i.test(txt)) {
        const tm = txt.match(/Total\s+[^\d]*([\d,]+\.\d{2})\s+(\d+)\s*pair\s+(\d+)\s*case/i);
        if (tm) { pdfGrand = parseFloat(tm[1].replace(/,/g, '')); pdfPairs = +tm[2]; pdfCtn = +tm[3]; }
      }
    }

    const pBoxes = (pv.inventoryEntries || []).reduce((s, ie) => s + parseBoxes(ie.billedQty), 0);
    const pPairs = (pv.inventoryEntries || []).reduce((s, ie) => s + parsePairs(ie.billedQty), 0);
    const pTax = round2((pv.inventoryEntries || []).reduce((s, ie) => s + Math.abs(ie.amount || 0), 0));
    const pGst = round2((pv.ledgerEntries || []).filter(le => /IGST|CGST|SGST/i.test(le.ledgerName)).reduce((s, le) => s + Math.abs(le.amount || 0), 0));
    const pWrongGst = (pv.ledgerEntries || []).filter(le => /Output/i.test(le.ledgerName)).map(le => le.ledgerName);

    const issues = [];
    if (!pdfMeta) issues.push('Missing PDF');
    if (pdfGrand && Math.abs(pdfGrand - pv.amount) > 1) issues.push(`PDF Grand ${pdfGrand} != Pur ${pv.amount}`);
    if (pdfCtn && pdfCtn !== pBoxes) issues.push(`PDF Ctn ${pdfCtn} != Pur ${pBoxes}`);
    if (pdfPairs && pdfPairs !== pPairs) issues.push(`PDF Pairs ${pdfPairs} != Pur ${pPairs}`);
    if (pWrongGst.length) issues.push(`Pur wrong GST: ${pWrongGst.join(',')}`);
    if (!pv.narration) issues.push('Pur narration blank');

    if (!sv) {
      issues.push('NO MATCHING SALES VOUCHER');
      log(`❌ Pur #${pv.voucherNumber} (${pv.date}, Ref:${ref}, ₹${pv.amount}, ${pBoxes}c/${pPairs}p) -> NO SALES | Issues: ${issues.join('; ')}`);
      continue;
    }

    const sBoxes = (sv.inventoryEntries || []).reduce((s, ie) => s + parseBoxes(ie.billedQty), 0);
    const sPairs = (sv.inventoryEntries || []).reduce((s, ie) => s + parsePairs(ie.billedQty), 0);
    const sTax = round2((sv.inventoryEntries || []).reduce((s, ie) => s + Math.abs(ie.amount || 0), 0));

    if (pBoxes !== sBoxes) issues.push(`Ctn Pur=${pBoxes} vs Sal=${sBoxes}`);
    if (pPairs !== sPairs) issues.push(`Pairs Pur=${pPairs} vs Sal=${sPairs}`);

    // Item-by-item qty & rate/discount check
    const pMap = new Map(), sMap = new Map();
    (pv.inventoryEntries || []).forEach(ie => pMap.set(ie.stockItemName, (pMap.get(ie.stockItemName) || 0) + parsePairs(ie.billedQty)));
    (sv.inventoryEntries || []).forEach(ie => sMap.set(ie.stockItemName, (sMap.get(ie.stockItemName) || 0) + parsePairs(ie.billedQty)));
    for (const [k, q] of pMap.entries()) {
      if ((sMap.get(k) || 0) !== q) issues.push(`Item qty diff on ${k}: Pur=${q} Sal=${sMap.get(k) || 0}`);
    }
    for (const [k, q] of sMap.entries()) {
      if (!pMap.has(k)) issues.push(`Extra item in Sal: ${k}`);
    }

    // GST state check on Sales
    const cLed = ledgerMap.get((sv.partyName || '').toLowerCase());
    const cGstin = cLed?.gstin || '';
    const isAP = cGstin.startsWith('37') || /andhra/i.test(cLed?.state || '');
    const isOD = cGstin.startsWith('21') || /odisha/i.test(cLed?.state || '');
    const sWrongGst = (sv.ledgerEntries || []).filter(le => /Input/i.test(le.ledgerName)).map(le => le.ledgerName);
    const hasIgst = (sv.ledgerEntries || []).some(le => /Output IGST/i.test(le.ledgerName));
    const hasCgstSgst = (sv.ledgerEntries || []).some(le => /Output CGST/i.test(le.ledgerName)) && (sv.ledgerEntries || []).some(le => /Output SGST/i.test(le.ledgerName));
    if (sWrongGst.length) issues.push(`Sal wrong GST: ${sWrongGst.join(',')}`);
    if (isAP && !hasCgstSgst) issues.push('AP sale missing CGST+SGST');
    if (isOD && !hasIgst) issues.push('OD sale missing IGST');

    // Outward discount check
    if (/ajanta/i.test(pv.partyName)) {
      (sv.inventoryEntries || []).forEach(ie => {
        if (Math.abs((ie.discount || 0) - 37.5) > 0.01) issues.push(`Sal disc ${ie.discount}% != 37.5% on ${ie.stockItemName}`);
        const mrpM = ie.stockItemName.match(/MRP(\d+(?:\.\d+)?)/i);
        if (mrpM) {
          const expR = parseFloat(mrpM[1]) / 1.05;
          if (Math.abs(parseRate(ie.rate) - expR) > 0.15) issues.push(`Sal rate ${ie.rate} != MRP/1.05 (${round2(expR)}) on ${ie.stockItemName}`);
        }
      });
    }

    // Ship-To party sanity check
    if (pdfShipTo !== 'N/A') {
      const a = pdfShipTo.toUpperCase().replace(/[^A-Z]/g, '');
      const b = sv.partyName.toUpperCase().replace(/[^A-Z]/g, '');
      const shipTokens = pdfShipTo.toUpperCase().split(/\s+/).filter(w => w.length >= 4 && !/SHOE|SHOES|FOOT|WEAR|FOOTWEAR|ENTERPRISES|TRADERS|AGENCIES/.test(w));
      const partyMatch = shipTokens.length === 0 || shipTokens.some(t => sv.partyName.toUpperCase().includes(t));
      if (!partyMatch) issues.push(`Party mismatch: PDF ShipTo="${pdfShipTo}" vs Tally="${sv.partyName}"`);
    }

    const diff = round2(sv.amount - pv.amount);
    const status = issues.length === 0 ? '✅' : '⚠️';
    log(`${status} Pur #${pv.voucherNumber} (${pv.date}, Ref:${ref}, ₹${pv.amount}) <-> ${sv.voucherNumber} (${sv.date}, ${sv.partyName}, ₹${sv.amount}, diff ${diff >= 0 ? '+' : ''}${diff}) | ${pBoxes}c/${pPairs}p${issues.length ? ' | ISSUES: ' + issues.join('; ') : ''}`);
  }

  // Check any Nov Sales not matched to a Nov Purchase (like SKIL-078!)
  novSales.filter(s => !matchedSaleIds.has(s.id)).forEach(s => {
    const pv = vouchers.find(p => p.voucherType === 'Purchase' && (p.reference || '').trim() === (s.reference || '').trim());
    log(`ℹ️ Nov Sale ${s.voucherNumber} (${s.date}, Ref:${s.reference}, ${s.partyName}, ₹${s.amount}) -> Matches earlier Purchase #${pv?.voucherNumber} (${pv?.date}, ₹${pv?.amount})`);
  });

  fs.writeFileSync(path.join(__dirname, 'nov_audit_and_4items_output.txt'), out.join('\n'));
  console.log('Done. Lines:', out.length);
}

main().catch(err => { console.error(err); process.exit(1); });
