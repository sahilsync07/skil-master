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
    'COMPANY', 'LEDGER', 'STOCKITEM', 'STOCKGROUP', 'GODOWN', 'UNIT', 'GROUP', 'VOUCHER',
    'ALLLEDGERENTRIES.LIST', 'ALLINVENTORYENTRIES.LIST', 'LEDGERENTRIES.LIST',
    'BATCHALLOCATIONS.LIST', 'BILLALLOCATIONS.LIST', 'ACCOUNTINGALLOCATIONS.LIST',
    'HSNDETAILS.LIST', 'GSTDETAILS.LIST', 'STATEWISEDETAILS.LIST', 'RATEDETAILS.LIST',
    'LEDGSTREGDETAILS.LIST', 'LEDMAILINGDETAILS.LIST', 'ADDRESS.LIST', 'TAXUNIT',
    'CATEGORYALLOCATIONS.LIST', 'COSTCENTREALLOCATIONS.LIST'
  ].includes(name)
});

function getText(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') return val['#text'] !== undefined ? String(val['#text']).trim() : '';
  return String(val).trim();
}

function buildVchXml(comp, colName, extraFilter = '', extraFormula = '') {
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
        <SVCURRENTCOMPANY>${comp}</SVCURRENTCOMPANY>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="${colName}">
            <TYPE>Voucher</TYPE>
            <FETCH>Date, EffectiveDate, VoucherTypeName, VoucherNumber, Reference, ReferenceDate, PartyLedgerName, PartyName, PartyGSTIN, PlaceOfSupply, StateName, CountryOfResidence, ConsigneeGSTIN, ConsigneeName, ConsigneeStateName, ConsigneeMailingName, BasicBasePartyName, BasicBuyerName, Narration, Amount, IsCancelled, IsOptional, IsDeleted, IsInvoice, PersistedView, AlterID, Guid, MasterID, IRN, IRNAckNo, IRNAckDate, EWayBillNo, GSTRegistrationType, AllLedgerEntries.*, AllInventoryEntries.*</FETCH>
            ${extraFilter}
          </COLLECTION>
          ${extraFormula}
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>`;
}

async function main() {
  const base = JSON.parse(fs.readFileSync(path.join(__dirname, 'live_tally_audit_19dec.json'), 'utf8'));
  const comp = base.company.name;
  const tc = new TallyClient({ timeout: 30000 });
  tc.interRequestDelayMs = 200;

  // Test single gentle month first: 2026-12 (57 vouchers)
  const months = [
    [2026, 7], [2026, 8], [2026, 9], [2026, 10], [2026, 11], [2026, 12]
  ];

  // Quick TaxUnit fetch for company GSTIN
  process.stdout.write('Fetching TaxUnits... ');
  const tuXml = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>AuditTaxUnits</ID></HEADER><BODY><DESC><STATICVARIABLES><SVCURRENTCOMPANY>${comp}</SVCURRENTCOMPANY><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="AuditTaxUnits"><TYPE>TaxUnit</TYPE><FETCH>Name, GSTRegNumber, StateName, RegistrationType</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
  const tuRes = await tc.post(tuXml, 2);
  base.taxUnits = xmlParser.parse(tuRes)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.TAXUNIT || [];
  console.log(`OK (${base.taxUnits.length} taxUnits)`);
  await sleep(500);

  // Also fetch 2026-12 first to confirm filter works
  const allVouchers = [];
  const seen = new Set();
  for (const [y, m] of [...months].reverse()) {
    const label = `${y}-${String(m).padStart(2, '0')}`;
    process.stdout.write(`Fetching full vouchers ${label}... `);
    const t0 = Date.now();
    const xml = buildVchXml(
      comp,
      `Vch_${y}_${m}`,
      `<FILTER>MF</FILTER>`,
      `<SYSTEM TYPE="Formulae" NAME="MF">$$YearOfDate:$Date = ${y} AND $$MonthOfDate:$Date = ${m}</SYSTEM>`
    );
    const res = await tc.post(xml, 2);
    const parsed = xmlParser.parse(res)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER || [];
    console.log(`OK (${parsed.length} vchs, ${(res.length / 1024).toFixed(1)} KB, ${Date.now() - t0} ms)`);
    for (const v of parsed) {
      const g = getText(v.GUID) || `${getText(v.VOUCHERTYPENAME)}-${getText(v.VOUCHERNUMBER)}-${getText(v.DATE)}`;
      if (!seen.has(g)) { seen.add(g); allVouchers.push(v); }
    }
    await sleep(700);
    // If December returned 0, abort loop and investigate instead of hammering
    if (m === 12 && parsed.length === 0) {
      console.log('DEBUG raw response snippet:', res.slice(0, 600));
      break;
    }
  }

  console.log(`Total unique vouchers fetched: ${allVouchers.length} / headers: ${base.voucherHeaders.length}`);

  // Also check if voucher types exist so we can audit numbering series
  if (allVouchers.length > 0) {
    process.stdout.write('Fetching VoucherTypes... ');
    const vtXml = `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>AuditVTypes</ID></HEADER><BODY><DESC><STATICVARIABLES><SVCURRENTCOMPANY>${comp}</SVCURRENTCOMPANY><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT></STATICVARIABLES><TDL><TDLMESSAGE><COLLECTION NAME="AuditVTypes"><TYPE>VoucherType</TYPE><FETCH>Name, Parent, NumberingMethod, IsDeemedPositive, PreventDuplicates</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
    const vtRes = await tc.post(vtXml, 2);
    base.voucherTypes = xmlParser.parse(vtRes)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHERTYPE || [];
    console.log(`OK (${Array.isArray(base.voucherTypes) ? base.voucherTypes.length : 1} types)`);
  }

  base.vouchers = allVouchers;
  base.vouchersFetchedAt = new Date().toISOString();
  const outPath = path.join(__dirname, 'live_tally_audit_19dec.json');
  fs.writeFileSync(outPath, JSON.stringify(base));
  const stat = fs.statSync(outPath);
  console.log(`Updated ${outPath} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch(err => { console.error('FAILED:', err); process.exit(1); });
