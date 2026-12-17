const fs = require('fs');
const path = require('path');
const { PDFParse } = require('../sync-engine/node_modules/pdf-parse');

const PURCHASES_DIR = path.join(__dirname, '..', 'user-documents-read-only-access', 'Purchases - last updated on 08-12-2026 at 17-42 hrs');
const SALES_DIR = path.join(__dirname, '..', 'user-documents-read-only-access', 'SKIL Sales', 'November');
const VOUCHERS_PATH = path.join(__dirname, '..', 'sync-engine', 'data', 'vouchers.json');

function num(s) {
  if (typeof s === 'number') return s;
  if (!s) return 0;
  return parseFloat(String(s).replace(/,/g, '')) || 0;
}
function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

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

async function getPdfText(filePath) {
  const parser = new PDFParse({ data: fs.readFileSync(filePath) });
  const res = await parser.getText();
  return res.text || '';
}

function parseAjantaPdf(text, filename) {
  const invNoM = text.match(/Inv\.\s*No\.\s*:\s*(\S+)/i);
  const invDateM = text.match(/Inv\.\s*Date\s*:\s*(\S+)/i);
  const shipToM = text.match(/Ship-To:\s*([\s\S]*?)Bill-To:/i);
  const shipToName = shipToM ? shipToM[1].split(/\r?\n/).map(s => s.trim()).filter(Boolean)[0] : '';
  const totalM = text.match(/To\s*\r?\ntal\s*\r?\n:\s*\r?\n([\d,]+)\s+([\d,]+)\s+([\d,]+\.\d{2})/i)
    || text.match(/Total\s*:\s*([\d,]+)\s+([\d,]+)\s+([\d,]+\.\d{2})/i);
  const grandM = text.match(/Grand Total:[\s\S]*?\r?\n([\d,]+\.\d{2})\r?\n/i);
  const gstM = text.match(/Integrated GST-OP\(5\.00%\)\s*Based On[\d.]+\s+([\d,]+\.\d{2})/i)
    || text.match(/(?:CGST|SGST|IGST)[^\n]*\s+([\d,]+\.\d{2})/gi);

  // Extract item rows: pack, cartons, pairs, mrp, rate, amount
  // Example:
  // H2UL58152560
  // 1AJ CUSHION 024 BLUE SZ-02X05
  // (60)/B1
  // HSN/SAC: 640220
  // 60 8 480 137.00 81.57 39,153.60
  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(\d+)\s+(\d+)\s+([\d,]+)\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})$/);
    if (m) {
      // look backward up to 5 lines for description (after HSN/SAC or dashed line)
      let descParts = [];
      for (let j = i - 1; j >= Math.max(0, i - 6); j--) {
        if (lines[j].startsWith('---') || lines[j].startsWith('Brand/Product')) break;
        if (lines[j].startsWith('HSN/SAC')) continue;
        descParts.unshift(lines[j]);
      }
      items.push({
        desc: descParts.join(' '),
        pack: num(m[1]),
        cartons: num(m[2]),
        pairs: num(m[3]),
        mrp: num(m[4]),
        rate: num(m[5]),
        amount: num(m[6]),
      });
    }
  }

  return {
    brand: 'Ajanta',
    filename,
    invNo: invNoM ? invNoM[1] : '',
    invDate: invDateM ? invDateM[1] : '',
    shipToName,
    cartons: totalM ? num(totalM[1]) : items.reduce((a, b) => a + b.cartons, 0),
    pairs: totalM ? num(totalM[2]) : items.reduce((a, b) => a + b.pairs, 0),
    taxable: totalM ? num(totalM[3]) : round2(items.reduce((a, b) => a + b.amount, 0)),
    grandTotal: grandM ? num(grandM[1]) : 0,
    items,
  };
}

