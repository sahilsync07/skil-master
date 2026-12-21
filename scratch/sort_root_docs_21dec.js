const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const folderUpdater = require('../sync-engine/folder-updater');

const ROOT = path.resolve(__dirname, '..');
const USER_DOCS = path.join(ROOT, 'user-documents-read-only-access');

function sha256(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

function copyVerify(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  const sHash = sha256(src);
  const dHash = sha256(dest);
  if (sHash !== dHash) {
    throw new Error(`Checksum mismatch copying ${src} -> ${dest}`);
  }
  return sHash;
}

const purchasesDir = folderUpdater.getPurchasesDir();
const monthlyDir = path.join(folderUpdater.resolveDynamicDir(USER_DOCS, 'Supplier Bills Monthly'), 'December 2026');
const bankDir = folderUpdater.getBankDir();

console.log('--- SORTING ROOT DOCUMENTS (21-12-2026) ---');

// 1. Ajanta Invoice 1900436992 (KGN PVM, 21-12-2026) + exact duplicate check
const inv1 = path.join(ROOT, 'Invoice for -SKIL LIFESTYLE.PDF');
const inv2 = path.join(ROOT, 'Invoice for -SKIL LIFESTYLE (1).PDF');
const invTargetName = '138 - 1900436992 - KGN PVM - 21-12-26.pdf';

if (fs.existsSync(inv1)) {
  const h1 = copyVerify(inv1, path.join(purchasesDir, invTargetName));
  const h1m = copyVerify(inv1, path.join(monthlyDir, invTargetName));
  console.log(`  OK: Invoice for -SKIL LIFESTYLE.PDF -> ${invTargetName} (SHA256: ${h1.slice(0, 16)}...)`);
  console.log(`      Copied to Purchases & Supplier Bills Monthly/December 2026 (verified ${h1 === h1m})`);
  if (fs.existsSync(inv2)) {
    const h2 = sha256(inv2);
    if (h2 !== h1) {
      throw new Error(`ABORT: Invoice (1).PDF is NOT a duplicate! ${h2} vs ${h1}`);
    }
    fs.unlinkSync(inv2);
    console.log(`  DEDUP: Removed identical duplicate Invoice for -SKIL LIFESTYLE (1).PDF (SHA256: ${h2.slice(0, 16)}...)`);
  }
  fs.unlinkSync(inv1);
  console.log('  REMOVED root copy: Invoice for -SKIL LIFESTYLE.PDF');
} else {
  console.log('  SKIP (not found): Invoice for -SKIL LIFESTYLE.PDF');
}

// 2. Union Bank Statement TXT (up to 21-12-2026)
const bankSrcName = 'OpTransactionHistoryUX3_TXT21-12-2026.txt';
const bankSrc = path.join(ROOT, bankSrcName);
if (fs.existsSync(bankSrc)) {
  const bankDest = path.join(bankDir, bankSrcName);
  const bh = copyVerify(bankSrc, bankDest);
  fs.unlinkSync(bankSrc);
  console.log(`  OK: ${bankSrcName} -> Bank/ (SHA256: ${bh.slice(0, 16)}...) & removed root copy`);
} else {
  console.log(`  SKIP (not found): ${bankSrcName}`);
}

console.log('\n--- UPDATING MANAGED FOLDER TIMESTAMPS ---');
const results = folderUpdater.updateAll();
for (const r of results) {
  if (r.renamed) console.log(`  RENAMED: ${r.prefix} -> ${r.name} (${r.count} files)`);
  else console.log(`  OK: ${r.name} (${r.count} files)`);
}
