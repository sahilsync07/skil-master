const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const SPREADSHEET_ID = '1Ad1KrcOvmA7C5YqUZLosgRL1EZ5vX7sVjy5x1aLRoVU';

function quoteArg(arg) {
  const s = String(arg);
  if (!/[\s"&|<>^()]/.test(s)) return s;
  return `"${s.replace(/"/g, '\\"')}"`;
}

function runGsheets(args) {
  const bin = process.env.GSHEETS_BIN || 'gsheets';
  const cmd = `${quoteArg(bin)} ${args.map(quoteArg).join(' ')}`;
  return execSync(cmd, {
    encoding: 'utf8',
    timeout: 30000,
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

function toSerial(yyyymmdd) {
  const s = String(yyyymmdd || '').replace(/[^0-9]/g, '');
  if (s.length !== 8) return '';
  const y = parseInt(s.slice(0, 4), 10);
  const m = parseInt(s.slice(4, 6), 10) - 1;
  const d = parseInt(s.slice(6, 8), 10);
  return Math.floor((Date.UTC(y, m, d) - Date.UTC(1899, 11, 30)) / 86400000);
}

function extractCartons(v) {
  let boxes = 0;
  for (const item of (v.inventoryEntries || [])) {
    const q = String(item.actualQty || item.billedQty || '');
    const m = q.match(/(\d+(?:\.\d+)?)\s*Box/i);
    if (m) boxes += parseFloat(m[1]);
  }
  if (boxes > 0) return Math.round(boxes);
  const narM = String(v.narration || '').match(/(\d+)\s*(?:CTN|CB|BOX|CS)/i);
  if (narM) return parseInt(narM[1], 10);
  return (v.inventoryEntries || []).length || 1;
}

/**
 * Incrementally append new Sales vouchers and keep Party Name dropdown validation
 * synchronized with all Tally Sundry Debtors so invalid-dropdown errors never occur.
 */
async function syncGoogleSheet({ vouchers = [], ledgers = [] } = {}) {
  const tmpDir = path.join(__dirname, '..', 'scratch');
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

  // 1. Read existing Sheet1 SKIL numbers and Party Names
  const colARaw = runGsheets(['readonly', 'read', SPREADSHEET_ID, 'Sheet1!A1:A1000', '--json']);
  const colCRaw = runGsheets(['readonly', 'read', SPREADSHEET_ID, 'Sheet1!C1:C1000', '--json']);
  const existingSlRows = JSON.parse(colARaw) || [];
  const existingPartyRows = JSON.parse(colCRaw) || [];

  const existingSls = new Set(existingSlRows.slice(1).map(r => String(r[0] || '').trim()).filter(Boolean));
  const existingParties = existingPartyRows.slice(1).map(r => String(r[0] || '').trim()).filter(Boolean);
  let totalDataRows = existingSls.size;

  // Identify cancelled sales bills (via Credit Notes touching GST Sales)
  const cancelledRefs = new Set();
  for (const v of vouchers) {
    if (v.voucherType === 'Credit Note') {
      const isCancel = /cancelled/i.test(String(v.narration || '')) ||
        (v.ledgerEntries || []).some(le => /GST Sales/i.test(String(le.ledgerName || '')));
      if (isCancel && v.reference) cancelledRefs.add(String(v.reference).trim());
      if (isCancel && /SKIL-071/i.test(String(v.narration || ''))) cancelledRefs.add('SKIL-071');
    }
  }

  const newSales = vouchers
    .filter(v => v.voucherType === 'Sales')
    .filter(v => {
      const vno = String(v.voucherNumber || '').trim();
      const ref = String(v.reference || '').trim();
      if (!vno || existingSls.has(vno)) return false;
      if (vno === 'SKIL-071' || (ref && cancelledRefs.has(ref) && vno === 'SKIL-071')) return false;
      return true;
    })
    .sort((x, y) => {
      const dCmp = String(y.date || '').localeCompare(String(x.date || ''));
      if (dCmp !== 0) return dCmp;
      return (parseInt(String(y.voucherNumber).replace(/\D/g, ''), 10) || 0) -
             (parseInt(String(x.voucherNumber).replace(/\D/g, ''), 10) || 0);
    });

  // 2. Insert new rows at Row 2 if any
  if (newSales.length > 0) {
    const count = newSales.length;
    const rawInsertPath = path.join(tmpDir, '_gsheet_auto_insert.json');
    const batchWritePath = path.join(tmpDir, '_gsheet_auto_write.json');

    const insertReq = {
      requests: [
        {
          insertDimension: {
            range: { sheetId: 0, dimension: 'ROWS', startIndex: 1, endIndex: 1 + count },
            inheritFromBefore: false
          }
        },
        {
          copyPaste: {
            source: { sheetId: 0, startRowIndex: 1 + count, endRowIndex: 2 + count, startColumnIndex: 0, endColumnIndex: 13 },
            destination: { sheetId: 0, startRowIndex: 1, endRowIndex: 1 + count, startColumnIndex: 0, endColumnIndex: 13 },
            pasteType: 'PASTE_FORMAT',
            pasteOrientation: 'NORMAL'
          }
        },
        {
          copyPaste: {
            source: { sheetId: 0, startRowIndex: 1 + count, endRowIndex: 2 + count, startColumnIndex: 0, endColumnIndex: 13 },
            destination: { sheetId: 0, startRowIndex: 1, endRowIndex: 1 + count, startColumnIndex: 0, endColumnIndex: 13 },
            pasteType: 'PASTE_DATA_VALIDATION',
            pasteOrientation: 'NORMAL'
          }
        }
      ]
    };
    fs.writeFileSync(rawInsertPath, JSON.stringify(insertReq, null, 2));
    runGsheets(['mutate', 'raw-batch', SPREADSHEET_ID, '-f', rawInsertPath]);

    const rowsData = newSales.map((v, idx) => {
      const r = idx + 2;
      return [
        String(v.voucherNumber || '').trim(),
        String(v.reference || '').trim(),
        String(v.partyName || '').trim(),
        toSerial(v.date),
        '',
        '',
        `=IF(ISNUMBER(F${r}),IF(ISNUMBER(L${r}),L${r}-F${r},TODAY()-F${r}),"")`,
        extractCartons(v),
        Math.round(Number(v.amount) || 0),
        'Pending',
        `=IF(ISNUMBER(J${r}),I${r}-J${r},I${r})`
      ];
    });
    fs.writeFileSync(batchWritePath, JSON.stringify([{
      op: 'write',
      range: `Sheet1!A2:K${1 + count}`,
      data: rowsData
    }], null, 2));
    runGsheets(['mutate', 'batch', SPREADSHEET_ID, '-f', batchWritePath]);

    totalDataRows += count;
    fs.unlinkSync(rawInsertPath);
    fs.unlinkSync(batchWritePath);
  }

  // 3. Always keep Party Name dropdown validation (Col C) and basicFilter in sync
  const debtorNames = ledgers
    .filter(l => /Sundry Debtors/i.test(String(l.parent || '')))
    .map(l => String(l.name || '').trim())
    .filter(Boolean);
  const newSalesParties = newSales.map(v => String(v.partyName || '').trim()).filter(Boolean);
  const allParties = [...new Set([...existingParties, ...debtorNames, ...newSalesParties])]
    .sort((a, b) => a.localeCompare(b));

  const metaSyncPath = path.join(tmpDir, '_gsheet_auto_meta.json');
  const metaReqs = [];
  if (allParties.length > 0) {
    metaReqs.push({
      setDataValidation: {
        range: { sheetId: 0, startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 2, endColumnIndex: 3 },
        rule: {
          condition: {
            type: 'ONE_OF_LIST',
            values: allParties.map(p => ({ userEnteredValue: p }))
          },
          showCustomUi: true,
          strict: false
        }
      }
    });
  }
  if (totalDataRows > 0) {
    metaReqs.push({
      setBasicFilter: {
        filter: {
          range: { sheetId: 0, startRowIndex: 0, endRowIndex: 1 + totalDataRows, startColumnIndex: 0, endColumnIndex: 13 },
          sortSpecs: [{ dimensionIndex: 3, sortOrder: 'DESCENDING' }]
        }
      }
    });
  }
  if (metaReqs.length > 0) {
    fs.writeFileSync(metaSyncPath, JSON.stringify({ requests: metaReqs }, null, 2));
    runGsheets(['mutate', 'raw-batch', SPREADSHEET_ID, '-f', metaSyncPath]);
    fs.unlinkSync(metaSyncPath);
  }

  return {
    addedRows: newSales.length,
    totalDataRows,
    partyDropdownCount: allParties.length
  };
}

module.exports = { syncGoogleSheet, SPREADSHEET_ID };