function parseCubixPdf(text, filename) {
  const invNoM = text.match(/Invoice No\.\s+e-Way Bill No\.\s*\r?\n([^\s]+)\s+/i);
  const dateM = text.match(/Dated\s*\r?\n(\d+-[A-Za-z]+-\d+)/i);
  const shipToM = text.match(/Consignee \(Ship to\)\s*\r?\n([^\r\n]+)/i);
  const totalM = text.match(/Total\s+[ī₹]?([\d,]+\.\d{2})\s+(\d+)\s+pair\s+(\d+)\s+case/i);
  const taxableM = text.match(/6402\d+\s+[\d,]+\.\d{2}\s+[\d,]+\.\d{2}\s+5%\s+([\d,]+\.\d{2})/);

  // Only parse tax invoice pages (stop before e-Way Bill)
  const invPart = text.split(/\ne-Way Bill\n/)[0];
  const lines = invPart.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    // Match line ending with: 6,160.00\tpair\t154.00\t40 pair\t1 case\t279.00/pair\t640299
    const m = lines[i].match(/^([\d,]+\.\d{2})\s+pair\s+([\d,]+\.\d{2})\s+(\d+)\s+pair\s+(\d+)\s+case\s+([\d,]+\.\d{2})\/pair\s+\d+/i);
    if (m) {
      let descParts = [];
      for (let j = i - 1; j >= Math.max(0, i - 5); j--) {
        if (/^No\.\s+Marginal/i.test(lines[j]) || /^Sl\s+Description/i.test(lines[j]) || /^\d+\s+pair\s+\d+\s+case/i.test(lines[j]) || /6402\d+$/.test(lines[j])) break;
        descParts.unshift(lines[j]);
      }
      items.push({
        desc: descParts.join(' '),
        amount: num(m[1]),
        rate: num(m[2]),
        pairs: num(m[3]),
        cartons: num(m[4]),
        mrp: num(m[5]),
      });
    }
  }
  return {
    brand: 'Cubix',
    filename,
    invNo: invNoM ? invNoM[1] : '',
    invDate: dateM ? dateM[1] : '',
    shipToName: shipToM ? shipToM[1].trim() : '',
    cartons: totalM ? num(totalM[3]) : items.reduce((a, b) => a + b.cartons, 0),
    pairs: totalM ? num(totalM[2]) : items.reduce((a, b) => a + b.pairs, 0),
    taxable: taxableM ? num(taxableM[1]) : round2(items.reduce((a, b) => a + b.amount, 0)),
    grandTotal: totalM ? num(totalM[1]) : 0,
    items,
  };
}

function parseSalesPdf(text, filename) {
  const invNoM = text.match(/Invoice No\.:\s*(\S+)/i);
  const dateM = text.match(/Dated:\s*(\S+)/i);
  const buyerM = text.match(/Buyer \(Bill to\)\s*\r?\n([^\r\n]+)/i);
  const shipM = text.match(/Consignee \(Ship to\)\s*\r?\n([^\r\n]+)/i);
  const totalM = text.match(/Total\s+[ī₹]?([\d,]+\.\d{2})([\d,]+)\s+Pairs\s+(\d+)\s+Box/i);

  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const items = [];
  for (const line of lines) {
    // 1 AJ CUSHION 024 BLUE 02/05 MRP137/- 39,144.00\t37.50 %\tPairs\t130.48\t480 Pairs\t8 Box\t137.00/Pairs\t640220
    // Or without Disc%:
    // 1 CB 60601 GREY 01/04 MRP279/- 6,160.00\tPairs\t154.00\t40 Pairs\t1 Box\t279.00/Pairs\t640299
    const m = line.match(/^\d+\s+(.+?)\s+([\d,]+\.\d{2})\s+(?:([\d.]+)\s*%\s+)?Pairs\s+([\d,]+\.\d{2})\s+([\d,]+)\s+Pairs\s+(\d+)\s+Box\s+([\d,]+\.\d{2})\/Pairs\s+\d+/i);
    if (m) {
      items.push({
        desc: m[1].trim(),
        amount: num(m[2]),
        discCol: m[3] ? num(m[3]) : 0,
        rate: num(m[4]),
        pairs: num(m[5]),
        boxes: num(m[6]),
        mrp: num(m[7]),
      });
    }
  }
  return {
    filename,
    invNo: invNoM ? invNoM[1] : '',
    invDate: dateM ? dateM[1] : '',
    buyer: buyerM ? buyerM[1].trim() : '',
    shipTo: shipM ? shipM[1].trim() : '',
    grandTotal: totalM ? num(totalM[1]) : 0,
    pairs: totalM ? num(totalM[2]) : items.reduce((a, b) => a + b.pairs, 0),
    boxes: totalM ? num(totalM[3]) : items.reduce((a, b) => a + b.boxes, 0),
    taxable: round2(items.reduce((a, b) => a + b.amount, 0)),
    items,
  };
}

