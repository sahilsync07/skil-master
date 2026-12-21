const fs = require('fs');
const path = require('path');
const TallyClient = require('../sync-engine/tally-client');
const { XMLParser } = require('../sync-engine/node_modules/fast-xml-parser');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  parseTagValue: false,
  trimValues: true,
  isArray: (name) => [
    'COMPANY', 'LEDGER', 'VOUCHER',
    'ALLLEDGERENTRIES.LIST', 'ALLINVENTORYENTRIES.LIST', 'LEDGERENTRIES.LIST',
    'BATCHALLOCATIONS.LIST', 'BILLALLOCATIONS.LIST', 'ACCOUNTINGALLOCATIONS.LIST',
    'BANKALLOCATIONS.LIST'
  ].includes(name)
});

function buildCollectionXml(comp, colName, type, fetchFields, extras = '', tdls = '') {
  return `<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>Export</TALLYREQUEST>
    <TYPE>Collection</TYPE>
    <ID>${colName}</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        ${comp ? `<SVCURRENTCOMPANY>${comp}</SVCURRENTCOMPANY>` : ''}
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="${colName}">
            <TYPE>${type}</TYPE>
            <FETCH>${fetchFields}</FETCH>
            ${extras}
          </COLLECTION>
          ${tdls}
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
}

function getText(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') return val['#text'] !== undefined ? String(val['#text']).trim() : '';
  return String(val).trim();
}

async function fetchStep(tc, label, xml, delayMs = 350) {
  const t0 = Date.now();
  process.stdout.write(`Fetching ${label}... `);
  const res = await tc.post(xml, 2);
  console.log(`OK (${(res.length / 1024).toFixed(1)} KB, ${Date.now() - t0} ms)`);
  await sleep(delayMs);
  return res;
}

async function main() {
  const tc = new TallyClient({ timeout: 45000 });
  tc.interRequestDelayMs = 200;

  const hXml = await fetchStep(tc, 'CompanySummary', buildCollectionXml('', 'CompanySummary', 'Company', 'Name, BooksFrom, StartingFrom, GSTIN, StateName'));
  const compList = xmlParser.parse(hXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.COMPANY || [];
  if (!compList.length) throw new Error('No open company found in Tally');
  const comp = getText(compList[0]['@_NAME'] || compList[0].NAME);
  console.log('Open company:', comp);

  const lXml = await fetchStep(tc, 'Ledgers', buildCollectionXml(
    comp, 'AuditLedgers', 'Ledger',
    'Name, Parent, OpeningBalance, ClosingBalance, PartyGSTIN, AlterID, Guid'
  ));
  const ledgers = xmlParser.parse(lXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.LEDGER || [];
  console.log(`  Ledgers count: ${ledgers.length}`);

  const vhXml = await fetchStep(tc, 'VoucherHeaders', buildCollectionXml(
    comp, 'AuditVchHeaders', 'Voucher',
    'Date, VoucherTypeName, VoucherNumber, Reference, ReferenceDate, PartyLedgerName, Amount, IsCancelled, IsOptional, IsDeleted, AlterID, Guid'
  ));
  const vHeaders = xmlParser.parse(vhXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER || [];
  console.log(`  Total voucher headers: ${vHeaders.length}`);

  const monthCounts = {};
  for (const v of vHeaders) {
    const d = getText(v.DATE);
    const ym = d ? d.slice(0, 6) : 'UNKNOWN';
    monthCounts[ym] = (monthCounts[ym] || 0) + 1;
  }
  console.log('  Vouchers by month:', monthCounts);

  const monthPairs = Object.keys(monthCounts)
    .filter(m => /^\d{6}$/.test(m))
    .sort()
    .map(ym => [parseInt(ym.slice(0, 4), 10), parseInt(ym.slice(4, 6), 10)]);
  const fullVouchers = [];
  const seenGuids = new Set();

  for (const [y, m] of [...monthPairs].reverse()) {
    const ym = `${y}${String(m).padStart(2, '0')}`;
    const xml = buildCollectionXml(
      comp,
      `Vch_${y}_${m}`,
      'Voucher',
      'Date, EffectiveDate, VoucherTypeName, VoucherNumber, Reference, ReferenceDate, PartyLedgerName, PartyName, Narration, Amount, IsCancelled, IsOptional, IsDeleted, AlterID, Guid, AllLedgerEntries.*, AllInventoryEntries.*',
      `<FILTER>MF</FILTER>`,
      `<SYSTEM TYPE="Formulae" NAME="MF">$$YearOfDate:$Date = ${y} AND $$MonthOfDate:$Date = ${m}</SYSTEM>`
    );
    const vx = await fetchStep(tc, `Vouchers ${ym} (~${monthCounts[ym]})`, xml, 450);
    const vList = xmlParser.parse(vx)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER || [];
    console.log(`    -> parsed ${vList.length} vouchers`);
    for (const v of vList) {
      const g = getText(v.GUID) || `${getText(v.VOUCHERTYPENAME)}-${getText(v.VOUCHERNUMBER)}-${getText(v.DATE)}`;
      if (!seenGuids.has(g)) {
        seenGuids.add(g);
        // Strip huge unused keys to keep JSON compact
        const ledgerEntries = (v['ALLLEDGERENTRIES.LIST'] || v['LEDGERENTRIES.LIST'] || []).map(le => ({
          ledgerName: getText(le.LEDGERNAME),
          amount: parseFloat(getText(le.AMOUNT) || '0'),
          isDeemedPositive: getText(le.ISDEEMEDPOSITIVE),
          bills: (le['BILLALLOCATIONS.LIST'] || []).map(b => ({
            name: getText(b.NAME),
            billType: getText(b.BILLTYPE),
            amount: parseFloat(getText(b.AMOUNT) || '0')
          })),
          bankAllocs: (le['BANKALLOCATIONS.LIST'] || []).map(ba => ({
            date: getText(ba.DATE),
            instrumentDate: getText(ba.INSTRUMENTDATE),
            instrumentNumber: getText(ba.INSTRUMENTNUMBER),
            transactionType: getText(ba.TRANSACTIONTYPE),
            uniqueRefNumber: getText(ba.UNIQUEREFERENCENUMBER),
            bankName: getText(ba.BANKNAME),
            amount: parseFloat(getText(ba.AMOUNT) || '0'),
            paymentFavouring: getText(ba.PAYMENTFAVOURING)
          }))
        }));
        const inventoryEntries = (v['ALLINVENTORYENTRIES.LIST'] || []).map(ie => ({
          stockItemName: getText(ie.STOCKITEMNAME),
          actualQty: getText(ie.ACTUALQTY),
          billedQty: getText(ie.BILLEDQTY),
          rate: getText(ie.RATE),
          amount: parseFloat(getText(ie.AMOUNT) || '0')
        }));
        fullVouchers.push({
          guid: g,
          date: getText(v.DATE),
          effectiveDate: getText(v.EFFECTIVEDATE),
          voucherTypeName: getText(v.VOUCHERTYPENAME),
          voucherNumber: getText(v.VOUCHERNUMBER),
          reference: getText(v.REFERENCE),
          referenceDate: getText(v.REFERENCEDATE),
          partyLedgerName: getText(v.PARTYLEDGERNAME),
          partyName: getText(v.PARTYNAME),
          narration: getText(v.NARRATION),
          amount: parseFloat(getText(v.AMOUNT) || '0'),
          isCancelled: getText(v.ISCANCELLED),
          isOptional: getText(v.ISOPTIONAL),
          isDeleted: getText(v.ISDELETED),
          alterId: getText(v.ALTERID),
          ledgerEntries,
          inventoryEntries
        });
      }
    }
  }

  const out = {
    fetchedAt: new Date().toISOString(),
    company: comp,
    ledgers: ledgers.map(l => ({
      name: getText(l['@_NAME'] || l.NAME),
      parent: getText(l.PARENT),
      openingBalance: parseFloat(getText(l.OPENINGBALANCE) || '0'),
      closingBalance: parseFloat(getText(l.CLOSINGBALANCE) || '0'),
      partyGstin: getText(l.PARTYGSTIN)
    })),
    voucherHeadersCount: vHeaders.length,
    vouchers: fullVouchers
  };
  const outPath = path.join(__dirname, 'live_tally_21dec.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(`Saved ${outPath} (${fullVouchers.length} unique vouchers, ${out.ledgers.length} ledgers)`);
}

main().catch(err => { console.error('FAILED:', err); process.exit(1); });
