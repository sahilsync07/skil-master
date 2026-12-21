const fs = require('fs');
const path = require('path');

function getText(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') return val['#text'] !== undefined ? String(val['#text']).trim() : '';
  return String(val).trim();
}
function getNum(val) {
  const s = getText(val).replace(/,/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}
function arr(val) {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}
function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
function fmtDate(yyyymmdd) {
  if (!yyyymmdd || yyyymmdd.length !== 8) return yyyymmdd || '';
  return `${yyyymmdd.slice(6,8)}-${yyyymmdd.slice(4,6)}-${yyyymmdd.slice(0,4)}`;
}
function parseQtyNum(qStr) {
  const m = String(qStr || '').match(/-?[\d.]+/);
  return m ? parseFloat(m[0]) : 0;
}
function parseUnit(qStr) {
  const m = String(qStr || '').replace(/[0-9.,\-\s]+/g, '');
  return m;
}
function parseRateNum(rStr) {
  const m = String(rStr || '').match(/-?[\d.]+/);
  return m ? parseFloat(m[0]) : 0;
}
function normStr(s) {
  return String(s || '').toUpperCase().replace(/\s+/g, ' ').trim();
}
function canonLoose(s) {
  return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// Parse Ajanta Invoice PDF text
function parseAjantaPdf(file, text) {
  const invNo = (text.match(/Inv\.\s*No\.\s*:\s*(\S+)/i) || [])[1] || '';
  const invDate = (text.match(/Inv\.\s*Date\s*:\s*(\d{2}\.\d{2}\.\d{4})/i) || [])[1] || '';
  const orderNo = (text.match(/Order No\.\s*:([^\n]+)/i) || [])[1]?.trim() || '';
  const irn = (text.match(/IRN\s*:\s*([a-f0-9]{20,})/i) || [])[1] || '';
  const ackNo = (text.match(/Acknowledgement No\.\s*:\s*(\d+)/i) || [])[1] || '';
  const eway = (text.match(/e-Waybill No\.\s*:\s*(\S+)/i) || [])[1] || '';
  const sellerGstin = (text.match(/GSTIN:\s*(19[A-Z0-9]{13})/i) || [])[1] || '';

  const shipMatch = text.match(/Ship-To:\s*([\s\S]*?)Bill-To:/i);
  const shipBlock = shipMatch ? shipMatch[1] : '';
  const shipLines = shipBlock.split('\n').map(l => l.trim()).filter(Boolean);
  const shipName = shipLines[0] || '';
  const shipGstin = (shipBlock.match(/GSTIN:\s*([A-Z0-9]{15})/i) || [])[1] || '';
  const shipCode = (shipBlock.match(/\[code:\s*(\d+)/i) || [])[1] || '';

  const billMatch = text.match(/Bill-To:\s*([\s\S]*?)Order No\./i);
  const billBlock = billMatch ? billMatch[1] : '';
  const billGstin = (billBlock.match(/GSTIN:\s*([A-Z0-9]{15})/i) || [])[1] || '';

  // Line items across pages
  const lines = text.split('\n').map(l => l.trim());
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const hsnM = lines[i].match(/^HSN\/SAC:\s*(\d+)/i);
    if (hsnM) {
      const hsn = hsnM[1];
      // Look backward for material code & description
      const descLines = [];
      let j = i - 1;
      while (j >= 0 && !lines[j].startsWith('---') && !lines[j].startsWith('Brand/Product')) {
        descLines.unshift(lines[j]);
        j--;
      }
      const code = descLines.length > 0 && /^[A-Z0-9]{6,15}$/.test(descLines[0]) ? descLines.shift() : '';
      const desc = descLines.join(' ').replace(/\s+/g, ' ').trim();
      // Next line: Pack Carton Pair MRP Rate Amount
      const numLine = lines[i + 1] || '';
      const nums = numLine.split(/\s+/);
      if (nums.length >= 6) {
        const pack = parseInt(nums[0], 10);
        const carton = parseInt(nums[1], 10);
        const pairs = parseInt(nums[2].replace(/,/g, ''), 10);
        const mrp = parseFloat(nums[3].replace(/,/g, ''));
        const rate = parseFloat(nums[4].replace(/,/g, ''));
        const amount = parseFloat(nums[5].replace(/,/g, ''));
        items.push({ code, desc, hsn, pack, carton, pairs, mrp, rate, amount });
      } else {
        items.push({ code, desc, hsn, rawNumLine: numLine });
      }
    }
  }

  // Totals
  const totBlockMatch = text.match(/To\s*\n\s*tal\s*\n\s*:\s*\n\s*([\d,]+)\s+([\d,]+)\s+([\d,]+\.\d{2})/i)
    || text.match(/Total\s*:\s*([\d,]+)\s+([\d,]+)\s+([\d,]+\.\d{2})/i);
  const totalCartons = totBlockMatch ? parseInt(totBlockMatch[1].replace(/,/g, ''), 10) : null;
  const totalPairs = totBlockMatch ? parseInt(totBlockMatch[2].replace(/,/g, ''), 10) : null;
  const taxableTotal = totBlockMatch ? parseFloat(totBlockMatch[3].replace(/,/g, '')) : null;

  const igstM = text.match(/Add:IN:Integrated GST-OP\(([\d.]+)%\)\s*Based On\s*([\d.]+)\s+([\d,]+\.\d{2})/i);
  const igstRate = igstM ? parseFloat(igstM[1]) : null;
  const igstBase = igstM ? parseFloat(igstM[2]) : null;
  const igstAmt = igstM ? parseFloat(igstM[3].replace(/,/g, '')) : null;

  let roundOff = 0;
  const roAdd = text.match(/Add:Sales RO\(\+\)\s*([\d.]+)/i);
  const roLess = text.match(/Less:Sales RO\(\-\)\s*([\d.]+)/i);
  if (roAdd) roundOff = parseFloat(roAdd[1]);
  if (roLess) roundOff = -parseFloat(roLess[1]);

  const gtM = text.match(/Grand Total:[\s\S]*?Only\s*\n\s*([\d,]+\.\d{2})/i);
  const grandTotal = gtM ? parseFloat(gtM[1].replace(/,/g, '')) : null;

  // Verify PDF internal math
  const sumPairs = items.reduce((s, it) => s + (it.pairs || 0), 0);
  const sumCartons = items.reduce((s, it) => s + (it.carton || 0), 0);
  const sumTaxable = r2(items.reduce((s, it) => s + (it.amount || 0), 0));

  return {
    file, invNo, invDate, orderNo, irn: irn ? 'YES' : 'NO', ackNo, eway,
    sellerGstin, billGstin, shipName, shipGstin, shipCode,
    items, totalCartons, totalPairs, taxableTotal,
    sumCartons, sumPairs, sumTaxable,
    igstRate, igstBase, igstAmt, roundOff, grandTotal
  };
}

// Extract latest HSN & GST rate from Tally StockItem or StockGroup
function extractMasterHsnGst(obj) {
  let hsn = getText(obj.HSNCODE);
  let hsnSrc = '';
  let hsnValidFrom = '';
  const hsnList = arr(obj['HSNDETAILS.LIST']);
  if (hsnList.length > 0) {
    // Pick latest ApplicableFrom entry with non-empty HSNCODE
    const sorted = [...hsnList].sort((a, b) => getText(b.APPLICABLEFROM).localeCompare(getText(a.APPLICABLEFROM)));
    for (const h of sorted) {
      const code = getText(h.HSNCODE);
      if (code) { hsn = code; hsnValidFrom = getText(h.APPLICABLEFROM); hsnSrc = getText(h.SRCOFHSNDETAILS); break; }
      if (!hsnSrc && getText(h.SRCOFHSNDETAILS)) hsnSrc = getText(h.SRCOFHSNDETAILS);
    }
  }
  let gstRate = null;
  let taxability = '';
  let gstValidFrom = '';
  let gstSrc = '';
  const gstList = arr(obj['GSTDETAILS.LIST']);
  if (gstList.length > 0) {
    const sorted = [...gstList].sort((a, b) => getText(b.APPLICABLEFROM).localeCompare(getText(a.APPLICABLEFROM)));
    const latest = sorted[0];
    gstValidFrom = getText(latest.APPLICABLEFROM);
    taxability = getText(latest.TAXABILITY);
    gstSrc = getText(latest.SRCOFGSTDETAILS);
    const sw = arr(latest['STATEWISEDETAILS.LIST']);
    for (const s of sw) {
      const rd = arr(s['RATEDETAILS.LIST']);
      for (const r of rd) {
        const head = getText(r.GSTRATEDUTYHEAD);
        const rate = getNum(r.GSTRATE);
        if (head.includes('IGST') || head.includes('Integrated')) { gstRate = rate; break; }
      }
      if (gstRate === null) {
        const cg = rd.find(r => getText(r.GSTRATEDUTYHEAD).includes('CGST') || getText(r.GSTRATEDUTYHEAD).includes('Central'));
        if (cg) gstRate = getNum(cg.GSTRATE) * 2;
      }
    }
  }
  return { hsn, hsnSrc, hsnValidFrom, gstRate, taxability, gstSrc, gstValidFrom };
}

function main() {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_tally_audit_19dec.json'), 'utf8'));
  const rootPdfsRaw = JSON.parse(fs.readFileSync(path.join(__dirname, 'root_pdfs_19dec.json'), 'utf8'));
  const decFolderPdfsRaw = JSON.parse(fs.readFileSync(path.join(__dirname, 'dec_ajanta_folder_pdfs.json'), 'utf8'));

  const stockGroupsMap = new Map();
  for (const sg of data.stockGroups) {
    const name = getText(sg['@_NAME'] || sg.NAME);
    stockGroupsMap.set(name.toUpperCase(), { name, parent: getText(sg.PARENT), ...extractMasterHsnGst(sg), raw: sg });
  }

  const stockMap = new Map();
  const stockList = [];
  for (const si of data.stockItems) {
    const name = getText(si['@_NAME'] || si.NAME);
    const parent = getText(si.PARENT);
    const info = extractMasterHsnGst(si);
    // Resolve inherited HSN/GST if needed
    const grp = stockGroupsMap.get(parent.toUpperCase());
    const effHsn = info.hsn || (grp ? grp.hsn : '');
    const effGst = info.gstRate !== null ? info.gstRate : (grp ? grp.gstRate : null);
    const rec = {
      name,
      parent,
      baseUnit: getText(si.BASEUNITS),
      addUnit: getText(si.ADDITIONALUNITS),
      conversion: getNum(si.CONVERSION),
      denom: getNum(si.DENOMINATOR),
      openBal: getText(si.OPENINGBALANCE),
      openVal: getNum(si.OPENINGVALUE),
      closeBal: getText(si.CLOSINGBALANCE),
      closeQty: parseQtyNum(getText(si.CLOSINGBALANCE)),
      closeVal: getNum(si.CLOSINGVALUE),
      closeRate: getText(si.CLOSINGRATE),
      inQty: getText(si.INWARDQUANTITY),
      outQty: getText(si.OUTWARDQUANTITY),
      gstApplicable: getText(si.GSTAPPLICABLE),
      typeOfSupply: getText(si.GSTTYPEOFSUPPLY),
      ...info,
      effHsn,
      effGst,
      hsnListRaw: si['HSNDETAILS.LIST'],
      gstListRaw: si['GSTDETAILS.LIST']
    };
    stockMap.set(name.toUpperCase(), rec);
    stockList.push(rec);
  }

  const ledgersMap = new Map();
  const ledgersList = [];
  for (const l of data.ledgers) {
    const name = getText(l['@_NAME'] || l.NAME);
    const gstRegs = arr(l['LEDGSTREGDETAILS.LIST']);
    const mailList = arr(l['LEDMAILINGDETAILS.LIST']);
    const gstin = getText(l.PARTYGSTIN) || (gstRegs.map(g => getText(g.GSTIN)).find(Boolean) || '');
    const regType = getText(l.GSTREGISTRATIONTYPE) || (gstRegs.map(g => getText(g.GSTREGISTRATIONTYPE)).find(Boolean) || '');
    const state = getText(l.STATENAME) || getText(l.PRIORSTATENAME) || (mailList.map(m => getText(m.STATE)).find(Boolean) || '');
    const pincode = getText(l.PINCODE) || (mailList.map(m => getText(m.PINCODE)).find(Boolean) || '');
    const rec = {
      name,
      parent: getText(l.PARENT),
      openingBalance: getNum(l.OPENINGBALANCE),
      closingBalance: getNum(l.CLOSINGBALANCE),
      gstin, regType, state, pincode,
      mobile: getText(l.MOBILENO) || getText(l.LEDGERMOBILE) || getText(l.LEDGERPHONE),
      email: getText(l.EMAIL),
      isBillWise: getText(l.ISBILLWISEON),
      taxType: getText(l.TAXTYPE),
      dutyHead: getText(l.GSTDUTYHEAD),
      taxRate: getNum(l.TAXRATE),
      alterId: getNum(l.ALTERID)
    };
    ledgersMap.set(name.toUpperCase(), rec);
    ledgersList.push(rec);
  }

  // Group tree helper (determine if ledger is under Sundry Debtors / Creditors / Bank / Duties & Taxes / etc.)
  const groupParent = new Map();
  for (const g of data.groups) groupParent.set(g.name.toUpperCase(), g.parent.toUpperCase());
  function isUnder(parentName, target) {
    let cur = (parentName || '').toUpperCase();
    const t = target.toUpperCase();
    const seen = new Set();
    while (cur && !seen.has(cur)) {
      if (cur === t) return true;
      seen.add(cur);
      cur = groupParent.get(cur) || '';
    }
    return false;
  }

  // Normalize all vouchers preserving full nested details
  const vouchers = data.vouchers.map(v => {
    const ledgerEntries = arr(v['ALLLEDGERENTRIES.LIST']).map(le => ({
      ledgerName: getText(le.LEDGERNAME),
      amount: getNum(le.AMOUNT), // Tally: Negative = Debit (ISDEEMEDPOSITIVE=Yes), Positive = Credit (ISDEEMEDPOSITIVE=No)
      isDeemedPositive: getText(le.ISDEEMEDPOSITIVE) === 'Yes',
      isPartyLedger: getText(le.ISPARTYLEDGER) === 'Yes',
      billAllocations: arr(le['BILLALLOCATIONS.LIST']).map(ba => ({
        name: getText(ba.NAME),
        billType: getText(ba.BILLTYPE),
        amount: getNum(ba.AMOUNT)
      }))
    }));
    const inventoryEntries = arr(v['ALLINVENTORYENTRIES.LIST']).map(ie => {
      const accAllocs = arr(ie['ACCOUNTINGALLOCATIONS.LIST']).map(aa => ({
        ledgerName: getText(aa.LEDGERNAME),
        amount: getNum(aa.AMOUNT),
        isDeemedPositive: getText(aa.ISDEEMEDPOSITIVE) === 'Yes'
      }));
      const batchAllocs = arr(ie['BATCHALLOCATIONS.LIST']).map(ba => ({
        godown: getText(ba.GODOWNNAME),
        batch: getText(ba.BATCHNAME),
        actualQty: getText(ba.ACTUALQTY),
        billedQty: getText(ba.BILLEDQTY),
        amount: getNum(ba.AMOUNT)
      }));
      return {
        stockItemName: getText(ie.STOCKITEMNAME),
        actualQtyStr: getText(ie.ACTUALQTY),
        billedQtyStr: getText(ie.BILLEDQTY),
        actualQty: parseQtyNum(getText(ie.ACTUALQTY)),
        billedQty: parseQtyNum(getText(ie.BILLEDQTY)),
        unit: parseUnit(getText(ie.BILLEDQTY)),
        rateStr: getText(ie.RATE),
        rate: parseRateNum(getText(ie.RATE)),
        discount: getNum(ie.DISCOUNT),
        amount: getNum(ie.AMOUNT),
        gstHsnName: getText(ie.GSTHSNNAME || ie.GSTOVRDNHSNCODE || ie.HSNCODE),
        gstOvrdnTaxability: getText(ie.GSTOVRDNTAXABILITY),
        gstRateDetails: ie['RATEDETAILS.LIST'] ? arr(ie['RATEDETAILS.LIST']).map(r => ({ head: getText(r.GSTRATEDUTYHEAD), rate: getNum(r.GSTRATE) })) : [],
        accAllocs,
        batchAllocs,
        rawKeys: Object.keys(ie)
      };
    });
    return {
      date: getText(v.DATE),
      effectiveDate: getText(v.EFFECTIVEDATE),
      vchType: getText(v.VOUCHERTYPENAME),
      vchNo: getText(v.VOUCHERNUMBER),
      ref: getText(v.REFERENCE),
      refDate: getText(v.REFERENCEDATE),
      partyName: getText(v.PARTYLEDGERNAME),
      partyMailingName: getText(v.PARTYNAME),
      partyGstin: getText(v.PARTYGSTIN),
      placeOfSupply: getText(v.PLACEOFSUPPLY),
      stateName: getText(v.STATENAME),
      consigneeName: getText(v.CONSIGNEENAME || v.CONSIGNEEMAILINGNAME),
      consigneeGstin: getText(v.CONSIGNEEGSTIN),
      consigneeState: getText(v.CONSIGNEESTATENAME),
      narration: getText(v.NARRATION),
      headerAmt: getNum(v.AMOUNT),
      isCancelled: getText(v.ISCANCELLED) === 'Yes',
      isOptional: getText(v.ISOPTIONAL) === 'Yes',
      isDeleted: getText(v.ISDELETED) === 'Yes',
      isInvoice: getText(v.ISINVOICE) === 'Yes',
      persistedView: getText(v.PERSISTEDVIEW),
      irn: getText(v.IRN),
      irnAckNo: getText(v.IRNACKNO),
      eway: getText(v.EWAYBILLNO),
      guid: getText(v.GUID),
      alterId: getNum(v.ALTERID),
      masterId: getNum(v.MASTERID),
      ledgerEntries,
      inventoryEntries
    };
  });

  const report = [];
  const log = (...a) => report.push(a.join(' '));

  log('=========================================================================');
  log('SKIL LIFESTYLE LLP — LIVE TALLY & AJANTA PURCHASE AUDIT (19-12-2026)');
  log('Fetched at:', data.fetchedAt);
  log(`Totals: ${vouchers.length} vouchers | ${ledgersList.length} ledgers | ${stockList.length} stock items | ${data.stockGroups.length} stock groups | ${data.godowns.length} godowns`);
  log('=========================================================================');

  // Company & TaxUnit info
  log('\n--- 0. COMPANY & TAX UNIT ---');
  log(`Company: ${data.company.name} | StartingFrom: ${fmtDate(data.company.startingFrom)} | BooksFrom: ${fmtDate(data.company.booksFrom)} | State: ${data.company.stateName}`);
  for (const tu of arr(data.taxUnits)) {
    log(`  TaxUnit: ${getText(tu['@_NAME'] || tu.NAME)} | GSTIN: ${getText(tu.GSTREGNUMBER)} | State: ${getText(tu.STATENAME)} | RegType: ${getText(tu.REGISTRATIONTYPE)}`);
  }

  // Debug one Purchase voucher's inventory rawKeys to confirm HSN field name
  const samplePurch = vouchers.find(v => v.vchType === 'Purchase' && v.ref === '1900436442');
  if (samplePurch && samplePurch.inventoryEntries[0]) {
    log('\n[DEBUG] Sample InventoryEntry keys on Purchase 1900436442:', samplePurch.inventoryEntries[0].rawKeys.join(', '));
  }

  // =========================================================================
  // PART 1: LINE-BY-LINE AUDIT OF ALL 18 RECENT AJANTA PURCHASE PDFs (DEC 2026)
  // =========================================================================
  const allAjantaPdfs = [
    ...rootPdfsRaw.map(p => ({ ...parseAjantaPdf(p.file, p.text), source: 'ROOT (NEW 16-19 Dec)' })),
    ...decFolderPdfsRaw.map(p => ({ ...parseAjantaPdf(p.file, p.text), source: 'PURCHASES FOLDER (07-15 Dec)' }))
  ];
  // Deduplicate by invNo (prefer ROOT)
  const pdfByInv = new Map();
  for (const p of allAjantaPdfs) {
    if (!pdfByInv.has(p.invNo)) pdfByInv.set(p.invNo, p);
  }
  const uniquePdfs = [...pdfByInv.values()].sort((a, b) => a.invNo.localeCompare(b.invNo));

  log('\n=========================================================================');
  log(`PART 1: LINE-BY-LINE AUDIT OF ${uniquePdfs.length} DECEMBER AJANTA PURCHASE INVOICE PDFs`);
  log('=========================================================================');

  const ajantaIssues = [];
  for (const pdf of uniquePdfs) {
    log(`\n-------------------------------------------------------------------------`);
    log(`PDF Inv: ${pdf.invNo} | Date: ${pdf.invDate} | File: ${pdf.file} [${pdf.source}]`);
    log(`  Ship-To: ${pdf.shipName} (GSTIN: ${pdf.shipGstin}, Code: ${pdf.shipCode}) | Bill-To GSTIN: ${pdf.billGstin}`);
    log(`  PDF Totals: ${pdf.totalCartons} CTN (sum=${pdf.sumCartons}), ${pdf.totalPairs} PRS (sum=${pdf.sumPairs}), Taxable=${pdf.taxableTotal} (sum=${pdf.sumTaxable}), IGST(${pdf.igstRate}%)=${pdf.igstAmt}, RO=${pdf.roundOff}, Grand=${pdf.grandTotal} | IRN:${pdf.irn}`);

    // PDF internal check
    if (pdf.sumPairs !== pdf.totalPairs || pdf.sumCartons !== pdf.totalCartons || Math.abs(pdf.sumTaxable - pdf.taxableTotal) > 0.01) {
      const msg = `[${pdf.invNo}] PDF internal sum mismatch!`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    const calcGrand = r2(pdf.taxableTotal + pdf.igstAmt + pdf.roundOff);
    if (Math.abs(calcGrand - pdf.grandTotal) > 0.01) {
      const msg = `[${pdf.invNo}] PDF math check failed: ${pdf.taxableTotal}+${pdf.igstAmt}+(${pdf.roundOff})=${calcGrand} vs ${pdf.grandTotal}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    // Check PDF line item internal anomalies (e.g. description pack vs billed pack, same model different HSN)
    const modelHsn = {};
    for (const it of pdf.items) {
      const descPackM = it.desc.match(/\((\d+)\s*(?:PR)?\)/i);
      if (descPackM && parseInt(descPackM[1], 10) !== it.pack) {
        const msg = `[${pdf.invNo}] PDF WARNING (Ajanta supplier typo): "${it.desc}" shows (${descPackM[1]}) in name but billed Pack=${it.pack} x ${it.carton} CTN = ${it.pairs} PRS`;
        ajantaIssues.push(msg); log('  ** ' + msg);
      }
      const lineCalc = r2(it.pairs * it.rate);
      if (Math.abs(lineCalc - it.amount) > 0.02) {
        const msg = `[${pdf.invNo}] PDF line calc mismatch: ${it.desc} ${it.pairs}*${it.rate}=${lineCalc} vs ${it.amount}`;
        ajantaIssues.push(msg); log('  !! ' + msg);
      }
      const modKey = it.desc.split(/\s+/).slice(0, 2).join(' ').replace(/\/.*$/, '');
      if (!modelHsn[modKey]) modelHsn[modKey] = new Set();
      modelHsn[modKey].add(it.hsn);
    }
    for (const [mod, set] of Object.entries(modelHsn)) {
      if (set.size > 1) {
        const msg = `[${pdf.invNo}] PDF INFO: Model "${mod}" has multiple HSNs from Ajanta: ${[...set].join(', ')}`;
        ajantaIssues.push(msg); log('  ii ' + msg);
      }
    }

    // Match Tally Purchase voucher
    const matches = vouchers.filter(v => v.vchType === 'Purchase' && !v.isCancelled && !v.isDeleted && (
      v.ref.trim() === pdf.invNo || v.vchNo.trim() === pdf.invNo || v.narration.includes(pdf.invNo)
    ));
    if (matches.length === 0) {
      const msg = `[${pdf.invNo}] MISSING IN TALLY! Not found in Purchase vouchers.`;
      ajantaIssues.push(msg); log('  !! ' + msg);
      continue;
    }
    if (matches.length > 1) {
      const msg = `[${pdf.invNo}] DUPLICATE IN TALLY! Found ${matches.length} Purchase vouchers: ${matches.map(m => m.vchNo).join(', ')}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }

    const v = matches[0];
    const [dd, mm, yyyy] = pdf.invDate.split('.');
    const expectedDate = `${yyyy}${mm}${dd}`;
    log(`  TALLY Vch: #${v.vchNo} | Date: ${fmtDate(v.date)} | Ref: "${v.ref}" | RefDate: ${fmtDate(v.refDate)} | Party: "${v.partyName}" (GSTIN: ${v.partyGstin}) | PoS: "${v.placeOfSupply}" | State: "${v.stateName}" | Consignee: "${v.consigneeName}" (${v.consigneeGstin})`);
    log(`  TALLY Narration: "${v.narration}" | View: ${v.persistedView} | Optional: ${v.isOptional}`);

    // Header checks
    if (v.ref !== pdf.invNo) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Ref mismatch: "${v.ref}" vs "${pdf.invNo}"`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (v.date !== expectedDate) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Date mismatch: Tally ${fmtDate(v.date)} vs PDF ${pdf.invDate}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (v.refDate && v.refDate !== expectedDate) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] RefDate mismatch: Tally ${fmtDate(v.refDate)} vs PDF ${pdf.invDate}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (!v.refDate) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Missing Supplier Invoice Date (ReferenceDate)`;
      ajantaIssues.push(msg); log('  ** ' + msg);
    }
    if (v.isOptional) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] MARKED AS OPTIONAL!`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (v.partyGstin && v.partyGstin !== pdf.sellerGstin) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Party GSTIN mismatch: Tally "${v.partyGstin}" vs PDF "${pdf.sellerGstin}"`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (!v.partyName.toLowerCase().includes('ajanta')) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Wrong party ledger: "${v.partyName}"`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (v.placeOfSupply && !v.placeOfSupply.toLowerCase().includes('andhra')) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Place of Supply unusual: "${v.placeOfSupply}"`;
      ajantaIssues.push(msg); log('  ** ' + msg);
    }
    if (v.stateName && !v.stateName.toLowerCase().includes('west bengal')) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Party State unusual: "${v.stateName}" (expected West Bengal)`;
      ajantaIssues.push(msg); log('  ** ' + msg);
    }
    // Check consignee vs PDF Ship-To (only if Tally populated consignee)
    if (v.consigneeGstin && v.consigneeGstin !== pdf.shipGstin) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Consignee GSTIN mismatch: Tally "${v.consigneeGstin}" (${v.consigneeName}) vs PDF Ship-To "${pdf.shipGstin}" (${pdf.shipName})`;
      ajantaIssues.push(msg); log('  ** ' + msg);
    }
    // Check narration mentions wrong invoice no or typo
    if (v.narration && /\b1900\d{6}\b/.test(v.narration) && !v.narration.includes(pdf.invNo)) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Narration references different invoice no: "${v.narration}"`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }

    // Ledger entries checks (Taxable, IGST, CGST/SGST, RoundOff, Party Total)
    const partyLes = v.ledgerEntries.filter(le => le.ledgerName.toUpperCase() === v.partyName.toUpperCase());
    const tallyGrand = r2(partyLes.reduce((s, le) => s + le.amount, 0)); // Purchase party is Cr (positive)
    const igstLes = v.ledgerEntries.filter(le => /igst/i.test(le.ledgerName));
    const cgstLes = v.ledgerEntries.filter(le => /cgst/i.test(le.ledgerName));
    const sgstLes = v.ledgerEntries.filter(le => /sgst/i.test(le.ledgerName));
    const roLes = v.ledgerEntries.filter(le => /round/i.test(le.ledgerName));
    const purchLes = v.ledgerEntries.filter(le => /purchase/i.test(le.ledgerName));

    const tallyIgst = r2(-igstLes.reduce((s, le) => s + le.amount, 0)); // Dr is negative in Tally XML
    const tallyCgst = r2(-cgstLes.reduce((s, le) => s + le.amount, 0));
    const tallySgst = r2(-sgstLes.reduce((s, le) => s + le.amount, 0));
    const tallyRo = r2(-roLes.reduce((s, le) => s + le.amount, 0)); // +ve if Dr (added to total)
    const tallyTaxableLed = r2(-purchLes.reduce((s, le) => s + le.amount, 0));
    const tallyInvTaxable = r2(v.inventoryEntries.reduce((s, ie) => s + Math.abs(ie.amount), 0));
    const tallyTotalQty = v.inventoryEntries.reduce((s, ie) => s + ie.billedQty, 0);

    // Log all non-party ledger lines
    const otherLedgers = v.ledgerEntries.filter(le => le.ledgerName.toUpperCase() !== v.partyName.toUpperCase());
    log('  TALLY Ledgers:', otherLedgers.map(le => `${le.ledgerName}=${le.amount}`).join(' | '), `|| PARTY=${tallyGrand}`);

    if (Math.abs(tallyGrand - pdf.grandTotal) > 0.005) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] GRAND TOTAL mismatch: Tally ₹${tallyGrand} vs PDF ₹${pdf.grandTotal} (diff ₹${r2(tallyGrand - pdf.grandTotal)})`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (Math.abs(tallyInvTaxable - pdf.taxableTotal) > 0.005) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] TAXABLE TOTAL mismatch: Tally inv ₹${tallyInvTaxable} (ledger ₹${tallyTaxableLed}) vs PDF ₹${pdf.taxableTotal}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (Math.abs(tallyIgst - (pdf.igstAmt || 0)) > 0.005) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] IGST mismatch: Tally ₹${tallyIgst} vs PDF ₹${pdf.igstAmt}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (tallyCgst !== 0 || tallySgst !== 0) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] WRONG TAX HEAD: CGST=${tallyCgst}, SGST=${tallySgst} used on inter-state WB->AP purchase!`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (Math.abs(tallyRo - pdf.roundOff) > 0.005) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] ROUND-OFF mismatch: Tally ₹${tallyRo} vs PDF ₹${pdf.roundOff}`;
      ajantaIssues.push(msg); log('  ** ' + msg);
    }
    if (tallyTotalQty !== pdf.totalPairs) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] TOTAL PAIRS mismatch: Tally ${tallyTotalQty} vs PDF ${pdf.totalPairs}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    if (v.inventoryEntries.length !== pdf.items.length) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] LINE COUNT mismatch: Tally ${v.inventoryEntries.length} vs PDF ${pdf.items.length}`;
      ajantaIssues.push(msg); log('  !! ' + msg);
    }
    // Check Bill-wise allocations on Party ledger
    const billAllocs = partyLes.flatMap(le => le.billAllocations);
    if (billAllocs.length === 0) {
      const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Missing Bill-wise allocation on party ledger!`;
      ajantaIssues.push(msg); log('  ** ' + msg);
    } else {
      for (const ba of billAllocs) {
        if (ba.name !== pdf.invNo) {
          const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Bill ref mismatch: "${ba.name}" (${ba.billType}, ${ba.amount}) vs "${pdf.invNo}"`;
          ajantaIssues.push(msg); log('  ** ' + msg);
        }
        if (Math.abs(ba.amount - tallyGrand) > 0.01) {
          const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] Bill allocation amt mismatch: ${ba.amount} vs ${tallyGrand}`;
          ajantaIssues.push(msg); log('  !! ' + msg);
        }
      }
    }

    // Check line-by-line matching (by exact amount+qty, fallback greedy)
    const usedTallyIdx = new Set();
    for (let pi = 0; pi < pdf.items.length; pi++) {
      const pit = pdf.items[pi];
      // Find matching tally line
      let bestIdx = -1;
      let bestScore = -1;
      for (let ti = 0; ti < v.inventoryEntries.length; ti++) {
        if (usedTallyIdx.has(ti)) continue;
        const tie = v.inventoryEntries[ti];
        let score = 0;
        if (Math.abs(Math.abs(tie.amount) - pit.amount) < 0.02) score += 10;
        if (tie.billedQty === pit.pairs) score += 5;
        if (Math.abs(tie.rate - pit.rate) < 0.02) score += 5;
        if (canonLoose(tie.stockItemName) === canonLoose(pit.desc)) score += 20;
        else if (canonLoose(tie.stockItemName).includes(canonLoose(pit.desc.slice(0, 12)))) score += 3;
        if (score > bestScore) { bestScore = score; bestIdx = ti; }
      }
      if (bestIdx === -1) {
        const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] UNMATCHED PDF LINE: ${pit.desc} | HSN ${pit.hsn} | ${pit.pairs} PRS @ ${pit.rate} = ${pit.amount}`;
        ajantaIssues.push(msg); log('  !! ' + msg);
        continue;
      }
      usedTallyIdx.add(bestIdx);
      const tie = v.inventoryEntries[bestIdx];
      const sm = stockMap.get(tie.stockItemName.toUpperCase());
      const itemHsn = sm ? sm.effHsn : '';
      const itemGst = sm ? sm.effGst : null;
      const vchHsn = tie.gstHsnName;

      const diffs = [];
      if (tie.billedQty !== pit.pairs || tie.actualQty !== pit.pairs) diffs.push(`QTY Tally=${tie.billedQtyStr}(act:${tie.actualQtyStr}) vs PDF=${pit.pairs}`);
      if (Math.abs(tie.rate - pit.rate) > 0.005) diffs.push(`RATE Tally=${tie.rate} vs PDF=${pit.rate}`);
      if (Math.abs(Math.abs(tie.amount) - pit.amount) > 0.01) diffs.push(`AMT Tally=${Math.abs(tie.amount)} vs PDF=${pit.amount}`);
      if (tie.discount !== 0) diffs.push(`DISCOUNT=${tie.discount}%`);
      if (!sm) diffs.push('STOCK ITEM NOT IN MASTER?!');
      if (itemHsn !== pit.hsn) diffs.push(`HSN_MASTER="${itemHsn || 'BLANK'}" (src:${sm?.hsnSrc || '-'}) vs PDF="${pit.hsn}"`);
      if (vchHsn && vchHsn !== pit.hsn) diffs.push(`HSN_VCH="${vchHsn}" vs PDF="${pit.hsn}"`);
      if (itemGst !== 5) diffs.push(`GST_MASTER=${itemGst === null ? 'BLANK' : itemGst + '%'} (expected 5%)`);
      if (canonLoose(tie.stockItemName) !== canonLoose(pit.desc)) {
        // Only flag if genuinely different wording, not just hyphen/space/hash/B1
        diffs.push(`NAME_DIFF Tally="${tie.stockItemName}" vs PDF="${pit.desc}"`);
      }
      // Check accounting allocation ledger
      const accNames = tie.accAllocs.map(a => a.ledgerName).join(', ');
      if (accNames && !accNames.toLowerCase().includes('inter') && !accNames.toLowerCase().includes('5%')) {
        diffs.push(`PURCH_LED="${accNames}"`);
      }
      // Check units
      if (sm && sm.baseUnit && !['PRS', 'PAIRS', 'PR'].includes(sm.baseUnit.toUpperCase())) {
        diffs.push(`UNIT="${sm.baseUnit}"`);
      }
      // Check godown/batch
      const gods = tie.batchAllocs.map(b => b.godown).filter(Boolean).join(',');

      if (diffs.length > 0) {
        const isOnlyMinorName = diffs.every(d => d.startsWith('NAME_DIFF'));
        const sev = isOnlyMinorName ? '??' : '!!';
        if (!isOnlyMinorName) ajantaIssues.push(`[${pdf.invNo} -> Vch ${v.vchNo}] Line "${tie.stockItemName}": ${diffs.join(' | ')}`);
        log(`  ${sev} Line ${pi + 1}: Tally="${tie.stockItemName}" | ${tie.billedQty} ${tie.unit} @ ${tie.rate} = ${Math.abs(tie.amount)} | HSN(M:${itemHsn}, V:${vchHsn || '-'}) GST:${itemGst}% | Godown:${gods || '-'}`);
        for (const d of diffs) log(`       -> ${d}`);
      } else {
        log(`  OK Line ${pi + 1}: "${tie.stockItemName}" | ${tie.billedQty} ${tie.unit} @ ${tie.rate} = ${Math.abs(tie.amount)} | HSN:${itemHsn} | GST:${itemGst}% | Godown:${gods || '-'}`);
      }
    }
    for (let ti = 0; ti < v.inventoryEntries.length; ti++) {
      if (!usedTallyIdx.has(ti)) {
        const tie = v.inventoryEntries[ti];
        const msg = `[${pdf.invNo} -> Vch ${v.vchNo}] EXTRA TALLY LINE: "${tie.stockItemName}" | ${tie.billedQtyStr} @ ${tie.rateStr} = ${tie.amount}`;
        ajantaIssues.push(msg); log('  !! ' + msg);
      }
    }

    // Check linked Sales Invoice in Tally!
    const salesMatches = vouchers.filter(sv => sv.vchType === 'Sales' && !sv.isCancelled && !sv.isDeleted && sv.ref.trim() === pdf.invNo);
    if (salesMatches.length > 0) {
      for (const sv of salesMatches) {
        const sPartyLes = sv.ledgerEntries.filter(le => le.ledgerName.toUpperCase() === sv.partyName.toUpperCase());
        const sGrand = r2(-sPartyLes.reduce((s, le) => s + le.amount, 0));
        const sQty = sv.inventoryEntries.reduce((s, ie) => s + ie.billedQty, 0);
        const sTaxable = r2(sv.inventoryEntries.reduce((s, ie) => s + Math.abs(ie.amount), 0));
        const diff = r2(sGrand - tallyGrand);
        const qtyDiff = sQty - tallyTotalQty;
        const flag = diff < -0.5 || qtyDiff !== 0 ? '!!' : (diff < 0 ? '**' : 'OK');
        log(`  ${flag} Linked Sales ${sv.vchNo} (${fmtDate(sv.date)} -> ${sv.partyName}): Qty=${sQty} (diff ${qtyDiff}), Taxable=₹${sTaxable}, Gross=₹${sGrand} (vs Purch ₹${tallyGrand}, margin=₹${diff})`);
        if (diff < 0 || qtyDiff !== 0) {
          ajantaIssues.push(`[${pdf.invNo} -> Sales ${sv.vchNo}] Sale BELOW Purchase or Qty mismatch! Sale ₹${sGrand} (${sQty} prs) vs Purch ₹${tallyGrand} (${tallyTotalQty} prs), diff ₹${diff}`);
        }
        // Check if sold items match purchased items
        const pItems = new Set(v.inventoryEntries.map(e => e.stockItemName.toUpperCase()));
        for (const sie of sv.inventoryEntries) {
          if (!pItems.has(sie.stockItemName.toUpperCase())) {
            log(`     !! Sales item NOT in Purchase: "${sie.stockItemName}" (${sie.billedQty} @ ${sie.rate})`);
            ajantaIssues.push(`[${pdf.invNo} -> Sales ${sv.vchNo}] Sold item "${sie.stockItemName}" not on Purchase ${v.vchNo}`);
          }
        }
      }
    } else {
      log(`  ii No linked Sales voucher yet in Tally for ref ${pdf.invNo}`);
    }
  }

  // =========================================================================
  // PART 2: GENERAL AUDIT OF ALL TALLY VOUCHERS, LEDGERS, STOCK, GST
  // =========================================================================
  log('\n=========================================================================');
  log('PART 2: GENERAL TALLY ACCOUNTING AUDIT (ALL 374 VOUCHERS, 50 LEDGERS, 741 ITEMS)');
  log('=========================================================================');

  // 2A. Voucher counts by type & status
  const byType = {};
  let cancelledCount = 0, optionalCount = 0, deletedCount = 0;
  for (const v of vouchers) {
    byType[v.vchType] = (byType[v.vchType] || 0) + 1;
    if (v.isCancelled) cancelledCount++;
    if (v.isOptional) optionalCount++;
    if (v.isDeleted) deletedCount++;
  }
  log('\n--- 2A. VOUCHER SUMMARY ---');
  log('By Type:', JSON.stringify(byType));
  log(`Cancelled: ${cancelledCount} | Optional: ${optionalCount} | Deleted: ${deletedCount}`);
  if (cancelledCount + optionalCount + deletedCount > 0) {
    for (const v of vouchers.filter(x => x.isCancelled || x.isOptional || x.isDeleted)) {
      log(`  FLAG: ${fmtDate(v.date)} | ${v.vchType} #${v.vchNo} | ${v.partyName} | Ref:${v.ref} | Cancelled:${v.isCancelled} Opt:${v.isOptional} Del:${v.isDeleted} | Narr:"${v.narration}"`);
    }
  }

  // 2B. Unbalanced vouchers & date anomalies
  log('\n--- 2B. DOUBLE-ENTRY BALANCE & DATE CHECKS ---');
  let unbalancedCount = 0;
  let zeroAmtCount = 0;
  const activeVouchers = vouchers.filter(v => !v.isCancelled && !v.isDeleted && !v.isOptional);
  for (const v of activeVouchers) {
    const sum = r2(v.ledgerEntries.reduce((s, le) => s + le.amount, 0));
    if (Math.abs(sum) > 0.01) {
      unbalancedCount++;
      log(`  !! UNBALANCED: ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} (${v.partyName}): sum=${sum}`);
    }
    if (v.ledgerEntries.length === 0) {
      log(`  !! NO LEDGER ENTRIES: ${fmtDate(v.date)} ${v.vchType} #${v.vchNo}`);
    }
    const totalAbs = v.ledgerEntries.reduce((s, le) => s + Math.abs(le.amount), 0);
    if (totalAbs === 0) {
      zeroAmtCount++;
      log(`  ** ZERO AMOUNT: ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} (${v.partyName})`);
    }
    if (v.date < data.company.booksFrom) {
      log(`  !! PRE-BOOKS DATE: ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} (BooksFrom ${fmtDate(data.company.booksFrom)})`);
    }
    if (v.date > '20261219') {
      log(`  !! FUTURE DATE: ${fmtDate(v.date)} ${v.vchType} #${v.vchNo}`);
    }
  }
  log(`Unbalanced active vouchers: ${unbalancedCount} | Zero-amount: ${zeroAmtCount}`);

  // 2C. Voucher numbering gaps & duplicates per type
  log('\n--- 2C. VOUCHER NUMBERING GAPS & DUPLICATES ---');
  const vByType = {};
  for (const v of vouchers) {
    if (!vByType[v.vchType]) vByType[v.vchType] = [];
    vByType[v.vchType].push(v);
  }
  for (const [vt, list] of Object.entries(vByType)) {
    const counts = {};
    const nums = [];
    for (const v of list) {
      counts[v.vchNo] = (counts[v.vchNo] || 0) + 1;
      const m = v.vchNo.match(/(\d+)$/);
      if (m) nums.push({ n: parseInt(m[1], 10), raw: v.vchNo, date: v.date, cancelled: v.isCancelled });
    }
    const dups = Object.entries(counts).filter(([, c]) => c > 1);
    if (dups.length) log(`  !! DUPLICATE VCH NUMBERS in ${vt}: ${dups.map(([k,c]) => `${k}(x${c})`).join(', ')}`);
    const uniqueNums = [...new Set(nums.map(x => x.n))].sort((a, b) => a - b);
    const gaps = [];
    if (uniqueNums.length > 0) {
      for (let i = uniqueNums[0]; i <= uniqueNums[uniqueNums.length - 1]; i++) {
        if (!uniqueNums.includes(i)) gaps.push(i);
      }
      log(`  ${vt}: ${list.length} vchs, range ${uniqueNums[0]}..${uniqueNums[uniqueNums.length - 1]}${gaps.length ? `, GAPS: ${gaps.join(', ')}` : ' (contiguous)'}`);
    } else {
      log(`  ${vt}: ${list.length} vchs (non-numeric)`);
    }
  }

  // 2D. Duplicate Supplier/Customer References & Missing References
  log('\n--- 2D. DUPLICATE & MISSING REFERENCES ---');
  const refMap = new Map();
  let missingPurchRef = 0, missingSalesRef = 0;
  for (const v of activeVouchers) {
    if (v.vchType === 'Purchase' && !v.ref) {
      missingPurchRef++;
      log(`  !! Missing Ref on Purchase #${v.vchNo} (${fmtDate(v.date)}, ${v.partyName})`);
    }
    if (v.vchType === 'Sales' && !v.ref) {
      missingSalesRef++;
      log(`  ** Missing Ref on Sales #${v.vchNo} (${fmtDate(v.date)}, ${v.partyName})`);
    }
    if (v.ref && (v.vchType === 'Purchase' || v.vchType === 'Sales' || v.vchType === 'Debit Note' || v.vchType === 'Credit Note')) {
      const k = `${v.vchType}|${v.partyName.toUpperCase()}|${v.ref.trim().toUpperCase()}`;
      if (!refMap.has(k)) refMap.set(k, []);
      refMap.get(k).push(v);
    }
  }
  for (const [k, list] of refMap.entries()) {
    if (list.length > 1) {
      log(`  !! DUPLICATE REF: ${k} -> ${list.map(v => `#${v.vchNo}(${fmtDate(v.date)}, ₹${v.headerAmt})`).join(', ')}`);
    }
  }
  log(`Missing Ref counts: Purchase=${missingPurchRef}, Sales=${missingSalesRef}`);

  // 2E. 2-STEP LEDGER BALANCE VERIFICATION (GEMINI.md Rule 5!)
  log('\n--- 2E. 2-STEP LEDGER CLOSING BALANCE VERIFICATION ---');
  const ledTotals = new Map(); // nameUpper -> { dr, cr, vchCount, multiLineVchs }
  for (const v of activeVouchers) {
    const lineCountByLed = {};
    for (const le of v.ledgerEntries) {
      const k = le.ledgerName.toUpperCase();
      if (!ledTotals.has(k)) ledTotals.set(k, { name: le.ledgerName, dr: 0, cr: 0, vchCount: 0, multiLines: [] });
      const st = ledTotals.get(k);
      if (le.amount < 0) st.dr += Math.abs(le.amount);
      else st.cr += le.amount;
      lineCountByLed[k] = (lineCountByLed[k] || 0) + 1;
    }
    for (const [k, c] of Object.entries(lineCountByLed)) {
      ledTotals.get(k).vchCount++;
      if (c > 1 && (v.vchType === 'Receipt' || v.vchType === 'Payment' || v.vchType === 'Journal' || v.vchType === 'Contra')) {
        ledTotals.get(k).multiLines.push(`${v.vchType}#${v.vchNo}(${fmtDate(v.date)},${c} lines)`);
      }
    }
  }

  let mismatchCount = 0;
  log('  [Ledger | Parent | Tally Open | Sum Dr | Sum Cr | Calc Close | Tally Close | Status]');
  for (const l of ledgersList.sort((a,b) => a.parent.localeCompare(b.parent) || a.name.localeCompare(b.name))) {
    const st = ledTotals.get(l.name.toUpperCase()) || { dr: 0, cr: 0, multiLines: [] };
    // Tally sign convention: OpeningBalance & ClosingBalance are negative for Dr, positive for Cr
    const calcClose = r2(l.openingBalance - st.dr + st.cr);
    const diff = r2(calcClose - l.closingBalance);
    const isMismatch = Math.abs(diff) > 0.02;
    if (isMismatch) mismatchCount++;
    const tag = isMismatch ? '!! MISMATCH' : 'OK';
    const balStr = (n) => n === 0 ? '0.00' : (n < 0 ? `${Math.abs(n).toFixed(2)} Dr` : `${n.toFixed(2)} Cr`);
    if (l.closingBalance !== 0 || st.dr !== 0 || st.cr !== 0 || isMismatch) {
      log(`  ${tag} | ${l.name} (${l.parent}) | Op:${balStr(l.openingBalance)} | Dr:${st.dr.toFixed(2)} | Cr:${st.cr.toFixed(2)} | Calc:${balStr(calcClose)} | Tally:${balStr(l.closingBalance)}${isMismatch ? ' DIFF=' + diff : ''}${st.multiLines.length ? ' [MULTI: ' + st.multiLines.join(',') + ']' : ''}`);
    }
  }
  log(`Ledger closing balance mismatches: ${mismatchCount}`);

  // Abnormal balances check
  log('\n--- 2F. ABNORMAL LEDGER BALANCES & GSTIN / STATE TYPO CHECKS ---');
  const gstinRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  const stateCodeMap = { '19': 'West Bengal', '21': 'Odisha', '37': 'Andhra Pradesh', '27': 'Maharashtra', '24': 'Gujarat', '07': 'Delhi', '29': 'Karnataka', '33': 'Tamil Nadu', '36': 'Telangana', '10': 'Bihar', '20': 'Jharkhand', '18': 'Assam', '09': 'Uttar Pradesh' };
  for (const l of ledgersList) {
    if (isUnder(l.parent, 'Sundry Debtors') && l.closingBalance > 0.01) {
      log(`  ** DEBTOR WITH CR (ADVANCE) BALANCE: ${l.name} = ₹${l.closingBalance.toFixed(2)} Cr`);
    }
    if (isUnder(l.parent, 'Sundry Creditors') && l.closingBalance < -0.01) {
      log(`  ** CREDITOR WITH DR (ADVANCE) BALANCE: ${l.name} = ₹${Math.abs(l.closingBalance).toFixed(2)} Dr`);
    }
    if ((isUnder(l.parent, 'Cash-in-Hand') || isUnder(l.parent, 'Bank Accounts')) && l.closingBalance > 0.01) {
      log(`  !! NEGATIVE CASH/BANK: ${l.name} = ₹${l.closingBalance.toFixed(2)} Cr`);
    }
    if (/suspense/i.test(l.name) && Math.abs(l.closingBalance) > 0.01) {
      log(`  !! NON-ZERO SUSPENSE: ${l.name} = ${l.closingBalance}`);
    }
    if (isUnder(l.parent, 'Sundry Debtors') || isUnder(l.parent, 'Sundry Creditors')) {
      if (!l.gstin) log(`  ** MISSING GSTIN: ${l.name} (${l.parent}, RegType: ${l.regType || '-'}, State: ${l.state || '-'})`);
      else {
        if (!gstinRegex.test(l.gstin)) log(`  !! INVALID GSTIN FORMAT: ${l.name} -> "${l.gstin}"`);
        else {
          const code = l.gstin.slice(0, 2);
          const expState = stateCodeMap[code];
          if (expState && l.state && !l.state.toLowerCase().includes(expState.toLowerCase())) {
            log(`  !! GSTIN-STATE MISMATCH: ${l.name} -> GSTIN "${l.gstin}" (${expState}) vs State "${l.state}"`);
          }
          if (!l.state) log(`  ** MISSING STATE: ${l.name} (GSTIN ${l.gstin})`);
        }
      }
      // Check typo/trailing spaces
      if (l.name !== l.name.trim() || /\s{2,}/.test(l.name)) log(`  ** NAME SPACING: "${l.name}"`);
    }
  }

  // 2G. GST Tax-Head, Tax-Rate & Place-of-Supply Audit on ALL Purchase / Sales / DN / CN
  log('\n--- 2G. GST AUDIT ON ALL PURCHASE, SALES, DEBIT NOTE & CREDIT NOTE VOUCHERS ---');
  let gstIssues = 0;
  for (const v of activeVouchers) {
    if (!['Purchase', 'Sales', 'Debit Note', 'Credit Note'].includes(v.vchType)) continue;
    const led = ledgersMap.get(v.partyName.toUpperCase());
    const gstin = v.partyGstin || led?.gstin || '';
    const partyStateCode = gstin ? gstin.slice(0, 2) : '';
    const isInterState = partyStateCode && partyStateCode !== '37';
    const isIntraState = partyStateCode === '37';

    const igstAmt = r2(v.ledgerEntries.filter(le => /igst/i.test(le.ledgerName)).reduce((s, le) => s + Math.abs(le.amount), 0));
    const cgstAmt = r2(v.ledgerEntries.filter(le => /cgst/i.test(le.ledgerName)).reduce((s, le) => s + Math.abs(le.amount), 0));
    const sgstAmt = r2(v.ledgerEntries.filter(le => /sgst/i.test(le.ledgerName)).reduce((s, le) => s + Math.abs(le.amount), 0));
    const totalTax = r2(igstAmt + cgstAmt + sgstAmt);
    const invTaxable = r2(v.inventoryEntries.reduce((s, ie) => s + Math.abs(ie.amount), 0));
    const ledgerTaxable = r2(v.ledgerEntries.filter(le => /purchase|sales|discount|scheme|rate diff|credit note|debit note|incentive|claim/i.test(le.ledgerName) && !/igst|cgst|sgst|round/i.test(le.ledgerName)).reduce((s, le) => s + Math.abs(le.amount), 0));
    const roAmt = r2(v.ledgerEntries.filter(le => /round/i.test(le.ledgerName)).reduce((s, le) => s + le.amount, 0));

    // Wrong GST head?
    if (isInterState && (cgstAmt > 0 || sgstAmt > 0)) {
      gstIssues++;
      log(`  !! WRONG TAX (CGST/SGST on Inter-state ${partyStateCode}): ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} ${v.partyName} | Ref:${v.ref} | CGST=${cgstAmt} SGST=${sgstAmt} IGST=${igstAmt}`);
    }
    if (isIntraState && igstAmt > 0) {
      gstIssues++;
      log(`  !! WRONG TAX (IGST on Intra-state AP 37): ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} ${v.partyName} | Ref:${v.ref} | IGST=${igstAmt}`);
    }
    if (Math.abs(cgstAmt - sgstAmt) > 0.02) {
      gstIssues++;
      log(`  !! CGST != SGST: ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} ${v.partyName} | CGST=${cgstAmt} SGST=${sgstAmt}`);
    }
    // Check effective GST rate for item invoices (Purchase / Sales)
    if (v.vchType === 'Purchase' || v.vchType === 'Sales') {
      const base = invTaxable || ledgerTaxable;
      if (base > 0) {
        const effRate = r2((totalTax / base) * 100);
        if (Math.abs(effRate - 5.0) > 0.08) {
          gstIssues++;
          log(`  !! NON-5% GST (${effRate}%): ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} ${v.partyName} | Ref:${v.ref} | Base=${base} Tax=${totalTax} (IGST=${igstAmt}, C=${cgstAmt}, S=${sgstAmt})`);
        }
      }
      if (Math.abs(roAmt) > 1.0) {
        gstIssues++;
        log(`  ** LARGE ROUND-OFF (₹${roAmt}): ${fmtDate(v.date)} ${v.vchType} #${v.vchNo} ${v.partyName} | Ref:${v.ref}`);
      }
      if (v.inventoryEntries.length === 0) {
        gstIssues++;
        log(`  ** NO INVENTORY ITEMS on ${v.vchType} #${v.vchNo} (${fmtDate(v.date)}, ${v.partyName}, Ref:${v.ref})`);
      }
      // Check wrong Purchase/Sales accounting ledger name (local vs interstate)
      const acLedgers = v.ledgerEntries.filter(le => /^(local|inter)/i.test(le.ledgerName) || /sales @|purchase @/i.test(le.ledgerName));
      for (const al of acLedgers) {
        if (isInterState && /local|intra/i.test(al.ledgerName)) {
          gstIssues++;
          log(`  !! WRONG ACCT LEDGER "${al.ledgerName}" on Inter-state ${v.vchType} #${v.vchNo} (${v.partyName})`);
        }
        if (isIntraState && /inter/i.test(al.ledgerName)) {
          gstIssues++;
          log(`  !! WRONG ACCT LEDGER "${al.ledgerName}" on Intra-state ${v.vchType} #${v.vchNo} (${v.partyName})`);
        }
      }
    }
    // Check Debit Note / Credit Note tax sanity
    if (v.vchType === 'Debit Note' || v.vchType === 'Credit Note') {
      const base = ledgerTaxable || invTaxable;
      const effRate = base > 0 ? r2((totalTax / base) * 100) : 0;
      log(`  [DN/CN] ${fmtDate(v.date)} ${v.vchType.padEnd(11)} #${v.vchNo.padEnd(3)} | ${v.partyName.slice(0,28).padEnd(28)} | Ref:${v.ref || '-'} | Base:${base.toFixed(2)} Tax:${totalTax.toFixed(2)} (${effRate}%) | Gross:${Math.abs(v.headerAmt).toFixed(2)} | Narr:"${v.narration}"`);
    }
  }
  log(`GST / Tax-head / rate issues flagged: ${gstIssues}`);

  // 2H. Stock Item Master Audit (all 741 items!)
  log('\n--- 2H. STOCK ITEM MASTER AUDIT (HSN, GST, UNITS, DUPLICATES, NEGATIVE STOCK) ---');
  let missingHsn = [], badHsn = [], non5Gst = [], negStock = [], posStock = [];
  const canonMap = new Map();
  const hsnDist = {};
  const modelHsnMap = new Map();
  for (const sm of stockList) {
    if (!sm.effHsn) missingHsn.push(sm);
    else {
      hsnDist[sm.effHsn] = (hsnDist[sm.effHsn] || 0) + 1;
      if (!/^\d{4}$|^\d{6}$|^\d{8}$/.test(sm.effHsn)) badHsn.push(sm);
    }
    if (sm.effGst !== 5) non5Gst.push(sm);
    if (sm.closeQty < -0.001) negStock.push(sm);
    if (sm.closeQty > 0.001) posStock.push(sm);

    const ck = canonLoose(sm.name);
    if (!canonMap.has(ck)) canonMap.set(ck, []);
    canonMap.get(ck).push(sm.name);

    // Track HSN by model prefix (ignore trailing size/color where obvious)
    const mMatch = sm.name.match(/^([A-Z0-9\s]+?)(?:\s+SZ|\s+\d|\s*\()/i);
    if (sm.effHsn && mMatch && mMatch[1].trim().length >= 5) {
      const mk = mMatch[1].trim().toUpperCase().replace(/\s+/g, ' ');
      if (!modelHsnMap.has(mk)) modelHsnMap.set(mk, {});
      modelHsnMap.get(mk)[sm.effHsn] = (modelHsnMap.get(mk)[sm.effHsn] || 0) + 1;
    }
  }
  log(`HSN Distribution across 741 items:`, JSON.stringify(hsnDist));
  log(`Missing HSN items: ${missingHsn.length}`);
  if (missingHsn.length) missingHsn.slice(0, 30).forEach(s => log(`  !! NO HSN: "${s.name}" (Group: ${s.parent}, CloseQty: ${s.closeQty})`));
  if (missingHsn.length > 30) log(`  ... and ${missingHsn.length - 30} more`);

  log(`Invalid HSN format items: ${badHsn.length}`);
  badHsn.forEach(s => log(`  !! BAD HSN: "${s.name}" -> "${s.effHsn}"`));

  log(`Non-5% GST items: ${non5Gst.length}`);
  non5Gst.slice(0, 30).forEach(s => log(`  !! GST=${s.effGst === null ? 'BLANK' : s.effGst + '%'}: "${s.name}" (Group: ${s.parent}, HSN: ${s.effHsn}, Taxability: ${s.taxability}, CloseQty: ${s.closeQty})`));
  if (non5Gst.length > 30) log(`  ... and ${non5Gst.length - 30} more`);

  const dupCanon = [...canonMap.entries()].filter(([, arr]) => arr.length > 1);
  log(`Near-duplicate stock item names (same alphanumeric key): ${dupCanon.length}`);
  for (const [k, names] of dupCanon) log(`  ** NEAR-DUP: ${names.map(n => `"${n}"`).join('  <-->  ')}`);

  log(`Negative closing stock items: ${negStock.length}`);
  negStock.forEach(s => log(`  !! NEG STOCK: "${s.name}" = ${s.closeBal} (Val: ${s.closeVal})`));

  log(`Positive closing stock items: ${posStock.length}`);
  // Distinguish items purchased on 18-19 Dec (unsold new bills) vs older unsold stock!
  const dec1819Items = new Set();
  for (const v of activeVouchers) {
    if (v.vchType === 'Purchase' && v.date >= '20261218') {
      for (const ie of v.inventoryEntries) dec1819Items.add(ie.stockItemName.toUpperCase());
    }
  }
  const olderPosStock = posStock.filter(s => !dec1819Items.has(s.name.toUpperCase()));
  log(`  (From 18-19 Dec new Purchases not yet billed out: ${posStock.length - olderPosStock.length} | OLDER leftover stock: ${olderPosStock.length})`);
  for (const s of olderPosStock) {
    log(`  ** OLD STOCK: "${s.name}" = ${s.closeBal} (Val: ₹${Math.abs(s.closeVal).toFixed(2)}, In: ${s.inQty}, Out: ${s.outQty})`);
  }

  // Model prefix HSN inconsistencies
  const incModels = [...modelHsnMap.entries()].filter(([, obj]) => Object.keys(obj).length > 1);
  log(`Models with >1 HSN across variants: ${incModels.length}`);
  for (const [mk, obj] of incModels.slice(0, 20)) log(`  ii MODEL "${mk}": ${JSON.stringify(obj)}`);

  // Stock Group HSN/GST config
  log('\nStock Groups config:');
  for (const [, sg] of stockGroupsMap) {
    log(`  Group "${sg.name}" (parent: ${sg.parent || '-'}) | HSN: "${sg.hsn}" (src:${sg.hsnSrc}) | GST: ${sg.gstRate}% (${sg.taxability}, src:${sg.gstSrc})`);
  }

  // 2I. Back-to-Back Purchase vs Sales Reconciliation (ALL FY 2026-27!)
  log('\n--- 2I. ALL PURCHASES <-> SALES BACK-TO-BACK RECONCILIATION ---');
  const purchByRef = new Map();
  const salesByRef = new Map();
  for (const v of activeVouchers) {
    if (v.vchType === 'Purchase') {
      const k = v.ref.trim().toUpperCase();
      if (!purchByRef.has(k)) purchByRef.set(k, []);
      purchByRef.get(k).push(v);
    } else if (v.vchType === 'Sales') {
      const k = v.ref.trim().toUpperCase();
      if (!salesByRef.has(k)) salesByRef.set(k, []);
      salesByRef.get(k).push(v);
    }
  }
  let unmatchedPurch = 0, unmatchedSales = 0, underSold = 0, qtyMismatch = 0;
  for (const [ref, pList] of [...purchByRef.entries()].sort()) {
    const sList = salesByRef.get(ref) || [];
    const pGross = r2(pList.reduce((s, v) => s + Math.abs(v.headerAmt), 0));
    const pQty = pList.reduce((s, v) => s + v.inventoryEntries.reduce((qs, ie) => qs + ie.billedQty, 0), 0);
    if (sList.length === 0) {
      unmatchedPurch++;
      const p0 = pList[0];
      log(`  ** UNSOLD PURCHASE: Ref "${ref}" | #${p0.vchNo} (${fmtDate(p0.date)}) | ${p0.partyName} | Qty:${pQty} | ₹${pGross}`);
    } else {
      const sGross = r2(sList.reduce((s, v) => s + Math.abs(v.headerAmt), 0));
      const sQty = sList.reduce((s, v) => s + v.inventoryEntries.reduce((qs, ie) => qs + ie.billedQty, 0), 0);
      const diff = r2(sGross - pGross);
      if (sQty !== pQty) {
        qtyMismatch++;
        log(`  !! QTY MISMATCH: Ref "${ref}" | P#${pList.map(x=>x.vchNo).join(',')} (${pQty}) vs S#${sList.map(x=>x.vchNo).join(',')} (${sQty}) | P₹${pGross} S₹${sGross}`);
      }
      if (diff < -1.0) {
        underSold++;
        log(`  ** SOLD BELOW PURCHASE: Ref "${ref}" | P#${pList[0].vchNo} (${fmtDate(pList[0].date)}) ₹${pGross} vs S#${sList[0].vchNo} (${fmtDate(sList[0].date)}) ₹${sGross} | Diff: ₹${diff} (${sList[0].partyName})`);
      }
    }
  }
  for (const [ref, sList] of [...salesByRef.entries()].sort()) {
    if (!purchByRef.has(ref)) {
      unmatchedSales++;
      const s0 = sList[0];
      log(`  !! SALES WITHOUT PURCHASE REF: Ref "${ref}" | #${s0.vchNo} (${fmtDate(s0.date)}) | ${s0.partyName} | ₹${Math.abs(s0.headerAmt)}`);
    }
  }
  log(`Back-to-back summary: Unsold Purchases=${unmatchedPurch} | Sales w/o Purchase Ref=${unmatchedSales} | Qty Mismatches=${qtyMismatch} | Sold Below Purchase (>₹1)=${underSold}`);

  // 2J. Ajanta Statement (up to 16-12-2026) vs Tally Ledger Cross-Check
  log('\n--- 2J. AJANTA STATEMENT (01-10 to 16-12-2026) VS TALLY ---');
  const ajantaVchs = activeVouchers.filter(v => v.partyName.toUpperCase().includes('AJANTA') || v.ledgerEntries.some(le => le.ledgerName.toUpperCase().includes('AJANTA')))
    .sort((a, b) => a.date.localeCompare(b.date));
  // Running balance from Tally
  const ajLed = ledgersList.find(l => l.name.toUpperCase().includes('AJANTA'));
  let run = ajLed ? ajLed.openingBalance : 0;
  let balUpTo16Dec = run;
  for (const v of ajantaVchs) {
    const netAj = v.ledgerEntries.filter(le => le.ledgerName.toUpperCase().includes('AJANTA')).reduce((s, le) => s + le.amount, 0);
    run = r2(run + netAj);
    if (v.date <= '20261216') balUpTo16Dec = run;
  }
  log(`Tally Ajanta balance as of 16-12-2026: ₹${balUpTo16Dec.toFixed(2)} Cr (Ajanta Statement 16-12-2026: ₹2,478,357.53 Dr) -> DIFF = ₹${r2(balUpTo16Dec - 2478357.53)}`);
  log(`Tally Ajanta balance as of 19-12-2026: ₹${run.toFixed(2)} Cr (Tally Ledger Closing: ₹${ajLed?.closingBalance.toFixed(2)})`);
  const after16 = ajantaVchs.filter(v => v.date > '20261216');
  log(`Ajanta entries after 16-12-2026 (${after16.length}):`);
  for (const v of after16) {
    const netAj = r2(v.ledgerEntries.filter(le => le.ledgerName.toUpperCase().includes('AJANTA')).reduce((s, le) => s + le.amount, 0));
    log(`  ${fmtDate(v.date)} | ${v.vchType} #${v.vchNo} | Ref: ${v.ref} | ${netAj.toFixed(2)}`);
  }

  // Also check 1900423285 (cancelled/reversed on Ajanta stmt) & every Oct-Dec line from statement
  const stmtText = fs.readFileSync(path.join(__dirname, 'ajanta_stmt_dec16.txt'), 'utf8');
  const stmtDocRe = /(\d{2}\.\d{2}\.\d{4})\s+(1[469]00\d{5,6})\s+(RV|DG|DZ)\b/g;
  const stmtDocs = [];
  let sm;
  while ((sm = stmtDocRe.exec(stmtText)) !== null) {
    stmtDocs.push({ date: sm[1], docNo: sm[2], type: sm[3] });
  }
  const uniqStmtDocs = [...new Map(stmtDocs.map(d => [d.docNo, d])).values()];
  const missingInTallyFromStmt = [];
  for (const d of uniqStmtDocs) {
    const found = ajantaVchs.some(v => v.ref.includes(d.docNo) || v.narration.includes(d.docNo) || (d.type === 'DZ' && v.vchType === 'Payment' && v.date === `${d.date.slice(6,10)}${d.date.slice(3,5)}${d.date.slice(0,2)}`));
    if (!found) missingInTallyFromStmt.push(d);
  }
  log(`Ajanta Statement docs (01-10 to 16-12): ${uniqStmtDocs.length} unique | Potentially missing in Tally: ${missingInTallyFromStmt.length}`);
  for (const d of missingInTallyFromStmt) log(`  ?? Stmt Doc check: ${d.date} | ${d.docNo} | ${d.type}`);

  // 2K. Ajanta Issues Summary
  log('\n=========================================================================');
  log(`SUMMARY OF PART 1 AJANTA ISSUES (${ajantaIssues.length} items):`);
  log('=========================================================================');
  for (const x of ajantaIssues) log(' - ' + x);

  const outFile = path.join(__dirname, 'full_audit_report_19dec.txt');
  fs.writeFileSync(outFile, report.join('\n'));
  console.log(`Audit complete! Report written to ${outFile} (${report.length} lines)`);
}

main();
