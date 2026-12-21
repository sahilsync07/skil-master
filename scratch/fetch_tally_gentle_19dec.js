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
    'LEDGSTREGDETAILS.LIST', 'LEDMAILINGDETAILS.LIST', 'ADDRESS.LIST'
  ].includes(name)
});

function buildCollectionXml(comp, colName, type, fetchFields, extras = '', staticVars = '') {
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
        ${staticVars}
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="${colName}">
            <TYPE>${type}</TYPE>
            <FETCH>${fetchFields}</FETCH>
            ${extras}
          </COLLECTION>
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

async function fetchStep(tc, label, xml, delayMs = 400) {
  const t0 = Date.now();
  process.stdout.write(`Fetching ${label}... `);
  const res = await tc.post(xml, 2);
  const dt = Date.now() - t0;
  console.log(`OK (${(res.length / 1024).toFixed(1)} KB, ${dt} ms)`);
  await sleep(delayMs);
  return res;
}

async function main() {
  const tc = new TallyClient({ timeout: 30000 });
  tc.interRequestDelayMs = 200;

  // 1. Health / company
  const hXml = await fetchStep(tc, 'CompanySummary', buildCollectionXml('', 'CompanySummary', 'Company', 'Name, BooksFrom, StartingFrom, CompanyNumber, GSTIN, StateName').replace('<SVCURRENTCOMPANY></SVCURRENTCOMPANY>', ''));
  const hParsed = xmlParser.parse(hXml);
  const compList = hParsed?.ENVELOPE?.BODY?.DATA?.COLLECTION?.COMPANY || [];
  if (!compList.length) throw new Error('No open company found in Tally');
  const compObj = compList[0];
  const comp = getText(compObj['@_NAME'] || compObj.NAME);
  console.log('Open company:', comp, '| GSTIN:', getText(compObj.GSTIN), '| State:', getText(compObj.STATENAME));

  const out = {
    fetchedAt: new Date().toISOString(),
    company: {
      name: comp,
      startingFrom: getText(compObj.STARTINGFROM),
      booksFrom: getText(compObj.BOOKSFROM),
      gstin: getText(compObj.GSTIN),
      stateName: getText(compObj.STATENAME),
      raw: compObj
    }
  };

  // 2. Groups & Units
  const gXml = await fetchStep(tc, 'Groups', buildCollectionXml(comp, 'AuditGroups', 'Group', 'Name, Parent'));
  out.groups = (xmlParser.parse(gXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.GROUP || []).map(g => ({
    name: getText(g['@_NAME'] || g.NAME),
    parent: getText(g.PARENT)
  }));

  const uXml = await fetchStep(tc, 'Units', buildCollectionXml(comp, 'AuditUnits', 'Unit', 'Name, IsSimpleUnit, OriginalName, DecimalPlaces, GSTRepUOM'));
  out.units = (xmlParser.parse(uXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.UNIT || []);

  // 3. Godowns (small)
  const gdXml = await fetchStep(tc, 'Godowns', buildCollectionXml(comp, 'AuditGodowns', 'Godown', 'Name, Parent'));
  out.godowns = (xmlParser.parse(gdXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.GODOWN || []).map(g => ({
    name: getText(g['@_NAME'] || g.NAME),
    parent: getText(g.PARENT)
  }));

  // 4. Ledgers (with GST & Mailing details)
  const lXml = await fetchStep(tc, 'Ledgers', buildCollectionXml(
    comp, 'AuditLedgers', 'Ledger',
    'Name, Parent, OpeningBalance, ClosingBalance, PartyGSTIN, GSTRegistrationType, StateName, PriorStateName, Pincode, CountryOfResidence, Email, MobileNo, LedgerMobile, LedgerPhone, IsBillWiseOn, CreditPeriod, AlterID, Guid, LedGSTRegDetails.*, LedMailingDetails.*, TaxType, GSTDutyHead, TaxRate'
  ));
  out.ledgers = xmlParser.parse(lXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.LEDGER || [];
  console.log(`  Ledgers count: ${out.ledgers.length}`);

  // 5. Stock Groups
  const sgXml = await fetchStep(tc, 'StockGroups', buildCollectionXml(comp, 'AuditStockGroups', 'StockGroup', 'Name, Parent, HSNDETAILS.*, GSTDETAILS.*'));
  out.stockGroups = xmlParser.parse(sgXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.STOCKGROUP || [];
  console.log(`  StockGroups count: ${out.stockGroups.length}`);

  // 6. Stock Items (including HSN & GST details & closing balance)
  const sXml = await fetchStep(tc, 'StockItems', buildCollectionXml(
    comp, 'AuditStockItems', 'StockItem',
    'Name, Parent, BaseUnits, AdditionalUnits, Conversion, Denominator, OpeningBalance, OpeningValue, ClosingBalance, ClosingValue, ClosingRate, InwardQuantity, OutwardQuantity, GSTApplicable, GSTTypeOfSupply, HSNCode, AlterID, Guid, HSNDETAILS.*, GSTDETAILS.*'
  ));
  out.stockItems = xmlParser.parse(sXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.STOCKITEM || [];
  console.log(`  StockItems count: ${out.stockItems.length}`);

  // 7. Voucher headers only first (lightweight!)
  const vhXml = await fetchStep(tc, 'VoucherHeaders', buildCollectionXml(
    comp, 'AuditVchHeaders', 'Voucher',
    'Date, VoucherTypeName, VoucherNumber, Reference, ReferenceDate, PartyLedgerName, Amount, IsCancelled, IsOptional, IsDeleted, AlterID, Guid, PersistedView'
  ));
  const vHeaders = xmlParser.parse(vhXml)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER || [];
  console.log(`  Total voucher headers: ${vHeaders.length}`);

  // Group headers by YYYYMM to know exact months present
  const monthCounts = {};
  for (const v of vHeaders) {
    const d = getText(v.DATE);
    const ym = d ? d.slice(0, 6) : 'UNKNOWN';
    monthCounts[ym] = (monthCounts[ym] || 0) + 1;
  }
  console.log('  Vouchers by month:', monthCounts);
  out.voucherHeaders = vHeaders;

  // 8. Fetch full vouchers gently month-by-month using SVFROMDATE / SVTODATE
  const months = Object.keys(monthCounts).filter(m => /^\d{6}$/.test(m)).sort();
  const fullVouchers = [];
  const seenGuids = new Set();
  const mNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  for (const ym of months) {
    const y = parseInt(ym.slice(0, 4), 10);
    const m = parseInt(ym.slice(4, 6), 10);
    const lastDay = new Date(y, m, 0).getDate();
    const fromD = `${ym}01`;
    const toD = `${ym}${String(lastDay).padStart(2, '0')}`;
    const fromTdl = `1-${mNames[m - 1]}-${y}`;
    const toTdl = `${lastDay}-${mNames[m - 1]}-${y}`;
    const staticVars = `<SVFROMDATE>${fromD}</SVFROMDATE><SVTODATE>${toD}</SVTODATE>`;
    const vx = await fetchStep(
      tc,
      `Vouchers ${ym} (expect ~${monthCounts[ym]})`,
      buildCollectionXml(
        comp,
        `AuditVch_${ym}`,
        'Voucher',
        'Date, EffectiveDate, VoucherTypeName, VoucherNumber, Reference, ReferenceDate, PartyLedgerName, PartyName, PartyGSTIN, PlaceOfSupply, StateName, CountryOfResidence, ConsigneeGSTIN, ConsigneeName, ConsigneeStateName, ConsigneeMailingName, BasicBasePartyName, BasicBuyerName, Narration, Amount, IsCancelled, IsOptional, IsDeleted, IsInvoice, IsAccountingVoucher, IsInventoryVoucher, PersistedView, AlterID, Guid, MasterID, IRN, IRNAckNo, IRNAckDate, EWayBillNo, AllLedgerEntries.*, AllInventoryEntries.*',
        `<FILTER>MonthFilter</FILTER>`,
        staticVars
      ).replace('</COLLECTION>', `</COLLECTION><SYSTEM TYPE="Formulae" NAME="MonthFilter">$Date &gt;= $$Date:"${fromTdl}" AND $Date &lt;= $$Date:"${toTdl}"</SYSTEM>`),
      600
    );
    const vList = xmlParser.parse(vx)?.ENVELOPE?.BODY?.DATA?.COLLECTION?.VOUCHER || [];
    console.log(`    -> parsed ${vList.length} vouchers for ${ym}`);
    for (const v of vList) {
      const g = getText(v.GUID) || `${getText(v.VOUCHERTYPENAME)}-${getText(v.VOUCHERNUMBER)}-${getText(v.DATE)}`;
      if (!seenGuids.has(g)) {
        seenGuids.add(g);
        fullVouchers.push(v);
      }
    }
  }
  out.vouchers = fullVouchers;
  console.log(`Total full unique vouchers fetched: ${fullVouchers.length} (headers: ${vHeaders.length})`);

  // Verify any missing headers
  if (fullVouchers.length !== vHeaders.length) {
    const missing = vHeaders.filter(vh => {
      const g = getText(vh.GUID) || `${getText(vh.VOUCHERTYPENAME)}-${getText(vh.VOUCHERNUMBER)}-${getText(vh.DATE)}`;
      return !seenGuids.has(g);
    });
    console.log(`  WARN: ${missing.length} headers not fetched in month filter!`);
    if (missing.length > 0 && missing.length <= 20) {
      for (const mh of missing) {
        console.log('   missing:', getText(mh.DATE), getText(mh.VOUCHERTYPENAME), getText(mh.VOUCHERNUMBER), getText(mh.PARTYLEDGERNAME));
      }
    }
  }

  // Also grab Tally's Trial Balance summary? Actually let's check Ledger closing balances vs computed first without extra load.
  const outPath = path.join(__dirname, 'live_tally_audit_19dec.json');
  fs.writeFileSync(outPath, JSON.stringify(out));
  const stat = fs.statSync(outPath);
  console.log(`Saved ${outPath} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch(err => { console.error('FAILED:', err); process.exit(1); });
