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
  if (sha256(src) !== sha256(dest)) {
    throw new Error(`Checksum mismatch copying ${src} -> ${dest}`);
  }
}

const purchasesDir = folderUpdater.getPurchasesDir();
const monthlyDir = path.join(folderUpdater.resolveDynamicDir(USER_DOCS, 'Supplier Bills Monthly'), 'December 2026');
const vendorLedgersDir = folderUpdater.resolveDynamicDir(USER_DOCS, 'Vendor Ledgers');
const ajantaDir = folderUpdater.resolveDynamicDir(USER_DOCS, 'Ajanta - Ledgers & Agreement');

const invoiceMoves = [
  ['Invoice for -SKIL LIFESTYLE - 2026-12-16T192731.007.PDF', '128 - 1900435542 - SF SKLM - 16-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE - 2026-12-17T184153.113.PDF', '130 - 1900436144 - Nandini VJA - 17-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (2).PDF', '131 - 1900436281 - Sharvani VZAG - 18-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (3).PDF', '132 - 1900436337 - Delight VZM - 18-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (4).PDF', '133 - 1900436376 - Delight VZM - 18-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (5).PDF', '134 - 1900436416 - Delight VZM - 18-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (6).PDF', '135 - 1900436423 - Sharvani VZAG - 18-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE.PDF', '136 - 1900436441 - Sharvani VZAG - 19-12-26.pdf'],
  ['Invoice for -SKIL LIFESTYLE (1).PDF', '137 - 1900436442 - Sri Laxmi Narasimha Nellore - 19-12-26.pdf']
];

console.log('--- SORTING ROOT PDFs ---');
for (const [srcName, dstName] of invoiceMoves) {
  const srcPath = path.join(ROOT, srcName);
  if (!fs.existsSync(srcPath)) {
    console.log(`  SKIP (not found): ${srcName}`);
    continue;
  }
  copyVerify(srcPath, path.join(purchasesDir, dstName));
  copyVerify(srcPath, path.join(monthlyDir, dstName));
  fs.unlinkSync(srcPath);
  console.log(`  OK: ${srcName} -> ${dstName} (Purchases + Supplier Bills Monthly/December 2026)`);
}

// Sort 93081.pdf (Ajanta Customer Ledger till 19-12-2026)
const stmtSrc = path.join(ROOT, '93081.pdf');
if (fs.existsSync(stmtSrc)) {
  const vDst = path.join(vendorLedgersDir, 'AJANTA LEDGER FOR SKIL LIFESTYLE till 19-12-2026.pdf');
  const aDst = path.join(ajantaDir, 'Ajanta Statement - December 2026 (up to 19-12-2026) - Dealer 93081.pdf');
  copyVerify(stmtSrc, vDst);
  copyVerify(stmtSrc, aDst);
  fs.unlinkSync(stmtSrc);
  console.log(`  OK: 93081.pdf -> Vendor Ledgers (till 19-12-2026) & Ajanta - Ledgers & Agreement (up to 19-12-2026)`);
} else {
  console.log('  SKIP (not found): 93081.pdf');
}

console.log('\n--- UPDATING MANAGED FOLDER TIMESTAMPS ---');
const results = folderUpdater.updateAll();
for (const r of results) {
  if (r.renamed) console.log(`  RENAMED: ${r.prefix} -> ${r.name} (${r.count} files)`);
  else console.log(`  OK: ${r.name} (${r.count} files)`);
}