function normDatePdf(d) {
  // 12.11.2026 or 9-Nov-26 -> YYYYMMDD
  if (!d) return '';
  let m = d.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (m) return `${m[3]}${m[2]}${m[1]}`;
  m = d.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{2})$/);
  if (m) {
    const months = { jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12' };
    return `20${m[3]}${months[m[2].toLowerCase()] || '00'}${m[1].padStart(2,'0')}`;
  }
  return d;
}

async function main() {
  const vouchers = JSON.parse(fs.readFileSync(VOUCHERS_PATH, 'utf8')).items;
  const novPurchases = vouchers.filter(v => v.voucherType === 'Purchase' && (v.date || '').startsWith('202611'))
    .sort((a, b) => num(a.voucherNumber) - num(b.voucherNumber));
  const novSales = vouchers.filter(v => v.voucherType === 'Sales' && (v.date || '').startsWith('202611'))
    .sort((a, b) => a.voucherNumber.localeCompare(b.voucherNumber));

  const purchaseFiles = fs.readdirSync(PURCHASES_DIR).filter(f => f.toLowerCase().endsWith('.pdf') && !f.startsWith('CANCELLED') && /11-26\.pdf$/i.test(f)).sort();
  const salesFiles = fs.readdirSync(SALES_DIR).filter(f => f.toLowerCase().endsWith('.pdf')).sort();

  const pPdfs = {};
  for (const f of purchaseFiles) {
    const txt = await getPdfText(path.join(PURCHASES_DIR, f));
    const parsed = txt.includes('CUBIX FOOTCARE') ? parseCubixPdf(txt, f) : parseAjantaPdf(txt, f);
    const prefix = parseInt(f.slice(0, 3), 10);
    pPdfs[prefix] = parsed;
  }

  const sPdfs = {};
  for (const f of salesFiles) {
    const txt = await getPdfText(path.join(SALES_DIR, f));
    const parsed = parseSalesPdf(txt, f);
    sPdfs[parsed.invNo] = parsed;
  }

  const report = {
    counts: {
      tallyPurchases: novPurchases.length,
      pdfPurchases: purchaseFiles.length,
      tallySales: novSales.length,
      pdfSales: salesFiles.length,
    },
    purchasePdfVsTally: [],
    salesPdfVsTally: [],
    ajantaPurchaseRateAudit: [],
    cubixAudit: [],
    salesStructureAudit: [],
    purchaseVsSalesMatching: [],
    creditAndDebitNotes: [],
  };

  // 1. Purchase PDF vs Tally + Ajanta 37.5% audit + Cubix audit
  let ajantaUnderTotalAll = 0;
  let ajantaUnderTotalReal = 0;
  let ajantaOverMarginTotal = 0;

  for (const p of novPurchases) {
    const vNo = num(p.voucherNumber);
    const pdf = pPdfs[vNo];
    const issues = [];
    if (!pdf) {
      issues.push('MISSING_PDF');
    } else {
      const pdfDate = normDatePdf(pdf.invDate);
      if (pdfDate !== p.date) issues.push(`DATE_MISMATCH(PDF=${pdfDate} vs Tally=${p.date})`);
      if (pdf.invNo !== p.reference) issues.push(`REF_MISMATCH(PDF=${pdf.invNo} vs Tally=${p.reference})`);
      if (Math.abs(pdf.grandTotal - p.amount) > 1) issues.push(`AMT_MISMATCH(PDF=${pdf.grandTotal} vs Tally=${p.amount})`);

      const tallyPairs = (p.inventoryEntries || []).reduce((a, b) => a + parsePairs(b.billedQty), 0);
      const tallyBoxes = (p.inventoryEntries || []).reduce((a, b) => a + parseBoxes(b.billedQty), 0);
      if (pdf.pairs !== tallyPairs) issues.push(`PAIRS_MISMATCH(PDF=${pdf.pairs} vs Tally=${tallyPairs})`);
      if (pdf.cartons !== tallyBoxes) issues.push(`CARTONS_MISMATCH(PDF=${pdf.cartons} vs Tally=${tallyBoxes})`);
      if (pdf.items.length !== (p.inventoryEntries || []).length) {
        issues.push(`LINE_COUNT_MISMATCH(PDF=${pdf.items.length} vs Tally=${(p.inventoryEntries || []).length})`);
      }

      // Line-by-line PDF vs Tally check (same order or best match)
      const tallyLines = p.inventoryEntries || [];
      for (let idx = 0; idx < Math.max(pdf.items.length, tallyLines.length); idx++) {
        const pi = pdf.items[idx];
        const ti = tallyLines[idx];
        if (!pi || !ti) continue;
        const tMrpM = (ti.stockItemName || '').match(/MRP\s*(\d+(?:\.\d+)?)/i);
        const tMrp = tMrpM ? num(tMrpM[1]) : 0;
        const tPairs = parsePairs(ti.billedQty);
        const tRate = parseRate(ti.rate);
        const tAmt = Math.abs(ti.amount || 0);
        if (Math.abs(pi.mrp - tMrp) > 0.01) issues.push(`LINE${idx+1}_MRP_MISMATCH(PDF=${pi.mrp} vs Tally=${tMrp} "${ti.stockItemName}")`);
        if (pi.pairs !== tPairs) issues.push(`LINE${idx+1}_PAIRS_MISMATCH(PDF=${pi.pairs} vs Tally=${tPairs})`);
        if (Math.abs(pi.rate - tRate) > 0.05) issues.push(`LINE${idx+1}_RATE_MISMATCH(PDF=${pi.rate} vs Tally=${tRate})`);
        if (Math.abs(pi.amount - tAmt) > 1) issues.push(`LINE${idx+1}_AMT_MISMATCH(PDF=${pi.amount} vs Tally=${tAmt})`);
      }

      // Brand-specific discount structure audit on PDF items
      if (pdf.brand === 'Ajanta') {
        for (const pi of pdf.items) {
          const landed = pi.rate * 1.05;
          const expectedLanded = pi.mrp * 0.625;
          const netDiscPct = round2((1 - landed / pi.mrp) * 100);
          const basicDiscPct = round2((1 - pi.rate / pi.mrp) * 100);
          const diffPerPair = landed - expectedLanded;
          const totalDiff = round2(diffPerPair * pi.pairs);
          if (netDiscPct < 37.50) {
            const isRounding = netDiscPct >= 37.45;
            if (!isRounding) ajantaUnderTotalReal += totalDiff;
            ajantaUnderTotalAll += totalDiff;
            report.ajantaPurchaseRateAudit.push({
              status: isRounding ? 'ROUNDING_UNDER_37.5' : 'UNDER_MARGIN',
              vchNo: vNo,
              invNo: pdf.invNo,
              date: pdf.invDate,
              shipTo: pdf.shipToName,
              desc: pi.desc,
              mrp: pi.mrp,
              pairs: pi.pairs,
              rate: pi.rate,
              landed: round2(landed),
              expectedLanded: round2(expectedLanded),
              basicDiscPct,
              netDiscPct,
              diffTotal: totalDiff,
            });
          } else if (netDiscPct > 37.55) {
            ajantaOverMarginTotal += Math.abs(totalDiff);
            report.ajantaPurchaseRateAudit.push({
              status: 'HIGHER_DISCOUNT',
              vchNo: vNo,
              invNo: pdf.invNo,
              date: pdf.invDate,
              shipTo: pdf.shipToName,
              desc: pi.desc,
              mrp: pi.mrp,
              pairs: pi.pairs,
              rate: pi.rate,
              landed: round2(landed),
              expectedLanded: round2(expectedLanded),
              basicDiscPct,
              netDiscPct,
              extraMarginTotal: round2(Math.abs(totalDiff)),
            });
          }
        }
      } else if (pdf.brand === 'Cubix') {
        const lineDetails = pdf.items.map(pi => {
          const basicDiscPct = round2((1 - pi.rate / pi.mrp) * 100);
          const netDiscPct = round2((1 - (pi.rate * 1.05) / pi.mrp) * 100);
          return { desc: pi.desc, mrp: pi.mrp, rate: pi.rate, pairs: pi.pairs, basicDiscPct, netDiscPct };
        });
        report.cubixAudit.push({
          vchNo: vNo,
          invNo: pdf.invNo,
          pdfDate: pdf.invDate,
          tallyDate: p.date,
          shipTo: pdf.shipToName,
          grandTotal: pdf.grandTotal,
          taxable: pdf.taxable,
          pairs: pdf.pairs,
          cartons: pdf.cartons,
          basicDiscRange: `${Math.min(...lineDetails.map(x=>x.basicDiscPct))}% - ${Math.max(...lineDetails.map(x=>x.basicDiscPct))}%`,
          netDiscRange: `${Math.min(...lineDetails.map(x=>x.netDiscPct))}% - ${Math.max(...lineDetails.map(x=>x.netDiscPct))}%`,
          lineDetails,
        });
      }
    }
    report.purchasePdfVsTally.push({ vchNo: vNo, ref: p.reference, party: p.partyName, tallyAmt: p.amount, pdfAmt: pdf?.grandTotal, issues });
  }

  // 2. Sales PDF vs Tally + Sales Discount Structure check
  for (const s of novSales) {
    const pdf = sPdfs[s.voucherNumber];
    const issues = [];
    if (!pdf) {
      issues.push('MISSING_SALES_PDF');
    } else {
      const pdfDate = normDatePdf(pdf.invDate);
      if (pdfDate !== s.date) issues.push(`DATE_MISMATCH(PDF=${pdfDate} vs Tally=${s.date})`);
      if (pdf.buyer.toLowerCase() !== (s.partyName || '').toLowerCase()) issues.push(`BUYER_MISMATCH(PDF=${pdf.buyer} vs Tally=${s.partyName})`);
      if (Math.abs(pdf.grandTotal - s.amount) > 1) issues.push(`AMT_MISMATCH(PDF=${pdf.grandTotal} vs Tally=${s.amount})`);
      const tallyPairs = (s.inventoryEntries || []).reduce((a, b) => a + parsePairs(b.billedQty), 0);
      if (pdf.pairs !== tallyPairs) issues.push(`PAIRS_MISMATCH(PDF=${pdf.pairs} vs Tally=${tallyPairs})`);
      if (pdf.items.length !== (s.inventoryEntries || []).length) issues.push(`LINE_COUNT_MISMATCH`);

      // Check consignee (Ship-To) on Sales PDF vs Buyer
      if (pdf.shipTo.toLowerCase().includes('skil lifestyle')) {
        issues.push(`CONSIGNEE_IS_SKIL_NOT_CUSTOMER(ShipTo="${pdf.shipTo}")`);
      }

      // Check discount structure on Sales PDF
      const isCubix = pdf.items.some(it => /^CB\b/i.test(it.desc));
      const lineDiscs = pdf.items.map(it => {
        const effRate = it.pairs > 0 ? it.amount / it.pairs : it.rate;
        const basicDisc = round2((1 - effRate / it.mrp) * 100);
        const netDisc = round2((1 - (effRate * 1.05) / it.mrp) * 100);
        return { desc: it.desc, mrp: it.mrp, rate: it.rate, discCol: it.discCol, effRate: round2(effRate), basicDisc, netDisc, pairs: it.pairs };
      });
      const minNet = Math.min(...lineDiscs.map(x => x.netDisc));
      const maxNet = Math.max(...lineDiscs.map(x => x.netDisc));
      const minBasic = Math.min(...lineDiscs.map(x => x.basicDisc));
      const maxBasic = Math.max(...lineDiscs.map(x => x.basicDisc));

      if (!isCubix) {
        // Ajanta standard 37.5%
        const badLines = lineDiscs.filter(x => Math.abs(x.netDisc - 37.5) > 0.1);
        if (badLines.length > 0) issues.push(`AJANTA_SALES_DISC_DEVIATION(${JSON.stringify(badLines)})`);
      } else {
        // Cubix reference structures
        if (pdf.buyer.toUpperCase().includes('SHREE FOOTWEAR')) {
          // Expected: 100 - 44.76% => 55.24 + 5% => 58 (Net 42%)
          const badLines = lineDiscs.filter(x => Math.abs(x.netDisc - 42.0) > 0.25);
          if (badLines.length > 0) issues.push(`CUBIX_SF_DISC_DEVIATION`);
        } else if (pdf.buyer.toUpperCase().includes('FAMOUS')) {
          // Expected: 100 - 42% => 58 + 5% => 60.9 (Net 39.1%)
          const badLines = lineDiscs.filter(x => Math.abs(x.netDisc - 39.1) > 0.25);
          if (badLines.length > 0) issues.push(`CUBIX_FAMOUS_DISC_DEVIATION`);
        }
      }

      report.salesStructureAudit.push({
        invNo: s.voucherNumber,
        date: s.date,
        ref: s.reference,
        buyer: pdf.buyer,
        shipTo: pdf.shipTo,
        brand: isCubix ? 'Cubix' : 'Ajanta',
        grandTotal: s.amount,
        pairs: pdf.pairs,
        boxes: pdf.boxes,
        basicDiscRange: `${minBasic}% - ${maxBasic}%`,
        netDiscRange: `${minNet}% - ${maxNet}%`,
        issues,
      });
    }
    report.salesPdfVsTally.push({ invNo: s.voucherNumber, buyer: s.partyName, amt: s.amount, issues });
  }

  // 3. Purchase vs Sales matching by reference across ALL vouchers (so SKIL-078 finds P#71)
  const allPurchasesByRef = new Map();
  for (const v of vouchers.filter(x => x.voucherType === 'Purchase')) {
    if (v.reference) allPurchasesByRef.set(v.reference, v);
  }
  const allSalesByRef = new Map();
  for (const v of vouchers.filter(x => x.voucherType === 'Sales')) {
    if (v.reference) {
      if (!allSalesByRef.has(v.reference)) allSalesByRef.set(v.reference, []);
      allSalesByRef.get(v.reference).push(v);
    }
  }

  for (const s of novSales) {
    const p = allPurchasesByRef.get(s.reference);
    const pPdf = p ? pPdfs[num(p.voucherNumber)] : null;
    const sPdf = sPdfs[s.voucherNumber];
    const pPairs = p ? (p.inventoryEntries || []).reduce((a, b) => a + parsePairs(b.billedQty), 0) : 0;
    const sPairs = (s.inventoryEntries || []).reduce((a, b) => a + parsePairs(b.billedQty), 0);
    const pBoxes = p ? (p.inventoryEntries || []).reduce((a, b) => a + parseBoxes(b.billedQty), 0) : 0;
    const sBoxes = (s.inventoryEntries || []).reduce((a, b) => a + parseBoxes(b.billedQty), 0);

    const diffAmt = p ? round2(s.amount - p.amount) : null;
    const notes = [];
    if (!p) notes.push('NO_MATCHING_PURCHASE');
    else {
      if (p.date.slice(0, 6) !== s.date.slice(0, 6)) notes.push(`CROSS_MONTH_PURCHASE(P#${p.voucherNumber} dt ${p.date})`);
      if (p.date !== s.date) notes.push(`DATE_DIFF(P=${p.date} vs S=${s.date})`);
      if (pPairs !== sPairs) notes.push(`PAIRS_DIFF(P=${pPairs} vs S=${sPairs})`);
      if (pBoxes !== sBoxes) notes.push(`BOXES_DIFF(P=${pBoxes} vs S=${sBoxes})`);
      if (pPdf && sPdf) {
        // compare Ship-To on Purchase PDF vs Buyer on Sales PDF
        const pShip = pPdf.shipToName.toUpperCase();
        const sBuy = sPdf.buyer.toUpperCase();
        const firstWord = sBuy.replace(/^M\/S\.?\s*/i, '').split(/\s+/)[0];
        if (!pShip.includes(firstWord) && !(pShip.includes('FAMOUSE') && sBuy.includes('FAMOUS')) && !(pShip.includes('BRUNDABANA') && sBuy.includes('BRUNDABAN')) && !(pShip.includes('VENKATESWARA') && sBuy.includes('VENKATESWARA'))) {
          notes.push(`PARTY_MISMATCH(P_ShipTo="${pPdf.shipToName}" vs S_Buyer="${sPdf.buyer}")`);
        }
      }
    }
    report.purchaseVsSalesMatching.push({
      salesNo: s.voucherNumber,
      salesDate: s.date,
      salesParty: s.partyName,
      salesAmt: s.amount,
      ref: s.reference,
      purNo: p ? p.voucherNumber : null,
      purDate: p ? p.date : null,
      purParty: p ? p.partyName : null,
      purAmt: p ? p.amount : null,
      diffAmt,
      pPairs,
      sPairs,
      notes,
    });
  }

  // Check if any Nov Purchase has NO Sales
  for (const p of novPurchases) {
    const matched = allSalesByRef.get(p.reference) || [];
    if (matched.length === 0) {
      report.purchaseVsSalesMatching.push({
        salesNo: null,
        ref: p.reference,
        purNo: p.voucherNumber,
        purDate: p.date,
        purParty: p.partyName,
        purAmt: p.amount,
        notes: ['UNSOLD_NOV_PURCHASE'],
      });
    }
  }

  // 4. Nov Credit Notes and Debit Notes
  for (const v of vouchers.filter(x => (x.date || '').startsWith('202611') && (x.voucherType === 'Credit Note' || x.voucherType === 'Debit Note'))) {
    report.creditAndDebitNotes.push({
      type: v.voucherType,
      vchNo: v.voucherNumber,
      date: v.date,
      party: v.partyName,
      amount: v.amount,
      narration: v.narration,
      ledgerEntries: v.ledgerEntries,
    });
  }

  report.summary = {
    ajantaUnderTotalAll: round2(ajantaUnderTotalAll),
    ajantaUnderTotalReal: round2(ajantaUnderTotalReal),
    ajantaOverMarginTotal: round2(ajantaOverMarginTotal),
  };

  fs.writeFileSync(path.join(__dirname, 'nov_audit_report.json'), JSON.stringify(report, null, 2));
  console.log('Saved scratch/nov_audit_report.json');
  console.log('Counts:', report.counts);
  console.log('Ajanta summary:', report.summary);
  console.log('Purchase PDF vs Tally issues:', report.purchasePdfVsTally.filter(x => x.issues.length > 0).length);
  for (const x of report.purchasePdfVsTally.filter(x => x.issues.length > 0)) {
    console.log('  P#' + x.vchNo, x.ref, x.issues);
  }
  console.log('Sales PDF vs Tally/Structure issues:', report.salesPdfVsTally.filter(x => x.issues.length > 0).length);
  for (const x of report.salesPdfVsTally.filter(x => x.issues.length > 0)) {
    console.log('  S#' + x.invNo, x.buyer, x.issues);
  }
  console.log('Purchase vs Sales matching notes:');
  for (const x of report.purchaseVsSalesMatching.filter(x => x.notes.length > 0 || (x.diffAmt !== null && Math.abs(x.diffAmt) > 50))) {
    console.log(`  S#${x.salesNo} (${x.salesAmt}) <-> P#${x.purNo} (${x.purAmt}) diff=${x.diffAmt} | ${x.salesParty} | notes:`, x.notes);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
