const fs = require('fs');
const path = require('path');
const TallyClient = require('../sync-engine/tally-client');
const normalizer = require('../sync-engine/normalizer');
const { XMLParser } = require('../sync-engine/node_modules/fast-xml-parser');
const { PDFParse } = require('../sync-engine/node_modules/pdf-parse');

async function extractPdfText(filePath) {
  const buf = fs.readFileSync(filePath);
  const parser = new PDFParse({ data: buf });
  const res = await parser.getText();
  return res.text || '';
}

async function main() {
  // 1. Live Tally snapshot
  const tc = new TallyClient({ timeout: 60000 });
  const h = await tc.checkHealth();
  const companies = normalizer.normalizeCompanies(h);
  const comp = companies[0].name;
  console.log('Connected to Tally Company:', comp);

  const vXml = await tc.getVouchers(comp, 0);
  const vouchers = normalizer.normalizeVouchers(vXml);
  const lXml = await tc.getLedgers(comp, 0);
  const ledgers = normalizer.normalizeLedgers(lXml);
  const sXml = await tc.getStockItems(comp, 0);
  const stockItems = normalizer.normalizeStockItems(sXml);

  const closingXml = [
    '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>LiveStockClosing</ID></HEADER>',
    '<BODY><DESC><STATICVARIABLES><SVCURRENTCOMPANY>' + comp + '</SVCURRENTCOMPANY><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES>',
    '<TDL><TDLMESSAGE><COLLECTION NAME="LiveStockClosing"><TYPE>StockItem</TYPE>',
    '<FETCH>Name, ClosingBalance, ClosingValue, ClosingRate, InwardQuantity, OutwardQuantity</FETCH>',
    '</COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>'
  ].join('');
  const cRes = await tc.post(closingXml);
  const xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const cParsed = xmlParser.parse(cRes);
  const coll = cParsed?.ENVELOPE?.BODY?.DATA?.COLLECTION?.STOCKITEM || [];
  const closingArr = (Array.isArray(coll) ? coll : [coll]).map(it => ({
    name: it['@_NAME'] || it.NAME,
    closingBalance: typeof it.CLOSINGBALANCE === 'object' ? (it.CLOSINGBALANCE['#text'] || '') : String(it.CLOSINGBALANCE || ''),
    closingValue: typeof it.CLOSINGVALUE === 'object' ? parseFloat(it.CLOSINGVALUE['#text'] || 0) : parseFloat(it.CLOSINGVALUE || 0),
    inwardQty: typeof it.INWARDQUANTITY === 'object' ? (it.INWARDQUANTITY['#text'] || '') : String(it.INWARDQUANTITY || ''),
    outwardQty: typeof it.OUTWARDQUANTITY === 'object' ? (it.OUTWARDQUANTITY['#text'] || '') : String(it.OUTWARDQUANTITY || '')
  }));

  fs.writeFileSync(path.join(__dirname, 'live_snapshot.json'), JSON.stringify({
    fetchedAt: new Date().toISOString(),
    company: comp,
    vouchers: vouchers.map(({ raw, ...rest }) => rest),
    ledgers: ledgers.map(({ raw, ...rest }) => rest),
    stockItems: stockItems.map(({ raw, ...rest }) => rest),
    stockClosing: closingArr
  }, null, 2));
  console.log('Saved live_snapshot.json:', vouchers.length, 'vouchers,', ledgers.length, 'ledgers,', stockItems.length, 'stockItems');

  // 2. Root PDFs
  const rootPdfs = [
    'Invoice for -SKIL LIFESTYLE (93).PDF',
    'Invoice for -SKIL LIFESTYLE (94).PDF',
    'Invoice for -SKIL LIFESTYLE (95).PDF'
  ];
  let rootText = '';
  for (const f of rootPdfs) {
    const p = path.resolve(__dirname, '..', f);
    if (fs.existsSync(p)) {
      const t = await extractPdfText(p);
      rootText += `\n==================== ${f} ====================\n${t}\n`;
    }
  }
  fs.writeFileSync(path.join(__dirname, 'root_invoices_93_95.txt'), rootText);

  const ledgerPdf = path.resolve(__dirname, '..', '93081 (1).pdf');
  if (fs.existsSync(ledgerPdf)) {
    const lt = await extractPdfText(ledgerPdf);
    fs.writeFileSync(path.join(__dirname, 'ajanta_ledger_93081_nov25.txt'), lt);
    console.log('Extracted 93081 (1).pdf, chars:', lt.length);
  }

  // 3. Parse all purchase PDFs >= 070 from Purchases folder
  const purchasesDir = path.resolve(__dirname, '..', 'user-documents-read-only-access', 'Purchases - last updated on 24-11-2026 at 21-13 hrs');
  const pFiles = fs.readdirSync(purchasesDir).filter(f => f.toLowerCase().endsWith('.pdf'));
  const parsedPdfs = {};
  for (const f of pFiles) {
    const m = f.match(/^(\d{3})\s*-/);
    const num = m ? parseInt(m[1], 10) : 0;
    if (num >= 70 || f.startsWith('CANCELLED')) {
      const txt = await extractPdfText(path.join(purchasesDir, f));
      parsedPdfs[f] = txt;
    }
  }
  fs.writeFileSync(path.join(__dirname, 'recent_purchase_pdfs.json'), JSON.stringify(parsedPdfs, null, 2));
  console.log('Parsed recent purchase PDFs:', Object.keys(parsedPdfs).length);
}

main().catch(err => { console.error(err); process.exit(1); });
