const TallyClient = require('./tally-client');
const normalizer = require('./normalizer');
const db = require('./database');
const agingService = require('./aging-service');
const folderUpdater = require('./folder-updater');
const { generateAllOpenDebtorPdfs } = require('./generate-pdf-statement');
const { generateLedgerData } = require('./generate-ledger-data');
const { generateStatement45Files } = require('./statement45-service');
const { pushAllToSupabase } = require('./supabase-sync');
const { syncGoogleSheet } = require('./gsheet-sync');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TARGET_DATA_DIRS = [
  path.join(__dirname, 'data'),
  path.join(__dirname, 'public', 'data'),
  path.join(ROOT, 'android-app', 'www', 'data'),
  path.join(ROOT, 'web', 'data')
];

function safeWriteFile(filePath, content) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(filePath, content, 'utf8');
      return;
    } catch (err) {
      if (attempt === 4) {
        console.warn(`⚠️ Warning writing ${path.basename(filePath)}:`, err.message);
        return;
      }
      const start = Date.now();
      while (Date.now() - start < 150) {}
    }
  }
}

async function syncAll(options = {}) {
  const startTime = Date.now();
  console.log('====================================================');
  console.log('🚀 [SKIL Master] Starting Complete Live Sync & Cloud Push');
  console.log('====================================================\n');

  // 1. Health check & connect to Tally
  console.log('1️⃣ Connecting to Tally Prime at http://localhost:9000...');
  const tc = new TallyClient();
  const healthXml = await tc.checkHealth();
  const companies = normalizer.normalizeCompanies(healthXml);
  if (!companies || companies.length === 0) {
    throw new Error('No company is currently open in Tally Prime! Please open SKIL LIFESTYLE LLP.');
  }
  const companyName = companies[0].name;
  console.log(`   ✅ Connected to active company: "${companyName}"\n`);

  // 2. Fetch Vouchers
  console.log('2️⃣ Fetching all accounting & inventory vouchers...');
  db.resetCursors({ clearData: true });
  const vchXml = await tc.getVouchers(companyName, 0);
  const vouchers = normalizer.normalizeVouchers(vchXml);
  db.upsertVouchers(vouchers);
  console.log(`   ✅ Stored ${vouchers.length} vouchers in local database.\n`);

  // 3. Fetch Ledgers
  console.log('3️⃣ Fetching all ledgers...');
  const ledgersXml = await tc.getLedgers(companyName, 0);
  const ledgers = normalizer.normalizeLedgers(ledgersXml);
  db.upsertLedgers(ledgers);
  console.log(`   ✅ Stored ${ledgers.length} ledgers in local database.\n`);

  // 4. Fetch Stock Items
  console.log('4️⃣ Fetching all stock items...');
  const stockXml = await tc.getStockItems(companyName, 0);
  const stockItems = normalizer.normalizeStockItems(stockXml);
  db.upsertStockItems(stockItems);
  console.log(`   ✅ Stored ${stockItems.length} stock items in local database.\n`);

  // 5. Calculate Aging as of today
  const todayIso = new Date().toISOString().slice(0, 10);
  console.log(`5️⃣ Recalculating aging analysis as of ${todayIso}...`);
  const agingData = agingService.saveAgingFiles(todayIso);
  console.log(`   • Debtors Total:   ₹${Number(agingData.debtors.summary.totalOutstanding).toLocaleString('en-IN')}`);
  console.log(`   • Creditors Total: ₹${Number(agingData.creditors.summary.totalOutstanding).toLocaleString('en-IN')}\n`);

  // 6. Build Client Payloads & Update Sync State
  const syncIso = new Date().toISOString();
  db.saveState({
    activeCompany: companyName,
    lastSyncTimestamp: syncIso,
    totalSyncRuns: (db.getState().totalSyncRuns || 0) + 1
  });

  const vouchersPayload = {
    total: vouchers.length,
    lastUpdated: syncIso,
    items: vouchers
  };

  const statusPayload = {
    tallyOnline: true,
    activeCompany: companyName,
    lastSyncTimestamp: syncIso,
    counts: {
      vouchers: vouchers.length,
      ledgers: ledgers.length,
      stockItems: stockItems.length
    },
    outstandings: {
      debtorsTotal: agingData.debtors.summary.totalOutstanding,
      creditorsTotal: agingData.creditors.summary.totalOutstanding
    },
    stats: {
      activeCompany: companyName,
      lastSyncTimestamp: syncIso,
      counts: {
        vouchers: vouchers.length,
        ledgers: ledgers.length,
        stockItems: stockItems.length
      }
    }
  };

  // 7. Write to all target data directories (Sync Engine, Android App, Web/GitHub Pages)
  console.log('6️⃣ Distributing payloads across system directories...');
  TARGET_DATA_DIRS.forEach(dir => {
    safeWriteFile(path.join(dir, 'vouchers.json'), JSON.stringify(vouchersPayload));
    safeWriteFile(path.join(dir, 'ledgers.json'), JSON.stringify(ledgers, null, 2));
    safeWriteFile(path.join(dir, 'status.json'), JSON.stringify(statusPayload, null, 2));
    safeWriteFile(path.join(dir, 'aging.json'), JSON.stringify(agingData, null, 2));
    console.log(`   ✓ Updated: ${path.relative(ROOT, dir)}`);
  });

  // 7a. Auto-generate Supplier Invoice PDF Manifest for Web & Android App
  const invoiceManifest = {};
  const docsBase = path.join(ROOT, 'web', 'documents');
  for (const brand of ['ajanta', 'xpania', 'cubix']) {
    const brandDir = path.join(docsBase, brand);
    if (!fs.existsSync(brandDir)) continue;
    for (const file of fs.readdirSync(brandDir).sort()) {
      const m = file.match(/^(\d{1,4})\s*-\s*.*\.pdf$/i);
      if (m) {
        invoiceManifest[`${brand}_${parseInt(m[1], 10)}`] = `documents/${brand}/${file}`;
      }
    }
  }
  const manifestJson = JSON.stringify(invoiceManifest, null, 2);
  [
    path.join(ROOT, 'web', 'documents', 'invoice-manifest.json'),
    path.join(ROOT, 'android-app', 'www', 'documents', 'invoice-manifest.json'),
    path.join(__dirname, 'public', 'documents', 'invoice-manifest.json')
  ].forEach(p => safeWriteFile(p, manifestJson));
  console.log(`   ✓ Updated invoice-manifest.json (${Object.keys(invoiceManifest).length} supplier PDFs mapped)`);

  // 7b. Regenerate Nested Party Ledger Master (ledger-data.json) & 45-Day Statement (statement-45d.json) from live Tally snapshots
  const ledgerMaster = generateLedgerData({ vouchers, ledgers, writeFiles: true });
  console.log(`   ✓ Updated ledger-data.json (${ledgerMaster.summary.totalLedgers} ledgers, ${ledgerMaster.summary.totalSalesBillsActive} active sales bills)`);

  const stmt45 = generateStatement45Files({ ledgers, vouchers, asOfDate: todayIso, targetDirs: TARGET_DATA_DIRS });
  console.log(`   ✓ Updated statement-45d.json (${stmt45.debtors.periodLabel}, ${stmt45.debtors.rows.length} debtors / ${stmt45.creditors.rows.length} creditors)\n`);

  // 8. Generate PDF Statements for all open debtors
  let generatedPdfs = [];
  if (options.skipPdfs !== true) {
    console.log('7️⃣ Generating Vector PDF Statements for all overdue debtors...');
    try {
      generatedPdfs = await generateAllOpenDebtorPdfs();
    } catch (pdfErr) {
      console.warn('⚠️ PDF generation warning:', pdfErr.message);
    }
    console.log('');
  }

  // 9. Update Managed Directory Timestamps
  console.log('8️⃣ Updating Managed Directory timestamps (FolderUpdater)...');
  try {
    folderUpdater.updateAll();
    console.log('   ✅ Directory timestamps aligned.\n');
  } catch (fErr) {
    console.warn('   ⚠️ Folder updater notice:', fErr.message, '\n');
  }

  // 9a. Sync new Sales bills & Party Name dropdown validation to Google Sheet (SKIL Master)
  if (options.skipSheets !== true) {
    console.log('📊 Syncing new bills & party list to Google Sheets (SKIL Master)...');
    try {
      const sheetRes = await syncGoogleSheet({ vouchers, ledgers });
      console.log(`   ✅ Google Sheet: +${sheetRes.addedRows} new rows | ${sheetRes.totalDataRows} total bills | ${sheetRes.partyDropdownCount} dropdown parties\n`);
    } catch (gsErr) {
      console.warn('   ⚠️ Google Sheet sync warning:', gsErr.message, '\n');
    }
  }

  // 9b. Push Live Snapshots, Ledgers & Vouchers to Supabase Cloud
  let supabaseReport = null;
  if (options.skipSupabase !== true) {
    console.log('☁️  Pushing live snapshots & registers to Supabase Cloud...');
    try {
      supabaseReport = await pushAllToSupabase(path.join(ROOT, 'web', 'data'));
      const syncedSnaps = Object.values(supabaseReport.snapshots || {}).filter(v => v === 'synced').length;
      const totalSnaps = Object.keys(supabaseReport.snapshots || {}).length;
      console.log(`   ✅ Supabase: ${syncedSnaps}/${totalSnaps} snapshots | parties: ${supabaseReport.parties || 'none'} | vouchers: ${supabaseReport.vouchers || 'none'}`);
      if (supabaseReport.errors && supabaseReport.errors.length > 0) {
        console.warn('   ⚠️ Supabase warnings:', supabaseReport.errors.join('; '));
      }
      console.log('');
    } catch (supaErr) {
      console.warn('   ⚠️ Supabase push warning:', supaErr.message, '\n');
    }
  }

  // 10. Push to Git remote (skillifestyle/master) to deliver to Google Play Store Android app
  if (options.skipGit !== true) {
    console.log('9️⃣ Pushing updated data to GitHub (skillifestyle/master) for Play Store App...');
    try {
      execSync('git add -A', { cwd: ROOT, stdio: 'inherit' });
      const statusOutput = execSync('git status --porcelain', { cwd: ROOT, encoding: 'utf8' }).trim();
      if (statusOutput) {
        const commitMsg = `Sync Tally Prime data & statements - ${new Date().toLocaleDateString('en-GB')} [${vouchers.length} vchs]`;
        execSync(`git commit -m "${commitMsg}"`, { cwd: ROOT, stdio: 'inherit' });
        console.log('   ✅ Changes committed locally.');
      } else {
        console.log('   ℹ️ Working directory clean, no new changes to commit.');
      }

      console.log('   🚀 Pushing to remotes "skillifestyle" and "origin" branch "main"...');
      execSync('git push skillifestyle main', { cwd: ROOT, stdio: 'inherit' });
      execSync('git push origin main', { cwd: ROOT, stdio: 'inherit' });
      console.log('   ✅ Successfully pushed to both GitHub remotes! Web & Android app are now updated with live data.\n');
    } catch (gitErr) {
      console.error('   ❌ Git push error:', gitErr.message);
    }
  }

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log('====================================================');
  console.log(`🎉 SYNC COMPLETE in ${durationSec}s!`);
  console.log(`   • Vouchers: ${vouchers.length}`);
  console.log(`   • Ledgers: ${ledgers.length}`);
  console.log(`   • Open Debtors: ₹${Number(agingData.debtors.summary.totalOutstanding).toLocaleString('en-IN')}`);
  console.log(`   • PDFs Generated: ${generatedPdfs.length}`);
  console.log('====================================================\n');

  return {
    company: companyName,
    vouchers: vouchers.length,
    ledgers: ledgers.length,
    stockItems: stockItems.length,
    debtorsTotal: agingData.debtors.summary.totalOutstanding,
    creditorsTotal: agingData.creditors.summary.totalOutstanding,
    pdfCount: generatedPdfs.length
  };
}

if (require.main === module) {
  syncAll().catch(err => {
    console.error('❌ Sync failed:', err.message);
    process.exit(1);
  });
}

module.exports = { syncAll };
