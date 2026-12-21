/**
 * SKIL Master v5.1 — Clean, Fast, Mobile-First Business App
 * 4 Core Tabs: Suppliers, Customers, Compliances, Almanac
 */

const SUPABASE_URL = 'https://psykhsowmqtdffqcsbxf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MTgBAGucScoLdwkvrz9Gqg_upz56zoq';
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/skillifestyle/master/main/web';
const GITHUB_PAGES_BASE = 'https://skillifestyle.github.io/master/web';

function isCapacitorNative() {
  return Boolean(
    window.Capacitor?.isNativePlatform?.() ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'file:' ||
    (window.location.hostname === 'localhost' && window.location.port !== '9050')
  );
}

const state = {
  activeTab: 'customers',     // 'suppliers' | 'customers' | 'compliances' | 'almanac'
  dataSource: 'local',
  status: null,
  aging: null,
  ledgers: [],
  ledgerData: null,
  statement45d: null,
  daybookNotes: [],

  // Tab sub-navigation
  supplierSubTab: 'bills',    // 'bills' | 'sheet45' | 'ledger'
  customerSubTab: 'days',     // 'days' | 'category' | 'sheet45' | 'ledger'
  almanacSubTab: 'directory', // 'directory' | 'journal' | 'credit-notes' | 'debit-notes' | 'agreements'

  // Aging — Days state (Customers = Debtors)
  daysGroup: 'debtor',
  daysFilter: 'due',

  // Aging — Category state (Customers = Debtors)
  catGroup: 'debtor',
  catBucketFilter: 'all',

  // Ledger state
  selectedLedger: '',
  ledgerSubTab: 'statement',
  currentLedgerReport: null,

  // Supplier Bills state
  supplierFilter: 'all',
  supplierViewMode: 'bills',

  // Almanac filter states
  dirFilter: 'all',           // 'all' | 'debtor' | 'creditor'
  dirSearch: '',
  journalMode: 'vouchers',    // 'vouchers' | 'diary'
  journalType: 'all',
  journalMonth: 'all',
  journalSearch: '',
  cnSearch: '',
  dnSearch: '',

  // Settlement modal state
  statementStyle: 'biz',

  // 45-Day Sheet filters
  s45Search: { debtor: '', creditor: '' },
  s45HideZero: { debtor: true, creditor: true }
};

// Base Invoice PDF Map (augmented dynamically by documents/invoice-manifest.json)
const INVOICE_PDF_MAP = {};

// ==========================================================================
// NATIVE PRINT & PDF BRIDGES (WEB + CAPACITOR ANDROID)
// ==========================================================================
window.skilTriggerPrint = function(jobName = 'SKIL_Master_Statement') {
  if (window.AndroidPrint && typeof window.AndroidPrint.printDocument === 'function') {
    window.AndroidPrint.printDocument(jobName);
  } else {
    window.print();
  }
};

function buildEncodedDocPath(filePath) {
  return String(filePath || '')
    .replace(/^\.?\//, '')
    .split('/')
    .map(seg => encodeURIComponent(seg))
    .join('/');
}

window.openPdfDocument = function(filePath) {
  if (!filePath) return;
  const encodedPath = buildEncodedDocPath(filePath);
  const webUrl = `${GITHUB_RAW_BASE}/${encodedPath}`;
  if (window.AndroidPdf && typeof window.AndroidPdf.openPdf === 'function') {
    window.AndroidPdf.openPdf(webUrl);
    return;
  }
  const gdriveUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(webUrl)}&embedded=false`;
  window.open(gdriveUrl, '_blank');
};

window.downloadPdfDocument = async function(filePath, filename = '') {
  if (!filePath) return;
  const cleanPath = String(filePath).replace(/^\.?\//, '');
  const encodedPath = buildEncodedDocPath(cleanPath);
  const targetName = filename || cleanPath.split('/').pop() || 'SKIL_Document.pdf';
  const localUrl = `./${encodedPath}`;
  const remoteUrl = `${GITHUB_RAW_BASE}/${encodedPath}`;

  const isCapacitor = Boolean(
    window.Capacitor?.isNativePlatform?.() ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'file:'
  );

  if (isCapacitor && window.AndroidPdf) {
    if (typeof window.AndroidPdf.downloadPdf === 'function') {
      window.AndroidPdf.downloadPdf(remoteUrl, targetName);
      return;
    }
    if (typeof window.AndroidPdf.openPdf === 'function') {
      window.AndroidPdf.openPdf(remoteUrl);
      return;
    }
  }

  for (const url of (isCapacitor ? [remoteUrl] : [localUrl, remoteUrl])) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = targetName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
      return;
    } catch {}
  }
  window.open(remoteUrl, '_blank');
};

function resolveInvoicePdfPath(vchNo, supplier = '') {
  const s = (supplier || '').toLowerCase();
  const sKey = s.includes('cubix') ? 'cubix' : (s.includes('xpania') ? 'xpania' : 'ajanta');
  const num = parseInt(String(vchNo || '').replace(/\D/g, ''), 10);
  return INVOICE_PDF_MAP[`${sKey}_${num}`] || null;
}

window.openInvoicePdf = function(vchNo, supplier = '') {
  const path = resolveInvoicePdfPath(vchNo, supplier);
  if (path) window.openPdfDocument(path);
  else alert(`PDF for ${supplier || 'Supplier'} bill #${vchNo} is not uploaded yet.`);
};

window.downloadInvoicePdf = function(vchNo, supplier = '') {
  const path = resolveInvoicePdfPath(vchNo, supplier);
  if (path) window.downloadPdfDocument(path);
  else alert(`PDF for ${supplier || 'Supplier'} bill #${vchNo} is not uploaded yet.`);
};

async function loadInvoiceManifest() {
  const remoteUrls = [
    `${GITHUB_PAGES_BASE}/documents/invoice-manifest.json?v=${Date.now()}`,
    `${GITHUB_RAW_BASE}/documents/invoice-manifest.json?v=${Date.now()}`
  ];
  const localUrl = `./documents/invoice-manifest.json?v=${Date.now()}`;
  const urls = isCapacitorNative() ? [...remoteUrls, localUrl] : [localUrl, ...remoteUrls];
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object') {
          Object.assign(INVOICE_PDF_MAP, data);
          return;
        }
      }
    } catch {}
  }
}

window.renderHtmlToPdfAndDispatch = async function({ html, filename, mode = 'share', shareTitle = 'SKIL Master PDF', shareText = '' }) {
  const safeName = (filename || 'SKIL_Document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const printArea = document.getElementById('printStatementContainer');

  if (mode === 'print' || !window.html2pdf) {
    if (printArea) printArea.innerHTML = html;
    window.skilTriggerPrint(safeName.replace(/\.pdf$/i, ''));
    return;
  }

  const opt = {
    margin: [8, 8, 8, 8],
    filename: safeName,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF', scrollX: 0, scrollY: 0 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['css', 'legacy'] }
  };

  const worker = window.html2pdf().set(opt).from(html, 'string');
  if (mode === 'share' && window.AndroidPdf && typeof window.AndroidPdf.sharePdfBase64 === 'function') {
    const dataUri = await worker.outputPdf('datauristring');
    window.AndroidPdf.sharePdfBase64(dataUri, safeName, shareTitle, shareText || '');
    return;
  }
  if (mode === 'download' && window.AndroidPdf && typeof window.AndroidPdf.savePdfBase64 === 'function') {
    const dataUri = await worker.outputPdf('datauristring');
    window.AndroidPdf.savePdfBase64(dataUri, safeName);
    return;
  }
  if (mode === 'share') {
    const pdfBlob = await worker.outputPdf('blob');
    const pdfFile = new File([pdfBlob], safeName, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({ title: shareTitle, text: shareText || '', files: [pdfFile] });
    } else {
      await worker.save(safeName);
    }
    return;
  }
  await worker.save(safeName);
};

// ==========================================================================
// FORMATTING & DATE HELPERS
// ==========================================================================
function formatINR(val, includePaisa = false) {
  if (val === undefined || val === null || isNaN(val)) return '₹0';
  const num = Number(val);
  const abs = Math.abs(num).toLocaleString('en-IN', {
    maximumFractionDigits: includePaisa ? 2 : 0,
    minimumFractionDigits: includePaisa ? 2 : 0
  });
  return `${num < 0 ? '-' : ''}₹${abs}`;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function escapeJsStr(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function getLocalIsoDate(dateObj = new Date()) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
}

function fmtDmyDash(iso) {
  if (!iso || iso.length < 10) return iso || '—';
  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;
}

function diffDaysIso(endIso, startIso) {
  if (!endIso || !startIso) return 0;
  const [y1, m1, d1] = endIso.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = startIso.slice(0, 10).split('-').map(Number);
  return Math.max(0, Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86400000));
}

function triggerBlobDownload(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

function csvEscapeCell(val) {
  const s = String(val === null || val === undefined ? '' : val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function safeFilePart(name) {
  return String(name || 'Ledger').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

// ==========================================================================
// BOOTSTRAP & NAVIGATION
// ==========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  setupAppSecurityLock();
  setupNavigation();
  setupSyncButton();
  setupModalEvents();

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - (window._lastRefreshAt || 0) > 60000) {
      refreshAllData();
    }
  });
  await refreshAllData();
});

function setupNavigation() {
  const titleMap = {
    'suppliers': 'Suppliers',
    'customers': 'Customers',
    'compliances': 'Compliances',
    'almanac': 'Almanac'
  };

  const sidebarBtns = document.querySelectorAll('.sidebar-nav .nav-link');
  const bottomBtns = document.querySelectorAll('.mobile-bottom-nav .mobile-nav-btn');

  window.navigateToTab = function(tab) {
    if (!tab) return;
    // Backward compatibility aliases
    if (tab === 'aging-days') { state.customerSubTab = 'days'; tab = 'customers'; }
    else if (tab === 'aging-category') { state.customerSubTab = 'category'; tab = 'customers'; }
    else if (tab === 'ledger') { state.customerSubTab = 'ledger'; tab = 'customers'; }
    else if (tab === 'supplier-bills') { state.supplierSubTab = 'bills'; tab = 'suppliers'; }
    state.activeTab = tab;

    sidebarBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    bottomBtns.forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active-view'));
    document.getElementById(`view-${tab}`)?.classList.add('active-view');

    const titleEl = document.getElementById('activePageTitle');
    if (titleEl) titleEl.innerText = titleMap[tab] || tab;

    window.scrollTo({ top: 0, behavior: 'instant' });
    renderCurrentView();
    if (window.lucide) lucide.createIcons();
  };

  sidebarBtns.forEach(btn => btn.addEventListener('click', () => window.navigateToTab(btn.getAttribute('data-tab'))));
  bottomBtns.forEach(btn => btn.addEventListener('click', () => window.navigateToTab(btn.getAttribute('data-tab'))));
}

function mountSharedLedger(targetId) {
  const panel = document.getElementById('sharedLedgerPanel');
  const target = document.getElementById(targetId);
  if (panel && target && panel.parentElement !== target) {
    target.appendChild(panel);
  }
}

window.setSupplierSubTab = function(sub) {
  state.supplierSubTab = sub || 'bills';
  document.querySelectorAll('[data-supp-sub]').forEach(b => b.classList.toggle('active', b.getAttribute('data-supp-sub') === state.supplierSubTab));
  const pBills = document.getElementById('suppPanelBills');
  const p45 = document.getElementById('suppPanelSheet45');
  const pLed = document.getElementById('suppPanelLedger');
  if (pBills) pBills.style.display = state.supplierSubTab === 'bills' ? 'flex' : 'none';
  if (p45) p45.style.display = state.supplierSubTab === 'sheet45' ? 'flex' : 'none';
  if (pLed) pLed.style.display = state.supplierSubTab === 'ledger' ? 'flex' : 'none';
  if (state.supplierSubTab === 'bills') renderSupplierBillsView();
  else if (state.supplierSubTab === 'sheet45') render45DaySheet('creditor', 'supp45Container');
  else if (state.supplierSubTab === 'ledger') {
    mountSharedLedger('suppLedgerMount');
    if (!state.selectedLedger || !/ajanta|xpania|cubix/i.test(state.selectedLedger)) {
      const creds = (state.ledgerData?.parties || []).filter(p => p.category === 'creditor');
      if (creds[0]) state.selectedLedger = creds[0].partyName;
    }
    renderLedgerView();
  }
  if (window.lucide) lucide.createIcons();
};

window.setCustomerSubTab = function(sub) {
  state.customerSubTab = sub || 'days';
  document.querySelectorAll('[data-cust-sub]').forEach(b => b.classList.toggle('active', b.getAttribute('data-cust-sub') === state.customerSubTab));
  const pDays = document.getElementById('custPanelDays');
  const pCat = document.getElementById('custPanelCategory');
  const p45 = document.getElementById('custPanelSheet45');
  const pLed = document.getElementById('custPanelLedger');
  if (pDays) pDays.style.display = state.customerSubTab === 'days' ? 'flex' : 'none';
  if (pCat) pCat.style.display = state.customerSubTab === 'category' ? 'flex' : 'none';
  if (p45) p45.style.display = state.customerSubTab === 'sheet45' ? 'flex' : 'none';
  if (pLed) pLed.style.display = state.customerSubTab === 'ledger' ? 'flex' : 'none';
  if (state.customerSubTab === 'days') renderAgingDaysView();
  else if (state.customerSubTab === 'category') renderAgingCategoryView();
  else if (state.customerSubTab === 'sheet45') render45DaySheet('debtor', 'cust45Container');
  else if (state.customerSubTab === 'ledger') {
    mountSharedLedger('custLedgerMount');
    renderLedgerView();
  }
  if (window.lucide) lucide.createIcons();
};

window.setAlmanacSubTab = function(sub) {
  if (sub === 'compliances') {
    window.navigateToTab('compliances');
    return;
  }
  state.almanacSubTab = sub || 'directory';
  document.querySelectorAll('[data-alm-sub]').forEach(b => b.classList.toggle('active', b.getAttribute('data-alm-sub') === state.almanacSubTab));
  renderAlmanacView();
  if (window.lucide) lucide.createIcons();
};

window.openAgreementsSection = function() {
  state.almanacSubTab = 'agreements';
  window.navigateToTab('almanac');
};

// ==========================================================================
// FAST LIVE DATA FETCHING (PC SERVER -> FRESHEST CLOUD [SUPABASE/GITHUB] -> IDB CACHE -> LOCAL)
// ==========================================================================
const LIVE_CACHE_DB = 'skil_live_cache_v1';
const LIVE_CACHE_STORE = 'snapshots';

function openLiveCacheDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('No IndexedDB'));
    const req = indexedDB.open(LIVE_CACHE_DB, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(LIVE_CACHE_STORE)) {
        req.result.createObjectStore(LIVE_CACHE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetSnapshot(key) {
  try {
    const db = await openLiveCacheDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(LIVE_CACHE_STORE, 'readonly');
      const req = tx.objectStore(LIVE_CACHE_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbSetSnapshot(key, value) {
  try {
    const db = await openLiveCacheDb();
    await new Promise((resolve) => {
      const tx = db.transaction(LIVE_CACHE_STORE, 'readwrite');
      tx.objectStore(LIVE_CACHE_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

function getApiBaseUrl() {
  const customHost = localStorage.getItem('skil_server_host');
  if (customHost) return customHost.replace(/\/$/, '');
  return '';
}

function getApiUrl(endpoint) {
  const base = getApiBaseUrl();
  return base ? `${base}${endpoint}` : endpoint;
}

function setupSyncButton() {
  const btn = document.getElementById('syncNowBtn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    btn.classList.add('syncing');
    btn.disabled = true;
    try {
      const canHitLocalServer = Boolean(getApiBaseUrl()) || window.location.port === '9050';
      if (canHitLocalServer && !window._serverOffline) {
        try {
          const ctrl = new AbortController();
          const tid = setTimeout(() => ctrl.abort(), 1500);
          await fetch(getApiUrl('/api/sync/run'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ full: false }),
            signal: ctrl.signal
          });
          clearTimeout(tid);
        } catch {
          window._serverOffline = true;
        }
      }
    } finally {
      window._cloudSourceOrder = null;
      await refreshAllData();
      btn.classList.remove('syncing');
      btn.disabled = false;
    }
  });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, cache: 'no-store', signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

async function supabaseFetchSnapshot(snapshotKey, timeoutMs = 12000) {
  if (!navigator.onLine || window._supabaseUnavailable) return null;
  try {
    const res = await fetchWithTimeout(
      `${SUPABASE_URL}/rest/v1/skil_snapshots?key=eq.${encodeURIComponent(snapshotKey)}&select=payload,updated_at&_t=${Date.now()}`,
      { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } },
      timeoutMs
    );
    if (res.status === 404 || res.status === 401 || res.status === 403) {
      window._supabaseUnavailable = true;
      return null;
    }
    if (res.ok) {
      const rows = await res.json();
      if (rows?.[0]?.payload) return rows[0].payload;
    }
  } catch {}
  return null;
}

async function githubFetchJson(baseUrl, fallbackFile, timeoutMs = 12000) {
  if (!navigator.onLine || !fallbackFile) return null;
  try {
    const res = await fetchWithTimeout(`${baseUrl}/data/${fallbackFile}?v=${Date.now()}`, {}, timeoutMs);
    if (res.ok) return await res.json();
  } catch {}
  return null;
}

function getSyncMs(statusObj) {
  const ts = statusObj?.stats?.lastSyncTimestamp || statusObj?.lastSyncTimestamp;
  const ms = ts ? Date.parse(ts) : 0;
  return Number.isFinite(ms) ? ms : 0;
}

async function resolveFreshestCloudStatus() {
  if (!navigator.onLine) return { sourceOrder: [], status: null };
  const [supaStatus, pagesStatus, rawStatus] = await Promise.all([
    supabaseFetchSnapshot('status', 6000),
    githubFetchJson(GITHUB_PAGES_BASE, 'status.json', 6000),
    githubFetchJson(GITHUB_RAW_BASE, 'status.json', 6000)
  ]);

  const candidates = [
    { source: 'supabase', data: supaStatus, ms: getSyncMs(supaStatus) },
    { source: 'github-pages', data: pagesStatus, ms: getSyncMs(pagesStatus) },
    { source: 'github-raw', data: rawStatus, ms: getSyncMs(rawStatus) }
  ].filter(c => c.data);

  candidates.sort((a, b) => b.ms - a.ms);
  return {
    sourceOrder: candidates.map(c => c.source),
    status: candidates[0]?.data || null,
    bestSource: candidates[0]?.source || null
  };
}

async function smartFetch(apiEndpoint, fallbackFile) {
  const snapshotKey = (fallbackFile || '').replace('.json', '').replace(/-/g, '_');
  const serverHost = getApiBaseUrl();
  const isLocalServer = Boolean(serverHost) || window.location.port === '9050';

  if (isLocalServer && !window._serverOffline) {
    try {
      const res = await fetchWithTimeout(`${serverHost}${apiEndpoint}`, {}, 1500);
      if (res.ok) {
        state.dataSource = 'server';
        const data = await res.json();
        if (snapshotKey) idbSetSnapshot(snapshotKey, data);
        return data;
      }
    } catch {
      window._serverOffline = true;
    }
  }

  const isGitHubPages = window.location.hostname.includes('github.io');
  const isCap = isCapacitorNative();
  const order = window._cloudSourceOrder || ['supabase', 'github-pages', 'github-raw'];

  if (navigator.onLine && fallbackFile) {
    for (const src of order) {
      let data = null;
      if (src === 'supabase' && snapshotKey) {
        data = await supabaseFetchSnapshot(snapshotKey, 15000);
      } else if (src === 'github-pages') {
        data = isGitHubPages
          ? await githubFetchJson('.', fallbackFile, 12000)
          : await githubFetchJson(GITHUB_PAGES_BASE, fallbackFile, 12000);
      } else if (src === 'github-raw') {
        data = await githubFetchJson(GITHUB_RAW_BASE, fallbackFile, 15000);
      }
      if (data) {
        state.dataSource = src === 'supabase' ? 'supabase' : 'github';
        if (snapshotKey) idbSetSnapshot(snapshotKey, data);
        return data;
      }
    }
  }

  if (snapshotKey) {
    const cached = await idbGetSnapshot(snapshotKey);
    if (cached) {
      state.dataSource = 'cache';
      return cached;
    }
  }

  if (fallbackFile) {
    try {
      const cb = isGitHubPages || !isCap ? `?v=${Date.now()}` : '';
      const res = await fetch(`./data/${fallbackFile}${cb}`, { cache: 'no-store' });
      if (res.ok) {
        state.dataSource = isGitHubPages ? 'github-pages' : 'local';
        return await res.json();
      }
    } catch {}
  }

  return null;
}

async function refreshAllData() {
  window._lastRefreshAt = Date.now();
  try {
    const cloudInfo = await resolveFreshestCloudStatus();
    if (cloudInfo.sourceOrder.length > 0) {
      window._cloudSourceOrder = cloudInfo.sourceOrder;
    }

    const [statusRes, agingRes, ledgersRes, ledgerDataRes, stmt45Res, diaryRes] = await Promise.all([
      cloudInfo.status ? Promise.resolve(cloudInfo.status) : smartFetch('/api/status', 'status.json'),
      smartFetch('/api/data/aging', 'aging.json'),
      smartFetch('/api/data/ledgers?limit=500', 'ledgers.json'),
      smartFetch('/api/data/ledger-data', 'ledger-data.json'),
      smartFetch('/api/data/statement-45d', 'statement-45d.json'),
      smartFetch('/api/data/daybook-notes', 'daybook-notes.json'),
      loadInvoiceManifest()
    ]);

    if (cloudInfo.status && cloudInfo.bestSource) {
      state.dataSource = cloudInfo.bestSource === 'supabase' ? 'supabase' : 'github';
      idbSetSnapshot('status', cloudInfo.status);
    }

    state.status = statusRes;
    state.aging = agingRes;
    state.ledgers = Array.isArray(ledgersRes) ? ledgersRes : (ledgersRes?.items || Object.values(ledgersRes || {}));
    state.ledgerData = ledgerDataRes || null;
    state.statement45d = stmt45Res || null;
    state.daybookNotes = Array.isArray(diaryRes) ? diaryRes : [];

    updateTopSyncPill();
    renderCurrentView();
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    console.error('Error loading SKIL data:', err);
  }
}

function updateTopSyncPill() {
  const ts = state.status?.stats?.lastSyncTimestamp || state.status?.lastSyncTimestamp || state.ledgerData?.generatedAt;
  const el = document.getElementById('lastSyncedText');
  if (!el) return;
  let timeStr = 'Ready';
  if (ts) {
    const dt = new Date(ts);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    timeStr = `${dt.getDate()} ${months[dt.getMonth()]}, ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
  const tag = state.dataSource === 'supabase' ? 'Live'
    : (state.dataSource === 'github' || state.dataSource === 'github-pages' ? 'Cloud'
    : (state.dataSource === 'server' ? 'PC'
    : (state.dataSource === 'cache' ? 'Cache' : 'Sync')));
  el.innerText = `${tag} · ${timeStr}`;
}

function renderCurrentView() {
  if (state.activeTab === 'suppliers') window.setSupplierSubTab(state.supplierSubTab);
  else if (state.activeTab === 'customers') window.setCustomerSubTab(state.customerSubTab);
  else if (state.activeTab === 'compliances') renderCompliancesView();
  else if (state.activeTab === 'almanac') window.setAlmanacSubTab(state.almanacSubTab);
  else window.setCustomerSubTab('days');
}

// ==========================================================================
// SHARED AGING METRICS & BADGES
// ==========================================================================
function getPartyAgingMetrics(p) {
  const bills = p.bills || [];
  const openBills = bills.filter(b => (b.unpaidAmount || 0) > 0);

  let u30 = 0, d31_45 = 0, d46_60 = 0, d61_90 = 0, o90 = 0;
  let c30 = 0, c45 = 0, c60 = 0, c90 = 0, c90p = 0;

  if (p.d61to90 !== undefined && p.over90 !== undefined) {
    u30 = Number(p.under30 || 0);
    d31_45 = Number(p.d31to45 || 0);
    d46_60 = Number(p.d46to60 || 0);
    d61_90 = Number(p.d61to90 || 0);
    o90 = Number(p.over90 || 0);
    openBills.forEach(b => {
      const d = b.daysElapsed || 0;
      if (d <= 30) c30++;
      else if (d <= 45) c45++;
      else if (d <= 60) c60++;
      else if (d <= 90) c90++;
      else c90p++;
    });
  } else {
    openBills.forEach(b => {
      const d = b.daysElapsed || 0;
      const amt = Number(b.unpaidAmount || 0);
      if (d <= 30) { u30 += amt; c30++; }
      else if (d <= 45) { d31_45 += amt; c45++; }
      else if (d <= 60) { d46_60 += amt; c60++; }
      else if (d <= 90) { d61_90 += amt; c90++; }
      else { o90 += amt; c90p++; }
    });
  }

  const oldestOpen = openBills.length > 0
    ? openBills.reduce((oldest, b) => (!oldest || (b.daysElapsed || 0) > (oldest.daysElapsed || 0) ? b : oldest), null)
    : null;

  const oldestDays = oldestOpen ? (oldestOpen.daysElapsed || 0) : (p.oldestBillDays || 0);
  const oldestDate = oldestOpen ? (oldestOpen.formattedDate || '—') : (p.oldestBillDate || '—');

  return {
    u30: Math.round(u30),
    d31_45: Math.round(d31_45),
    d46_60: Math.round(d46_60),
    d61_90: Math.round(d61_90),
    o90: Math.round(o90),
    overdue45: Math.round(d46_60 + d61_90 + o90),
    c30, c45, c60, c90, c90p,
    oldestDays,
    oldestDate,
    openBillsCount: openBills.length
  };
}

function getBucketBadgeHtml(days) {
  if (days <= 30) return '<span class="badge-pill badge-emerald">0–30d</span>';
  if (days <= 45) return '<span class="badge-pill badge-amber">31–45d</span>';
  if (days <= 60) return '<span class="badge-pill badge-orange">46–60d</span>';
  if (days <= 90) return '<span class="badge-pill badge-rose">61–90d</span>';
  return '<span class="badge-pill badge-red">90+d</span>';
}

function getAgeStatusLabel(days, isCleared) {
  if (isCleared) return '<span class="badge-pill badge-emerald">Cleared</span>';
  if (days <= 30) return '<span class="badge-pill badge-emerald">Prompt ≤30d</span>';
  if (days <= 45) return '<span class="badge-pill badge-amber">Due 31–45d</span>';
  if (days <= 60) return '<span class="badge-pill badge-orange">Overdue 46–60d</span>';
  if (days <= 90) return '<span class="badge-pill badge-rose">High Risk 61–90d</span>';
  return '<span class="badge-pill badge-red">Critical 90+d</span>';
}

function formatCnRangeShort(billNumbers) {
  if (!billNumbers || billNumbers.length === 0) return '';
  if (billNumbers.length === 1) return billNumbers[0];
  const nums = billNumbers.map(no => {
    const m = String(no).match(/(\d+)$/);
    return { raw: no, num: m ? parseInt(m[1], 10) : NaN };
  });
  if (nums.some(x => isNaN(x.num))) return billNumbers.join(', ');
  nums.sort((a, b) => a.num - b.num);
  const parts = [];
  let s = nums[0], p = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i].num === p.num + 1) p = nums[i];
    else {
      parts.push(s.num === p.num ? s.raw : `${s.raw} to ${p.raw}`);
      s = nums[i]; p = nums[i];
    }
  }
  parts.push(s.num === p.num ? s.raw : `${s.raw} to ${p.raw}`);
  return parts.join(', ');
}

/**
 * Group contiguous bills sharing a multi-bill Credit Note (e.g. CN #12 on SKIL-048 to SKIL-052)
 * so the Paid column merges their cells via rowspan and displays the CN + Payments clearly.
 */
function computePaidColumnSpans(chronBills) {
  const spans = new Array(chronBills.length).fill(null);
  let i = 0;
  while (i < chronBills.length) {
    const b = chronBills[i];
    const cn = (b.cnRefs && b.cnRefs.length === 1 && (b.cnRefs[0].billNumbers || []).length > 1)
      ? b.cnRefs[0]
      : null;

    if (cn) {
      let j = i + 1;
      while (j < chronBills.length) {
        const nb = chronBills[j];
        const ncn = (nb.cnRefs && nb.cnRefs.length === 1) ? nb.cnRefs[0] : null;
        if (ncn && ncn.id === cn.id) j++;
        else break;
      }
      const len = j - i;
      if (len >= 2) {
        const groupBills = chronBills.slice(i, j);
        const cnTotal = groupBills.reduce((s, x) => s + Number(x.cnApplied || x.cnRefs?.[0]?.amount || 0), 0);
        const cashTotal = groupBills.reduce((s, x) => s + Number(x.cashApplied || Math.max(0, (x.settledAmount || 0) - (x.cnRefs?.[0]?.amount || 0))), 0);
        const pmtMap = new Map();
        groupBills.forEach(gb => {
          (gb.paymentRefs || []).forEach(pr => {
            const key = `${pr.no}|${pr.date || ''}`;
            const cur = pmtMap.get(key) || { no: pr.no, date: pr.date, amount: 0 };
            cur.amount += Number(pr.amount || 0);
            pmtMap.set(key, cur);
          });
        });
        spans[i] = {
          type: 'merged',
          rowspan: len,
          cn,
          cnTotal: Math.round(cnTotal * 100) / 100,
          cashTotal: Math.round(cashTotal * 100) / 100,
          totalPaid: Math.round((cnTotal + cashTotal) * 100) / 100,
          payments: Array.from(pmtMap.values()),
          rangeLabel: cn.rangeLabel || formatCnRangeShort(groupBills.map(x => x.voucherNumber))
        };
        for (let k = i + 1; k < j; k++) spans[k] = { type: 'skip' };
        i = j;
        continue;
      }
    }

    const gross = Number(b.gross ?? b.grossAmount ?? b.amount ?? 0);
    const unpaid = Number(b.unpaidAmount ?? gross);
    const paid = Number(b.settledAmount !== undefined ? b.settledAmount : Math.max(0, gross - unpaid));
    spans[i] = {
      type: 'single',
      paid: Math.round(paid * 100) / 100,
      cnRefs: b.cnRefs || [],
      paymentRefs: b.paymentRefs || [],
      cancelledBy: b.cancelledBy || ''
    };
    i++;
  }
  return spans;
}

function buildPaidCellInnerHtml(span) {
  if (!span) return '—';
  if (span.type === 'merged') {
    const pmtLines = span.payments.length > 0
      ? `<div style="font-size:10px;color:#0369A1;margin-top:2px;line-height:1.3;">${span.payments.map(p => `${escapeHtml(p.no)}: ${formatINR(p.amount)}`).join('<br>')}</div>`
      : '';
    return `
      <div style="font-weight:800;color:#15803D;font-size:12px;">${formatINR(span.totalPaid)}</div>
      <div style="font-size:10px;font-weight:700;color:#166534;background:#DCFCE7;border-radius:4px;padding:1px 5px;display:inline-block;margin-top:2px;">
        ${escapeHtml(span.cn.no)}: ${formatINR(span.cnTotal)}
      </div>
      <div style="font-size:9.5px;color:#475569;margin-top:2px;">${escapeHtml(span.rangeLabel)}</div>
      ${pmtLines}
    `;
  }
  if (span.paid <= 0.5) return '<span style="color:#94A3B8;">—</span>';
  const tags = [];
  span.cnRefs.forEach(c => tags.push(`<span style="color:#166534;background:#DCFCE7;padding:1px 4px;border-radius:3px;">${escapeHtml(c.no)}: ${formatINR(c.amount)}</span>`));
  span.paymentRefs.forEach(p => tags.push(`<span style="color:#0369A1;">${escapeHtml(p.no)}: ${formatINR(p.amount)}</span>`));
  return `
    <div style="font-weight:800;color:#15803D;">${formatINR(span.paid)}</div>
    ${tags.length ? `<div style="font-size:9.5px;line-height:1.35;margin-top:2px;display:flex;flex-direction:column;gap:2px;align-items:flex-end;">${tags.join('')}</div>` : ''}
  `;
}

function formatBillAttributionText(b) {
  const parts = [];
  (b.cnRefs || []).forEach(c => {
    const grp = (c.billNumbers || []).length > 1 ? ` (${formatCnRangeShort(c.billNumbers)}: ${formatINR(c.totalAmount)})` : '';
    parts.push(`${c.no}: ${formatINR(c.amount)}${grp}`);
  });
  (b.paymentRefs || []).forEach(p => parts.push(`${p.no}: ${formatINR(p.amount)}`));
  return parts.join(' + ');
}

function renderPartyBillsSubtable(bills) {
  if (!bills || bills.length === 0) {
    return '<div style="text-align:center;color:#94A3B8;padding:12px;">No bills recorded.</div>';
  }
  const chron = [...bills].sort((a, b) =>
    String(a.date || a.billingDate || '').localeCompare(String(b.date || b.billingDate || '')) ||
    String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, { numeric: true })
  );
  const spans = computePaidColumnSpans(chron);
  return `
    <div class="table-responsive">
      <table class="data-table" style="font-size:12px;">
        <thead>
          <tr>
            <th>Bill #</th>
            <th>Date</th>
            <th class="num">Gross</th>
            <th class="ctr">Paid / CN</th>
            <th class="num">Unpaid</th>
            <th class="ctr">Days</th>
            <th class="ctr">Category</th>
            <th class="ctr">Status</th>
          </tr>
        </thead>
        <tbody>
          ${chron.map((b, i) => {
            const sp = spans[i];
            const stCls = b.status === 'PAID' ? 'badge-emerald' : (b.status === 'CANCELLED' ? 'badge-neutral' : (b.status === 'PARTIAL' ? 'badge-amber' : 'badge-red'));
            const paidTd = sp.type === 'skip' ? '' : (
              sp.type === 'merged'
                ? `<td rowspan="${sp.rowspan}" style="text-align:center;vertical-align:middle;background:#F0FDF4;border-left:1px solid #BBF7D0;border-right:1px solid #BBF7D0;">${buildPaidCellInnerHtml(sp)}</td>`
                : `<td class="num">${buildPaidCellInnerHtml(sp)}</td>`
            );
            return `
              <tr>
                <td style="font-weight:800;color:#0284C7;">#${escapeHtml(b.voucherNumber)}</td>
                <td>${escapeHtml(b.formattedDate || '—')}</td>
                <td class="num">${formatINR(b.amount)}</td>
                ${paidTd}
                <td class="num" style="font-weight:800;color:${b.unpaidAmount > 0 ? '#DC2626' : '#059669'};">${formatINR(b.unpaidAmount)}</td>
                <td class="ctr" style="font-weight:800;color:${(b.daysElapsed || 0) > 45 && b.unpaidAmount > 0 ? '#DC2626' : '#0F172A'};">${b.status === 'CANCELLED' ? '—' : (b.daysElapsed || 0) + 'd'}</td>
                <td class="ctr">${b.status === 'CANCELLED' ? '<span class="badge-pill badge-neutral">—</span>' : getBucketBadgeHtml(b.daysElapsed || 0)}</td>
                <td class="ctr"><span class="badge-pill ${stCls}">${escapeHtml(b.status || (b.unpaidAmount > 0 ? 'OPEN' : 'PAID'))}</span></td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderMobileBillsList(bills) {
  const openBills = (bills || []).filter(b => (b.unpaidAmount || 0) > 0);
  const list = openBills.length > 0 ? openBills : (bills || []);
  if (list.length === 0) return '<div class="bill-mini-item" style="text-align:center;color:#94A3B8;">No bills</div>';
  return list.map(b => {
    const attr = formatBillAttributionText(b);
    return `
      <div class="bill-mini-item">
        <div class="bill-mini-top">
          <strong>#${escapeHtml(b.voucherNumber)}</strong>
          <strong style="color:${b.unpaidAmount > 0 ? '#DC2626' : '#059669'};">${formatINR(b.unpaidAmount)}</strong>
        </div>
        <div class="bill-mini-sub">
          <span>${escapeHtml(b.formattedDate || '—')} &bull; <strong>${b.daysElapsed || 0} days</strong></span>
          ${getBucketBadgeHtml(b.daysElapsed || 0)}
        </div>
        ${(b.settledAmount || 0) > 0 ? `<div style="font-size:10.5px;color:#15803D;margin-top:4px;font-weight:700;">Paid: ${formatINR(b.settledAmount)}${attr ? ' (' + escapeHtml(attr) + ')' : ''}</div>` : ''}
      </div>
    `;
  }).join('');
}

function formatAgingAsOfLabel() {
  if (!state.aging?.asOfDate) return 'As of —';
  const dt = new Date(state.aging.asOfDate);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `As of ${String(dt.getUTCDate()).padStart(2, '0')} ${months[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
}

window.toggleDrillRow = function(rowId, drillId, chevId) {
  const row = document.getElementById(rowId);
  const drill = document.getElementById(drillId);
  const chev = document.getElementById(chevId);
  if (!drill) return;
  const isOpen = drill.style.display !== 'none';
  drill.style.display = isOpen ? 'none' : 'table-row';
  row?.classList.toggle('party-row-expanded', !isOpen);
  if (chev) chev.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
};

window.toggleCardDrawer = function(drawerId, chevId) {
  const drawer = document.getElementById(drawerId);
  const chev = document.getElementById(chevId);
  if (!drawer) return;
  const open = drawer.classList.toggle('open');
  if (chev) chev.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
};

// ==========================================================================
// VIEW 1: AGING — DAYS
// ==========================================================================
window.setDaysGroup = function(group) {
  state.daysGroup = group === 'creditor' ? 'creditor' : 'debtor';
  renderAgingDaysView();
};

window.setDaysFilter = function(filter) {
  state.daysFilter = filter || 'due';
  renderAgingDaysView();
};

function renderAgingDaysView() {
  const isDebtor = state.daysGroup !== 'creditor';
  const groupData = (isDebtor ? state.aging?.debtors : state.aging?.creditors) || { parties: [] };
  const parties = groupData.parties || [];

  document.querySelectorAll('[data-days-group]').forEach(b => b.classList.toggle('active', b.getAttribute('data-days-group') === state.daysGroup));
  document.querySelectorAll('[data-days-filter]').forEach(b => b.classList.toggle('active', b.getAttribute('data-days-filter') === state.daysFilter));

  let totalDue = 0, totU30 = 0, c30 = 0, oldestDays = 0, oldestDate = '—', dueCount = 0;
  const enriched = parties.map(p => {
    const m = getPartyAgingMetrics(p);
    if ((p.netDue || 0) > 0) {
      dueCount++;
      totalDue += p.netDue;
      totU30 += m.u30;
      c30 += m.c30;
      if (m.oldestDays > oldestDays) {
        oldestDays = m.oldestDays;
        oldestDate = m.oldestDate;
      }
    }
    return { p, m };
  });

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('daysHeroBadge', isDebtor ? 'DEBTORS' : 'CREDITORS');
  setTxt('daysAsOfDate', formatAgingAsOfLabel());
  setTxt('daysTotalAmount', formatINR(totalDue));
  setTxt('daysPartiesSub', `${dueCount} due of ${parties.length} ${isDebtor ? 'debtor' : 'creditor'} ledgers`);
  setTxt('daysCdLabel', isDebtor ? '5% CD Window (≤30d)' : '3% CD Window (≤30d)');
  setTxt('daysCdValue', formatINR(totU30 * (isDebtor ? 0.05 : 0.03)));
  setTxt('daysCdNote', `${c30} open bills ≤30d`);
  setTxt('daysOldestBill', oldestDate);
  setTxt('daysOldestDays', `${oldestDays} days elapsed`);

  const q = (document.getElementById('daysSearchInput')?.value || '').toLowerCase().trim();
  const f = state.daysFilter || 'due';
  const filtered = enriched.filter(({ p, m }) => {
    if (q && !(p.partyName || '').toLowerCase().includes(q) && !(p.state || '').toLowerCase().includes(q)) return false;
    const isDue = (p.netDue || 0) > 0;
    if (f === 'due') return isDue;
    if (f === 'overdue45') return isDue && m.oldestDays > 45;
    if (f === 'cleared') return !isDue;
    return true;
  });

  const sortMode = document.getElementById('daysSortSelect')?.value || 'days';
  filtered.sort((a, b) => {
    if (sortMode === 'balance') return (b.p.netDue || 0) - (a.p.netDue || 0);
    if (sortMode === 'name') return (a.p.partyName || '').localeCompare(b.p.partyName || '');
    return b.m.oldestDays - a.m.oldestDays || (b.p.netDue || 0) - (a.p.netDue || 0);
  });

  const tbody = document.getElementById('agingDaysTbody');
  const cards = document.getElementById('agingDaysCards');
  if (!tbody || !cards) return;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#94A3B8;padding:28px;">No matching parties found.</td></tr>';
    cards.innerHTML = '<div class="card" style="text-align:center;color:#94A3B8;padding:24px;">No matching parties found.</div>';
    return;
  }

  tbody.innerHTML = filtered.map(({ p, m }, idx) => {
    const isCleared = (p.netDue || 0) <= 0;
    const bills = p.bills || [];
    const rowId = `d-row-${idx}`, drillId = `d-drill-${idx}`, chevId = `d-chev-${idx}`;
    const netText = isCleared ? (p.isAdvance ? `${formatINR(p.advanceAmount)} Adv` : '₹0 Cleared') : formatINR(p.netDue);

    return `
      <tr class="party-row-main" id="${rowId}" onclick="toggleDrillRow('${rowId}', '${drillId}', '${chevId}')">
        <td>
          <div style="font-weight:800;">${escapeHtml(p.partyName)}</div>
          <div style="font-size:11px;color:#64748B;">${escapeHtml(p.state || '')}</div>
        </td>
        <td class="num" style="font-weight:800;color:${isCleared ? '#059669' : '#0F172A'};">${netText}</td>
        <td style="font-weight:600;color:#334155;">${isCleared ? '—' : escapeHtml(m.oldestDate)}</td>
        <td class="ctr">
          ${isCleared ? '<span class="badge-pill badge-emerald">0d</span>' : `<strong style="font-size:14px;color:${m.oldestDays > 45 ? '#DC2626' : '#0F172A'};">${m.oldestDays} Days</strong>`}
        </td>
        <td class="ctr">${getAgeStatusLabel(m.oldestDays, isCleared)}</td>
        <td class="ctr">${m.openBillsCount} / ${bills.length}</td>
        <td class="ctr">
          <div style="display:inline-flex;gap:5px;align-items:center;">
            ${isDebtor && !isCleared ? `<button type="button" class="btn-act btn-act-green" onclick="event.stopPropagation();openCustomerSettlementModal('${escapeJsStr(p.partyName)}')"><i data-lucide="message-circle"></i>Settle</button>` : ''}
            ${!isCleared ? `<button type="button" class="btn-act btn-act-sky" onclick="event.stopPropagation();openAgingPdfForParty('${escapeJsStr(p.partyName)}', ${isDebtor})"><i data-lucide="share-2"></i>PDF</button>` : ''}
            <button type="button" class="btn-act btn-act-dark" onclick="event.stopPropagation();openPartyLedgerInBook('${escapeJsStr(p.partyName)}')">Ledger</button>
            <button type="button" class="btn-act btn-act-ghost" onclick="event.stopPropagation();toggleDrillRow('${rowId}','${drillId}','${chevId}')"><i data-lucide="chevron-down" id="${chevId}"></i></button>
          </div>
        </td>
      </tr>
      <tr class="drill-row" id="${drillId}" style="display:none;">
        <td colspan="7"><div class="drill-inner">${renderPartyBillsSubtable(bills)}</div></td>
      </tr>
    `;
  }).join('');

  cards.innerHTML = filtered.map(({ p, m }, idx) => {
    const isCleared = (p.netDue || 0) <= 0;
    const bills = p.bills || [];
    const drawerId = `dm-drawer-${idx}`, chevId = `dm-chev-${idx}`;
    const netText = isCleared ? (p.isAdvance ? `${formatINR(p.advanceAmount)} Adv` : '₹0') : formatINR(p.netDue);

    return `
      <article class="entity-card">
        <div class="entity-card-head" onclick="toggleCardDrawer('${drawerId}', '${chevId}')">
          <div style="min-width:0;">
            <div class="entity-name">${escapeHtml(p.partyName)}</div>
            <div class="entity-meta">${m.openBillsCount} open / ${bills.length} bills${p.state ? ' • ' + escapeHtml(p.state) : ''}</div>
          </div>
          <div class="entity-amt-box">
            <div class="entity-amt" style="color:${isCleared ? '#059669' : '#0F172A'};">${netText}</div>
            ${getAgeStatusLabel(m.oldestDays, isCleared)}
          </div>
        </div>

        <div class="days-strip">
          <div>
            <div style="font-size:11px;color:#64748B;">Oldest Open Bill</div>
            <strong style="font-size:13px;">${isCleared ? 'All Settled' : escapeHtml(m.oldestDate)}</strong>
          </div>
          <div style="text-align:right;">
            <div style="font-size:11px;color:#64748B;">Days Elapsed</div>
            <strong style="font-size:15px;color:${m.oldestDays > 45 && !isCleared ? '#DC2626' : '#0F172A'};">${isCleared ? '0 Days' : m.oldestDays + ' Days'}</strong>
          </div>
        </div>

        <div class="card-actions-row">
          ${isDebtor && !isCleared ? `<button type="button" class="btn-act btn-act-green" onclick="openCustomerSettlementModal('${escapeJsStr(p.partyName)}')"><i data-lucide="message-circle"></i>Settle</button>` : ''}
          ${!isCleared ? `<button type="button" class="btn-act btn-act-sky" onclick="openAgingPdfForParty('${escapeJsStr(p.partyName)}', ${isDebtor})"><i data-lucide="share-2"></i>PDF</button>` : ''}
          <button type="button" class="btn-act btn-act-dark" onclick="openPartyLedgerInBook('${escapeJsStr(p.partyName)}')"><i data-lucide="book-open"></i>Ledger</button>
        </div>

        <button type="button" class="card-expand-btn" onclick="toggleCardDrawer('${drawerId}', '${chevId}')">
          <span>Inspect Bills (${m.openBillsCount} open)</span>
          <i data-lucide="chevron-down" id="${chevId}"></i>
        </button>
        <div class="bills-drawer" id="${drawerId}">${renderMobileBillsList(bills)}</div>
      </article>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// ==========================================================================
// VIEW 2: AGING — DAYS CATEGORY (5 BUCKETS)
// ==========================================================================
window.setCatGroup = function(group) {
  state.catGroup = group === 'creditor' ? 'creditor' : 'debtor';
  state.catBucketFilter = 'all';
  renderAgingCategoryView();
};

window.toggleCategoryFilter = function(bucket) {
  state.catBucketFilter = (bucket === 'all' || state.catBucketFilter === bucket) ? 'all' : bucket;
  renderAgingCategoryView();
};

function renderAgingCategoryView() {
  const isDebtor = state.catGroup !== 'creditor';
  const groupData = (isDebtor ? state.aging?.debtors : state.aging?.creditors) || { parties: [] };
  const parties = groupData.parties || [];

  document.querySelectorAll('[data-cat-group]').forEach(b => b.classList.toggle('active', b.getAttribute('data-cat-group') === state.catGroup));

  let totU30 = 0, tot31_45 = 0, tot46_60 = 0, tot61_90 = 0, tot90p = 0;
  let c30 = 0, c45 = 0, c60 = 0, c90 = 0, c90p = 0;

  const enriched = parties.map(p => {
    const m = getPartyAgingMetrics(p);
    if ((p.netDue || 0) > 0) {
      totU30 += m.u30; tot31_45 += m.d31_45; tot46_60 += m.d46_60; tot61_90 += m.d61_90; tot90p += m.o90;
      c30 += m.c30; c45 += m.c45; c60 += m.c60; c90 += m.c90; c90p += m.c90p;
    }
    return { p, m };
  });

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('catTitle', `${isDebtor ? 'Debtors' : 'Creditors'} — Aging Categories`);
  setTxt('catBadge30', isDebtor ? '5% CD' : '3% CD');

  const bucketTotal = totU30 + tot31_45 + tot46_60 + tot61_90 + tot90p;
  const bar = document.getElementById('catDistributionBar');
  if (bar) {
    if (bucketTotal > 0) {
      const segs = [
        { val: totU30, color: '#059669' },
        { val: tot31_45, color: '#D97706' },
        { val: tot46_60, color: '#EA580C' },
        { val: tot61_90, color: '#E11D48' },
        { val: tot90p, color: '#DC2626' }
      ].filter(s => s.val > 0);
      bar.innerHTML = segs.map(s => `<div class="cat-bar-seg" style="width:${(s.val / bucketTotal) * 100}%;background:${s.color};"></div>`).join('');
    } else {
      bar.innerHTML = '';
    }
  }

  setTxt('catValUnder30', formatINR(totU30));
  setTxt('catSubUnder30', `${c30} open bill${c30 === 1 ? '' : 's'}`);
  setTxt('catVal31to45', formatINR(tot31_45));
  setTxt('catSub31to45', `${c45} open bill${c45 === 1 ? '' : 's'}`);
  setTxt('catVal46to60', formatINR(tot46_60));
  setTxt('catSub46to60', `${c60} open bill${c60 === 1 ? '' : 's'}`);
  setTxt('catVal61to90', formatINR(tot61_90));
  setTxt('catSub61to90', `${c90} open bill${c90 === 1 ? '' : 's'}`);
  setTxt('catValOver90', formatINR(tot90p));
  setTxt('catSubOver90', `${c90p} open bill${c90p === 1 ? '' : 's'}`);

  document.querySelectorAll('.cat-tile').forEach(t => t.classList.remove('cat-active'));
  if (state.catBucketFilter !== 'all') {
    document.getElementById(`catTile-${state.catBucketFilter}`)?.classList.add('cat-active');
  }
  const clearBtn = document.getElementById('btnClearCatFilter');
  if (clearBtn) clearBtn.style.display = state.catBucketFilter === 'all' ? 'none' : 'inline-flex';

  const bucketLabels = { under30: '0–30 Days', '31to45': '31–45 Days', '46to60': '46–60 Days', '61to90': '61–90 Days', over90: '90+ Days' };
  setTxt('catSub', state.catBucketFilter === 'all'
    ? `Showing all due parties • Tap any category tile to filter`
    : `Filtered by ${bucketLabels[state.catBucketFilter]} • Tap again to reset`);

  const q = (document.getElementById('catSearchInput')?.value || '').toLowerCase().trim();
  const bKey = state.catBucketFilter;
  const filtered = enriched.filter(({ p, m }) => {
    if ((p.netDue || 0) <= 0) return false;
    if (q && !(p.partyName || '').toLowerCase().includes(q) && !(p.state || '').toLowerCase().includes(q)) return false;
    if (bKey === 'under30') return m.u30 > 0;
    if (bKey === '31to45') return m.d31_45 > 0;
    if (bKey === '46to60') return m.d46_60 > 0;
    if (bKey === '61to90') return m.d61_90 > 0;
    if (bKey === 'over90') return m.o90 > 0;
    return true;
  });

  const sortMode = document.getElementById('catSortSelect')?.value || 'balance';
  filtered.sort((a, b) => {
    if (sortMode === 'days') return b.m.oldestDays - a.m.oldestDays;
    if (sortMode === 'name') return (a.p.partyName || '').localeCompare(b.p.partyName || '');
    return (b.p.netDue || 0) - (a.p.netDue || 0);
  });

  const tbody = document.getElementById('agingCatTbody');
  const cards = document.getElementById('agingCatCards');
  if (!tbody || !cards) return;

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#94A3B8;padding:28px;">No parties in this category.</td></tr>';
    cards.innerHTML = '<div class="card" style="text-align:center;color:#94A3B8;padding:24px;">No parties in this category.</div>';
    return;
  }

  tbody.innerHTML = filtered.map(({ p, m }, idx) => {
    const bills = p.bills || [];
    const rowId = `c-row-${idx}`, drillId = `c-drill-${idx}`, chevId = `c-chev-${idx}`;
    return `
      <tr class="party-row-main" id="${rowId}" onclick="toggleDrillRow('${rowId}', '${drillId}', '${chevId}')">
        <td>
          <div style="font-weight:800;">${escapeHtml(p.partyName)}</div>
          <div style="font-size:11px;color:#64748B;">${m.openBillsCount} open &bull; Oldest ${m.oldestDays}d</div>
        </td>
        <td class="num" style="font-weight:800;">${formatINR(p.netDue)}</td>
        <td class="num" style="font-weight:700;color:${m.u30 > 0 ? '#059669' : '#CBD5E1'};">${m.u30 > 0 ? formatINR(m.u30) : '—'}</td>
        <td class="num" style="font-weight:700;color:${m.d31_45 > 0 ? '#D97706' : '#CBD5E1'};">${m.d31_45 > 0 ? formatINR(m.d31_45) : '—'}</td>
        <td class="num" style="font-weight:700;color:${m.d46_60 > 0 ? '#EA580C' : '#CBD5E1'};">${m.d46_60 > 0 ? formatINR(m.d46_60) : '—'}</td>
        <td class="num" style="font-weight:700;color:${m.d61_90 > 0 ? '#E11D48' : '#CBD5E1'};">${m.d61_90 > 0 ? formatINR(m.d61_90) : '—'}</td>
        <td class="num" style="font-weight:700;color:${m.o90 > 0 ? '#DC2626' : '#CBD5E1'};">${m.o90 > 0 ? formatINR(m.o90) : '—'}</td>
        <td class="ctr">
          <div style="display:inline-flex;gap:5px;align-items:center;">
            ${isDebtor ? `<button type="button" class="btn-act btn-act-green" onclick="event.stopPropagation();openCustomerSettlementModal('${escapeJsStr(p.partyName)}')"><i data-lucide="message-circle"></i>Settle</button>` : ''}
            <button type="button" class="btn-act btn-act-sky" onclick="event.stopPropagation();openAgingPdfForParty('${escapeJsStr(p.partyName)}', ${isDebtor})"><i data-lucide="share-2"></i>PDF</button>
            <button type="button" class="btn-act btn-act-dark" onclick="event.stopPropagation();openPartyLedgerInBook('${escapeJsStr(p.partyName)}')">Ledger</button>
            <button type="button" class="btn-act btn-act-ghost" onclick="event.stopPropagation();toggleDrillRow('${rowId}','${drillId}','${chevId}')"><i data-lucide="chevron-down" id="${chevId}"></i></button>
          </div>
        </td>
      </tr>
      <tr class="drill-row" id="${drillId}" style="display:none;">
        <td colspan="8"><div class="drill-inner">${renderPartyBillsSubtable(bills)}</div></td>
      </tr>
    `;
  }).join('');

  cards.innerHTML = filtered.map(({ p, m }, idx) => {
    const bills = p.bills || [];
    const drawerId = `cm-drawer-${idx}`, chevId = `cm-chev-${idx}`;
    return `
      <article class="entity-card">
        <div class="entity-card-head" onclick="toggleCardDrawer('${drawerId}', '${chevId}')">
          <div style="min-width:0;">
            <div class="entity-name">${escapeHtml(p.partyName)}</div>
            <div class="entity-meta">${m.openBillsCount} open &bull; Oldest ${m.oldestDays}d</div>
          </div>
          <div class="entity-amt-box">
            <div class="entity-amt">${formatINR(p.netDue)}</div>
            ${getBucketBadgeHtml(m.oldestDays)}
          </div>
        </div>

        <div class="cat-chip-grid">
          <div class="cat-chip-row"><span>0–30d:</span><strong class="${m.u30 > 0 ? 'text-emerald' : ''}">${m.u30 > 0 ? formatINR(m.u30) : '—'}</strong></div>
          <div class="cat-chip-row"><span>31–45d:</span><strong class="${m.d31_45 > 0 ? 'text-amber' : ''}">${m.d31_45 > 0 ? formatINR(m.d31_45) : '—'}</strong></div>
          <div class="cat-chip-row"><span>46–60d:</span><strong class="${m.d46_60 > 0 ? 'text-orange' : ''}">${m.d46_60 > 0 ? formatINR(m.d46_60) : '—'}</strong></div>
          <div class="cat-chip-row"><span>61–90d:</span><strong class="${m.d61_90 > 0 ? 'text-rose' : ''}">${m.d61_90 > 0 ? formatINR(m.d61_90) : '—'}</strong></div>
          <div class="cat-chip-row span-2"><span>90+ Days (Critical):</span><strong class="${m.o90 > 0 ? 'text-red' : ''}">${m.o90 > 0 ? formatINR(m.o90) : '—'}</strong></div>
        </div>

        <div class="card-actions-row">
          ${isDebtor ? `<button type="button" class="btn-act btn-act-green" onclick="openCustomerSettlementModal('${escapeJsStr(p.partyName)}')"><i data-lucide="message-circle"></i>Settle</button>` : ''}
          <button type="button" class="btn-act btn-act-sky" onclick="openAgingPdfForParty('${escapeJsStr(p.partyName)}', ${isDebtor})"><i data-lucide="share-2"></i>PDF</button>
          <button type="button" class="btn-act btn-act-dark" onclick="openPartyLedgerInBook('${escapeJsStr(p.partyName)}')"><i data-lucide="book-open"></i>Ledger</button>
        </div>

        <button type="button" class="card-expand-btn" onclick="toggleCardDrawer('${drawerId}', '${chevId}')">
          <span>Inspect Bills (${m.openBillsCount} open)</span>
          <i data-lucide="chevron-down" id="${chevId}"></i>
        </button>
        <div class="bills-drawer" id="${drawerId}">${renderMobileBillsList(bills)}</div>
      </article>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// ==========================================================================
// VIEW 3: LEDGER (POINT-IN-TIME STATEMENT + BILLS)
// ==========================================================================
async function ensureLedgerDataLoaded() {
  if (state.ledgerData?.parties) return state.ledgerData;
  const loaded = await smartFetch('/api/data/ledger-data', 'ledger-data.json');
  if (loaded?.parties) state.ledgerData = loaded;
  return state.ledgerData;
}

function getFallbackPartyRecord(ledgerName) {
  const targetLower = String(ledgerName || '').trim().toLowerCase();
  const meta = (state.ledgers || []).find(l => (l.name || '').trim().toLowerCase() === targetLower) || {};
  return {
    partyName: meta.name || ledgerName,
    group: meta.parent || 'Ledger',
    category: (meta.parent || '').toLowerCase().includes('debtor') ? 'debtor' : ((meta.parent || '').toLowerCase().includes('creditor') ? 'creditor' : 'other'),
    city: '', state: meta.state || '', gstin: meta.gstin || '', mobile: meta.mobile || '',
    openingBalance: Number(meta.openingBalance || 0),
    bills: [], settlements: [], transactions: []
  };
}

function getFinancialYearWindowStart(asOfIso) {
  const iso = String(asOfIso || getLocalIsoDate()).slice(0, 10);
  const parts = iso.split('-');
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (!Number.isFinite(y) || !Number.isFinite(m)) return '2026-04-01';
  // Indian FY runs Apr 1 to Mar 31: if <=3 months (Apr-Jun) passed in current FY, include previous FY.
  if (m >= 4 && m <= 6) return `${y - 1}-04-01`;
  if (m >= 7) return `${y}-04-01`;
  return `${y - 1}-04-01`;
}

function cleanTallyNarration(s) {
  return String(s || '').replace(/\?(\d[\d,]*)/g, '₹$1').trim();
}

function formatTallyParticulars(t) {
  const prefix = Number(t.debit || 0) > 0 ? 'To ' : 'By ';
  const primaryLedger = (Array.isArray(t.counterLedgers) && t.counterLedgers.length > 0)
    ? t.counterLedgers[0]
    : (t.voucherType || 'Account');
  const title = `${prefix}${primaryLedger}`;
  const subParts = [];
  if (t.reference) subParts.push(`Ref: ${cleanTallyNarration(t.reference)}`);
  if (t.narration && t.narration !== t.reference) subParts.push(cleanTallyNarration(t.narration));
  if (Array.isArray(t.counterLedgers) && t.counterLedgers.length > 1) {
    subParts.push(t.counterLedgers.slice(1).join(', '));
  }
  return { title, sub: subParts.join(' • ') };
}

function computePointInTimeLedger(ledgerName, asOfIso, fromIso = '') {
  const targetLower = String(ledgerName || '').trim().toLowerCase();
  const baseParty = (state.ledgerData?.parties || []).find(p => (p.partyName || '').trim().toLowerCase() === targetLower)
    || getFallbackPartyRecord(ledgerName);
  const effAsOf = asOfIso || state.ledgerData?.asOfDate || getLocalIsoDate();
  const defaultFyStart = getFinancialYearWindowStart(effAsOf);
  const resolvedFrom = fromIso || (defaultFyStart <= effAsOf ? defaultFyStart : '');
  const effFrom = resolvedFrom && resolvedFrom <= effAsOf ? resolvedFrom : '';

  const openRaw = Number(baseParty.openingBalance || 0);
  let openingSigned = Math.round((openRaw < 0 ? Math.abs(openRaw) : -openRaw) * 100) / 100;
  const allUpTo = (baseParty.transactions || []).filter(t => !t.date || t.date <= effAsOf);
  const inRange = [];

  for (const t of allUpTo) {
    const dr = Number(t.debit || 0), cr = Number(t.credit || 0);
    if (effFrom && t.date < effFrom) openingSigned = Math.round((openingSigned + dr - cr) * 100) / 100;
    else inRange.push(t);
  }

  let runningSigned = openingSigned, totalDebits = 0, totalCredits = 0;
  const transactions = inRange.map(t => {
    const debit = Math.round(Number(t.debit || 0) * 100) / 100;
    const credit = Math.round(Number(t.credit || 0) * 100) / 100;
    totalDebits = Math.round((totalDebits + debit) * 100) / 100;
    totalCredits = Math.round((totalCredits + credit) * 100) / 100;
    runningSigned = Math.round((runningSigned + debit - credit) * 100) / 100;
    return {
      ...t,
      debit, credit, runningSigned,
      runningBalance: Math.round(Math.abs(runningSigned) * 100) / 100,
      runningBalanceType: runningSigned > 0.005 ? 'Dr' : (runningSigned < -0.005 ? 'Cr' : 'Nil')
    };
  });

  const isDebtor = baseParty.category === 'debtor';
  const isCreditor = baseParty.category === 'creditor';
  const rawBills = (baseParty.bills || []).filter(b => (b.billingDate || b.tallyDate) <= effAsOf && (!b.tallyDate || b.tallyDate <= effAsOf));
  const rawSettlements = (baseParty.settlements || []).filter(s => s.date <= effAsOf);

  const bills = rawBills.map(b => {
    const bDate = b.billingDate || b.tallyDate;
    const agingDays = diffDaysIso(effAsOf, bDate);
    const cancelledAsOf = b.status === 'CANCELLED' && effAsOf >= '2026-10-31';
    let cdStatus = b.cdStatus || 'N/A';
    let cdAmount = Number(b.cdAmount || 0);
    let cnApplied = 0;
    const cnRefs = [];

    if (isDebtor) {
      if (cancelledAsOf) {
        cdStatus = 'CANCELLED'; cdAmount = 0; cnApplied = b.grossAmount;
      } else if (b.cdStatus === 'GIVEN' && b.cdCreditNoteDate && b.cdCreditNoteDate <= effAsOf) {
        cdStatus = 'GIVEN';
        cnApplied = Number(b.cnApplied || b.cdAmount || 0);
        if (b.cnRefs?.length) cnRefs.push(...b.cnRefs);
      } else {
        cdStatus = 'PENDING';
        cdAmount = Math.round((b.taxableAmount || 0) * 0.05);
      }
    } else if (isCreditor && b.cnRefs?.length) {
      cnApplied = Number(b.cnApplied || 0);
      cnRefs.push(...b.cnRefs);
    }

    return {
      ...b, agingDaysFromBilling: agingDays, cdStatus, cdAmount,
      cnApplied, cashApplied: 0, cnRefs, paymentRefs: [],
      settledAmount: cancelledAsOf ? b.grossAmount : cnApplied,
      unpaidAmount: cancelledAsOf ? 0 : Math.max(0, Math.round((b.grossAmount - cnApplied) * 100) / 100),
      status: cancelledAsOf ? 'CANCELLED' : 'OPEN'
    };
  });

  if (isDebtor || isCreditor) {
    const taggedCnIds = new Set();
    bills.forEach(b => (b.cnRefs || []).forEach(r => taggedCnIds.add(r.id)));

    const cashSources = [];
    let refundToDeduct = 0;
    for (const s of rawSettlements) {
      if (isDebtor && baseParty.partyName === 'DELIGHT FOOT WEAR' && s.voucherType === 'Credit Note' && s.voucherNumber === '8') continue;
      if (s.voucherType === 'Credit Note' && taggedCnIds.has(`CN-${s.voucherNumber}`)) continue;
      const amt = Number(s.amount || 0);
      if (amt < 0) refundToDeduct = Math.round((refundToDeduct + Math.abs(amt)) * 100) / 100;
      else if (amt > 0) cashSources.push({ ...s, remaining: amt });
    }

    for (const src of cashSources) {
      if (refundToDeduct <= 0.005) break;
      const cut = Math.round(Math.min(src.remaining, refundToDeduct) * 100) / 100;
      src.remaining = Math.round((src.remaining - cut) * 100) / 100;
      refundToDeduct = Math.round((refundToDeduct - cut) * 100) / 100;
    }

    const chron = [...bills].filter(b => b.status !== 'CANCELLED')
      .sort((a, b) => (a.billingDate || '').localeCompare(b.billingDate || '') || String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, { numeric: true }));

    for (const b of chron) {
      let needCash = Math.round(Math.max(0, b.grossAmount - (b.cnApplied || 0)) * 100) / 100;
      for (const src of cashSources) {
        if (needCash <= 0.005) break;
        if (src.remaining <= 0.005) continue;
        const alloc = Math.round(Math.min(needCash, src.remaining) * 100) / 100;
        src.remaining = Math.round((src.remaining - alloc) * 100) / 100;
        needCash = Math.round((needCash - alloc) * 100) / 100;
        b.cashApplied = Math.round(((b.cashApplied || 0) + alloc) * 100) / 100;
        const lbl = src.voucherType === 'Receipt' ? 'Rcpt' : (src.voucherType === 'Payment' ? 'Pay' : (src.voucherType === 'Debit Note' ? 'DN' : 'CN'));
        b.paymentRefs.push({ no: `${lbl} #${src.voucherNumber}`, date: src.formattedDate || fmtDmyDash(src.date), amount: alloc });
      }
      b.settledAmount = Math.round(((b.cnApplied || 0) + (b.cashApplied || 0)) * 100) / 100;
      b.unpaidAmount = Math.round(Math.max(0, b.grossAmount - b.settledAmount) * 100) / 100;
      b.status = b.unpaidAmount <= 0.5 ? 'PAID' : (b.settledAmount > 0.5 ? 'PARTIAL' : 'OPEN');
    }
  }

  bills.sort((a, b) => (a.billingDate || '').localeCompare(b.billingDate || '') || String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, { numeric: true }));
  const activeBills = bills.filter(b => b.status !== 'CANCELLED');
  const openBills = activeBills.filter(b => b.unpaidAmount > 0.5);
  const oldestOpen = openBills.reduce((min, b) => (!min || b.billingDate < min.billingDate ? b : min), null);

  return {
    partyName: baseParty.partyName, group: baseParty.group || '', category: baseParty.category || 'other',
    city: baseParty.city || '', state: baseParty.state || '', gstin: baseParty.gstin || '',
    fromDate: effFrom || defaultFyStart, asOfDate: effAsOf,
    formattedFromDate: fmtDmyDash(effFrom || defaultFyStart), formattedAsOfDate: fmtDmyDash(effAsOf),
    openingSigned, openingBalance: Math.round(Math.abs(openingSigned) * 100) / 100,
    openingBalanceType: openingSigned > 0.005 ? 'Dr' : (openingSigned < -0.005 ? 'Cr' : 'Nil'),
    totalDebits, totalCredits,
    closingSigned: runningSigned, closingBalance: Math.round(Math.abs(runningSigned) * 100) / 100,
    balanceType: runningSigned > 0.005 ? 'Dr' : (runningSigned < -0.005 ? 'Cr' : 'Nil'),
    totalBillsActive: activeBills.length,
    totalBilled: Math.round(activeBills.reduce((s, b) => s + (b.grossAmount || 0), 0) * 100) / 100,
    totalCdGiven: Math.round(activeBills.filter(b => b.cdStatus === 'GIVEN').reduce((s, b) => s + (b.cdAmount || 0), 0) * 100) / 100,
    totalCdPendingEstimate: Math.round(activeBills.filter(b => b.cdStatus === 'PENDING').reduce((s, b) => s + (b.cdAmount || 0), 0) * 100) / 100,
    oldestOpenAgingDays: oldestOpen ? oldestOpen.agingDaysFromBilling : 0,
    bills, transactions
  };
}

async function renderLedgerView() {
  await ensureLedgerDataLoaded();
  const triggerBtn = document.getElementById('ledgerDropdownBtn');
  const menu = document.getElementById('ledgerDropdownMenu');
  const searchInput = document.getElementById('ledgerSearchInput');
  const itemsList = document.getElementById('ledgerItemsList');
  const fromInput = document.getElementById('ledgerFromDate');
  const asOfInput = document.getElementById('ledgerAsOfDate');

  const defaultAsOf = state.ledgerData?.asOfDate || getLocalIsoDate();
  if (asOfInput && !asOfInput.value) asOfInput.value = defaultAsOf;

  if (fromInput && !fromInput.dataset.bound) {
    fromInput.dataset.bound = '1';
    fromInput.addEventListener('change', () => { if (state.selectedLedger) loadLedgerStatement(state.selectedLedger); });
  }
  if (asOfInput && !asOfInput.dataset.bound) {
    asOfInput.dataset.bound = '1';
    asOfInput.addEventListener('change', () => { if (state.selectedLedger) loadLedgerStatement(state.selectedLedger); });
  }

  let ledgerItems = [];
  if (state.ledgerData?.parties?.length > 0) {
    ledgerItems = state.ledgerData.parties.map(p => ({
      name: p.partyName,
      group: p.group || p.category || 'Ledger',
      category: p.category || 'other',
      balanceLabel: p.closingBalance > 0 ? `${formatINR(p.closingBalance)} ${p.balanceType}` : 'Nil'
    }));
  } else {
    ledgerItems = (state.ledgers || []).filter(l => l.name).map(l => ({
      name: l.name.trim(),
      group: l.parent || 'Ledger',
      category: 'other',
      balanceLabel: l.closingBalance ? formatINR(Math.abs(l.closingBalance)) : 'Nil'
    }));
  }

  function renderItems(filter = '') {
    if (!itemsList) return;
    const q = filter.toLowerCase().trim();
    const filtered = ledgerItems.filter(l => l.name.toLowerCase().includes(q) || (l.group || '').toLowerCase().includes(q));
    if (filtered.length === 0) {
      itemsList.innerHTML = '<div style="padding:14px;text-align:center;color:#94A3B8;font-size:12px;">No matching accounts</div>';
      return;
    }

    const groups = [
      { label: 'Debtors (Customers)', items: filtered.filter(x => x.category === 'debtor') },
      { label: 'Creditors (Suppliers)', items: filtered.filter(x => x.category === 'creditor') },
      { label: 'Banks & Other Accounts', items: filtered.filter(x => x.category !== 'debtor' && x.category !== 'creditor') }
    ].filter(g => g.items.length > 0);

    itemsList.innerHTML = groups.map(g => `
      <div class="dropdown-group-lbl">${g.label}</div>
      ${g.items.map(l => `
        <div class="dropdown-item ${l.name === state.selectedLedger ? 'selected' : ''}" data-ledger="${escapeHtml(l.name)}">
          <div style="min-width:0;">
            <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(l.name)}</div>
            <div style="font-size:11px;color:#64748B;">${escapeHtml(l.group)}</div>
          </div>
          <span style="font-size:11.5px;font-weight:800;color:#0F172A;flex-shrink:0;">${escapeHtml(l.balanceLabel)}</span>
        </div>
      `).join('')}
    `).join('');

    const backdrop = document.getElementById('ledgerPickerBackdrop');
    const closePicker = () => {
      menu?.classList.remove('dropdown-open');
      if (backdrop) backdrop.style.display = 'none';
    };

    itemsList.querySelectorAll('.dropdown-item').forEach(el => {
      el.addEventListener('click', () => {
        const name = el.getAttribute('data-ledger');
        state.selectedLedger = name;
        closePicker();
        loadLedgerStatement(name);
      });
    });
  }

  renderItems('');

  const backdrop = document.getElementById('ledgerPickerBackdrop');
  const closePicker = () => {
    menu?.classList.remove('dropdown-open');
    if (backdrop) backdrop.style.display = 'none';
  };

  document.getElementById('btnCloseLedgerPicker')?.addEventListener('click', closePicker);
  if (backdrop) backdrop.onclick = closePicker;

  if (triggerBtn && menu) {
    triggerBtn.onclick = (e) => {
      e.stopPropagation();
      const open = menu.classList.toggle('dropdown-open');
      if (backdrop) backdrop.style.display = open && window.innerWidth <= 900 ? 'block' : 'none';
      if (open && searchInput) {
        searchInput.value = '';
        renderItems('');
        setTimeout(() => searchInput.focus(), 40);
      }
    };
  }
  if (searchInput) {
    searchInput.oninput = (e) => renderItems(e.target.value);
    searchInput.onclick = (e) => e.stopPropagation();
  }
  if (!window._ledgerDocClick) {
    window._ledgerDocClick = true;
    document.addEventListener('click', (e) => {
      const cw = document.getElementById('ledgerCustomDropdown');
      const m = document.getElementById('ledgerDropdownMenu');
      const bd = document.getElementById('ledgerPickerBackdrop');
      if (cw && !cw.contains(e.target) && m) {
        m.classList.remove('dropdown-open');
        if (bd) bd.style.display = 'none';
      }
    });
  }

  if (!state.selectedLedger && ledgerItems.length > 0) {
    const preferred = ledgerItems.find(x => x.name === 'Union Bank Current A/c') || ledgerItems[0];
    state.selectedLedger = preferred.name;
  }
  if (state.selectedLedger) loadLedgerStatement(state.selectedLedger);
}

window.setLedgerDatePreset = function(preset) {
  const fromInput = document.getElementById('ledgerFromDate');
  const asOfInput = document.getElementById('ledgerAsOfDate');
  if (!asOfInput) return;
  if (fromInput) fromInput.value = '';
  const latest = state.ledgerData?.asOfDate || getLocalIsoDate();
  if (preset === 'today') asOfInput.value = latest;
  else if (preset === 'nov30') asOfInput.value = '2026-11-30';
  else if (preset === 'oct31') asOfInput.value = '2026-10-31';
  else if (preset === 'sep30') asOfInput.value = '2026-09-30';

  document.querySelectorAll('#ledgerDatePresets .segment-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-preset') === preset);
  });
  if (state.selectedLedger) loadLedgerStatement(state.selectedLedger);
};

window.setLedgerSubTab = function(tab) {
  state.ledgerSubTab = tab === 'bills' ? 'bills' : 'statement';
  document.getElementById('btnLedgerTabStmt')?.classList.toggle('active', state.ledgerSubTab === 'statement');
  document.getElementById('btnLedgerTabBills')?.classList.toggle('active', state.ledgerSubTab === 'bills');
  const pStmt = document.getElementById('ledgerPanelStatement');
  const pBills = document.getElementById('ledgerPanelBills');
  if (pStmt) pStmt.style.display = state.ledgerSubTab === 'statement' ? 'block' : 'none';
  if (pBills) pBills.style.display = state.ledgerSubTab === 'bills' ? 'block' : 'none';
};

window.openPartyLedgerInBook = function(partyName) {
  state.selectedLedger = partyName;
  const pLower = String(partyName || '').trim().toLowerCase();
  const match = (state.ledgerData?.parties || []).find(p => (p.partyName || '').trim().toLowerCase() === pLower);
  if (match && match.category === 'creditor') {
    state.supplierSubTab = 'ledger';
    window.navigateToTab('suppliers');
  } else {
    state.customerSubTab = 'ledger';
    window.navigateToTab('customers');
  }
};

window.openSettlementFromLedger = function() {
  if (state.selectedLedger) window.openCustomerSettlementModal(state.selectedLedger);
};

async function loadLedgerStatement(ledgerName) {
  if (!ledgerName) return;
  await ensureLedgerDataLoaded();
  const fromIso = document.getElementById('ledgerFromDate')?.value || '';
  const asOfIso = document.getElementById('ledgerAsOfDate')?.value || state.ledgerData?.asOfDate || getLocalIsoDate();
  const report = computePointInTimeLedger(ledgerName, asOfIso, fromIso);
  state.currentLedgerReport = report;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('ledgerTriggerText', report.partyName);
  setTxt('ledgerTriggerGroup', report.group || 'Account');

  const openStr = report.openingBalance > 0 ? `${formatINR(report.openingBalance)} ${report.openingBalanceType}` : '₹0';
  const closeStr = report.closingBalance > 0 ? `${formatINR(report.closingBalance)} ${report.balanceType}` : '₹0 (Settled)';

  setTxt('ledgerOpeningBalance', openStr);
  setTxt('ledgerTotalDebits', formatINR(report.totalDebits));
  setTxt('ledgerTotalCredits', formatINR(report.totalCredits));
  setTxt('ledgerClosingBalance', closeStr);
  setTxt('ledgerStmtCount', report.transactions.length);
  setTxt('ledgerBillsCount', report.bills.length);
  setTxt('ledgerWindowInfo', `${report.formattedFromDate} → ${report.formattedAsOfDate}`);

  const settleBtn = document.getElementById('btnLedgerSettle');
  if (settleBtn) {
    const showSettle = report.category === 'debtor' && report.closingSigned > 0.5;
    settleBtn.style.display = showSettle ? 'inline-flex' : 'none';
  }

  const metaStrip = document.getElementById('ledgerPartyMetaStrip');
  if (metaStrip) {
    const locParts = [...new Set([report.city, report.state].map(s => String(s || '').trim()).filter(Boolean))];
    const parts = [
      report.gstin ? `<strong>GSTIN:</strong> ${escapeHtml(report.gstin)}` : '',
      locParts.length > 0 ? `<strong>Location:</strong> ${escapeHtml(locParts.join(', '))}` : '',
      report.oldestOpenAgingDays > 0 ? `<strong>Oldest Open:</strong> <span style="color:${report.oldestOpenAgingDays > 45 ? '#DC2626' : '#0F172A'};font-weight:800;">${report.oldestOpenAgingDays} Days</span>` : ''
    ].filter(Boolean);
    if (parts.length > 0) {
      metaStrip.style.display = 'block';
      metaStrip.innerHTML = parts.join(' &bull; ');
    } else {
      metaStrip.style.display = 'none';
    }
  }

  // Render Chronological Statement (Standard Tally Pattern)
  const tbody = document.getElementById('ledgerStatementTbody');
  const cards = document.getElementById('ledgerStatementCards');
  if (tbody && cards) {
    const openRow = (report.openingBalance > 0 || report.fromDate) ? `
      <tr style="background:#F8FAFC;font-weight:700;">
        <td style="white-space:nowrap;">${escapeHtml(report.formattedFromDate)}</td>
        <td style="color:#334155;">${report.openingSigned >= 0 ? 'To' : 'By'} <strong>Opening Balance b/f</strong></td>
        <td><span class="badge-pill badge-neutral">Opening</span></td>
        <td>—</td>
        <td class="num">${report.openingSigned > 0 ? formatINR(report.openingBalance) : '—'}</td>
        <td class="num">${report.openingSigned < 0 ? formatINR(report.openingBalance) : '—'}</td>
        <td class="num" style="font-weight:800;">${openStr}</td>
      </tr>
    ` : '';

    const rowsHtml = report.transactions.map(t => {
      const part = formatTallyParticulars(t);
      return `
        <tr>
          <td style="white-space:nowrap;">${escapeHtml(t.formattedDate || fmtDmyDash(t.date))}</td>
          <td style="color:#0F172A;max-width:300px;">
            <div style="font-weight:700;">${escapeHtml(part.title)}</div>
            ${part.sub ? `<div style="font-size:11.5px;color:#64748B;margin-top:2px;">${escapeHtml(part.sub)}</div>` : ''}
          </td>
          <td><span class="badge-pill badge-neutral">${escapeHtml(t.voucherType)}</span></td>
          <td style="font-weight:700;">${escapeHtml(t.voucherNumber || '—')}</td>
          <td class="num" style="color:#059669;font-weight:700;">${t.debit > 0 ? formatINR(t.debit) : '—'}</td>
          <td class="num" style="color:#DC2626;font-weight:700;">${t.credit > 0 ? formatINR(t.credit) : '—'}</td>
          <td class="num" style="font-weight:800;">${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</td>
        </tr>
      `;
    }).join('');

    const summaryFooterRows = `
      <tr style="background:#F1F5F9;font-weight:700;border-top:2px solid #CBD5E1;">
        <td></td>
        <td colspan="3" style="color:#334155;">Current Period Total (${report.transactions.length} Vouchers)</td>
        <td class="num" style="color:#059669;">${formatINR(report.totalDebits)}</td>
        <td class="num" style="color:#DC2626;">${formatINR(report.totalCredits)}</td>
        <td class="num">—</td>
      </tr>
      <tr style="background:#E2E8F0;font-weight:800;">
        <td style="white-space:nowrap;">${escapeHtml(report.formattedAsOfDate)}</td>
        <td colspan="5" style="color:#0F172A;">${report.closingSigned >= 0 ? 'By' : 'To'} Closing Balance c/f</td>
        <td class="num" style="color:#0F172A;font-size:13.5px;">${closeStr}</td>
      </tr>
    `;

    tbody.innerHTML = openRow + (rowsHtml || '<tr><td colspan="7" style="text-align:center;color:#94A3B8;padding:24px;">No transactions in selected window.</td></tr>') + summaryFooterRows;

    const openCard = (report.openingBalance > 0 || report.fromDate) ? `
      <div class="bill-mini-item" style="background:#F8FAFC;border-color:#CBD5E1;">
        <div class="bill-mini-sub">
          <span style="font-weight:700;color:#334155;">${report.openingSigned >= 0 ? 'To' : 'By'} Opening Balance b/f (${escapeHtml(report.formattedFromDate)})</span>
          <strong style="color:#0F172A;">${openStr}</strong>
        </div>
      </div>
    ` : '';

    cards.innerHTML = openCard + (report.transactions.length === 0
      ? '<div class="bill-mini-item" style="text-align:center;color:#94A3B8;padding:20px;">No transactions in selected window.</div>'
      : report.transactions.map(t => {
        const part = formatTallyParticulars(t);
        return `
          <div class="bill-mini-item">
            <div class="bill-mini-top">
              <div>
                <span class="badge-pill badge-neutral">${escapeHtml(t.voucherType)}</span>
                <strong style="margin-left:5px;">${escapeHtml(t.voucherNumber || '—')}</strong>
              </div>
              <span style="font-size:11px;color:#64748B;">${escapeHtml(t.formattedDate || fmtDmyDash(t.date))}</span>
            </div>
            <div style="font-size:12.5px;font-weight:700;color:#0F172A;margin-top:5px;">${escapeHtml(part.title)}</div>
            ${part.sub ? `<div style="font-size:11.5px;color:#64748B;margin-top:2px;">${escapeHtml(part.sub)}</div>` : ''}
            <div class="bill-mini-sub" style="margin-top:7px;padding-top:6px;border-top:1px dashed #E2E8F0;">
              <strong style="color:${t.debit > 0 ? '#059669' : '#DC2626'};">
                ${t.debit > 0 ? 'Dr ' + formatINR(t.debit) : 'Cr ' + formatINR(t.credit)}
              </strong>
              <strong style="color:#0F172A;">Bal: ${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</strong>
            </div>
          </div>
        `;
      }).join('')) + `
        <div class="bill-mini-item" style="background:#F1F5F9;border-color:#CBD5E1;">
          <div class="bill-mini-sub" style="margin-bottom:5px;">
            <span style="font-weight:600;color:#475569;">Current Total (${report.transactions.length} Vouchers)</span>
            <span style="font-weight:700;"><span style="color:#059669;">Dr ${formatINR(report.totalDebits)}</span> &bull; <span style="color:#DC2626;">Cr ${formatINR(report.totalCredits)}</span></span>
          </div>
          <div class="bill-mini-sub" style="padding-top:5px;border-top:1px dashed #CBD5E1;">
            <span style="font-weight:800;color:#0F172A;">${report.closingSigned >= 0 ? 'By' : 'To'} Closing Balance c/f</span>
            <strong style="color:#0F172A;">${closeStr}</strong>
          </div>
        </div>
      `;
  }

  // Render Bill-by-Bill Schedule
  const billsTbody = document.getElementById('ledgerBillsTbody');
  const billsCards = document.getElementById('ledgerBillsCards');
  const cdBanner = document.getElementById('ledgerCdSummaryBadge');
  if (cdBanner) {
    if (report.bills.length > 0) {
      cdBanner.style.display = 'block';
      cdBanner.innerText = report.category === 'debtor'
        ? `5% CD Given: ${formatINR(report.totalCdGiven)}  •  Est. CD Pending: ${formatINR(report.totalCdPendingEstimate)}`
        : `Total Billed: ${formatINR(report.totalBilled)}`;
    } else {
      cdBanner.style.display = 'none';
    }
  }

  if (billsTbody && billsCards) {
    if (report.bills.length === 0) {
      billsTbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:#94A3B8;padding:24px;">No bills for this ledger account.</td></tr>';
      billsCards.innerHTML = '<div class="bill-mini-item" style="text-align:center;color:#94A3B8;padding:20px;">No bills for this ledger account.</div>';
    } else {
      const spans = computePaidColumnSpans(report.bills);
      billsTbody.innerHTML = report.bills.map((b, i) => {
        const sp = spans[i];
        const stCls = b.status === 'PAID' ? 'badge-emerald' : (b.status === 'CANCELLED' ? 'badge-neutral' : (b.status === 'PARTIAL' ? 'badge-amber' : 'badge-red'));
        const paidTd = sp.type === 'skip' ? '' : (
          sp.type === 'merged'
            ? `<td rowspan="${sp.rowspan}" style="text-align:center;vertical-align:middle;background:#F0FDF4;border-left:1px solid #BBF7D0;border-right:1px solid #BBF7D0;">${buildPaidCellInnerHtml(sp)}</td>`
            : `<td class="num">${buildPaidCellInnerHtml(sp)}</td>`
        );
        return `
          <tr>
            <td>${escapeHtml(b.formattedBillingDate || fmtDmyDash(b.billingDate))}</td>
            <td style="font-weight:800;">${escapeHtml(b.voucherNumber)}</td>
            <td style="color:#64748B;">${escapeHtml(b.reference || '—')}</td>
            <td class="num">${b.cartons || '—'}</td>
            <td class="num" style="font-weight:700;">${formatINR(b.grossAmount)}</td>
            ${paidTd}
            <td class="num" style="font-weight:800;color:${b.unpaidAmount > 0 ? '#DC2626' : '#059669'};">${formatINR(b.unpaidAmount)}</td>
            <td class="ctr" style="font-weight:800;color:${b.agingDaysFromBilling > 45 && b.unpaidAmount > 0 ? '#DC2626' : '#0F172A'};">${b.status === 'CANCELLED' ? '—' : b.agingDaysFromBilling + 'd'}</td>
            <td class="ctr"><span class="badge-pill ${stCls}">${escapeHtml(b.status)}</span></td>
          </tr>
        `;
      }).join('');

      billsCards.innerHTML = report.bills.map(b => {
        const stCls = b.status === 'PAID' ? 'badge-emerald' : (b.status === 'CANCELLED' ? 'badge-neutral' : (b.status === 'PARTIAL' ? 'badge-amber' : 'badge-red'));
        const attr = formatBillAttributionText(b);
        return `
          <div class="bill-mini-item">
            <div class="bill-mini-top">
              <div><strong>${escapeHtml(b.voucherNumber)}</strong> <span style="font-size:11px;color:#64748B;">(${b.cartons || 0} CTN)</span></div>
              <span class="badge-pill ${stCls}">${escapeHtml(b.status)}</span>
            </div>
            <div class="bill-mini-sub">
              <span>${escapeHtml(b.formattedBillingDate || fmtDmyDash(b.billingDate))}${b.reference ? ' • ' + escapeHtml(b.reference) : ''}</span>
              <strong>${b.status === 'CANCELLED' ? '—' : b.agingDaysFromBilling + 'd'}</strong>
            </div>
            <div class="bill-mini-sub" style="margin-top:6px;padding-top:6px;border-top:1px dashed #E2E8F0;">
              <span>Gross: ${formatINR(b.grossAmount)}</span>
              <strong style="color:${b.unpaidAmount > 0 ? '#DC2626' : '#059669'};">Unpaid: ${formatINR(b.unpaidAmount)}</strong>
            </div>
            ${(b.settledAmount || 0) > 0 ? `<div style="font-size:10.5px;color:#15803D;margin-top:4px;font-weight:700;">Paid: ${formatINR(b.settledAmount)}${attr ? ' (' + escapeHtml(attr) + ')' : ''}</div>` : ''}
          </div>
        `;
      }).join('');
    }
  }
}

const LEDGER_PDF_COLS_KEY = 'skil_ledger_pdf_cols_v2';
const DEFAULT_LEDGER_PDF_COLS = {
  date: true, ref: true, type: true, vchNo: true, drCr: true, bal: true, includeBills: true, cdBox: false, bankFooter: true
};

function getLedgerPdfCols() {
  try {
    const raw = localStorage.getItem(LEDGER_PDF_COLS_KEY);
    if (raw) return { ...DEFAULT_LEDGER_PDF_COLS, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_LEDGER_PDF_COLS };
}

function applyLedgerColsToModal(cols) {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  set('ldgColDate', cols.date); set('ldgColRef', cols.ref); set('ldgColType', cols.type);
  set('ldgColVchNo', cols.vchNo); set('ldgColDrCr', cols.drCr); set('ldgColBal', cols.bal);
  set('ldgOptBills', cols.includeBills); set('ldgOptCdBox', cols.cdBox); set('ldgOptBank', cols.bankFooter);
}

function readLedgerColsFromModal() {
  const chk = (id) => Boolean(document.getElementById(id)?.checked);
  const cols = {
    date: chk('ldgColDate'), ref: chk('ldgColRef'), type: chk('ldgColType'),
    vchNo: chk('ldgColVchNo'), drCr: chk('ldgColDrCr'), bal: chk('ldgColBal'),
    includeBills: chk('ldgOptBills'), cdBox: chk('ldgOptCdBox'), bankFooter: chk('ldgOptBank')
  };
  try { localStorage.setItem(LEDGER_PDF_COLS_KEY, JSON.stringify(cols)); } catch {}
  return cols;
}

window.openLedgerShareModal = function() {
  const report = state.currentLedgerReport;
  if (!report) { alert('Please select a ledger account first.'); return; }
  const modal = document.getElementById('ledgerShareModal');
  if (!modal) return;
  const closeStr = report.closingBalance > 0 ? `${formatINR(report.closingBalance)} ${report.balanceType}` : '₹0 (Settled)';
  const lbl = document.getElementById('ledgerModalPartyMeta');
  if (lbl) lbl.innerText = `${report.partyName} • ${report.formattedFromDate} to ${report.formattedAsOfDate} • Closing: ${closeStr}`;
  const msg = document.getElementById('ledgerPdfStatusMsg');
  if (msg) msg.style.display = 'none';
  applyLedgerColsToModal(getLedgerPdfCols());
  modal.style.display = 'flex';
  if (window.lucide) lucide.createIcons();
};

function buildTallyLedgerSectionHtml(report, cols = DEFAULT_LEDGER_PDF_COLS, options = {}) {
  const openStr = report.openingBalance > 0 ? `${formatINR(report.openingBalance)} ${report.openingBalanceType}` : '₹0';
  const closeStr = report.closingBalance > 0 ? `${formatINR(report.closingBalance)} ${report.balanceType}` : '₹0 (Settled)';
  const genTime = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

  const headers = [];
  if (cols.date) headers.push('<th style="padding:6px 7px;border:1px solid #334155;background:#1E293B;color:#FFFFFF;text-align:left;white-space:nowrap;">Date</th>');
  if (cols.ref) headers.push('<th style="padding:6px 7px;border:1px solid #334155;background:#1E293B;color:#FFFFFF;text-align:left;white-space:nowrap;">Particulars</th>');
  if (cols.type) headers.push('<th style="padding:6px 7px;border:1px solid #334155;background:#1E293B;color:#FFFFFF;text-align:left;white-space:nowrap;">Vch Type</th>');
  if (cols.vchNo) headers.push('<th style="padding:6px 7px;border:1px solid #334155;background:#1E293B;color:#FFFFFF;text-align:left;white-space:nowrap;">Vch No.</th>');
  if (cols.drCr) {
    headers.push('<th style="padding:6px 7px;border:1px solid #334155;background:#1E293B;color:#FFFFFF;text-align:right;white-space:nowrap;">Debit (₹)</th>');
    headers.push('<th style="padding:6px 7px;border:1px solid #334155;background:#1E293B;color:#FFFFFF;text-align:right;white-space:nowrap;">Credit (₹)</th>');
  }
  if (cols.bal) headers.push('<th style="padding:6px 7px;border:1px solid #334155;background:#1E293B;color:#FFFFFF;text-align:right;white-space:nowrap;">Balance</th>');

  const openRowCells = [];
  if (cols.date) openRowCells.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:#F1F5F9;font-weight:700;white-space:nowrap;">${escapeHtml(report.formattedFromDate)}</td>`);
  if (cols.ref) openRowCells.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:#F1F5F9;font-weight:700;color:#334155;">${report.openingSigned >= 0 ? 'To' : 'By'} Opening Balance b/f</td>`);
  if (cols.type) openRowCells.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:#F1F5F9;font-weight:700;">Opening</td>`);
  if (cols.vchNo) openRowCells.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:#F1F5F9;">—</td>`);
  if (cols.drCr) {
    openRowCells.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:#F1F5F9;text-align:right;font-weight:700;">${report.openingSigned > 0 ? formatINR(report.openingBalance) : '—'}</td>`);
    openRowCells.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:#F1F5F9;text-align:right;font-weight:700;">${report.openingSigned < 0 ? formatINR(report.openingBalance) : '—'}</td>`);
  }
  if (cols.bal) openRowCells.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:#F1F5F9;text-align:right;font-weight:800;white-space:nowrap;">${openStr}</td>`);
  const openRowHtml = (report.openingBalance > 0 || report.fromDate) ? `<tr>${openRowCells.join('')}</tr>` : '';

  const txRowsHtml = report.transactions.map((t, i) => {
    const bg = i % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    const part = formatTallyParticulars(t);
    const partHtml = `<div style="font-weight:700;color:#0F172A;line-height:1.35;">${escapeHtml(part.title)}</div>${part.sub ? `<div style="font-size:9.5px;line-height:1.4;color:#475569;margin-top:2px;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(part.sub)}</div>` : ''}`;
    const c = [];
    if (cols.date) c.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:${bg};white-space:nowrap;vertical-align:top;">${escapeHtml(t.formattedDate || fmtDmyDash(t.date))}</td>`);
    if (cols.ref) c.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:${bg};vertical-align:top;">${partHtml}</td>`);
    if (cols.type) c.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:${bg};vertical-align:top;white-space:nowrap;">${escapeHtml(t.voucherType)}</td>`);
    if (cols.vchNo) c.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:${bg};font-weight:700;vertical-align:top;white-space:nowrap;">${escapeHtml(t.voucherNumber || '—')}</td>`);
    if (cols.drCr) {
      c.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:${bg};text-align:right;color:#059669;font-weight:700;vertical-align:top;white-space:nowrap;">${t.debit > 0 ? formatINR(t.debit) : '—'}</td>`);
      c.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:${bg};text-align:right;color:#DC2626;font-weight:700;vertical-align:top;white-space:nowrap;">${t.credit > 0 ? formatINR(t.credit) : '—'}</td>`);
    }
    if (cols.bal) c.push(`<td style="padding:5px 7px;border:1px solid #CBD5E1;background:${bg};text-align:right;font-weight:800;vertical-align:top;white-space:nowrap;">${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</td>`);
    return `<tr>${c.join('')}</tr>`;
  }).join('');

  // Standard Tally Current Total + Closing Balance c/f rows
  const leftColsCount = (cols.date ? 1 : 0) + (cols.ref ? 1 : 0) + (cols.type ? 1 : 0) + (cols.vchNo ? 1 : 0);
  const totalRowCells = [];
  if (leftColsCount > 0) {
    totalRowCells.push(`<td colspan="${leftColsCount}" style="padding:6px 7px;border:1px solid #CBD5E1;background:#F1F5F9;font-weight:700;color:#334155;">Current Period Total (${report.transactions.length} Vouchers)</td>`);
  }
  if (cols.drCr) {
    totalRowCells.push(`<td style="padding:6px 7px;border:1px solid #CBD5E1;background:#F1F5F9;text-align:right;font-weight:800;color:#059669;white-space:nowrap;">${formatINR(report.totalDebits)}</td>`);
    totalRowCells.push(`<td style="padding:6px 7px;border:1px solid #CBD5E1;background:#F1F5F9;text-align:right;font-weight:800;color:#DC2626;white-space:nowrap;">${formatINR(report.totalCredits)}</td>`);
  }
  if (cols.bal) totalRowCells.push(`<td style="padding:6px 7px;border:1px solid #CBD5E1;background:#F1F5F9;text-align:right;color:#64748B;">—</td>`);

  const closeRowCells = [];
  if (cols.date) closeRowCells.push(`<td style="padding:7px 7px;border:1px solid #334155;background:#E2E8F0;font-weight:800;white-space:nowrap;">${escapeHtml(report.formattedAsOfDate)}</td>`);
  const closeLabelSpan = (cols.ref ? 1 : 0) + (cols.type ? 1 : 0) + (cols.vchNo ? 1 : 0) + (cols.drCr ? 2 : 0);
  if (closeLabelSpan > 0) {
    closeRowCells.push(`<td colspan="${closeLabelSpan}" style="padding:7px 7px;border:1px solid #334155;background:#E2E8F0;font-weight:800;color:#0F172A;">${report.closingSigned >= 0 ? 'By' : 'To'} Closing Balance c/f</td>`);
  }
  if (cols.bal) {
    closeRowCells.push(`<td style="padding:7px 7px;border:1px solid #334155;background:#E2E8F0;text-align:right;font-weight:800;color:#0F172A;white-space:nowrap;">${closeStr}</td>`);
  } else if (closeRowCells.length === 0) {
    closeRowCells.push(`<td style="padding:7px 7px;border:1px solid #334155;background:#E2E8F0;font-weight:800;">Closing Balance c/f: ${closeStr}</td>`);
  }

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#0F172A;background:#FFFFFF;width:100%;max-width:740px;margin:0 auto;padding:12px 14px;box-sizing:border-box;">
      <div style="border-bottom:2px solid #0F172A;padding-bottom:9px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:flex-end;">
        <div>
          <div style="font-size:16px;font-weight:800;">SKIL LIFESTYLE LLP</div>
          <div style="font-size:10px;color:#475569;">GSTIN: 37AFZFS2777J1ZV &bull; Visakhapatnam &bull; Mob: 9348343310</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:11.5px;font-weight:800;text-transform:uppercase;">Ledger Account</div>
          <div style="font-size:10px;color:#475569;">${escapeHtml(report.formattedFromDate)} to ${escapeHtml(report.formattedAsOfDate)}</div>
        </div>
      </div>

      <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:9px 12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:9.5px;font-weight:700;color:#64748B;text-transform:uppercase;">${escapeHtml(report.group || 'Account')}</div>
          <div style="font-size:13.5px;font-weight:800;">${escapeHtml(report.partyName)}</div>
          ${report.gstin || report.state ? `<div style="font-size:10px;color:#475569;">${report.gstin ? 'GSTIN: ' + escapeHtml(report.gstin) : ''} ${report.state ? '• ' + escapeHtml(report.state) : ''}</div>` : ''}
        </div>
        <div style="text-align:right;">
          <div style="font-size:9.5px;font-weight:700;color:#64748B;text-transform:uppercase;">Closing Balance</div>
          <div style="font-size:15px;font-weight:800;">${closeStr}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-bottom:10px;">
        <tr>
          <td style="border:1px solid #CBD5E1;padding:6px 8px;background:#FFFFFF;">Opening: <strong>${openStr}</strong></td>
          <td style="border:1px solid #CBD5E1;padding:6px 8px;background:#FFFFFF;">Total Dr: <strong style="color:#059669;">${formatINR(report.totalDebits)}</strong></td>
          <td style="border:1px solid #CBD5E1;padding:6px 8px;background:#FFFFFF;">Total Cr: <strong style="color:#DC2626;">${formatINR(report.totalCredits)}</strong></td>
          <td style="border:1px solid #1E293B;padding:6px 8px;background:#1E293B;color:#FFFFFF;">Closing: <strong>${closeStr}</strong></td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:10px;">
        <thead><tr>${headers.join('')}</tr></thead>
        <tbody>${openRowHtml}${txRowsHtml || `<tr><td colspan="${Math.max(1, headers.length)}" style="border:1px solid #CBD5E1;padding:12px;text-align:center;color:#64748B;background:#FFFFFF;">No transactions in selected period.</td></tr>`}</tbody>
        <tfoot>
          <tr>${totalRowCells.join('')}</tr>
          <tr>${closeRowCells.join('')}</tr>
        </tfoot>
      </table>

      ${options.showBankFooter ? `
        <div style="margin-top:12px;padding-top:9px;border-top:1px solid #CBD5E1;font-size:10px;color:#475569;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;">
          <span><b>Bank Details:</b> SKIL LIFESTYLE LLP &bull; Union Bank of India | Rayagada &bull; A/c: <b>348621010000129</b> &bull; IFSC: <b>UBIN0934861</b></span>
          <span>Generated: ${genTime}</span>
        </div>
      ` : ''}
    </div>
  `;
}

function buildPartyLedgerPrintHtml(report, cols = DEFAULT_LEDGER_PDF_COLS) {
  const rawBills = report.bills || [];
  const hasAging = cols.includeBills && rawBills.length > 0;
  const ledgerHtml = buildTallyLedgerSectionHtml(report, cols, { showBankFooter: Boolean(cols.bankFooter) && !hasAging });
  if (!hasAging) return ledgerHtml;

  const openBills = rawBills.filter(b => b.status !== 'CANCELLED' && Number(b.unpaidAmount ?? 0) > 0.5);
  const selectedBills = (openBills.length > 0 ? openBills : rawBills).map(b => ({
    ...b,
    date: b.date || b.billingDate || b.tallyDate,
    formattedDate: b.formattedDate || b.formattedBillingDate || fmtDmyDash(b.billingDate || b.tallyDate),
    gross: b.gross ?? b.grossAmount ?? 0,
    amount: b.amount ?? b.unpaidAmount ?? b.grossAmount ?? 0,
    unpaidAmount: b.unpaidAmount ?? b.amount ?? 0,
    daysElapsed: b.daysElapsed ?? b.agingDaysFromBilling ?? 0,
    formattedDueDate: b.formattedDueDate || (b.dueDate30d ? fmtDmyDash(b.dueDate30d) : '')
  }));

  const totalBalance = selectedBills.reduce((s, b) => s + Number(b.unpaidAmount ?? b.amount ?? 0), 0);
  const taxableSubtotal = selectedBills.reduce((s, b) => s + Number(b.taxableAmount || Math.round(((b.unpaidAmount ?? b.amount ?? 0) / 1.05) * 100) / 100), 0);
  const cdDeduction = Math.round(taxableSubtotal * 0.05 * 100) / 100;
  const agingCtx = {
    partyName: report.partyName,
    party: { gstin: report.gstin, state: report.state },
    bills: selectedBills,
    asOfFormatted: report.formattedAsOfDate,
    totalBalance,
    taxableSubtotal,
    cdDeduction,
    netBills: Math.round((totalBalance - cdDeduction) * 100) / 100
  };
  const agingCols = {
    date: true, invoiceNo: true, gross: true, paid: true, amount: true, dueDate: true, aging: true, status: true,
    cdBox: Boolean(cols.cdBox), bankFooter: Boolean(cols.bankFooter)
  };
  return `${ledgerHtml}<div class="html2pdf__page-break" style="height:0;margin:0;padding:0;"></div>${buildAgingSectionHtml(agingCtx, agingCols)}`;
}

window.executeLedgerPdfExport = async function(mode = 'share') {
  const report = state.currentLedgerReport;
  if (!report) return;
  const cols = readLedgerColsFromModal();
  if (!(cols.date || cols.type || cols.vchNo || cols.ref || cols.drCr || cols.bal)) {
    alert('Please select at least one statement column.');
    return;
  }
  const msg = document.getElementById('ledgerPdfStatusMsg');
  if (msg) { msg.innerText = mode === 'share' ? 'Preparing PDF to share…' : 'Saving Ledger PDF…'; msg.style.display = 'block'; }
  const html = buildPartyLedgerPrintHtml(report, cols);
  const fileBase = `SKIL_Ledger_${safeFilePart(report.partyName)}_as_of_${report.asOfDate}`;
  const closeStr = report.closingBalance > 0 ? `${formatINR(report.closingBalance)} ${report.balanceType}` : '₹0 (Settled)';
  try {
    await window.renderHtmlToPdfAndDispatch({
      html,
      filename: `${fileBase}.pdf`,
      mode,
      shareTitle: `Ledger Statement - ${report.partyName}`,
      shareText: `Ledger Statement for ${report.partyName} (${report.formattedFromDate} to ${report.formattedAsOfDate}) — Closing: ${closeStr}`
    });
    document.getElementById('ledgerShareModal').style.display = 'none';
  } catch (err) {
    alert('Could not generate Ledger PDF: ' + (err?.message || err));
  } finally {
    if (msg) msg.style.display = 'none';
  }
};

window.shareLedgerWhatsApp = function() {
  const r = state.currentLedgerReport;
  if (!r) return;
  const openStr = r.openingBalance > 0 ? `${formatINR(r.openingBalance)} ${r.openingBalanceType}` : '₹0';
  const closeStr = r.closingBalance > 0 ? `${formatINR(r.closingBalance)} ${r.balanceType}` : '₹0 (Settled)';
  const openBills = (r.bills || []).filter(b => b.status !== 'CANCELLED' && b.unpaidAmount > 0.5);
  let msg = `*SKIL LIFESTYLE LLP — Ledger Summary*\n` +
    `Account: *${r.partyName}*\n` +
    `Period: ${r.formattedFromDate} to ${r.formattedAsOfDate}\n` +
    `────────────────────────\n` +
    `Opening: ${openStr}\n` +
    `Total Debits: ${formatINR(r.totalDebits)}\n` +
    `Total Credits: ${formatINR(r.totalCredits)}\n` +
    `👉 *Closing Balance: ${closeStr}*\n`;

  if (openBills.length > 0) {
    msg += `\n📋 *Open Bills (${openBills.length}):*\n`;
    openBills.slice(0, 12).forEach(b => {
      msg += `• #${b.voucherNumber} (${b.formattedBillingDate || fmtDmyDash(b.billingDate)}): *${formatINR(b.unpaidAmount)}* (${b.agingDaysFromBilling}d)\n`;
    });
    if (openBills.length > 12) msg += `• ...and ${openBills.length - 12} more bills\n`;
  }
  msg += `────────────────────────\n*Bank Details:*\nSKIL LIFESTYLE LLP\nUnion Bank of India | Rayagada\nA/c: *348621010000129*\nIFSC: *UBIN0934861*`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
};

window.downloadPartyLedgerCsv = function() {
  const report = state.currentLedgerReport;
  if (!report) return;
  const lines = [
    ['SKIL LIFESTYLE LLP — LEDGER STATEMENT', report.partyName, `${report.formattedFromDate} to ${report.formattedAsOfDate}`],
    ['Date', 'Type', 'Vch No', 'Reference', 'Narration', 'Debit', 'Credit', 'Balance', 'Dr/Cr']
  ];
  for (const t of report.transactions) {
    lines.push([t.formattedDate || fmtDmyDash(t.date), t.voucherType, t.voucherNumber || '', t.reference || '', t.narration || '', t.debit || 0, t.credit || 0, t.runningBalance || 0, t.runningBalanceType || '']);
  }
  triggerBlobDownload('\uFEFF' + lines.map(r => r.map(csvEscapeCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8', `SKIL_Ledger_${safeFilePart(report.partyName)}.csv`);
};

// ==========================================================================
// VIEW 4: SUPPLIER BILLS (AJANTA, XPANIA, CUBIX)
// ==========================================================================
function matchSupplierKey(partyName, key) {
  const p = (partyName || '').toLowerCase();
  if (key === 'ajanta') return p.includes('ajanta');
  if (key === 'xpania') return p.includes('xpania');
  if (key === 'cubix') return p.includes('cubix');
  return true;
}

function getSupplierShortName(partyName) {
  const p = (partyName || '').toLowerCase();
  if (p.includes('ajanta')) return 'Ajanta';
  if (p.includes('xpania')) return 'Xpania';
  if (p.includes('cubix')) return 'Cubix';
  return partyName || 'Supplier';
}

window.setSupplierFilter = function(key) {
  state.supplierFilter = key || 'all';
  renderSupplierBillsView();
};

window.setSupplierViewMode = function(mode) {
  state.supplierViewMode = mode || 'bills';
  renderSupplierBillsView();
};

window.openSelectedSupplierLedger = function() {
  const creditors = (state.ledgerData?.parties || []).filter(p => p.category === 'creditor');
  const match = creditors.find(c => matchSupplierKey(c.partyName, state.supplierFilter)) || creditors[0];
  if (match) {
    state.selectedLedger = match.partyName;
  }
  state.supplierSubTab = 'ledger';
  window.navigateToTab('suppliers');
};

async function renderSupplierBillsView() {
  await ensureLedgerDataLoaded();
  const creditors = (state.ledgerData?.parties || []).filter(p => p.category === 'creditor');

  document.querySelectorAll('#supplierFilterBar .supp-pill').forEach(b => b.classList.toggle('active', b.getAttribute('data-supp') === state.supplierFilter));
  document.querySelectorAll('[data-supp-view]').forEach(b => b.classList.toggle('active', b.getAttribute('data-supp-view') === state.supplierViewMode));

  const allBills = [];
  const allPayments = [];
  creditors.forEach(c => {
    (c.bills || []).forEach(b => allBills.push({ ...b, supplierName: c.partyName }));
    (c.transactions || []).forEach(t => {
      if (t.voucherType !== 'Purchase') allPayments.push({ ...t, supplierName: c.partyName });
    });
  });

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('badgeSuppAll', allBills.length);
  setTxt('badgeSuppAjanta', allBills.filter(b => matchSupplierKey(b.supplierName, 'ajanta')).length);
  setTxt('badgeSuppXpania', allBills.filter(b => matchSupplierKey(b.supplierName, 'xpania')).length);
  setTxt('badgeSuppCubix', allBills.filter(b => matchSupplierKey(b.supplierName, 'cubix')).length);

  const fKey = state.supplierFilter;
  const scopedCreds = creditors.filter(c => matchSupplierKey(c.partyName, fKey));
  const scopedBills = allBills.filter(b => matchSupplierKey(b.supplierName, fKey));
  const scopedPays = allPayments.filter(p => matchSupplierKey(p.supplierName, fKey));

  const totalPurchase = scopedBills.reduce((s, b) => s + Number(b.grossAmount || 0), 0);
  const totalCartons = scopedBills.reduce((s, b) => s + Number(b.cartons || 0), 0);
  const totalPaid = scopedPays.reduce((s, p) => s + Number(p.debit || 0), 0);
  const netPayable = scopedCreds.reduce((s, c) => s + Number(c.closingBalance || 0), 0);

  setTxt('valSuppPurchases', formatINR(totalPurchase));
  setTxt('subSuppPurchases', `${scopedBills.length} bills • ${totalCartons} CTN`);
  setTxt('valSuppPaid', formatINR(totalPaid));
  setTxt('subSuppPaid', `${scopedPays.length} payments & notes`);
  setTxt('valSuppPayable', formatINR(netPayable));
  setTxt('subSuppPayable', fKey === 'all' ? 'All 3 suppliers' : getSupplierShortName(scopedCreds[0]?.partyName));

  const q = (document.getElementById('supplierBillSearch')?.value || '').toLowerCase().trim();
  const thead = document.getElementById('supplierBillsThead');
  const tbody = document.getElementById('supplierBillsTbody');
  const cards = document.getElementById('supplierBillsCards');
  if (!thead || !tbody || !cards) return;

  if (state.supplierViewMode === 'payments') {
    const filteredPays = scopedPays.filter(p => {
      if (!q) return true;
      return (p.supplierName || '').toLowerCase().includes(q) ||
        (p.voucherNumber || '').toLowerCase().includes(q) ||
        (p.reference || '').toLowerCase().includes(q) ||
        (p.narration || '').toLowerCase().includes(q);
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    thead.innerHTML = '<tr><th>Date</th><th>Supplier</th><th>Type</th><th>Vch #</th><th>Ref / Narration</th><th class="num">Amount</th></tr>';
    if (filteredPays.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#94A3B8;padding:24px;">No payments or notes found.</td></tr>';
      cards.innerHTML = '<div class="card" style="text-align:center;color:#94A3B8;padding:24px;">No payments or notes found.</div>';
      return;
    }

    tbody.innerHTML = filteredPays.map(p => {
      const amt = p.debit > 0 ? p.debit : p.credit;
      return `
        <tr>
          <td>${escapeHtml(p.formattedDate || fmtDmyDash(p.date))}</td>
          <td><span class="badge-pill badge-neutral">${escapeHtml(getSupplierShortName(p.supplierName))}</span></td>
          <td><span class="badge-pill ${p.voucherType === 'Payment' ? 'badge-emerald' : 'badge-sky'}">${escapeHtml(p.voucherType)}</span></td>
          <td style="font-weight:700;">#${escapeHtml(p.voucherNumber || '—')}</td>
          <td style="font-size:12px;color:#475569;">${escapeHtml([p.reference, p.narration].filter(Boolean).join(' • ') || '—')}</td>
          <td class="num" style="font-weight:800;">${formatINR(amt)}</td>
        </tr>
      `;
    }).join('');

    cards.innerHTML = filteredPays.map(p => {
      const amt = p.debit > 0 ? p.debit : p.credit;
      return `
        <article class="entity-card">
          <div class="entity-card-head">
            <div>
              <span class="badge-pill badge-neutral">${escapeHtml(getSupplierShortName(p.supplierName))}</span>
              <span class="badge-pill ${p.voucherType === 'Payment' ? 'badge-emerald' : 'badge-sky'}" style="margin-left:4px;">${escapeHtml(p.voucherType)}</span>
              <div style="font-weight:800;margin-top:5px;">#${escapeHtml(p.voucherNumber || '—')}</div>
            </div>
            <div class="entity-amt-box">
              <div class="entity-amt">${formatINR(amt)}</div>
              <div class="entity-meta">${escapeHtml(p.formattedDate || fmtDmyDash(p.date))}</div>
            </div>
          </div>
          ${p.reference || p.narration ? `<div style="font-size:12px;color:#475569;">${escapeHtml([p.reference, p.narration].filter(Boolean).join(' • '))}</div>` : ''}
        </article>
      `;
    }).join('');
    if (window.lucide) lucide.createIcons();
    return;
  }

  // Purchase Bills (All or Unpaid)
  const filteredBills = scopedBills.filter(b => {
    if (state.supplierViewMode === 'open' && (b.unpaidAmount || 0) <= 0.5) return false;
    if (!q) return true;
    const itemHit = (b.items || []).some(it => (it.stockItemName || '').toLowerCase().includes(q));
    return itemHit ||
      (b.voucherNumber || '').toLowerCase().includes(q) ||
      (b.reference || '').toLowerCase().includes(q) ||
      (b.narration || '').toLowerCase().includes(q) ||
      (b.supplierName || '').toLowerCase().includes(q);
  }).sort((a, b) => (b.billingDate || '').localeCompare(a.billingDate || '') || Number(b.voucherNumber || 0) - Number(a.voucherNumber || 0));

  thead.innerHTML = '<tr><th>Date</th><th>Supplier</th><th>Bill / Ref</th><th>Narration</th><th class="num">CTN</th><th class="num">Gross</th><th class="ctr">Age / Status</th><th class="ctr">PDF</th></tr>';

  if (filteredBills.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#94A3B8;padding:24px;">No supplier bills found.</td></tr>';
    cards.innerHTML = '<div class="card" style="text-align:center;color:#94A3B8;padding:24px;">No supplier bills found.</div>';
    return;
  }

  tbody.innerHTML = filteredBills.map((b, idx) => {
    const pdfPath = resolveInvoicePdfPath(b.voucherNumber, b.supplierName);
    const stCls = b.status === 'PAID' ? 'badge-emerald' : (b.status === 'PARTIAL' ? 'badge-amber' : 'badge-red');
    const rowId = `sb-row-${idx}`, drillId = `sb-drill-${idx}`, chevId = `sb-chev-${idx}`;
    const items = b.items || [];

    return `
      <tr class="party-row-main" id="${rowId}" onclick="toggleDrillRow('${rowId}', '${drillId}', '${chevId}')">
        <td style="white-space:nowrap;">${escapeHtml(b.formattedBillingDate || fmtDmyDash(b.billingDate))}</td>
        <td><span class="badge-pill badge-neutral">${escapeHtml(getSupplierShortName(b.supplierName))}</span></td>
        <td>
          <div style="font-weight:800;color:#0284C7;">#${escapeHtml(b.voucherNumber)}</div>
          <div style="font-size:11px;color:#64748B;">${escapeHtml(b.reference || '—')}</div>
        </td>
        <td style="font-size:12px;color:#64748B;max-width:200px;">${escapeHtml(b.narration || '—')}</td>
        <td class="num">${b.cartons || '—'}</td>
        <td class="num" style="font-weight:800;">${formatINR(b.grossAmount)}</td>
        <td class="ctr">
          <div style="display:inline-flex;align-items:center;gap:5px;">
            <span style="font-weight:700;">${b.agingDaysFromBilling || 0}d</span>
            <span class="badge-pill ${stCls}">${escapeHtml(b.status)}</span>
          </div>
        </td>
        <td class="ctr" style="white-space:nowrap;">
          <div style="display:inline-flex;gap:4px;align-items:center;">
            ${pdfPath ? `<button type="button" class="btn-act btn-act-dark" onclick="event.stopPropagation();openInvoicePdf('${escapeJsStr(b.voucherNumber)}','${escapeJsStr(b.supplierName)}')">View</button><button type="button" class="btn-act btn-act-sky" onclick="event.stopPropagation();downloadInvoicePdf('${escapeJsStr(b.voucherNumber)}','${escapeJsStr(b.supplierName)}')">↓</button>` : '<span style="color:#CBD5E1;">—</span>'}
            <button type="button" class="btn-act btn-act-ghost" onclick="event.stopPropagation();toggleDrillRow('${rowId}','${drillId}','${chevId}')"><i data-lucide="chevron-down" id="${chevId}"></i></button>
          </div>
        </td>
      </tr>
      <tr class="drill-row" id="${drillId}" style="display:none;">
        <td colspan="8">
          <div class="drill-inner">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:12px;">
              <strong>Line Items (${items.length}) &bull; ${b.pairs || 0} Pairs</strong>
              <span>Taxable: <strong>${formatINR(b.taxableAmount)}</strong> &bull; GST: <strong>${formatINR(b.gstAmount)}</strong> &bull; Unpaid: <strong style="color:${b.unpaidAmount > 0 ? '#DC2626' : '#059669'};">${formatINR(b.unpaidAmount)}</strong></span>
            </div>
            ${items.length === 0 ? '<div style="color:#94A3B8;font-size:12px;">No item breakdown recorded.</div>' : `
              <table class="items-drawer-table">
                <thead><tr><th>Item</th><th style="text-align:right;">Boxes</th><th style="text-align:right;">Pairs</th><th style="text-align:right;">Rate</th><th style="text-align:right;">Amount</th></tr></thead>
                <tbody>
                  ${items.map(it => `<tr><td>${escapeHtml(it.stockItemName)}</td><td style="text-align:right;">${it.boxes || '—'}</td><td style="text-align:right;">${it.pairs || '—'}</td><td style="text-align:right;">₹${Number(it.rate || 0).toFixed(2)}</td><td style="text-align:right;font-weight:700;">${formatINR(it.amount, true)}</td></tr>`).join('')}
                </tbody>
              </table>
            `}
          </div>
        </td>
      </tr>
    `;
  }).join('');

  cards.innerHTML = filteredBills.map((b, idx) => {
    const pdfPath = resolveInvoicePdfPath(b.voucherNumber, b.supplierName);
    const stCls = b.status === 'PAID' ? 'badge-emerald' : (b.status === 'PARTIAL' ? 'badge-amber' : 'badge-red');
    const drawerId = `sbm-drawer-${idx}`, chevId = `sbm-chev-${idx}`;
    const items = b.items || [];

    return `
      <article class="entity-card">
        <div class="entity-card-head" onclick="toggleCardDrawer('${drawerId}', '${chevId}')">
          <div style="min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="badge-pill badge-neutral">${escapeHtml(getSupplierShortName(b.supplierName))}</span>
              <strong style="color:#0284C7;font-size:14px;">#${escapeHtml(b.voucherNumber)}</strong>
              <span class="badge-pill ${stCls}">${escapeHtml(b.status)}</span>
            </div>
            <div class="entity-meta" style="margin-top:4px;">${escapeHtml(b.formattedBillingDate || fmtDmyDash(b.billingDate))} &bull; Ref: <strong>${escapeHtml(b.reference || '—')}</strong></div>
          </div>
          <div class="entity-amt-box">
            <div class="entity-amt">${formatINR(b.grossAmount)}</div>
            <div class="entity-meta">${b.agingDaysFromBilling || 0}d • ${b.cartons || 0} CTN</div>
          </div>
        </div>

        ${b.narration ? `<div style="font-size:12px;color:#475569;background:#F8FAFC;padding:7px 10px;border-radius:8px;border:1px solid #E2E8F0;">${escapeHtml(b.narration)}${b.unpaidAmount > 0 ? ` &bull; <strong style="color:#DC2626;">Unpaid: ${formatINR(b.unpaidAmount)}</strong>` : ''}</div>` : ''}

        ${pdfPath ? `
          <div class="card-actions-row">
            <button type="button" class="btn-act btn-act-dark" onclick="openInvoicePdf('${escapeJsStr(b.voucherNumber)}','${escapeJsStr(b.supplierName)}')"><i data-lucide="eye"></i>View PDF</button>
            <button type="button" class="btn-act btn-act-sky" onclick="downloadInvoicePdf('${escapeJsStr(b.voucherNumber)}','${escapeJsStr(b.supplierName)}')"><i data-lucide="download"></i>Download PDF</button>
          </div>
        ` : ''}

        <button type="button" class="card-expand-btn" onclick="toggleCardDrawer('${drawerId}', '${chevId}')">
          <span>Items Breakdown (${items.length} • ${b.pairs || 0} pairs)</span>
          <i data-lucide="chevron-down" id="${chevId}"></i>
        </button>
        <div class="bills-drawer" id="${drawerId}">
          ${items.length === 0 ? '<div class="bill-mini-item" style="color:#94A3B8;text-align:center;">No item breakdown.</div>' : items.map(it => `
            <div class="bill-mini-item">
              <div class="bill-mini-top"><strong style="font-size:11.5px;">${escapeHtml(it.stockItemName)}</strong><strong>${formatINR(it.amount)}</strong></div>
              <div class="bill-mini-sub"><span>${it.boxes || 0} Box &bull; ${it.pairs || 0} Pairs</span><span>@ ₹${Number(it.rate || 0).toFixed(2)}</span></div>
            </div>
          `).join('')}
        </div>
      </article>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

// ==========================================================================
// CUSTOMER SETTLEMENT & WHATSAPP + AGING PDF MODAL
// ==========================================================================
window.openCustomerSettlementModal = function(partyName) {
  const modal = document.getElementById('customerSettlementModal');
  if (!modal) return;

  const parties = state.aging?.debtors?.parties || [];
  const p = parties.find(x => x.partyName === partyName) || { partyName, bills: [], netDue: 0, sessions: [] };

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('settleModalPartyName', p.partyName);
  setTxt('settleModalPartyMeta', `GSTIN: ${p.gstin || 'Unregistered'} • Ledger Balance: ${formatINR(p.netDue || 0)}`);

  const allBills = p.bills || [];
  const openBills = allBills.filter(b => b.status !== 'CANCELLED' && (b.unpaidAmount ?? b.amount) > 0.5);
  const billsToTrack = openBills.length > 0 ? openBills : allBills;
  const sessions = (p.sessions || []).filter(s => s.unpaidAmount > 0.5);

  const mappedBills = billsToTrack.map(b => ({
    ...b,
    checked: true,
    daysElapsed: b.daysElapsed || 0,
    gross: b.amount,
    settledAmount: b.settledAmount || 0,
    unpaidAmount: b.unpaidAmount !== undefined ? b.unpaidAmount : b.amount,
    taxable: b.taxableAmount || Math.round((b.amount / 1.05) * 100) / 100,
    cartons: b.cartons || 1
  }));

  const autoPartPayment = Math.round(mappedBills.filter(b => b.checked).reduce((s, b) => s + (b.settledAmount || 0), 0) * 100) / 100;

  const txtOldMonth = document.getElementById('txtOldBalanceMonth');
  const txtOldAmt = document.getElementById('txtOldBalanceAmt');
  const txtPart = document.getElementById('txtPartPaymentAmt');
  if (txtOldMonth) txtOldMonth.value = '';
  if (txtOldAmt) txtOldAmt.value = '';
  if (txtPart) txtPart.value = autoPartPayment > 0 ? autoPartPayment : '';
  const adv = document.getElementById('settleAdvDetails');
  if (adv) adv.open = autoPartPayment > 0;

  const badgeBox = document.getElementById('settleSessionBadges');
  if (badgeBox) {
    badgeBox.innerHTML = sessions.length > 0
      ? sessions.map(s => `<button type="button" class="btn-outline-xs" onclick="selectSettlementSession(${s.sessionNumber})">S${s.sessionNumber} (${s.latestDate}) • ${formatINR(s.unpaidAmount > 0 ? s.unpaidAmount : s.grossAmount)}</button>`).join('') +
        `<button type="button" class="btn-dark-sm" style="padding:4px 10px;min-height:28px;font-size:11px;" onclick="selectSettlementSession('all')">All</button>`
      : '';
  }

  window.currentSettlement = { partyName: p.partyName, party: p, sessions, bills: mappedBills };
  state.statementStyle = 'biz';
  document.getElementById('btnStmtStyleBiz')?.classList.add('active');
  document.getElementById('btnStmtStyleCanonical')?.classList.remove('active');

  renderSettlementChecklist();
  recalculateSettlement();
  modal.style.display = 'flex';
  if (window.lucide) lucide.createIcons();
};

window.selectSettlementSession = function(sessNum) {
  if (!window.currentSettlement?.bills) return;
  const txtPart = document.getElementById('txtPartPaymentAmt');
  if (sessNum === 'all') {
    window.currentSettlement.bills.forEach(b => b.checked = true);
    const sum = window.currentSettlement.bills.reduce((s, b) => s + (b.settledAmount || 0), 0);
    if (txtPart) txtPart.value = sum > 0 ? sum : '';
  } else {
    const t = (window.currentSettlement.sessions || []).find(s => s.sessionNumber === sessNum);
    const nums = t ? t.billNumbers : [];
    window.currentSettlement.bills.forEach(b => { b.checked = nums.includes(b.voucherNumber); });
    if (txtPart) txtPart.value = t?.creditsApplied > 0 ? t.creditsApplied : '';
  }
  renderSettlementChecklist();
  recalculateSettlement();
};

function renderSettlementChecklist() {
  const box = document.getElementById('settleBillsChecklist');
  if (!box || !window.currentSettlement) return;
  const bills = window.currentSettlement.bills || [];
  if (bills.length === 0) {
    box.innerHTML = '<div style="text-align:center;color:#94A3B8;padding:12px;">No pending invoices.</div>';
    return;
  }
  box.innerHTML = bills.map((b, idx) => {
    const over45 = (b.daysElapsed || 0) > 45;
    return `
      <div class="settle-bill-row" onclick="toggleSettleBill(${idx})" style="border:1px solid ${b.checked ? (over45 ? '#FCA5A5' : '#86EFAC') : '#E2E8F0'};background:${b.checked ? (over45 ? '#FEF2F2' : '#F0FDF4') : '#FFFFFF'};">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <input type="checkbox" ${b.checked ? 'checked' : ''} style="accent-color:${over45 ? '#DC2626' : '#16A34A'};pointer-events:none;">
          <div>
            <div style="font-weight:800;font-size:12.5px;">#${escapeHtml(b.voucherNumber)} <span style="font-size:11px;color:#64748B;font-weight:600;">(${b.cartons} CTN)</span></div>
            <div style="font-size:11px;color:#64748B;">${escapeHtml(b.formattedDate || b.date)} &bull; ${b.daysElapsed || 0}d</div>
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <strong style="font-size:13px;color:${over45 ? '#DC2626' : '#0F172A'};">${formatINR(b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross)}</strong>
          ${b.settledAmount > 0 ? `<div style="font-size:10px;color:#059669;">Paid: ${formatINR(b.settledAmount)}</div>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

window.toggleSettleBill = function(idx) {
  if (!window.currentSettlement?.bills[idx]) return;
  window.currentSettlement.bills[idx].checked = !window.currentSettlement.bills[idx].checked;
  renderSettlementChecklist();
  recalculateSettlement();
};

window.setStatementStyle = function(style) {
  state.statementStyle = style;
  document.getElementById('btnStmtStyleBiz')?.classList.toggle('active', style === 'biz');
  document.getElementById('btnStmtStyleCanonical')?.classList.toggle('active', style !== 'biz');
  recalculateSettlement();
};

window.toggleOverdueOnlyBills = function() {
  if (!window.currentSettlement?.bills) return;
  const btn = document.getElementById('btnFilterOverdueOnly');
  const active = btn?.classList.toggle('active');
  if (btn) btn.innerText = active ? 'Show All Bills' : 'Overdue (>45d) Only';
  window.currentSettlement.bills.forEach(b => { b.checked = active ? (b.daysElapsed || 0) > 45 : true; });
  renderSettlementChecklist();
  recalculateSettlement();
};

function recalculateSettlement() {
  if (!window.currentSettlement) return;
  const selected = (window.currentSettlement.bills || []).filter(b => b.checked);
  const applyCd = document.getElementById('chkApply5Cd')?.checked ?? true;
  const oldMonth = document.getElementById('txtOldBalanceMonth')?.value.trim() || '';
  const oldAmt = parseFloat(document.getElementById('txtOldBalanceAmt')?.value) || 0;
  const partAmt = parseFloat(document.getElementById('txtPartPaymentAmt')?.value) || 0;

  let grossSubtotal = 0, taxableSubtotal = 0, totalCartons = 0;
  selected.forEach(b => {
    grossSubtotal += b.gross;
    totalCartons += (b.cartons || 1);
    if (applyCd) taxableSubtotal += b.taxable;
  });

  const overdue45 = selected.filter(b => (b.daysElapsed || 0) > 45).reduce((s, b) => s + (b.unpaidAmount ?? b.gross), 0);
  const under45 = selected.filter(b => (b.daysElapsed || 0) <= 45).reduce((s, b) => s + (b.unpaidAmount ?? b.gross), 0);

  const cdDeduction = applyCd ? Math.round(taxableSubtotal * 0.05 * 100) / 100 : 0;
  const netBills = Math.round((grossSubtotal - cdDeduction) * 100) / 100;
  const netAfterPay = Math.max(0, Math.round((netBills - partAmt) * 100) / 100);
  const finalPayable = Math.round((netAfterPay + oldAmt) * 100) / 100;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
  setTxt('settleSelectedCount', selected.length);
  setTxt('settleGrossSubtotal', formatINR(grossSubtotal));
  setTxt('settleTaxableSubtotal', formatINR(taxableSubtotal));
  setTxt('settleCdDeduction', `-${formatINR(cdDeduction)}`);
  setTxt('settleNetBills', formatINR(netBills));
  setTxt('settleFinalPayable', formatINR(finalPayable));

  const rPart = document.getElementById('mathPartPaymentRow');
  if (rPart) { rPart.style.display = partAmt > 0 ? 'flex' : 'none'; setTxt('mathPartPaymentAmt', `-${formatINR(partAmt)}`); }
  const rOld = document.getElementById('mathOldBalRow');
  if (rOld) { rOld.style.display = oldAmt > 0 ? 'flex' : 'none'; setTxt('mathOldBalMonth', oldMonth || 'Prior'); setTxt('mathOldBalAmt', `+${formatINR(oldAmt)}`); }

  let waText = '';
  if ((state.statementStyle || 'biz') === 'biz') {
    const todayStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });
    if (overdue45 > 0) {
      waText = `Hello! This is a reminder that your account balance of *₹${Number(overdue45).toLocaleString('en-IN')}* was overdue as of *${todayStr}*.\n\n`;
      if (under45 > 0) waText += `*(Total balance: ₹${Number(grossSubtotal).toLocaleString('en-IN')}, of which ₹${Number(under45).toLocaleString('en-IN')} is within 45 days)*\n\n`;
    } else {
      waText = `Hello! Please find your Statement of Account from *SKIL LIFESTYLE LLP* as of *${todayStr}*.\n\n`;
    }
    waText += `📋 *Outstanding Bill-Wise Details:*\n\n`;
    selected.forEach(b => {
      const tag = (b.daysElapsed || 0) > 45 ? `🔴 ${b.daysElapsed}d overdue` : `🟢 ${b.daysElapsed}d`;
      waText += `• *${b.formattedDate || b.date}* | *#${b.voucherNumber}*: *₹${Number(b.unpaidAmount ?? b.gross).toLocaleString('en-IN')}* (${tag})\n`;
    });
    waText += `────────────────────────\n`;
    waText += `*Total Outstanding (${selected.length} Bills): ₹${Number(grossSubtotal).toLocaleString('en-IN')}*\n`;
    if (applyCd && taxableSubtotal > 0) {
      waText += `*Less: 5% CD on Taxable (₹${Number(taxableSubtotal).toLocaleString('en-IN')}): -₹${Number(cdDeduction).toLocaleString('en-IN')}*\n`;
      waText += `👉 *TOTAL TO TRANSFER (with CD): ₹${Number(netBills).toLocaleString('en-IN')}*\n`;
    }
  } else {
    waText = `Dear ${window.currentSettlement.partyName},\n\nPlease find the settlement details for your pending bills:\n\n`;
    waText += `📦 *${selected.length} Invoices (${totalCartons} CTN):*\n`;
    selected.forEach(b => { waText += `• #${b.voucherNumber} (${b.cartons} CTN): *₹${Number(b.gross).toLocaleString('en-IN')}*\n`; });
    waText += `────────────────────────\n`;
    waText += `*Total of ${selected.length} Bills: ₹${Number(grossSubtotal).toLocaleString('en-IN')}*\n`;
    waText += `*Less: 5% CD on Taxable (₹${Number(taxableSubtotal).toLocaleString('en-IN')}): -₹${Number(cdDeduction).toLocaleString('en-IN')}*\n`;
    waText += `👉 *Net for ${selected.length} Bills: ₹${Number(netBills).toLocaleString('en-IN')}*\n\n`;
    if (partAmt > 0) waText += `➖ *Less: Payment Received: -₹${Number(partAmt).toLocaleString('en-IN')}*\n\n`;
    if (oldAmt > 0) waText += `➕ *Add: Old ${oldMonth || 'Prior'} Balance: +₹${Number(oldAmt).toLocaleString('en-IN')}* (Net)\n────────────────────────\n`;
    waText += `*👉 TOTAL TO TRANSFER: ₹${Number(finalPayable).toLocaleString('en-IN')}*\n`;
  }

  waText += `────────────────────────\n\n*Bank Details:*\nSKIL LIFESTYLE LLP\nUnion Bank of India | Rayagada\nA/c: *348621010000129*\nIFSC: *UBIN0934861*\n\nPlease process the transfer and share the screenshot so we can issue your CD credit note. Thank you! 🙏`;

  const preview = document.getElementById('txtWhatsAppPreview');
  if (preview) preview.value = waText;
  window.currentSettlement.calculated = { grossSubtotal, taxableSubtotal, cdDeduction, netBills, finalPayable, waText };
}

// ==========================================================================
// AGING PDF COLUMN PICKER
// ==========================================================================
const AGING_PDF_COLS_KEY = 'skil_aging_pdf_cols_v3';
const DEFAULT_PDF_COLS = {
  date: true, invoiceNo: true, amount: true, aging: true, dueDate: false, gross: true, paid: true, status: true,
  ledgerFirst: true, cdBox: false, bankFooter: false
};

function getAgingPdfCols() {
  try {
    const raw = localStorage.getItem(AGING_PDF_COLS_KEY);
    if (raw) return { ...DEFAULT_PDF_COLS, ...JSON.parse(raw) };
  } catch {}
  return { ...DEFAULT_PDF_COLS };
}

function applyPdfColsToModal(cols) {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  set('pdfColDate', cols.date); set('pdfColInvoiceNo', cols.invoiceNo); set('pdfColAmount', cols.amount);
  set('pdfColAging', cols.aging); set('pdfColDueDate', cols.dueDate); set('pdfColGross', cols.gross);
  set('pdfColPaid', cols.paid); set('pdfColStatus', cols.status);
  set('pdfOptLedgerFirst', cols.ledgerFirst); set('pdfOptCdBox', cols.cdBox); set('pdfOptBank', cols.bankFooter);
}

function readPdfColsFromModal() {
  const chk = (id) => Boolean(document.getElementById(id)?.checked);
  const cols = {
    date: chk('pdfColDate'), invoiceNo: chk('pdfColInvoiceNo'), amount: chk('pdfColAmount'),
    aging: chk('pdfColAging'), dueDate: chk('pdfColDueDate'), gross: chk('pdfColGross'),
    paid: chk('pdfColPaid'), status: chk('pdfColStatus'),
    ledgerFirst: chk('pdfOptLedgerFirst'), cdBox: chk('pdfOptCdBox'), bankFooter: chk('pdfOptBank')
  };
  try { localStorage.setItem(AGING_PDF_COLS_KEY, JSON.stringify(cols)); } catch {}
  return cols;
}

window.setAgingPdfScope = function(scope) {
  const ctx = window.activeAgingPdfContext;
  if (!ctx || !ctx.allBills) return;
  ctx.scope = scope === 'all' ? 'all' : 'open';
  const open = ctx.allBills.filter(b => b.status !== 'CANCELLED' && (b.unpaidAmount ?? b.amount) > 0.5);
  ctx.bills = ctx.scope === 'all' ? [...ctx.allBills] : (open.length > 0 ? open : [...ctx.allBills]);
  ctx.totalBalance = ctx.bills.reduce((s, b) => s + Number(b.unpaidAmount ?? b.amount ?? 0), 0);
  ctx.taxableSubtotal = ctx.bills.reduce((s, b) => s + Number(b.taxableAmount || Math.round(((b.amount || 0) / 1.05) * 100) / 100), 0);
  ctx.cdDeduction = Math.round(ctx.taxableSubtotal * 0.05 * 100) / 100;
  ctx.netBills = Math.round((ctx.totalBalance - ctx.cdDeduction) * 100) / 100;
  document.querySelectorAll('#pdfScopePills .segment-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-pdf-scope') === ctx.scope));
  const lbl = document.getElementById('pdfColModalPartyName');
  if (lbl) lbl.innerText = `${ctx.partyName} • ${ctx.bills.length} bill(s) • Total: ${formatINR(ctx.totalBalance)}`;
};

function openPdfPickerWithContext(ctx) {
  window.activeAgingPdfContext = ctx;
  const modal = document.getElementById('agingPdfColumnsModal');
  if (!modal) return;
  const scopePills = document.getElementById('pdfScopePills');
  if (scopePills) {
    scopePills.style.display = ctx.allBills ? 'inline-flex' : 'none';
    scopePills.querySelectorAll('.segment-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-pdf-scope') === (ctx.scope || 'open')));
  }
  const lbl = document.getElementById('pdfColModalPartyName');
  if (lbl) lbl.innerText = `${ctx.partyName} • ${ctx.bills.length} bill(s) • Total: ${formatINR(ctx.totalBalance)}`;
  const msg = document.getElementById('pdfColStatusMsg');
  if (msg) msg.style.display = 'none';
  applyPdfColsToModal(getAgingPdfCols());
  modal.style.display = 'flex';
  if (window.lucide) lucide.createIcons();
}

window.openAgingPdfForParty = function(partyName, isDebtor = true) {
  const parties = (isDebtor ? state.aging?.debtors?.parties : state.aging?.creditors?.parties) || [];
  const p = parties.find(x => x.partyName === partyName);
  if (!p) return;
  const allBills = p.bills || [];
  const open = allBills.filter(b => b.status !== 'CANCELLED' && (b.unpaidAmount ?? b.amount) > 0.5);
  const bills = open.length > 0 ? open : allBills;
  const totalBalance = bills.reduce((s, b) => s + Number(b.unpaidAmount ?? b.amount ?? 0), 0);
  const taxableSubtotal = bills.reduce((s, b) => s + Number(b.taxableAmount || Math.round(((b.amount || 0) / 1.05) * 100) / 100), 0);
  const cdDeduction = Math.round(taxableSubtotal * 0.05 * 100) / 100;
  openPdfPickerWithContext({
    partyName: p.partyName, party: p, allBills, scope: 'open', bills, totalBalance, taxableSubtotal, cdDeduction,
    netBills: Math.round((totalBalance - cdDeduction) * 100) / 100,
    shareText: `Aging Statement for ${p.partyName} — Total Balance: ${formatINR(totalBalance)}`
  });
};

window.openAgingPdfFromSettlement = function() {
  if (!window.currentSettlement?.calculated) return;
  const { partyName, party } = window.currentSettlement;
  const { taxableSubtotal, cdDeduction, netBills, waText } = window.currentSettlement.calculated;
  const selected = (window.currentSettlement.bills || []).filter(b => b.checked);
  if (selected.length === 0) { alert('Select at least one bill first.'); return; }
  const totalBalance = selected.reduce((s, b) => s + Number(b.unpaidAmount ?? b.gross ?? 0), 0);
  openPdfPickerWithContext({ partyName, party, bills: selected, totalBalance, taxableSubtotal, cdDeduction, netBills, shareText: waText });
};

function buildAgingSectionHtml(ctx, cols) {
  const { partyName, party, bills, totalBalance, taxableSubtotal, cdDeduction, netBills } = ctx;
  const asOfLabel = ctx.asOfFormatted || (state.aging?.asOfDate ? fmtDmyDash(state.aging.asOfDate) : new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }));
  const chronBills = [...bills].sort((a, b) =>
    String(a.date || a.billingDate || '').localeCompare(String(b.date || b.billingDate || '')) ||
    String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, { numeric: true })
  );
  const spans = computePaidColumnSpans(chronBills);

  // 5-Bucket Aging Breakdown (0-30d, 31-45d, 46-60d, 61-90d, 90+d)
  const buckets = { b0_30: 0, b31_45: 0, b46_60: 0, b61_90: 0, b90p: 0 };
  for (const b of chronBills) {
    if (b.status === 'CANCELLED') continue;
    const unpaid = Number(b.unpaidAmount ?? b.gross ?? b.amount ?? 0);
    if (unpaid <= 0.5) continue;
    const d = Number(b.daysElapsed ?? b.agingDaysFromBilling ?? 0);
    if (d <= 30) buckets.b0_30 += unpaid;
    else if (d <= 45) buckets.b31_45 += unpaid;
    else if (d <= 60) buckets.b46_60 += unpaid;
    else if (d <= 90) buckets.b61_90 += unpaid;
    else buckets.b90p += unpaid;
  }

  const headers = [];
  if (cols.date) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:left;">Date</th>');
  if (cols.invoiceNo) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:left;">Invoice No.</th>');
  if (cols.gross) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:right;">Bill Amt (₹)</th>');
  if (cols.paid) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:center;">Paid / Credit Note</th>');
  if (cols.amount) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:right;">Balance (₹)</th>');
  if (cols.dueDate) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:center;">Due Date</th>');
  if (cols.aging) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:center;">Aging</th>');
  if (cols.status) headers.push('<th style="border:1px solid #334155;background:#1E293B;color:#FFFFFF;padding:7px 8px;text-align:center;">Status</th>');

  const rowsHtml = chronBills.map((b, i) => {
    const unpaid = Number(b.unpaidAmount ?? b.gross ?? b.amount ?? 0);
    const grossAmt = Number(b.gross ?? b.amount ?? 0);
    const days = Number(b.daysElapsed || 0);
    const sp = spans[i];
    const rowBg = i % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    const cells = [];
    if (cols.date) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;white-space:nowrap;background:${rowBg};">${escapeHtml(b.formattedDate || b.date || '—')}</td>`);
    if (cols.invoiceNo) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;font-weight:700;background:${rowBg};">#${escapeHtml(b.voucherNumber || '—')}</td>`);
    if (cols.gross) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;background:${rowBg};">${formatINR(grossAmt)}</td>`);
    if (cols.paid) {
      if (sp.type === 'merged') {
        cells.push(`<td rowspan="${sp.rowspan}" style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;vertical-align:middle;background:#F0FDF4;position:relative;z-index:2;">${buildPaidCellInnerHtml(sp)}</td>`);
      } else if (sp.type === 'single') {
        cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;color:#15803D;background:${rowBg};">${buildPaidCellInnerHtml(sp)}</td>`);
      }
    }
    if (cols.amount) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;font-weight:700;background:${rowBg};">${formatINR(unpaid)}</td>`);
    if (cols.dueDate) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;white-space:nowrap;background:${rowBg};">${escapeHtml(b.formattedDueDate || b.dueDate || '—')}</td>`);
    if (cols.aging) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;font-weight:700;background:${rowBg};color:${unpaid > 0 && days > 45 ? '#DC2626' : '#0F172A'};">${b.status === 'CANCELLED' ? '—' : days + 'd'}</td>`);
    if (cols.status) {
      const tag = b.status === 'CANCELLED' ? 'CANCELLED' : (unpaid <= 0.5 ? 'PAID' : (days > 90 ? '90+d' : days > 60 ? '61-90d' : days > 45 ? '46-60d' : days > 30 ? '31-45d' : '0-30d'));
      cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;font-size:10.5px;font-weight:700;background:${rowBg};">${tag}</td>`);
    }
    return `<tr>${cells.join('')}</tr>`;
  }).join('');

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;color:#0F172A;background:#FFFFFF;width:100%;max-width:740px;margin:0 auto;padding:12px 14px;box-sizing:border-box;">
      <div style="border-bottom:2px solid #1E293B;padding-bottom:9px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:flex-end;">
        <div><div style="font-size:16px;font-weight:800;">SKIL LIFESTYLE LLP</div><div style="font-size:10px;color:#475569;">GSTIN: 37AFZFS2777J1ZV &bull; Visakhapatnam</div></div>
        <div style="text-align:right;"><div style="font-size:11.5px;font-weight:800;text-transform:uppercase;">Aging Analysis &amp; Bill Schedule</div><div style="font-size:10px;color:#475569;">As of ${escapeHtml(asOfLabel)}</div></div>
      </div>

      <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:9px 12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:9.5px;font-weight:700;color:#64748B;text-transform:uppercase;">Party</div>
          <div style="font-size:13.5px;font-weight:800;">${escapeHtml(partyName)}</div>
          ${party?.gstin || party?.state ? `<div style="font-size:10px;color:#475569;">${party.gstin ? 'GSTIN: ' + escapeHtml(party.gstin) : ''} ${party.state ? '• ' + escapeHtml(party.state) : ''}</div>` : ''}
        </div>
        <div style="text-align:right;">
          <div style="font-size:9.5px;font-weight:700;color:#64748B;text-transform:uppercase;">Pending Balance (${chronBills.length} Bills)</div>
          <div style="font-size:15px;font-weight:800;">${formatINR(totalBalance)}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:10px;">
        <tr>
          <th style="border:1px solid #CBD5E1;background:#F1F5F9;color:#475569;padding:5px 6px;text-align:center;">0–30 Days</th>
          <th style="border:1px solid #CBD5E1;background:#F1F5F9;color:#475569;padding:5px 6px;text-align:center;">31–45 Days</th>
          <th style="border:1px solid #CBD5E1;background:#F1F5F9;color:#475569;padding:5px 6px;text-align:center;">46–60 Days</th>
          <th style="border:1px solid #CBD5E1;background:#F1F5F9;color:#475569;padding:5px 6px;text-align:center;">61–90 Days</th>
          <th style="border:1px solid #CBD5E1;background:#F1F5F9;color:#475569;padding:5px 6px;text-align:center;">90+ Days</th>
        </tr>
        <tr>
          <td style="border:1px solid #CBD5E1;background:#FFFFFF;padding:6px;text-align:center;font-weight:800;color:#0F172A;">${formatINR(buckets.b0_30)}</td>
          <td style="border:1px solid #CBD5E1;background:#FFFFFF;padding:6px;text-align:center;font-weight:800;color:#0F172A;">${formatINR(buckets.b31_45)}</td>
          <td style="border:1px solid #CBD5E1;background:#FFFFFF;padding:6px;text-align:center;font-weight:800;color:${buckets.b46_60 > 0 ? '#B45309' : '#0F172A'};">${formatINR(buckets.b46_60)}</td>
          <td style="border:1px solid #CBD5E1;background:#FFFFFF;padding:6px;text-align:center;font-weight:800;color:${buckets.b61_90 > 0 ? '#DC2626' : '#0F172A'};">${formatINR(buckets.b61_90)}</td>
          <td style="border:1px solid #CBD5E1;background:#FFFFFF;padding:6px;text-align:center;font-weight:800;color:${buckets.b90p > 0 ? '#991B1B' : '#0F172A'};">${formatINR(buckets.b90p)}</td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:10.5px;">
        <thead><tr>${headers.join('')}</tr></thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot><tr><td colspan="${Math.max(1, headers.length)}" style="border:1px solid #334155;background:#E2E8F0;padding:8px 10px;font-weight:800;"><div style="display:flex;justify-content:space-between;"><span>TOTAL PENDING (${chronBills.length} Bills)</span><span>${formatINR(totalBalance)}</span></div></td></tr></tfoot>
      </table>
      ${cols.cdBox ? `<div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:6px;padding:10px 14px;margin-bottom:12px;font-size:11px;"><div>Total Balance: <b>${formatINR(totalBalance)}</b></div><div>Less 5% CD on Taxable (${formatINR(taxableSubtotal)}): <b>-${formatINR(cdDeduction)}</b></div><div style="font-size:12.5px;font-weight:800;color:#15803D;margin-top:4px;">NET PAYABLE (WITH 5% CD): ${formatINR(netBills)}</div></div>` : ''}
      ${cols.bankFooter ? `<div style="font-size:10px;color:#475569;border-top:1px solid #CBD5E1;padding-top:10px;"><b>Bank Details:</b> SKIL LIFESTYLE LLP &bull; Union Bank of India | Rayagada &bull; <b>A/c:</b> 348621010000129 &bull; <b>IFSC:</b> UBIN0934861</div>` : ''}
    </div>
  `;
}

function buildAgingStatementPdfHtml(ctx, cols) {
  const agingHtml = buildAgingSectionHtml(ctx, cols);
  if (!cols.ledgerFirst) return agingHtml;
  const asOfIso = state.ledgerData?.asOfDate || getLocalIsoDate();
  const fromIso = getFinancialYearWindowStart(asOfIso);
  const ledgerReport = computePointInTimeLedger(ctx.partyName, asOfIso, fromIso);
  const ledgerHtml = buildTallyLedgerSectionHtml(ledgerReport, { ...DEFAULT_LEDGER_PDF_COLS, bankFooter: false }, { showBankFooter: false });
  return `${ledgerHtml}<div class="html2pdf__page-break" style="height:0;margin:0;padding:0;"></div>${agingHtml}`;
}

window.executeAgingPdfExport = async function(mode = 'share') {
  const ctx = window.activeAgingPdfContext;
  if (!ctx) return;
  const cols = readPdfColsFromModal();
  if (!(cols.date || cols.invoiceNo || cols.amount || cols.aging || cols.dueDate || cols.gross || cols.paid || cols.status)) {
    alert('Select at least one column.');
    return;
  }
  const msg = document.getElementById('pdfColStatusMsg');
  if (msg) { msg.innerText = mode === 'share' ? 'Preparing PDF…' : 'Saving PDF…'; msg.style.display = 'block'; }
  if (cols.ledgerFirst) await ensureLedgerDataLoaded();
  const asOfIso = state.ledgerData?.asOfDate || state.aging?.asOfDate || getLocalIsoDate();
  const html = buildAgingStatementPdfHtml(ctx, cols);
  try {
    await window.renderHtmlToPdfAndDispatch({
      html,
      filename: `${cols.ledgerFirst ? 'Statement' : 'Aging'}_${safeFilePart(ctx.partyName)}_as_of_${asOfIso}.pdf`,
      mode,
      shareTitle: `${cols.ledgerFirst ? 'Ledger & Aging Statement' : 'Aging Statement'} - ${ctx.partyName}`,
      shareText: ctx.shareText || ''
    });
    document.getElementById('agingPdfColumnsModal').style.display = 'none';
  } catch (err) {
    alert('Could not generate PDF: ' + (err?.message || err));
  } finally {
    if (msg) msg.style.display = 'none';
  }
};

// ==========================================================================
// MODAL EVENT WIRING
// ==========================================================================
function setupModalEvents() {
  const bindModalClose = (modalId, closeBtnId) => {
    const m = document.getElementById(modalId);
    document.getElementById(closeBtnId)?.addEventListener('click', () => { if (m) m.style.display = 'none'; });
    m?.addEventListener('click', (e) => { if (e.target === m) m.style.display = 'none'; });
  };

  bindModalClose('customerSettlementModal', 'btnCloseSettlementModal');
  bindModalClose('agingPdfColumnsModal', 'btnClosePdfColumnsModal');
  bindModalClose('ledgerShareModal', 'btnCloseLedgerShareModal');

  document.getElementById('btnResetLedgerColsDefault')?.addEventListener('click', () => {
    try { localStorage.setItem(LEDGER_PDF_COLS_KEY, JSON.stringify(DEFAULT_LEDGER_PDF_COLS)); } catch {}
    applyLedgerColsToModal(DEFAULT_LEDGER_PDF_COLS);
  });
  document.getElementById('btnLedgerSharePdf')?.addEventListener('click', () => window.executeLedgerPdfExport('share'));
  document.getElementById('btnLedgerDownloadPdf')?.addEventListener('click', () => window.executeLedgerPdfExport('download'));
  document.getElementById('btnLedgerWhatsApp')?.addEventListener('click', () => window.shareLedgerWhatsApp());
  document.getElementById('btnLedgerCsv')?.addEventListener('click', () => window.downloadPartyLedgerCsv());
  document.getElementById('btnLedgerPrint')?.addEventListener('click', () => window.executeLedgerPdfExport('print'));

  document.getElementById('chkApply5Cd')?.addEventListener('change', recalculateSettlement);
  document.getElementById('txtOldBalanceMonth')?.addEventListener('input', recalculateSettlement);
  document.getElementById('txtOldBalanceAmt')?.addEventListener('input', recalculateSettlement);
  document.getElementById('txtPartPaymentAmt')?.addEventListener('input', recalculateSettlement);

  document.getElementById('btnToggleAllSettleBills')?.addEventListener('click', () => {
    if (!window.currentSettlement?.bills) return;
    const all = window.currentSettlement.bills.every(b => b.checked);
    window.currentSettlement.bills.forEach(b => b.checked = !all);
    renderSettlementChecklist();
    recalculateSettlement();
  });

  document.getElementById('btnCopyWhatsAppText')?.addEventListener('click', () => {
    const txt = document.getElementById('txtWhatsAppPreview')?.value || '';
    if (!txt) return;
    navigator.clipboard.writeText(txt).then(() => {
      const toast = document.getElementById('copyToast');
      if (toast) { toast.style.display = 'block'; setTimeout(() => toast.style.display = 'none', 2500); }
    }).catch(() => {});
  });

  document.getElementById('btnOpenWhatsAppDirect')?.addEventListener('click', () => {
    const txt = document.getElementById('txtWhatsAppPreview')?.value || '';
    if (txt) window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank');
  });

  document.getElementById('btnShareStatementPdf')?.addEventListener('click', () => window.openAgingPdfFromSettlement());
  document.getElementById('btnDownloadStatementPdf')?.addEventListener('click', () => window.openAgingPdfFromSettlement());
  document.getElementById('btnPrintStatementPdf')?.addEventListener('click', () => window.openAgingPdfFromSettlement());

  document.getElementById('btnResetPdfColsDefault')?.addEventListener('click', () => {
    try { localStorage.setItem(AGING_PDF_COLS_KEY, JSON.stringify(DEFAULT_PDF_COLS)); } catch {}
    applyPdfColsToModal(DEFAULT_PDF_COLS);
  });
  document.getElementById('btnConfirmSharePdf')?.addEventListener('click', () => window.executeAgingPdfExport('share'));
  document.getElementById('btnConfirmDownloadPdf')?.addEventListener('click', () => window.executeAgingPdfExport('download'));
  document.getElementById('btnConfirmPrintPdf')?.addEventListener('click', () => window.executeAgingPdfExport('print'));
}

// ==========================================================================
// APP SECURITY LOCK (PASSWORD "admin123", 4-DIGIT PIN & BIOMETRIC)
// ==========================================================================
let currentEnteredPin = '';

function setupAppSecurityLock() {
  const overlay = document.getElementById('appSecurityLockOverlay');
  if (!overlay) return;

  if (sessionStorage.getItem('skil_unlocked') === 'true') {
    overlay.style.display = 'none';
    return;
  }
  overlay.style.display = 'flex';

  const setupDone = localStorage.getItem('skil_auth_setup_done') === 'true';
  const savedPin = localStorage.getItem('skil_pin');
  const bio = localStorage.getItem('skil_bio') === 'true';

  if (setupDone && (savedPin || bio)) showQuickUnlockView();
  else showPasswordView();

  const pwdInput = document.getElementById('lockPasswordInput');
  const btnToggle = document.getElementById('btnToggleLockPwd');
  const pwdError = document.getElementById('lockPasswordError');

  btnToggle?.addEventListener('click', () => {
    if (!pwdInput) return;
    const isPwd = pwdInput.type === 'password';
    pwdInput.type = isPwd ? 'text' : 'password';
    btnToggle.innerHTML = isPwd ? '<i data-lucide="eye-off"></i>' : '<i data-lucide="eye"></i>';
    if (window.lucide) lucide.createIcons();
  });

  function submitPassword() {
    if (!pwdInput) return;
    if (pwdInput.value.trim() === 'admin123') {
      if (pwdError) pwdError.style.display = 'none';
      pwdInput.value = '';
      if (localStorage.getItem('skil_auth_setup_done') === 'true') unlockApp();
      else showSetupOptionsView();
    } else {
      if (pwdError) { pwdError.innerText = 'Incorrect password.'; pwdError.style.display = 'block'; }
      pwdInput.focus();
    }
  }

  document.getElementById('btnSubmitLockPassword')?.addEventListener('click', submitPassword);
  pwdInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submitPassword(); });

  const setupPin = document.getElementById('setupPinInput');
  document.getElementById('btnSavePin')?.addEventListener('click', () => {
    const pin = (setupPin?.value || '').trim();
    if (!/^\d{4}$/.test(pin)) { alert('Enter a valid 4-digit PIN.'); setupPin?.focus(); return; }
    localStorage.setItem('skil_pin', pin);
    localStorage.setItem('skil_auth_setup_done', 'true');
    unlockApp();
  });

  document.getElementById('btnEnableBiometrics')?.addEventListener('click', async () => {
    const pin = (setupPin?.value || '').trim();
    if (/^\d{4}$/.test(pin)) localStorage.setItem('skil_pin', pin);
    const ok = await registerBiometrics();
    localStorage.setItem('skil_auth_setup_done', 'true');
    if (ok) localStorage.setItem('skil_bio', 'true');
    unlockApp();
  });

  document.getElementById('btnSkipSetup')?.addEventListener('click', () => {
    localStorage.setItem('skil_auth_setup_done', 'true');
    unlockApp();
  });

  document.querySelectorAll('.pin-keypad .keypad-btn[data-key]').forEach(btn => {
    btn.addEventListener('click', () => handlePinDigit(btn.getAttribute('data-key')));
  });
  document.getElementById('btnPinBackspace')?.addEventListener('click', handlePinBackspace);
  document.getElementById('btnTriggerBiometric')?.addEventListener('click', async () => { if (await authenticateBiometrics()) unlockApp(); });
  document.getElementById('btnSwitchToPassword')?.addEventListener('click', showPasswordView);

  window.addEventListener('keydown', (e) => {
    const q = document.getElementById('lockQuickUnlock');
    if (!q || q.style.display === 'none' || overlay.style.display === 'none') return;
    if (e.key >= '0' && e.key <= '9') handlePinDigit(e.key);
    else if (e.key === 'Backspace') handlePinBackspace();
  });

  if (window.lucide) lucide.createIcons();
}

function showPasswordView() {
  document.getElementById('lockPasswordForm').style.display = 'block';
  document.getElementById('lockSetupOptions').style.display = 'none';
  document.getElementById('lockQuickUnlock').style.display = 'none';
  document.getElementById('securityLockSubtitle').innerText = 'Enter Master Password to continue';
  const inp = document.getElementById('lockPasswordInput');
  if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 100); }
}

function showSetupOptionsView() {
  document.getElementById('lockPasswordForm').style.display = 'none';
  document.getElementById('lockSetupOptions').style.display = 'block';
  document.getElementById('lockQuickUnlock').style.display = 'none';
  document.getElementById('securityLockSubtitle').innerText = 'Quick Unlock Setup';
}

function showQuickUnlockView() {
  document.getElementById('lockPasswordForm').style.display = 'none';
  document.getElementById('lockSetupOptions').style.display = 'none';
  document.getElementById('lockQuickUnlock').style.display = 'block';
  document.getElementById('securityLockSubtitle').innerText = 'Enter 4-Digit PIN or Tap Fingerprint';
  currentEnteredPin = '';
  updatePinDots(0);
  if (localStorage.getItem('skil_bio') === 'true') {
    setTimeout(async () => { if (await authenticateBiometrics()) unlockApp(); }, 350);
  }
}

function handlePinDigit(digit) {
  if (currentEnteredPin.length >= 4) return;
  currentEnteredPin += digit;
  updatePinDots(currentEnteredPin.length);
  const err = document.getElementById('lockPinError');
  if (err) err.style.display = 'none';
  if (currentEnteredPin.length === 4) {
    setTimeout(() => {
      const saved = localStorage.getItem('skil_pin') || '1234';
      if (currentEnteredPin === saved) unlockApp();
      else {
        if (err) { err.innerText = 'Incorrect PIN. Try again.'; err.style.display = 'block'; }
        currentEnteredPin = '';
        updatePinDots(0);
      }
    }, 150);
  }
}

function handlePinBackspace() {
  if (currentEnteredPin.length > 0) {
    currentEnteredPin = currentEnteredPin.slice(0, -1);
    updatePinDots(currentEnteredPin.length);
  }
}

function updatePinDots(n) {
  document.querySelectorAll('#pinDisplayDots .pin-dot').forEach((d, i) => d.classList.toggle('filled', i < n));
}

function unlockApp() {
  sessionStorage.setItem('skil_unlocked', 'true');
  const overlay = document.getElementById('appSecurityLockOverlay');
  if (overlay) {
    overlay.style.transition = 'opacity 0.2s ease';
    overlay.style.opacity = '0';
    setTimeout(() => { overlay.style.display = 'none'; overlay.style.opacity = '1'; }, 200);
  }
}

window.lockApp = function() {
  sessionStorage.removeItem('skil_unlocked');
  const overlay = document.getElementById('appSecurityLockOverlay');
  if (!overlay) return;
  overlay.style.display = 'flex';
  overlay.style.opacity = '1';
  const setupDone = localStorage.getItem('skil_auth_setup_done') === 'true';
  if (setupDone && (localStorage.getItem('skil_pin') || localStorage.getItem('skil_bio') === 'true')) showQuickUnlockView();
  else showPasswordView();
};

async function registerBiometrics() {
  if (!window.PublicKeyCredential) return false;
  try {
    if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return false;
    const challenge = new Uint8Array(32); window.crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16); window.crypto.getRandomValues(userId);
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge, rp: { name: 'SKIL Master' },
        user: { id: userId, name: 'admin@skilmaster', displayName: 'SKIL Master Admin' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'preferred' },
        timeout: 60000
      }
    });
    if (cred?.rawId) {
      const arr = new Uint8Array(cred.rawId);
      let bin = '';
      for (let i = 0; i < arr.byteLength; i++) bin += String.fromCharCode(arr[i]);
      localStorage.setItem('skil_bio_cred_id', btoa(bin));
      return true;
    }
  } catch {}
  return false;
}

async function authenticateBiometrics() {
  if (!window.PublicKeyCredential) return false;
  try {
    const challenge = new Uint8Array(32); window.crypto.getRandomValues(challenge);
    const credId = localStorage.getItem('skil_bio_cred_id');
    const allowCredentials = [];
    if (credId) {
      const bin = atob(credId);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      allowCredentials.push({ type: 'public-key', id: bytes });
    }
    const assertion = await navigator.credentials.get({
      publicKey: { challenge, allowCredentials: allowCredentials.length ? allowCredentials : undefined, userVerification: 'preferred', timeout: 60000 }
    });
    return !!assertion;
  } catch { return false; }
}


// ==========================================================================
// V5.2: COMPACT 45-DAY SHEET (OPENING BILLS + FIXED 5-COL + SINGLE-LINE)
// ==========================================================================
function fmt45ShortDm(isoOrCompact) {
  const s = String(isoOrCompact || '').replace(/-/g, '');
  if (s.length !== 8) return isoOrCompact || '—';
  return `${s.slice(6, 8)}/${s.slice(4, 6)}`;
}

function fmt45Ref(vchNo) {
  const s = String(vchNo || '').trim();
  if (!s) return '—';
  return '#' + s.replace(/^SKIL-?/i, '');
}

function fmt45Amt(val) {
  const num = Math.abs(Math.round(Number(val) || 0));
  return num.toLocaleString('en-IN');
}

function format45OpeningHtml(r) {
  const op = Number(r.openingBalance || 0);
  const bills = r.openingBills || [];
  if (Math.abs(op) < 0.5 && bills.length === 0) return '<div class="stmt45-dash">—</div>';
  if (op < -0.5) {
    return `<div class="stmt45-stack"><div class="stmt45-line"><span class="stmt45-line-left"><span class="stmt45-tag tag-cn">ADV</span><span>Pre-45d Cr</span></span><span class="stmt45-amt stmt45-cr">-${fmt45Amt(op)}</span></div></div>`;
  }
  const lines = bills.map(b => `
    <div class="stmt45-line">
      <span class="stmt45-line-left"><span class="stmt45-dt">${fmt45ShortDm(b.date)}</span><strong class="stmt45-ref">${escapeHtml(fmt45Ref(b.voucherNumber))}</strong></span>
      <span class="stmt45-amt">${fmt45Amt(b.remainingAmount)}</span>
    </div>
  `).join('');
  const sumBills = bills.reduce((s, b) => s + Number(b.remainingAmount || 0), 0);
  const adj = op - sumBills;
  const adjLine = (bills.length > 0 && Math.abs(adj) > 1)
    ? `<div class="stmt45-line"><span class="stmt45-line-left"><span class="stmt45-dt">Adj</span><span style="color:#64748B;">Prior</span></span><span class="stmt45-amt">${adj < 0 ? '-' : ''}${fmt45Amt(adj)}</span></div>`
    : '';
  const totalLine = (bills.length > 1 || bills.length === 0)
    ? `<div class="stmt45-total-line"><span>Open (${bills.length})</span><span class="stmt45-amt">${formatINR(op)}</span></div>`
    : '';
  return `<div class="stmt45-stack">${lines}${adjLine}${totalLine}</div>`;
}

function format45BillsHtml(r) {
  const bills = r.bills45d || [];
  if (bills.length === 0) return '<div class="stmt45-dash">—</div>';
  const lines = bills.map(b => {
    const isPay = b.voucherType === 'Payment';
    const refHtml = isPay
      ? `<strong class="stmt45-ref">P-${escapeHtml(b.voucherNumber || '')}</strong><span class="stmt45-tag tag-pay">Pay</span>`
      : `<strong class="stmt45-ref">${escapeHtml(fmt45Ref(b.voucherNumber))}</strong>`;
    return `<div class="stmt45-line"><span class="stmt45-line-left"><span class="stmt45-dt">${fmt45ShortDm(b.date)}</span>${refHtml}</span><span class="stmt45-amt">${fmt45Amt(b.amount)}</span></div>`;
  }).join('');
  const totalLine = bills.length > 1
    ? `<div class="stmt45-total-line"><span>Bills (${bills.length})</span><span class="stmt45-amt">${formatINR(r.billsTotal45d || 0)}</span></div>`
    : '';
  return `<div class="stmt45-stack">${lines}${totalLine}</div>`;
}

function format45PaymentsHtml(r) {
  const pays = r.payments45d || [];
  if (pays.length === 0) return '<div class="stmt45-dash">—</div>';
  const lines = pays.map(c => {
    const isCn = c.voucherType === 'Credit Note';
    const isDn = c.voucherType === 'Debit Note';
    const isPay = c.voucherType === 'Payment';
    const modeLabel = (c.modeHint === 'NEFT/RTGS' ? 'NEFT' : (c.modeHint || '')).replace(/5%\s*CD/i, '');
    const tag = isCn
      ? '<span class="stmt45-tag tag-cn">CN</span>'
      : (isDn ? '<span class="stmt45-tag tag-cn">DN</span>' : (modeLabel ? `<span class="stmt45-tag tag-mode">${escapeHtml(modeLabel)}</span>` : ''));
    const refLabel = (isCn || isDn)
      ? `#${c.voucherNumber || ''}`
      : (c.voucherNumber ? `${isPay ? 'P' : 'R'}-${c.voucherNumber}` : (c.voucherType || ''));
    return `<div class="stmt45-line"><span class="stmt45-line-left"><span class="stmt45-dt">${fmt45ShortDm(c.date)}</span><strong class="stmt45-ref">${escapeHtml(refLabel)}</strong>${tag}</span><span class="stmt45-amt stmt45-cr">${fmt45Amt(c.amount)}</span></div>`;
  }).join('');
  const totalLine = pays.length > 1
    ? `<div class="stmt45-total-line"><span>Cr (${pays.length})</span><span class="stmt45-amt stmt45-cr">${formatINR(r.paymentsTotal45d || 0)}</span></div>`
    : '';
  return `<div class="stmt45-stack">${lines}${totalLine}</div>`;
}

function format45ClosingHtml(r) {
  const close = Number(r.closingBalance || 0);
  if (close < -0.5) {
    return `<div class="stmt45-close-val stmt45-cr">-${formatINR(Math.abs(close))}</div><div class="stmt45-close-sub stmt45-cr">Adv Cr</div>`;
  }
  if (Math.abs(close) < 0.5) {
    return `<div class="stmt45-close-val stmt45-cr">₹0</div><div class="stmt45-close-sub stmt45-cr">Cleared</div>`;
  }
  return `<div class="stmt45-close-val">${formatINR(close)}</div>`;
}

function get45dSheetObj(group) {
  const s = state.statement45d;
  if (!s) return null;
  return group === 'creditor' ? s.creditors : s.debtors;
}

function getFiltered45Rows(group) {
  const sheet = get45dSheetObj(group);
  if (!sheet || !Array.isArray(sheet.rows)) return [];
  const key = group === 'creditor' ? 'creditor' : 'debtor';
  const hideZero = state.s45HideZero?.[key] ?? true;
  const q = (state.s45Search?.[key] || '').trim().toLowerCase();
  return sheet.rows.filter(r => {
    const isZero = Math.abs(Number(r.openingBalance || 0)) < 0.5
      && (r.bills45d || []).length === 0
      && (r.payments45d || []).length === 0
      && Math.abs(Number(r.closingBalance || 0)) < 0.5;
    if (hideZero && isZero) return false;
    if (q) {
      return (r.partyName || '').toLowerCase().includes(q)
        || (r.city || '').toLowerCase().includes(q)
        || (r.state || '').toLowerCase().includes(q);
    }
    return true;
  });
}

window.set45Search = function(group, q) {
  const key = group === 'creditor' ? 'creditor' : 'debtor';
  state.s45Search[key] = q || '';
  render45SheetBody(group);
};

window.toggle45HideZero = function(group, checked) {
  const key = group === 'creditor' ? 'creditor' : 'debtor';
  state.s45HideZero[key] = Boolean(checked);
  render45SheetBody(group);
};

function getStmt45PrintStyles() {
  return `
    @page { size: A4 portrait; margin: 7mm 7mm 8mm 7mm; }
    .print-stmt-sheet { font-family: 'Segoe UI', system-ui, -apple-system, Arial, sans-serif; color: #0F172A; width: 100%; max-width: 196mm; margin: 0 auto; background: #FFFFFF; box-sizing: border-box; }
    .print-stmt-header { text-align: center; margin-bottom: 4px; }
    .print-stmt-title { font-size: 13.5pt; font-weight: 800; color: #0F172A; letter-spacing: -0.2px; }
    .print-stmt-sub { font-size: 8pt; color: #475569; margin-top: 1px; }
    .print-stmt-meta { display: flex; justify-content: space-between; align-items: center; font-size: 8.5pt; font-weight: 700; color: #1E293B; margin: 4px 0 6px; border-bottom: 1.5px solid #1E293B; padding-bottom: 4px; }
    .print-stmt-table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 7.6pt; font-variant-numeric: tabular-nums; }
    .print-stmt-table thead { display: table-header-group; }
    .print-stmt-table tr.stmt45-row-keep { break-inside: avoid; page-break-inside: avoid; }
    .print-stmt-table tr.stmt45-row-flow { break-inside: auto; page-break-inside: auto; }
    .print-stmt-table th { background: #1E293B !important; color: #FFFFFF !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 5px 5px; border: 1px solid #334155; font-size: 7.5pt; font-weight: 800; text-transform: uppercase; text-align: left; letter-spacing: 0.2px; vertical-align: middle; line-height: 1.2; }
    .print-stmt-table th .th-sub { font-size: 6.1pt; font-weight: 600; color: #CBD5E1; text-transform: none; letter-spacing: 0; margin-top: 1px; display: block; }
    .print-stmt-table td { padding: 4.5px 5px; border: 1px solid #CBD5E1; vertical-align: top; word-wrap: break-word; overflow: hidden; }
    .print-stmt-table tbody tr:nth-child(even) td { background: #F8FAFC !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .print-stmt-party { font-weight: 800; font-size: 7.9pt; line-height: 1.22; color: #0F172A; }
    .print-stmt-city { font-size: 6.9pt; color: #64748B; font-weight: 600; margin-top: 1.5px; }
    .print-stmt-close { text-align: right; white-space: nowrap; }
    .stmt45-close-val { font-weight: 800; font-size: 8.2pt; color: #0F172A; white-space: nowrap; }
    .stmt45-close-sub { font-size: 6.5pt; font-weight: 700; margin-top: 1px; }
    .stmt45-cr { color: #059669 !important; }
    .stmt45-stack { display: flex; flex-direction: column; gap: 1.5px; }
    .stmt45-line { display: flex; align-items: center; justify-content: space-between; gap: 4px; font-size: 7.4pt; line-height: 1.26; padding-bottom: 1px; border-bottom: 0.5px solid #F1F5F9; white-space: nowrap; }
    .stmt45-line:last-of-type { border-bottom: none; padding-bottom: 0; }
    .stmt45-line-left { display: inline-flex; align-items: center; gap: 3px; flex-wrap: nowrap; white-space: nowrap; min-width: 0; overflow: hidden; }
    .stmt45-dt { font-size: 7pt; color: #64748B; min-width: 24px; display: inline-block; flex-shrink: 0; }
    .stmt45-ref { font-size: 7.4pt; font-weight: 700; color: #0F172A; }
    .stmt45-amt { font-weight: 600; font-size: 7.5pt; color: #0F172A; white-space: nowrap; flex-shrink: 0; font-variant-numeric: tabular-nums; }
    .stmt45-tag { font-size: 6pt; font-weight: 800; padding: 0.5px 2.5px; border-radius: 3px; line-height: 1.15; flex-shrink: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .tag-cn { background: #DCFCE7 !important; color: #166534 !important; }
    .tag-pay { background: #FEE2E2 !important; color: #991B1B !important; }
    .tag-mode { background: #E2E8F0 !important; color: #334155 !important; }
    .stmt45-total-line { margin-top: 2px; padding-top: 2px; border-top: 1px solid #64748B; display: flex; justify-content: space-between; gap: 4px; font-size: 7.5pt; font-weight: 800; color: #0F172A; white-space: nowrap; }
    .stmt45-dash { text-align: center; color: #94A3B8; font-weight: 600; padding-top: 2px; font-size: 7.5pt; }
    .print-stmt-table tfoot { display: table-row-group; }
    .print-stmt-tfoot td { background: #E2E8F0 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 5.5px 5px; border: 1px solid #334155; font-weight: 800; font-size: 8pt; font-variant-numeric: tabular-nums; }
  `;
}

window.export45DaySheet = async function(group, mode = 'print') {
  const sheet = get45dSheetObj(group);
  if (!sheet || !Array.isArray(sheet.rows)) {
    alert('45-Day statement data is not loaded yet.');
    return;
  }
  const html = build45DayPrintHtml(sheet, group, group === 'creditor');
  const title = group === 'creditor' ? '45_Day_Suppliers_Sheet' : '45_Day_Customers_Sheet';
  const fname = `SKIL_${title}_${sheet.periodEndIso || getLocalIsoDate()}.pdf`;
  try {
    await window.renderHtmlToPdfAndDispatch({
      html,
      filename: fname,
      mode,
      shareTitle: `${group === 'creditor' ? 'Suppliers' : 'Customers'} 45-Day Statement`,
      shareText: `SKIL LIFESTYLE LLP — 45-Day Statement (${sheet.periodLabel})`
    });
  } catch (err) {
    alert('Could not export 45-Day Sheet: ' + (err?.message || err));
  }
};

function build45DayPrintHtml(sheet, group, isCreditor) {
  const rows = getFiltered45Rows(group);
  const totOpen = rows.reduce((s, r) => s + Number(r.openingBalance || 0), 0);
  const totBills = rows.reduce((s, r) => s + Number(r.billsTotal45d || 0), 0);
  const totPay = rows.reduce((s, r) => s + Number(r.paymentsTotal45d || 0), 0);
  const totClose = rows.reduce((s, r) => s + Number(r.closingBalance || 0), 0);
  const nowStr = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  const groupLabel = isCreditor ? 'SUPPLIERS (CREDITORS)' : 'CUSTOMERS (DEBTORS)';

  return `
    <style>${getStmt45PrintStyles()}</style>
    <div class="print-stmt-sheet">
      <div class="print-stmt-header">
        <div class="print-stmt-title">SKIL LIFESTYLE LLP, Rayagada</div>
        <div class="print-stmt-sub">GSTIN: 37AFZFS2777J1ZV &bull; 45-Day Detailed Party Statement &bull; Updated: ${escapeHtml(nowStr)}</div>
      </div>
      <div class="print-stmt-meta">
        <span>Group: ${groupLabel} (${rows.length} Accounts)</span>
        <span>Period: ${escapeHtml(sheet.periodLabel || '')}</span>
      </div>
      <table class="print-stmt-table">
        <colgroup>
          <col style="width:17%;">
          <col style="width:23%;">
          <col style="width:22%;">
          <col style="width:25%;">
          <col style="width:13%;">
        </colgroup>
        <thead>
          <tr>
            <th>Party</th>
            <th>Opening Balance<span class="th-sub">&gt;45d Pending (₹)</span></th>
            <th>Bills (45d)<span class="th-sub">${isCreditor ? 'Purchases (₹)' : 'Sales (₹)'}</span></th>
            <th>Payments<span class="th-sub">${isCreditor ? 'DN &amp; Payments (₹)' : 'CN &amp; Receipts (₹)'}</span></th>
            <th style="text-align:right;">Closing<span class="th-sub">(₹)</span></th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const lineCount = (r.openingBills || []).length + (r.bills45d || []).length + (r.payments45d || []).length;
            const rowCls = lineCount >= 24 ? 'stmt45-row-flow' : 'stmt45-row-keep';
            return `
              <tr class="${rowCls}">
                <td>
                  <div class="print-stmt-party">${escapeHtml(r.partyName)}</div>
                  <div class="print-stmt-city">${escapeHtml(r.city || r.state || '')}</div>
                </td>
                <td>${format45OpeningHtml(r)}</td>
                <td>${format45BillsHtml(r)}</td>
                <td>${format45PaymentsHtml(r)}</td>
                <td class="print-stmt-close">${format45ClosingHtml(r)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr class="print-stmt-tfoot">
            <td>TOTAL (${rows.length})</td>
            <td style="text-align:right;">${totOpen < 0 ? '-' : ''}${formatINR(Math.abs(totOpen))}</td>
            <td style="text-align:right;">${formatINR(totBills)}</td>
            <td style="text-align:right;color:#059669;">${formatINR(totPay)}</td>
            <td style="text-align:right;">${totClose < 0 ? '-' : ''}${formatINR(Math.abs(totClose))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
}

function render45SheetBody(group) {
  const key = group === 'creditor' ? 'creditor' : 'debtor';
  const isCreditor = group === 'creditor';
  const rows = getFiltered45Rows(group);
  const totOpen = rows.reduce((s, r) => s + Number(r.openingBalance || 0), 0);
  const totBills = rows.reduce((s, r) => s + Number(r.billsTotal45d || 0), 0);
  const totPay = rows.reduce((s, r) => s + Number(r.paymentsTotal45d || 0), 0);
  const totClose = rows.reduce((s, r) => s + Number(r.closingBalance || 0), 0);

  const countEl = document.getElementById(`s45Count-${key}`);
  if (countEl) countEl.innerText = `${rows.length} active ${isCreditor ? 'suppliers' : 'customers'}`;
  const setVal = (id, txt) => { const e = document.getElementById(id); if (e) e.innerText = txt; };
  setVal(`s45KpiOpen-${key}`, `${totOpen < 0 ? '-' : ''}${formatINR(Math.abs(totOpen))}`);
  setVal(`s45KpiBills-${key}`, formatINR(totBills));
  setVal(`s45KpiPay-${key}`, formatINR(totPay));
  setVal(`s45KpiClose-${key}`, `${totClose < 0 ? '-' : ''}${formatINR(Math.abs(totClose))}`);

  const tbody = document.getElementById(`s45Tbody-${key}`);
  if (tbody) {
    tbody.innerHTML = rows.length === 0
      ? '<tr><td colspan="5" style="text-align:center;color:#94A3B8;padding:24px;">No matching accounts.</td></tr>'
      : rows.map(r => `
        <tr>
          <td>
            <button type="button" class="sheet45-party-link" onclick="openPartyLedgerInBook('${escapeJsStr(r.partyName)}')" title="Open Ledger">
              <span class="sheet45-party-name">${escapeHtml(r.partyName)}</span>
              <span class="sheet45-party-city">${escapeHtml(r.city || r.state || '')}</span>
            </button>
          </td>
          <td>${format45OpeningHtml(r)}</td>
          <td>${format45BillsHtml(r)}</td>
          <td>${format45PaymentsHtml(r)}</td>
          <td class="num sheet45-close-cell">${format45ClosingHtml(r)}</td>
        </tr>
      `).join('');
  }

  const tfoot = document.getElementById(`s45Tfoot-${key}`);
  if (tfoot) {
    tfoot.innerHTML = `
      <tr class="sheet45-total-row">
        <td>TOTAL (${rows.length})</td>
        <td class="num">${totOpen < 0 ? '-' : ''}${formatINR(Math.abs(totOpen))}</td>
        <td class="num">${formatINR(totBills)}</td>
        <td class="num text-emerald">${formatINR(totPay)}</td>
        <td class="num">${totClose < 0 ? '-' : ''}${formatINR(Math.abs(totClose))}</td>
      </tr>
    `;
  }

  const cards = document.getElementById(`s45Cards-${key}`);
  if (cards) {
    cards.innerHTML = rows.length === 0
      ? '<div class="card" style="text-align:center;color:#94A3B8;padding:20px;">No matching accounts.</div>'
      : rows.map(r => `
        <article class="entity-card sheet45-mob-card">
          <div class="entity-card-head" onclick="openPartyLedgerInBook('${escapeJsStr(r.partyName)}')">
            <div style="min-width:0;">
              <div class="entity-name">${escapeHtml(r.partyName)}</div>
              <div class="entity-meta">${escapeHtml(r.city || r.state || '')}</div>
            </div>
            <div class="entity-amt-box">
              ${format45ClosingHtml(r)}
              <div class="entity-meta">Closing</div>
            </div>
          </div>
          <div class="stmt45-mob-sec">
            <div class="stmt45-mob-sec-title">Opening Balance (&gt;45d Pending)</div>
            ${format45OpeningHtml(r)}
          </div>
          <div class="stmt45-mob-sec">
            <div class="stmt45-mob-sec-title">Bills (45d) &bull; ${isCreditor ? 'Purchases' : 'Sales'}</div>
            ${format45BillsHtml(r)}
          </div>
          <div class="stmt45-mob-sec">
            <div class="stmt45-mob-sec-title">Payments &bull; ${isCreditor ? 'DN &amp; Payments' : 'CN &amp; Receipts'}</div>
            ${format45PaymentsHtml(r)}
          </div>
        </article>
      `).join('');
  }
}

async function render45DaySheet(group, containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!state.statement45d) {
    state.statement45d = await smartFetch('/api/data/statement-45d', 'statement-45d.json');
  }
  const sheet = get45dSheetObj(group);
  if (!sheet || !Array.isArray(sheet.rows)) {
    el.innerHTML = '<div class="card" style="text-align:center;color:#94A3B8;padding:28px;">45-Day Statement data not available. Tap Sync to refresh.</div>';
    return;
  }
  const key = group === 'creditor' ? 'creditor' : 'debtor';
  const isCreditor = group === 'creditor';
  const hideZero = state.s45HideZero?.[key] ?? true;
  const searchVal = state.s45Search?.[key] || '';

  el.innerHTML = `
    <div class="card">
      <div class="sheet45-head">
        <div>
          <h2 class="card-title">45-Day ${isCreditor ? 'Suppliers' : 'Customers'} Statement</h2>
          <div class="card-sub">Period: <strong>${escapeHtml(sheet.periodLabel || '')}</strong> &bull; <span id="s45Count-${key}">0 active</span></div>
        </div>
        <div class="ledger-quick-actions">
          <button type="button" class="btn-outline-sm" onclick="export45DaySheet('${group}', 'print')"><i data-lucide="printer"></i><span>Print A4</span></button>
          <button type="button" class="btn-dark-sm" onclick="export45DaySheet('${group}', 'download')"><i data-lucide="download"></i><span>Download PDF</span></button>
          <button type="button" class="btn-share-primary" onclick="export45DaySheet('${group}', 'share')"><i data-lucide="share-2"></i><span>Share PDF</span></button>
        </div>
      </div>
    </div>

    <div class="kpi-grid-4">
      <div class="mini-kpi">
        <span class="mini-kpi-lbl">Opening (${escapeHtml(fmt45ShortDm(sheet.periodStartIso))})</span>
        <strong class="mini-kpi-val" id="s45KpiOpen-${key}">₹0</strong>
      </div>
      <div class="mini-kpi">
        <span class="mini-kpi-lbl">${isCreditor ? 'Purchases' : 'Sales'} (45d)</span>
        <strong class="mini-kpi-val" id="s45KpiBills-${key}">₹0</strong>
      </div>
      <div class="mini-kpi">
        <span class="mini-kpi-lbl">Payments (${isCreditor ? 'DN &amp; Pay' : 'CN &amp; Rcpt'})</span>
        <strong class="mini-kpi-val text-emerald" id="s45KpiPay-${key}">₹0</strong>
      </div>
      <div class="mini-kpi mini-kpi-dark">
        <span class="mini-kpi-lbl">Closing Balance</span>
        <strong class="mini-kpi-val ${isCreditor ? 'text-coral' : 'text-sky'}" id="s45KpiClose-${key}">₹0</strong>
      </div>
    </div>

    <div class="card toolbar-card">
      <div class="toolbar-row">
        <div class="input-icon-wrap flex-1">
          <i data-lucide="search"></i>
          <input type="search" value="${escapeHtml(searchVal)}" placeholder="Search party or city..." oninput="set45Search('${group}', this.value)">
        </div>
        <label class="sheet45-toggle">
          <input type="checkbox" ${hideZero ? 'checked' : ''} onchange="toggle45HideZero('${group}', this.checked)">
          <span>Hide Zero</span>
        </label>
      </div>
    </div>

    <div class="card table-card desktop-only">
      <div class="table-responsive">
        <table class="data-table sheet45-table">
          <colgroup>
            <col style="width:17%;">
            <col style="width:23%;">
            <col style="width:22%;">
            <col style="width:25%;">
            <col style="width:13%;">
          </colgroup>
          <thead>
            <tr>
              <th>Party</th>
              <th>Opening Balance<span class="th-sub">&gt;45d Pending (₹)</span></th>
              <th>Bills (45d)<span class="th-sub">${isCreditor ? 'Purchases (₹)' : 'Sales (₹)'}</span></th>
              <th>Payments<span class="th-sub">${isCreditor ? 'DN &amp; Payments (₹)' : 'CN &amp; Receipts (₹)'}</span></th>
              <th class="num">Closing<span class="th-sub">(₹)</span></th>
            </tr>
          </thead>
          <tbody id="s45Tbody-${key}"></tbody>
          <tfoot id="s45Tfoot-${key}"></tfoot>
        </table>
      </div>
    </div>

    <div class="cards-stack mobile-only" id="s45Cards-${key}"></div>
  `;
  render45SheetBody(group);
  if (window.lucide) lucide.createIcons();
}

// ==========================================================================
// V5.1: ALMANAC HUB (5 FOCUSED SECTIONS) + DEDICATED COMPLIANCES TAB
// ==========================================================================
function reconstructAllVouchers() {
  const parties = state.ledgerData?.parties || [];
  // Prefer debtor/creditor rows first, then Bank, then others so primary party is preserved
  const rank = (p) => p.category === 'debtor' ? 1 : (p.category === 'creditor' ? 2 : (/bank/i.test(p.partyName) ? 3 : 4));
  const sorted = [...parties].sort((a, b) => rank(a) - rank(b));
  const map = new Map();
  for (const p of sorted) {
    for (const t of (p.transactions || [])) {
      const k = `${t.voucherType}|${t.voucherNumber}|${t.date}`;
      if (map.has(k)) continue;
      map.set(k, {
        date: t.date,
        formattedDate: t.formattedDate || fmtDmyDash(t.date),
        voucherType: t.voucherType,
        voucherNumber: t.voucherNumber,
        partyName: p.partyName,
        partyCategory: p.category,
        reference: t.reference || '',
        narration: cleanTallyNarration(t.narration || ''),
        counterLedgers: t.counterLedgers || [],
        debit: Number(t.debit || 0),
        credit: Number(t.credit || 0),
        amount: Math.max(Number(t.debit || 0), Number(t.credit || 0)),
        cartons: t.cartons,
        pairs: t.pairs
      });
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    (b.date || '').localeCompare(a.date || '') ||
    String(b.voucherNumber || '').localeCompare(String(a.voucherNumber || ''), undefined, { numeric: true })
  );
}

window.copyTextChip = function(txt, el) {
  if (!txt) return;
  navigator.clipboard?.writeText(txt).then(() => {
    if (el) {
      const prev = el.innerHTML;
      el.innerHTML = 'Copied ✓';
      setTimeout(() => { el.innerHTML = prev; if (window.lucide) lucide.createIcons(); }, 1200);
    }
  }).catch(() => {});
};

async function renderAlmanacView() {
  await ensureLedgerDataLoaded();
  const root = document.getElementById('almanacContent');
  if (!root) return;
  if (!['directory', 'journal', 'credit-notes', 'debit-notes', 'agreements'].includes(state.almanacSubTab)) {
    state.almanacSubTab = 'directory';
  }
  document.querySelectorAll('[data-alm-sub]').forEach(b => b.classList.toggle('active', b.getAttribute('data-alm-sub') === state.almanacSubTab));

  if (state.almanacSubTab === 'directory') renderAlmanacDirectory(root);
  else if (state.almanacSubTab === 'journal') await renderAlmanacJournal(root);
  else if (state.almanacSubTab === 'credit-notes') renderAlmanacCreditNotes(root);
  else if (state.almanacSubTab === 'debit-notes') renderAlmanacDebitNotes(root);
  else if (state.almanacSubTab === 'agreements') renderAlmanacAgreements(root);
  if (window.lucide) lucide.createIcons();
}

// 1. PARTIES & SUPPLIERS DIRECTORY
window.setDirFilter = function(f) { state.dirFilter = f; renderAlmanacView(); };
window.setDirSearch = function(q) { state.dirSearch = q; renderAlmanacDirectory(document.getElementById('almanacContent')); if (window.lucide) lucide.createIcons(); };

function renderAlmanacDirectory(root) {
  if (!root) return;
  const ledgerMap = new Map((state.ledgers || []).map(l => [(l.name || '').trim().toLowerCase(), l]));
  const parties = (state.ledgerData?.parties || [])
    .filter(p => p.category === 'debtor' || p.category === 'creditor')
    .map(p => {
      const meta = ledgerMap.get((p.partyName || '').trim().toLowerCase()) || {};
      return {
        ...p,
        address: p.address || meta.address || '',
        pincode: meta.pincode || '',
        mobile: p.mobile || meta.mobile || meta.phone || '',
        email: meta.email || '',
        gstin: p.gstin || meta.gstin || ''
      };
    });

  const q = (state.dirSearch || '').toLowerCase().trim();
  const list = parties.filter(p => {
    if (state.dirFilter !== 'all' && p.category !== state.dirFilter) return false;
    if (!q) return true;
    return (p.partyName || '').toLowerCase().includes(q) ||
      (p.gstin || '').toLowerCase().includes(q) ||
      (p.city || '').toLowerCase().includes(q) ||
      (p.state || '').toLowerCase().includes(q) ||
      (p.mobile || '').toLowerCase().includes(q);
  }).sort((a, b) => (a.category === b.category ? (a.partyName || '').localeCompare(b.partyName || '') : (a.category === 'creditor' ? -1 : 1)));

  const debCnt = parties.filter(p => p.category === 'debtor').length;
  const credCnt = parties.filter(p => p.category === 'creditor').length;

  root.innerHTML = `
    <div class="card toolbar-card">
      <div class="toolbar-row">
        <div class="segmented-pills wrap-pills">
          <button type="button" class="segment-btn ${state.dirFilter === 'all' ? 'active' : ''}" onclick="setDirFilter('all')">All (${parties.length})</button>
          <button type="button" class="segment-btn ${state.dirFilter === 'creditor' ? 'active' : ''}" onclick="setDirFilter('creditor')">Suppliers (${credCnt})</button>
          <button type="button" class="segment-btn ${state.dirFilter === 'debtor' ? 'active' : ''}" onclick="setDirFilter('debtor')">Customers (${debCnt})</button>
        </div>
        <div class="input-icon-wrap flex-1">
          <i data-lucide="search"></i>
          <input type="search" value="${escapeHtml(state.dirSearch)}" placeholder="Search name, GSTIN, city, phone..." oninput="setDirSearch(this.value)">
        </div>
      </div>
    </div>

    <div class="almanac-grid-2">
      ${list.map(p => {
        const isSupp = p.category === 'creditor';
        const phoneClean = String(p.mobile || '').replace(/\D/g, '').slice(-10);
        const balStr = p.closingBalance > 0.5 ? `${formatINR(p.closingBalance)} ${p.balanceType}` : '₹0 Settled';
        return `
          <article class="dir-card">
            <div class="dir-card-head">
              <div style="min-width:0;">
                <div class="dir-meta-row" style="margin-bottom:4px;">
                  <span class="badge-pill ${isSupp ? 'badge-neutral' : 'badge-sky'}">${isSupp ? 'SUPPLIER' : 'CUSTOMER'}</span>
                  ${p.partyName.toLowerCase().includes('ajanta') ? '<span class="badge-pill badge-emerald">Code 93081</span>' : ''}
                </div>
                <div class="dir-name">${escapeHtml(p.partyName)}</div>
              </div>
              <div class="entity-amt-box">
                <div style="font-size:14px;font-weight:800;color:${p.closingBalance > 0.5 ? (isSupp ? '#DC2626' : '#0F172A') : '#059669'};">${balStr}</div>
                <div class="entity-meta">${isSupp ? (p.billCount || 0) + ' purchases' : (p.activeBillCount || 0) + ' sales'}</div>
              </div>
            </div>
            <div class="dir-meta-row">
              ${p.gstin ? `<button type="button" class="gst-chip" title="Copy GSTIN" onclick="copyTextChip('${escapeJsStr(p.gstin)}', this)">${escapeHtml(p.gstin)} <i data-lucide="copy"></i></button>` : '<span class="entity-meta">GSTIN: —</span>'}
              ${p.state ? `<span class="entity-meta">&bull; ${escapeHtml([p.city, p.state, p.pincode].filter(Boolean).join(', '))}</span>` : ''}
            </div>
            ${p.address ? `<div class="dir-addr">${escapeHtml(p.address)}</div>` : ''}
            <div class="dir-actions">
              <button type="button" class="btn-act btn-act-dark" onclick="openPartyLedgerInBook('${escapeJsStr(p.partyName)}')"><i data-lucide="book-open"></i>Ledger</button>
              ${phoneClean.length === 10 ? `<a href="tel:+91${phoneClean}" class="btn-act btn-act-sky" style="text-decoration:none;"><i data-lucide="phone"></i>${phoneClean}</a>` : ''}
              ${phoneClean.length === 10 ? `<a href="https://wa.me/91${phoneClean}" target="_blank" rel="noopener" class="btn-act btn-act-green" style="text-decoration:none;"><i data-lucide="message-circle"></i>WhatsApp</a>` : ''}
              ${isSupp ? `<button type="button" class="btn-act btn-act-ghost" style="width:auto;padding:0 10px;" onclick="setAlmanacSubTab('agreements')"><i data-lucide="handshake"></i>Terms</button>` : (p.closingBalance > 0.5 && p.balanceType === 'Dr' ? `<button type="button" class="btn-act btn-act-green" onclick="openCustomerSettlementModal('${escapeJsStr(p.partyName)}')"><i data-lucide="send"></i>Settle</button>` : '')}
            </div>
          </article>
        `;
      }).join('') || '<div class="card" style="grid-column:1/-1;text-align:center;color:#94A3B8;padding:24px;">No matching parties.</div>'}
    </div>
  `;
}

// 2. JOURNAL & DIARY
window.setJournalMode = function(m) { state.journalMode = m; renderAlmanacView(); };
window.setJournalType = function(t) { state.journalType = t; renderAlmanacView(); };
window.setJournalMonth = function(ym) { state.journalMonth = ym; renderAlmanacView(); };
window.setJournalSearch = function(q) { state.journalSearch = q; renderAlmanacJournalBody(); };

function formatDiaryText(raw) {
  const lines = String(raw || '').split(/\r?\n/).filter(l => l.trim());
  const out = [];
  let inUl = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      out.push(`<div style="font-weight:800;color:#0F172A;margin-bottom:3px;">${escapeHtml(trimmed.replace(/^#+\s*/, ''))}</div>`);
    } else if (trimmed.startsWith('- ')) {
      if (!inUl) { out.push('<ul>'); inUl = true; }
      out.push(`<li>${escapeHtml(trimmed.slice(2))}</li>`);
    } else {
      if (inUl) { out.push('</ul>'); inUl = false; }
      out.push(`<p style="margin:3px 0;">${escapeHtml(trimmed)}</p>`);
    }
  }
  if (inUl) out.push('</ul>');
  return out.join('');
}

async function renderAlmanacJournal(root) {
  if (!state.daybookNotes.length) {
    const dn = await smartFetch('/api/data/daybook-notes', 'daybook-notes.json');
    if (Array.isArray(dn)) state.daybookNotes = dn;
  }
  const allVchs = reconstructAllVouchers();
  const months = [...new Set(allVchs.map(v => (v.date || '').slice(0, 7)).filter(Boolean))].sort().reverse();

  root.innerHTML = `
    <div class="card toolbar-card">
      <div class="toolbar-row">
        <div class="segmented-pills">
          <button type="button" class="segment-btn ${state.journalMode === 'vouchers' ? 'active' : ''}" onclick="setJournalMode('vouchers')">Daybook / Vouchers (${allVchs.length})</button>
          <button type="button" class="segment-btn ${state.journalMode === 'diary' ? 'active' : ''}" onclick="setJournalMode('diary')">Business Diary (${state.daybookNotes.length})</button>
        </div>
      </div>
      ${state.journalMode === 'vouchers' ? `
        <div class="toolbar-row">
          <div class="segmented-pills wrap-pills">
            ${['all', 'Sales', 'Purchase', 'Receipt', 'Payment', 'Credit Note', 'Debit Note'].map(tp =>
              `<button type="button" class="segment-btn ${state.journalType === tp ? 'active' : ''}" onclick="setJournalType('${tp}')">${tp === 'all' ? 'All' : tp}</button>`
            ).join('')}
          </div>
        </div>
        <div class="toolbar-row">
          <div class="input-icon-wrap flex-1">
            <i data-lucide="search"></i>
            <input type="search" value="${escapeHtml(state.journalSearch)}" placeholder="Search party, vch #, ref, narration..." oninput="setJournalSearch(this.value)">
          </div>
          <select class="select-pill" onchange="setJournalMonth(this.value)">
            <option value="all" ${state.journalMonth === 'all' ? 'selected' : ''}>All Months</option>
            ${months.map(m => `<option value="${m}" ${state.journalMonth === m ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
      ` : ''}
    </div>
    <div id="journalDynamicBody" class="subtab-panel"></div>
  `;
  renderAlmanacJournalBody();
}

function renderAlmanacJournalBody() {
  const host = document.getElementById('journalDynamicBody');
  if (!host) return;
  if (state.journalMode === 'diary') {
    host.innerHTML = (state.daybookNotes || []).map(n => `
      <div class="diary-card">
        <div class="diary-date">${escapeHtml(fmtDmyDash(n.date))}</div>
        <div class="diary-body">${formatDiaryText(n.remarks)}</div>
      </div>
    `).join('') || '<div class="card" style="text-align:center;color:#94A3B8;padding:24px;">No diary notes recorded yet.</div>';
    return;
  }

  const allVchs = reconstructAllVouchers();
  const q = (state.journalSearch || '').toLowerCase().trim();
  const filtered = allVchs.filter(v => {
    if (state.journalType !== 'all' && v.voucherType !== state.journalType) return false;
    if (state.journalMonth !== 'all' && !(v.date || '').startsWith(state.journalMonth)) return false;
    if (!q) return true;
    return (v.partyName || '').toLowerCase().includes(q) ||
      (v.voucherNumber || '').toLowerCase().includes(q) ||
      (v.reference || '').toLowerCase().includes(q) ||
      (v.narration || '').toLowerCase().includes(q) ||
      (v.counterLedgers || []).join(' ').toLowerCase().includes(q);
  });

  const typeBadge = (t) => {
    if (t === 'Sales') return 'badge-sky';
    if (t === 'Purchase') return 'badge-neutral';
    if (t === 'Receipt') return 'badge-emerald';
    if (t === 'Payment') return 'badge-amber';
    if (t === 'Credit Note') return 'badge-rose';
    return 'badge-orange';
  };

  host.innerHTML = `
    <div class="card table-card desktop-only">
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr><th>Date</th><th>Type</th><th>Vch #</th><th>Party</th><th>Ref / Counter / Narration</th><th class="num">Amount</th></tr>
          </thead>
          <tbody>
            ${filtered.slice(0, 200).map(v => `
              <tr style="cursor:pointer;" onclick="openPartyLedgerInBook('${escapeJsStr(v.partyName)}')">
                <td style="white-space:nowrap;">${escapeHtml(v.formattedDate)}</td>
                <td><span class="badge-pill ${typeBadge(v.voucherType)}">${escapeHtml(v.voucherType)}</span></td>
                <td style="font-weight:700;white-space:nowrap;">#${escapeHtml(v.voucherNumber || '—')}</td>
                <td style="font-weight:700;">${escapeHtml(v.partyName)}</td>
                <td style="font-size:12px;color:#475569;max-width:340px;">${escapeHtml([v.reference ? 'Ref: ' + v.reference : '', (v.counterLedgers || []).slice(0, 2).join(', '), v.narration].filter(Boolean).join(' • ') || '—')}</td>
                <td class="num" style="font-weight:800;">${formatINR(v.amount, v.amount % 1 !== 0)}</td>
              </tr>
            `).join('') || '<tr><td colspan="6" style="text-align:center;color:#94A3B8;padding:24px;">No vouchers match filters.</td></tr>'}
          </tbody>
        </table>
      </div>
      ${filtered.length > 200 ? `<div style="padding:10px 14px;font-size:11.5px;color:#64748B;text-align:center;">Showing latest 200 of ${filtered.length} vouchers — refine search or month filter to view older entries.</div>` : ''}
    </div>

    <div class="cards-stack mobile-only">
      ${filtered.slice(0, 120).map(v => `
        <article class="entity-card" onclick="openPartyLedgerInBook('${escapeJsStr(v.partyName)}')">
          <div class="entity-card-head">
            <div style="min-width:0;">
              <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                <span class="badge-pill ${typeBadge(v.voucherType)}">${escapeHtml(v.voucherType)}</span>
                <strong style="font-size:13px;">#${escapeHtml(v.voucherNumber || '—')}</strong>
              </div>
              <div class="entity-name" style="margin-top:4px;font-size:13.5px;">${escapeHtml(v.partyName)}</div>
            </div>
            <div class="entity-amt-box">
              <div class="entity-amt" style="font-size:15px;">${formatINR(v.amount)}</div>
              <div class="entity-meta">${escapeHtml(v.formattedDate)}</div>
            </div>
          </div>
          ${v.reference || v.narration ? `<div style="font-size:11.5px;color:#475569;">${escapeHtml([v.reference ? 'Ref: ' + v.reference : '', v.narration].filter(Boolean).join(' • '))}</div>` : ''}
        </article>
      `).join('') || '<div class="card" style="text-align:center;color:#94A3B8;padding:24px;">No vouchers match filters.</div>'}
    </div>
  `;
}

// 3. CREDIT NOTES REGISTER
window.setCnSearch = function(q) { state.cnSearch = q; renderAlmanacCreditNotes(document.getElementById('almanacContent')); if (window.lucide) lucide.createIcons(); };

function renderAlmanacCreditNotes(root) {
  const cns = reconstructAllVouchers().filter(v => v.voucherType === 'Credit Note');
  const q = (state.cnSearch || '').toLowerCase().trim();
  const filtered = cns.filter(v => !q || (v.partyName + ' ' + v.voucherNumber + ' ' + v.narration + ' ' + v.reference).toLowerCase().includes(q));
  const totAmt = cns.reduce((s, v) => s + v.amount, 0);
  const cancelCns = cns.filter(v => /cancelled/i.test(v.narration));
  const cdCns = cns.filter(v => !/cancelled/i.test(v.narration));
  const cdTotal = cdCns.reduce((s, v) => s + v.amount, 0);

  root.innerHTML = `
    <div class="kpi-grid-4">
      <div class="mini-kpi"><span class="mini-kpi-lbl">Total Credit Notes</span><strong class="mini-kpi-val">${cns.length}</strong></div>
      <div class="mini-kpi"><span class="mini-kpi-lbl">CD Credit Notes</span><strong class="mini-kpi-val text-emerald">${formatINR(cdTotal)}</strong><span class="mini-kpi-sub">${cdCns.length} CD notes</span></div>
      <div class="mini-kpi"><span class="mini-kpi-lbl">Cancelled Bill CNs</span><strong class="mini-kpi-val text-amber">${formatINR(cancelCns.reduce((s, v) => s + v.amount, 0))}</strong><span class="mini-kpi-sub">${cancelCns.length} cancellations</span></div>
      <div class="mini-kpi mini-kpi-dark"><span class="mini-kpi-lbl">Total CN Value</span><strong class="mini-kpi-val">${formatINR(totAmt)}</strong></div>
    </div>

    <div class="card toolbar-card">
      <div class="input-icon-wrap">
        <i data-lucide="search"></i>
        <input type="search" value="${escapeHtml(state.cnSearch)}" placeholder="Search customer, CN #, invoice ref, narration..." oninput="setCnSearch(this.value)">
      </div>
    </div>

    <div class="card table-card desktop-only">
      <div class="table-responsive">
        <table class="data-table">
          <thead><tr><th>Date</th><th>CN #</th><th>Customer</th><th>Particulars / Covered Bills</th><th class="num">Amount</th><th class="ctr">Ledger</th></tr></thead>
          <tbody>
            ${filtered.map(v => `
              <tr>
                <td style="white-space:nowrap;">${escapeHtml(v.formattedDate)}</td>
                <td style="font-weight:800;color:#E11D48;white-space:nowrap;">CN #${escapeHtml(v.voucherNumber)}</td>
                <td style="font-weight:700;">${escapeHtml(v.partyName)}</td>
                <td style="font-size:12px;color:#475569;">${escapeHtml(v.narration || v.reference || (v.counterLedgers || []).join(', ') || '—')}</td>
                <td class="num" style="font-weight:800;">${formatINR(v.amount)}</td>
                <td class="ctr"><button type="button" class="btn-act btn-act-dark" onclick="openPartyLedgerInBook('${escapeJsStr(v.partyName)}')">Open</button></td>
              </tr>
            `).join('') || '<tr><td colspan="6" style="text-align:center;color:#94A3B8;padding:24px;">No credit notes found.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="cards-stack mobile-only">
      ${filtered.map(v => `
        <article class="entity-card">
          <div class="entity-card-head">
            <div style="min-width:0;">
              <span class="badge-pill badge-rose">CN #${escapeHtml(v.voucherNumber)}</span>
              <div class="entity-name" style="margin-top:4px;">${escapeHtml(v.partyName)}</div>
            </div>
            <div class="entity-amt-box">
              <div class="entity-amt">${formatINR(v.amount)}</div>
              <div class="entity-meta">${escapeHtml(v.formattedDate)}</div>
            </div>
          </div>
          ${v.narration ? `<div style="font-size:12px;color:#475569;line-height:1.45;">${escapeHtml(v.narration)}</div>` : ''}
          <div class="card-actions-row">
            <button type="button" class="btn-act btn-act-dark" onclick="openPartyLedgerInBook('${escapeJsStr(v.partyName)}')"><i data-lucide="book-open"></i>Customer Ledger</button>
          </div>
        </article>
      `).join('')}
    </div>
  `;
}

// 4. DEBIT NOTES REGISTER
window.setDnSearch = function(q) { state.dnSearch = q; renderAlmanacDebitNotes(document.getElementById('almanacContent')); if (window.lucide) lucide.createIcons(); };

function classifyDebitNote(nar) {
  const s = (nar || '').toLowerCase();
  if (/rate diff/.test(s)) return { label: 'Rate Diff', cls: 'badge-amber' };
  if (/3\.78|retail/.test(s)) return { label: 'Retail 3.78%', cls: 'badge-sky' };
  if (/cash discount|3%/.test(s)) return { label: '3% CD', cls: 'badge-emerald' };
  if (/slab|scratch|scheme|160007955/.test(s)) return { label: 'Slab / Scheme', cls: 'badge-orange' };
  return { label: 'Rebate', cls: 'badge-neutral' };
}

function renderAlmanacDebitNotes(root) {
  const dns = reconstructAllVouchers().filter(v => v.voucherType === 'Debit Note');
  const q = (state.dnSearch || '').toLowerCase().trim();
  const filtered = dns.filter(v => !q || (v.partyName + ' ' + v.voucherNumber + ' ' + v.narration + ' ' + v.reference).toLowerCase().includes(q));
  const totAmt = dns.reduce((s, v) => s + v.amount, 0);
  const cdSum = dns.filter(d => classifyDebitNote(d.narration).label === '3% CD').reduce((s, d) => s + d.amount, 0);
  const retSum = dns.filter(d => classifyDebitNote(d.narration).label === 'Retail 3.78%').reduce((s, d) => s + d.amount, 0);
  const slabSum = dns.filter(d => classifyDebitNote(d.narration).label === 'Slab / Scheme').reduce((s, d) => s + d.amount, 0);

  root.innerHTML = `
    <div class="kpi-grid-4">
      <div class="mini-kpi"><span class="mini-kpi-lbl">Total Debit Notes (${dns.length})</span><strong class="mini-kpi-val">${formatINR(totAmt)}</strong></div>
      <div class="mini-kpi"><span class="mini-kpi-lbl">3% Cash Discount</span><strong class="mini-kpi-val text-emerald">${formatINR(cdSum)}</strong></div>
      <div class="mini-kpi"><span class="mini-kpi-lbl">Retail Scheme 3.78%</span><strong class="mini-kpi-val text-sky">${formatINR(retSum)}</strong></div>
      <div class="mini-kpi"><span class="mini-kpi-lbl">Slab / Target Schemes</span><strong class="mini-kpi-val text-amber">${formatINR(slabSum)}</strong></div>
    </div>

    <div class="card toolbar-card">
      <div class="input-icon-wrap">
        <i data-lucide="search"></i>
        <input type="search" value="${escapeHtml(state.dnSearch)}" placeholder="Search supplier, DN #, Ajanta CN #, scheme..." oninput="setDnSearch(this.value)">
      </div>
    </div>

    <div class="card table-card desktop-only">
      <div class="table-responsive">
        <table class="data-table">
          <thead><tr><th>Date</th><th>DN #</th><th>Type</th><th>Supplier</th><th>Narration / Supplier CN Ref</th><th class="num">Amount</th></tr></thead>
          <tbody>
            ${filtered.map(v => {
              const cat = classifyDebitNote(v.narration);
              return `
                <tr style="cursor:pointer;" onclick="openPartyLedgerInBook('${escapeJsStr(v.partyName)}')">
                  <td style="white-space:nowrap;">${escapeHtml(v.formattedDate)}</td>
                  <td style="font-weight:800;white-space:nowrap;">DN #${escapeHtml(v.voucherNumber)}</td>
                  <td><span class="badge-pill ${cat.cls}">${cat.label}</span></td>
                  <td style="font-weight:700;">${escapeHtml(getSupplierShortName(v.partyName))}</td>
                  <td style="font-size:12px;color:#475569;">${escapeHtml(v.narration || v.reference || '—')}</td>
                  <td class="num" style="font-weight:800;">${formatINR(v.amount, v.amount % 1 !== 0)}</td>
                </tr>
              `;
            }).join('') || '<tr><td colspan="6" style="text-align:center;color:#94A3B8;padding:24px;">No debit notes found.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="cards-stack mobile-only">
      ${filtered.map(v => {
        const cat = classifyDebitNote(v.narration);
        return `
          <article class="entity-card" onclick="openPartyLedgerInBook('${escapeJsStr(v.partyName)}')">
            <div class="entity-card-head">
              <div style="min-width:0;">
                <div style="display:flex;gap:5px;flex-wrap:wrap;">
                  <span class="badge-pill badge-neutral">DN #${escapeHtml(v.voucherNumber)}</span>
                  <span class="badge-pill ${cat.cls}">${cat.label}</span>
                </div>
                <div class="entity-name" style="margin-top:4px;">${escapeHtml(v.partyName)}</div>
              </div>
              <div class="entity-amt-box">
                <div class="entity-amt">${formatINR(v.amount)}</div>
                <div class="entity-meta">${escapeHtml(v.formattedDate)}</div>
              </div>
            </div>
            ${v.narration ? `<div style="font-size:12px;color:#475569;line-height:1.45;">${escapeHtml(v.narration)}</div>` : ''}
          </article>
        `;
      }).join('')}
    </div>
  `;
}

// 5. AGREEMENTS & DISCOUNTS (AJANTA OFFICIAL + XPANIA/CUBIX OBSERVED + CUSTOMER 5% CD)
function renderAlmanacAgreements(root) {
  const creditors = (state.ledgerData?.parties || []).filter(p => p.category === 'creditor');
  const statsFor = (key) => {
    const c = creditors.find(x => matchSupplierKey(x.partyName, key));
    if (!c) return { bills: 0, taxable: 0, gross: 0, dns: 0, mrpRatio: null, exGstRatio: null };
    const bills = c.bills || [];
    const taxable = bills.reduce((s, b) => s + Number(b.taxableAmount || (b.grossAmount || 0) / 1.05), 0);
    const gross = bills.reduce((s, b) => s + Number(b.grossAmount || 0), 0);
    const dns = (c.transactions || []).filter(t => t.voucherType === 'Debit Note').reduce((s, t) => s + Number(t.debit || 0), 0);
    let mrpTot = 0, itemTax = 0;
    for (const b of bills) {
      for (const it of (b.items || [])) {
        const m = String(it.stockItemName || '').match(/MRP\s*([\d.]+)/i);
        const mrp = m ? parseFloat(m[1]) : 0;
        const prs = Number(it.pairs || 0);
        if (mrp > 0 && prs > 0) { mrpTot += mrp * prs; itemTax += Math.abs(Number(it.amount || 0)); }
      }
    }
    return {
      bills: bills.length,
      taxable,
      gross,
      dns,
      mrpTot,
      exGstOffMrp: mrpTot > 0 ? (1 - itemTax / mrpTot) * 100 : null,
      landedOffMrp: mrpTot > 0 ? (1 - (itemTax * 1.05) / mrpTot) * 100 : null
    };
  };

  const aj = statsFor('ajanta');
  const xp = statsFor('xpania');
  const cu = statsFor('cubix');
  const ajAnnualPct = Math.min(100, (aj.taxable / 12000000) * 100);

  // Xpania terms: MRP - 42% - 10% + 5% GST (compounded = 52.20% basic / 54.81% landed)
  const xpNetBasic = xp.mrpTot * 0.58 * 0.90;
  const xpPendingBasic = Math.max(0, xp.taxable - xpNetBasic - xp.dns / 1.05);
  const xpTod30Pct = Math.min(100, (xp.taxable / 3000000) * 100);
  const xpTod60Pct = Math.min(100, (xp.taxable / 6000000) * 100);
  const xpTod1CrPct = Math.min(100, (xp.taxable / 10000000) * 100);

  // Cubix terms: 42% + 7% on MRP + 5% GST (compounded = 53.94% basic / 56.637% landed)
  const cuNetBasic = cu.mrpTot * 0.58 * 0.93;
  const cuMinTargetPct = Math.min(100, (cu.taxable / 5000000) * 100);
  const cuDiffBasic = cu.taxable - cuNetBasic;

  root.innerHTML = `
    <article class="agree-card">
      <div class="agree-head">
        <div class="agree-head-left">
          <div class="logo-pill-white"><img src="assets/ajanta-logo.png" alt="Ajanta"></div>
          <div>
            <h3>Ajanta Shoes (India) Pvt. Ltd. — FY 2026–27</h3>
            <p>Signed 01-08-2026 (GM-Sales 04-08-2026) &bull; Dealer Code <strong>93081</strong> &bull; Aug'26 – Jul'27</p>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn-lime-xs" onclick="openPdfDocument('documents/ajanta/Ajanta_Dealership_Agreement_FY_2026_27.pdf')"><i data-lucide="eye"></i><span>View PDF</span></button>
          <a href="documents/ajanta/Ajanta_Dealership_Agreement_FY_2026_27.pdf" download class="btn-outline-xs" style="background:rgba(255,255,255,0.1);color:#FFFFFF;border-color:rgba(255,255,255,0.2);text-decoration:none;"><i data-lucide="download"></i><span>PDF</span></a>
        </div>
      </div>

      <div class="agree-body">
        <div class="agreement-matrix">
          <div class="rebate-box"><strong class="text-emerald">3.00%</strong><span>Cash Discount</span></div>
          <div class="rebate-box"><strong class="text-sky">2.00%</strong><span>QTB (Quarterly)</span></div>
          <div class="rebate-box"><strong>3.78%</strong><span>Retailer Scheme</span></div>
          <div class="rebate-box"><strong class="text-amber">3% + 3%</strong><span>Monthly &amp; ATB</span></div>
        </div>

        <div class="almanac-grid-2">
          <div class="agreement-info-card">
            <h5>Gap — MRP to Basic Price (Agreement Table)</h5>
            <div><span>Hawai</span><strong>40.48%</strong></div>
            <div><span>Footwear</span><strong>40.48%</strong></div>
            <div><span>Sports Shoes (upto ₹999)</span><strong>46.03%</strong></div>
            <div><span>Sports Shoes (₹1,000 – ₹1,799)</span><strong>50.93%</strong></div>
            <div><span>School Shoe (AJ Skinfit)</span><strong>55.83%</strong></div>
            <div><span>Sports Shoes (₹1,800 &amp; above)</span><strong>55.84%</strong></div>
          </div>
          <div class="agreement-info-card">
            <h5>Bonuses &amp; Higher Slab Upgradation</h5>
            <div><span>Annual Target (ATB 3%)</span><strong>₹1.20 Cr (₹10L/mo)</strong></div>
            <div><span>Monthly Target Bonus</span><strong>3.00% (Paid Qtrly)</strong></div>
            <div><span>Slab: ₹30L – ₹49.99L / mo</span><strong>3.50%</strong></div>
            <div><span>Slab: ₹50L &amp; above / mo</span><strong>4.50%</strong></div>
            <div><span>GST on CN / DN</span><strong>Applicable</strong></div>
            <div><span>Calculation Base</span><strong>Reduced Basic Price</strong></div>
          </div>
        </div>

        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;margin-bottom:6px;flex-wrap:wrap;gap:6px;">
            <strong>Live Basic Turnover vs ₹1.20 Cr Target</strong>
            <span><strong>${formatINR(aj.taxable)}</strong> (${ajAnnualPct.toFixed(1)}%) &bull; ${aj.bills} bills &bull; Rebates booked: <strong class="text-emerald">${formatINR(aj.dns)}</strong></span>
          </div>
          <div class="progress-track"><div class="progress-fill progress-fill-lime" style="width:${ajAnnualPct.toFixed(1)}%;"></div></div>
          <div style="font-size:11px;color:#64748B;margin-top:6px;">Observed Ajanta Avg: <strong>${aj.exGstOffMrp !== null ? aj.exGstOffMrp.toFixed(2) + '% off MRP ex-GST' : '—'}</strong> &bull; <strong>${aj.landedOffMrp !== null ? aj.landedOffMrp.toFixed(2) + '% landed incl. 5% GST' : '—'}</strong></div>
        </div>
      </div>
    </article>

    <div class="almanac-grid-2">
      <article class="agree-card">
        <div class="agree-head">
          <div class="agree-head-left">
            <div class="logo-pill-white"><img src="assets/xpania-logo.png" alt="Xpania"></div>
            <div>
              <h3>Xpania Footcare LLP</h3>
              <p>Kozhikode, Kerala &bull; GSTIN: 32AAAFX4582E1ZB</p>
            </div>
          </div>
          <span class="badge-pill badge-emerald">Terms Noted</span>
        </div>
        <div class="agree-body">
          <div class="agreement-matrix">
            <div class="rebate-box"><strong class="text-emerald">42%+10%</strong><span>Base Terms</span></div>
            <div class="rebate-box"><strong class="text-sky">45.19%</strong><span>Incl. 5% GST</span></div>
            <div class="rebate-box"><strong>47.80%</strong><span>Ex-GST Off MRP</span></div>
            <div class="rebate-box"><strong class="text-amber">1/2/3%</strong><span>TOD Slabs</span></div>
          </div>

          <div class="agree-kv-list">
            <div class="agree-kv"><span>Total Purchases (Billed)</span><strong>${formatINR(xp.gross)} (${xp.bills} bills &bull; Basic ${formatINR(xp.taxable)})</strong></div>
            <div class="agree-kv"><span>Observed Billed Avg</span><strong>${xp.exGstOffMrp !== null ? xp.exGstOffMrp.toFixed(2) + '%' : '—'} ex-GST &bull; ${xp.landedOffMrp !== null ? xp.landedOffMrp.toFixed(2) + '%' : '—'} incl.</strong></div>
            <div class="agree-kv"><span>Net Cost (42%+10% Comp.)</span><strong>${formatINR(xpNetBasic)} basic (${formatINR(xpNetBasic * 1.05)} incl. GST)</strong></div>
            <div class="agree-kv"><span>Est. Pending Backend Claim</span><strong class="text-amber">${formatINR(xpPendingBasic)} basic (${formatINR(xpPendingBasic * 1.05)} incl.)</strong></div>
            <div class="agree-kv"><span>With TOD (incl. 5% GST off MRP)</span><strong>30L: 45.74% &bull; 60L: 46.29% &bull; 1Cr: 46.83%</strong></div>
            <div class="agree-kv"><span>Debit Notes / Rebates Booked</span><strong>${formatINR(xp.dns)}</strong></div>
            <div class="agree-kv"><span>Portfolio Profit (excl. TOD)</span><strong class="text-emerald">~9.75% margin (7.84% if all take 5% CD)</strong></div>
          </div>

          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;justify-content:space-between;font-size:11.5px;gap:6px;flex-wrap:wrap;">
              <strong>TOD Progress (Billed Taxable: ${formatINR(xp.taxable)})</strong>
              <span style="color:#64748B;">Net Basic: ${formatINR(xpNetBasic)}</span>
            </div>
            <div style="font-size:11px;display:flex;justify-content:space-between;"><span>₹30L Slab (1% TOD)</span><strong>${xpTod30Pct.toFixed(1)}%</strong></div>
            <div class="progress-track"><div class="progress-fill progress-fill-lime" style="width:${xpTod30Pct.toFixed(1)}%;"></div></div>
            <div style="font-size:11px;display:flex;justify-content:space-between;"><span>₹60L Slab (2% TOD)</span><strong>${xpTod60Pct.toFixed(1)}%</strong></div>
            <div class="progress-track"><div class="progress-fill" style="width:${xpTod60Pct.toFixed(1)}%;"></div></div>
            <div style="font-size:11px;display:flex;justify-content:space-between;"><span>₹1Cr Slab (3% TOD)</span><strong>${xpTod1CrPct.toFixed(1)}%</strong></div>
            <div class="progress-track"><div class="progress-fill" style="width:${xpTod1CrPct.toFixed(1)}%;"></div></div>
          </div>

          <div class="agreement-note">
            <strong>Confirmed structure (no signed PDF yet):</strong> MRP &minus; 42% &minus; 10% + 5% GST (₹52.20 basic / ₹54.81 landed per ₹100 MRP). TOD: ₹30L = 1%, ₹60L = 2%, ₹1Cr = 3%.<br>
            <strong>Action items:</strong> Confirm Odisha + AP coverage, whether TOD is retrospective vs incremental and on billed vs net basic, target period, and CN schedule for the pending ~₹1.35L basic differential before releasing full payable balance.
          </div>
        </div>
      </article>

      <article class="agree-card">
        <div class="agree-head">
          <div class="agree-head-left">
            <div class="logo-pill-white"><img src="assets/cubix-logo.png" alt="Cubix"></div>
            <div>
              <h3>Cubix Footcare</h3>
              <p>Odisha (10 Districts) &bull; w.e.f. 10-10-2026 &bull; Min. ₹50L</p>
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
            <span class="badge-pill badge-amber">Draft Letter</span>
            <button type="button" class="btn-lime-xs" onclick="openPdfDocument('documents/cubix/Cubix_Agreement_Odisha_2026.pdf')"><i data-lucide="eye"></i><span>View</span></button>
            <a href="documents/cubix/Cubix_Agreement_Odisha_2026.pdf" download class="btn-outline-xs" style="background:rgba(255,255,255,0.1);color:#FFFFFF;border-color:rgba(255,255,255,0.2);text-decoration:none;"><i data-lucide="download"></i><span>PDF</span></a>
          </div>
        </div>
        <div class="agree-body">
          <div class="agreement-matrix">
            <div class="rebate-box"><strong class="text-emerald">42%+7%</strong><span>Compounded</span></div>
            <div class="rebate-box"><strong class="text-sky">43.36%</strong><span>Incl. 5% GST</span></div>
            <div class="rebate-box"><strong>46.06%</strong><span>Ex-GST Off MRP</span></div>
            <div class="rebate-box"><strong class="text-amber">₹50L</strong><span>Min. Target</span></div>
          </div>

          <div class="agree-kv-list">
            <div class="agree-kv"><span>Allocated Area (Odisha)</span><strong style="text-align:right;max-width:60%;font-size:11.5px;">Khordha, Puri, Ganjam, Gajapati, Rayagada, Koraput, Malkangiri, Jeypore, Nabarangpur, Kalahandi</strong></div>
            <div class="agree-kv"><span>Total Purchases (Billed)</span><strong>${formatINR(cu.gross)} (${cu.bills} bills &bull; Basic ${formatINR(cu.taxable)})</strong></div>
            <div class="agree-kv"><span>Observed Billed Avg*</span><strong>${cu.exGstOffMrp !== null ? cu.exGstOffMrp.toFixed(2) + '%' : '—'} ex-GST &bull; ${cu.landedOffMrp !== null ? cu.landedOffMrp.toFixed(2) + '%' : '—'} incl.</strong></div>
            <div class="agree-kv"><span>Net Cost (42%+7% Comp.)</span><strong>${formatINR(cuNetBasic)} basic (${formatINR(cuNetBasic * 1.05)} incl. GST)</strong></div>
            <div class="agree-kv"><span>Debit Notes / Rebates Booked</span><strong>${formatINR(cu.dns)}</strong></div>
            <div class="agree-kv"><span>Billed vs 42%+7% Diff</span><strong class="${cuDiffBasic > 0 ? 'text-amber' : 'text-sky'}">${cuDiffBasic > 0 ? formatINR(cuDiffBasic) + ' pending' : formatINR(Math.abs(cuDiffBasic)) + ' below (see typos*)'}</strong></div>
            <div class="agree-kv"><span>Pricing Guardrail (SS Model)</span><strong>Target &le;40.5% incl. GST (&ge;5% margin)</strong></div>
            <div class="agree-kv"><span>Shree Footwear (42% incl.)</span><strong class="text-amber">2.38% max CD (NO 5% CD!)</strong></div>
          </div>

          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:10px 12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;margin-bottom:6px;flex-wrap:wrap;gap:6px;">
              <strong>Turnover vs ₹50L Minimum Condition</strong>
              <span><strong>${formatINR(cu.taxable)}</strong> (${cuMinTargetPct.toFixed(1)}% taxable)</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${cuMinTargetPct.toFixed(1)}%;"></div></div>
            <div style="font-size:10.5px;color:#64748B;margin-top:5px;">Excl. direct SBE Rayagada bill 2026-27/2708 (₹1,63,615 gross @ 42%+4%).</div>
          </div>

          <div class="agreement-note">
            <strong>Compounded note:</strong> Per Cubix's own billing (P#113/122 @ 42%+5%; 2708 @ 42%+4%), the 7% applies on the remaining 58% (&rarr; ₹53.94 basic / ₹56.64 incl. GST). If flat 49% off MRP, it would be ₹51.00 basic / 46.45% incl. — get written confirmation.<br>
            <strong>Audit flags:</strong> Unsigned letter (no letterhead, no end date). All 9 SKIL bills shipped to AP (VZM/SKLM) — confirm AP eligibility. *Observed avg includes 2 likely vendor typos: P#90 (<code>2026-27/2459</code> billed @ MRP&times;0.42, ₹28,182 diff) &amp; P#122 (<code>S-87017</code> @ ₹131 vs ₹231, ₹2,850 diff).
          </div>
        </div>
      </article>
    </div>

    <div class="card">
      <h3 class="card-title" style="margin-bottom:8px;">Standard Customer Settlement Policy</h3>
      <div class="compliance-kv-grid">
        <div class="compliance-kv"><span>Cash Discount (CD)</span><strong>5% strictly on Taxable Value (never gross)</strong></div>
        <div class="compliance-kv"><span>Old Historical Balances</span><strong>Added net (no 5% CD applied)</strong></div>
        <div class="compliance-kv"><span>Bank Account</span><strong>Union Bank of India &bull; 348621010000129</strong></div>
        <div class="compliance-kv"><span>IFSC &amp; Branch</span><strong>UBIN0934861 &bull; Rayagada</strong></div>
      </div>
    </div>
  `;
}

// DEDICATED TAB 3: COMPLIANCES & FIRM STATUTORY VIEW
async function renderCompliancesView() {
  await ensureLedgerDataLoaded();
  const root = document.getElementById('compliancesContent');
  if (!root) return;
  renderCompliancesContent(root);
  if (window.lucide) lucide.createIcons();
}

function renderCompliancesContent(root) {
  const byName = (re) => (state.ledgers || []).find(l => re.test(l.name || '')) || { closingBalance: 0 };
  const inCgst = Math.abs(byName(/^Input CGST$/i).closingBalance || 0);
  const inSgst = Math.abs(byName(/^Input SGST$/i).closingBalance || 0);
  const inIgst = Math.abs(byName(/^Input IGST$/i).closingBalance || 0);
  const outCgst = Math.abs(byName(/^Output CGST$/i).closingBalance || 0);
  const outSgst = Math.abs(byName(/^Output SGST$/i).closingBalance || 0);
  const outIgst = Math.abs(byName(/^Output IGST$/i).closingBalance || 0);
  const totIn = inCgst + inSgst + inIgst;
  const totOut = outCgst + outSgst + outIgst;
  const netGst = totOut - totIn;
  const bankBal = Math.abs(byName(/Union Bank Current/i).closingBalance || 0);

  const gstPayments = reconstructAllVouchers()
    .filter(v => v.voucherType === 'Payment' && /gst|gstr/i.test(v.narration + ' ' + (v.counterLedgers || []).join(' ')))
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const capital = (state.ledgers || []).filter(l => /capital/i.test(l.parent || ''));
  const expenses = (state.ledgers || []).filter(l => /indirect expenses/i.test(l.parent || '') && Math.abs(l.closingBalance || 0) > 0.5)
    .sort((a, b) => Math.abs(b.closingBalance) - Math.abs(a.closingBalance));

  root.innerHTML = `
    <div class="card">
      <div class="card-head-split" style="margin-bottom:10px;">
        <div>
          <h2 class="card-title">SKIL LIFESTYLE LLP — Entity Profile</h2>
          <div class="card-sub">Registered LLP &amp; Banking Credentials</div>
        </div>
        <a href="privacy-policy.html" target="_blank" rel="noopener" class="btn-outline-sm"><i data-lucide="shield-check"></i><span>Privacy Policy</span></a>
      </div>
      <div class="compliance-kv-grid">
        <div class="compliance-kv"><span>GSTIN</span><strong>37AFZFS2777J1ZV</strong></div>
        <div class="compliance-kv"><span>Union Bank Balance (Live)</span><strong class="text-emerald">${formatINR(bankBal, true)} Dr</strong></div>
        <div class="compliance-kv"><span>Bank Account</span><strong>348621010000129 &bull; IFSC: UBIN0934861</strong></div>
        <div class="compliance-kv"><span>Contact</span><strong>9348343310 &bull; skillifestyle.vizag@gmail.com</strong></div>
        <div class="compliance-kv" style="grid-column:1 / -1;"><span>Registered Address</span><strong>Shop No-7A, D.No. 28-10-4, 3rd Floor, Vasavi Plaza, Theatre Road, Jagadamba Jn., Visakhapatnam – 530020 (AP)</strong></div>
      </div>
    </div>

    <div class="kpi-grid-4">
      <div class="mini-kpi"><span class="mini-kpi-lbl">Input GST (ITC Ledger)</span><strong class="mini-kpi-val text-emerald">${formatINR(totIn)}</strong><span class="mini-kpi-sub">IGST ${formatINR(inIgst)}</span></div>
      <div class="mini-kpi"><span class="mini-kpi-lbl">Output GST (Ledger)</span><strong class="mini-kpi-val text-amber">${formatINR(totOut)}</strong><span class="mini-kpi-sub">CGST+SGST ${formatINR(outCgst + outSgst)}</span></div>
      <div class="mini-kpi mini-kpi-dark"><span class="mini-kpi-lbl">${netGst >= 0 ? 'Net Output Excess' : 'Net ITC Credit'}</span><strong class="mini-kpi-val ${netGst >= 0 ? 'text-coral' : 'text-sky'}">${formatINR(Math.abs(netGst))}</strong></div>
      <div class="mini-kpi"><span class="mini-kpi-lbl">GSTR-3B Payments</span><strong class="mini-kpi-val">${formatINR(gstPayments.reduce((s, p) => s + p.amount, 0))}</strong><span class="mini-kpi-sub">${gstPayments.length} challans logged</span></div>
    </div>

    <div class="almanac-grid-2">
      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;">GST Payment History (Tally)</h3>
        <div class="table-responsive">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Pay #</th><th>Particulars</th><th class="num">Amount</th></tr></thead>
            <tbody>
              ${gstPayments.map(p => `
                <tr>
                  <td style="white-space:nowrap;">${escapeHtml(p.formattedDate)}</td>
                  <td style="font-weight:700;">#${escapeHtml(p.voucherNumber)}</td>
                  <td style="font-size:12px;color:#475569;">${escapeHtml(p.narration || (p.counterLedgers || []).join(', ') || 'GST Payment')}</td>
                  <td class="num" style="font-weight:800;">${formatINR(p.amount)}</td>
                </tr>
              `).join('') || '<tr><td colspan="4" style="text-align:center;color:#94A3B8;padding:16px;">No GST payments logged.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom:8px;">Partners Capital &amp; Expenses</h3>
        <div class="agree-kv-list" style="margin-bottom:10px;">
          ${capital.map(c => `<div class="agree-kv"><span>${escapeHtml(c.name)}</span><strong>${formatINR(Math.abs(c.closingBalance))} Cr</strong></div>`).join('')}
        </div>
        <div style="font-size:10.5px;font-weight:800;color:#64748B;text-transform:uppercase;margin:8px 0 4px;">Indirect Expenses</div>
        <div class="agree-kv-list">
          ${expenses.map(e => `<div class="agree-kv"><span>${escapeHtml(e.name)}</span><strong>${formatINR(Math.abs(e.closingBalance), e.closingBalance % 1 !== 0)}</strong></div>`).join('')}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head-split">
        <div>
          <h3 class="card-title">GST &amp; CA Archive</h3>
          <div class="card-sub">September 2026 supplier bills &amp; reconciliation pack</div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <a href="documents/ca/CA_September_2026_Supplier_Bills_Reconciliation.xlsx" download class="btn-outline-sm"><i data-lucide="file-spreadsheet"></i><span>Reconciliation XLSX</span></a>
          <a href="documents/ca/CA_September_2026_Supplier_Bills.zip" download class="btn-dark-sm"><i data-lucide="download"></i><span>Bills ZIP</span></a>
        </div>
      </div>
    </div>
  `;
}
