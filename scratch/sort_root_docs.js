const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const folderUpdater = require('../sync-engine/folder-updater');

const ROOT = path.resolve(__dirname, '..');
const USER_DOCS = path.join(ROOT, 'user-documents-read-only-access');

function sha256(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function copyEnsure(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

const purchasesDir = folderUpdater.getPurchasesDir();
const cubixDocsDir = folderUpdater.resolveDynamicDir(USER_DOCS, 'Cubix - Invoices & Ledgers');
const gstDocsDir = folderUpdater.resolveDynamicDir(USER_DOCS, 'GST Docs');
const vendorLedgersDir = folderUpdater.resolveDynamicDir(USER_DOCS, 'Vendor Ledgers');
const ajantaDir = folderUpdater.resolveDynamicDir(USER_DOCS, 'Ajanta - Ledgers & Agreement');
const auditDir = path.join(USER_DOCS, 'Audit & Reconciliation Reports');

const mirrorAjantaDirs = [
  purchasesDir,
  path.join(ROOT, 'android-app', 'www', 'documents', 'ajanta'),
  path.join(ROOT, 'sync-engine', 'public', 'documents', 'ajanta'),
  path.join(ROOT, 'web', 'documents', 'ajanta')
];

const mirrorCubixDirs = [
  purchasesDir,
  cubixDocsDir,
  path.join(ROOT, 'android-app', 'www', 'documents', 'cubix'),
  path.join(ROOT, 'sync-engine', 'public', 'documents', 'cubix'),
  path.join(ROOT, 'web', 'documents', 'cubix')
];

const actions = [];

// 1. Check duplicate Excel in root
const rootXlsx = path.join(ROOT, 'SKIL_Invoices_Register_Reverse_Order.xlsx');
const auditXlsx = path.join(auditDir, 'SKIL_Invoices_Register_Reverse_Order.xlsx');
if (fs.existsSync(rootXlsx) && fs.existsSync(auditXlsx)) {
  const same = sha256(rootXlsx) === sha256(auditXlsx);
  if (same) {
    fs.unlinkSync(rootXlsx);
    actions.push('Removed duplicate SKIL_Invoices_Register_Reverse_Order.xlsx from root (identical copy already in Audit & Reconciliation Reports).');
  } else {
    actions.push('Kept SKIL_Invoices_Register_Reverse_Order.xlsx (differs from Audit & Reconciliation Reports copy).');
  }
}

// 2. Check FAMOUSE.pdf vs 090 - 2026-27-2459 - Famous VZM - 19-11-26.pdf
const famSrc = path.join(ROOT, 'FAMOUSE.pdf');
const fam090 = path.join(purchasesDir, '090 - 2026-27-2459 - Famous VZM - 19-11-26.pdf');
if (fs.existsSync(famSrc)) {
  const same = fs.existsSync(fam090) && sha256(famSrc) === sha256(fam090);
  if (!same) {
    for (const d of mirrorCubixDirs) {
      copyEnsure(famSrc, path.join(d, '090 - 2026-27-2459 - Famous VZM - 19-11-26.pdf'));
    }
    actions.push('Updated 090 - 2026-27-2459 - Famous VZM - 19-11-26.pdf across Purchases, Cubix & app/web mirrors, and removed FAMOUSE.pdf from root.');
  } else {
    actions.push('Removed duplicate FAMOUSE.pdf from root (identical to 090 - 2026-27-2459 - Famous VZM - 19-11-26.pdf).');
  }
  fs.unlinkSync(famSrc);
}

// 3. SREE FOOTWEAR.pdf -> 086 - 2026-27-2420 - SF SKLM - 14-11-26.pdf
const sreeSrc = path.join(ROOT, 'SREE FOOTWEAR.pdf');
if (fs.existsSync(sreeSrc)) {
  const targetName = '086 - 2026-27-2420 - SF SKLM - 14-11-26.pdf';
  for (const d of mirrorCubixDirs) {
    copyEnsure(sreeSrc, path.join(d, targetName));
  }
  fs.unlinkSync(sreeSrc);
  actions.push(`Sorted SREE FOOTWEAR.pdf -> ${targetName} (Purchases, Cubix & mirrors).`);
}

// 4. Ajanta Invoices (93, 94, 95, 96)
const ajantaMoves = [
  ['Invoice for -SKIL LIFESTYLE (94).PDF', '104 - 1900430187 - SF SKLM - 26-11-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (95).PDF', '105 - 1900430267 - SF SKLM - 26-11-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (93).PDF', '106 - 1900430385 - SF SKLM - 26-11-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (96).PDF', '107 - 1900429796 - SF SKLM - 25-11-26.pdf']
];
for (const [srcName, dstName] of ajantaMoves) {
  const srcPath = path.join(ROOT, srcName);
  if (fs.existsSync(srcPath)) {
    for (const d of mirrorAjantaDirs) {
      copyEnsure(srcPath, path.join(d, dstName));
    }
    fs.unlinkSync(srcPath);
    actions.push(`Sorted ${srcName} -> ${dstName} (Purchases & mirrors).`);
  }
}

// 5. 93081 (1).pdf -> Vendor Ledgers & Ajanta - Ledgers & Agreement
const ledgerSrc = path.join(ROOT, '93081 (1).pdf');
if (fs.existsSync(ledgerSrc)) {
  copyEnsure(ledgerSrc, path.join(vendorLedgersDir, 'AJANTA LEDGER FOR SKIL LIFESTYLE till 25-11-2026.pdf'));
  copyEnsure(ledgerSrc, path.join(ajantaDir, 'Ajanta Statement - November 2026 (up to 25-11-2026) - Dealer 93081.pdf'));
  fs.unlinkSync(ledgerSrc);
  actions.push('Sorted 93081 (1).pdf -> Vendor Ledgers (till 25-11-2026) & Ajanta - Ledgers & Agreement.');
}

// 6. GST Certificate -> GST Docs
const gstSrc = path.join(ROOT, 'Sri Venkateswara Footwear and General - 37AKGPT1415N1ZS GST Certificate.pdf');
if (fs.existsSync(gstSrc)) {
  const gstDst = path.join(gstDocsDir, 'SRI VENKATESWARA FOOTWEAR AND GENERAL GST - 37AKGPT1415N1ZS.pdf');
  copyEnsure(gstSrc, gstDst);
  fs.unlinkSync(gstSrc);
  actions.push('Sorted Sri Venkateswara GST Certificate -> GST Docs.');
}

console.log('--- SORTING ACTIONS ---');
actions.forEach(a => console.log('  ✅', a));

// 7. Update all managed directory timestamps
console.log('\n--- FOLDER UPDATER ---');
const results = folderUpdater.updateAll();
results.forEach(r => {
  if (r.renamed) console.log(`  📁 Renamed: ${r.prefix} -> ${r.name} (${r.count} files)`);
  else console.log(`  📁 Unchanged: ${r.name} (${r.count} files)`);
});
