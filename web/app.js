/**
 * SKIL Master — SKIL Lifestyle LLP Business Intelligence Platform (v3.0)
 * Live Tally Data Controller, Dual Aging Engine, 45-Day Sheet, Ledger Explorer & WhatsApp Settlement
 */

// Global State Store
const state = {
  activeTab: 'dashboard',
  status: null,
  aging: null,
  ledgers: [],
  rawVouchers: [],
  daybookNotes: [],
  statement45: null,
  ledgerData: null,
  stmt45Group: 'Sundry Debtors',
  agingPartyType: 'debtor', // 'debtor' | 'creditor'
  agingDisplayMode: (typeof localStorage !== 'undefined' && localStorage.getItem('skil_aging_mode')) || 'buckets', // 'buckets' | 'days'
  agingFilterMode: 'all',
  supplierFilter: 'all', // 'all' | 'ajanta' | 'xpania' | 'cubix'
  supplierVoucherType: 'Purchase',
  selectedLedger: '',
  currentLedgerReport: null,
  supabaseStatus: { ready: null, message: 'Not checked yet' },
  charts: {}
};

// Supabase Project Configuration (Cloud Sync & Live Persistence)
const SUPABASE_URL = 'https://psykhsowmqtdffqcsbxf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MTgBAGucScoLdwkvrz9Gqg_upz56zoq';
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/skillifestyle/master/main/web';

// Universal Print Bridge (works in Web Browser AND Native Android APK WebView)
window.skilTriggerPrint = function(jobName = 'SKIL_Master_Statement') {
  if (window.AndroidPrint && typeof window.AndroidPrint.printDocument === 'function') {
    window.AndroidPrint.printDocument(jobName);
  } else {
    window.print();
  }
};

// Universal Smart PDF Opener & Direct Downloader
function buildEncodedDocPath(filePath) {
  return String(filePath || '')
    .replace(/^\.?\//, '')
    .split('/')
    .map(seg => encodeURIComponent(seg))
    .join('/');
}

window.openPdfDocument = function(filePath, title = 'Document') {
  if (!filePath) return;
  const encodedPath = buildEncodedDocPath(filePath);
  const webUrl = `${GITHUB_RAW_BASE}/${encodedPath}`;

  if (window.AndroidPdf && typeof window.AndroidPdf.openPdf === 'function') {
    window.AndroidPdf.openPdf(webUrl);
    return;
  }
  const gdriveViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(webUrl)}&embedded=false`;
  window.open(gdriveViewerUrl, '_blank');
};

window.downloadPdfDocument = async function(filePath, filename = '') {
  if (!filePath) return;
  const cleanPath = String(filePath).replace(/^\.?\//, '');
  const encodedPath = buildEncodedDocPath(cleanPath);
  const targetName = filename || cleanPath.split('/').pop() || 'SKIL_Document.pdf';
  const localUrl = `./${encodedPath}`;
  const remoteUrl = `${GITHUB_RAW_BASE}/${encodedPath}`;

  const isCapacitorNative = Boolean(
    window.Capacitor?.isNativePlatform?.() ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'file:'
  );

  if (isCapacitorNative && window.AndroidPdf) {
    if (typeof window.AndroidPdf.downloadPdf === 'function') {
      window.AndroidPdf.downloadPdf(remoteUrl, targetName);
      return;
    }
    if (typeof window.AndroidPdf.openPdf === 'function') {
      window.AndroidPdf.openPdf(remoteUrl);
      return;
    }
  }

  for (const url of (isCapacitorNative ? [remoteUrl] : [localUrl, remoteUrl])) {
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

// Mapped Supplier Invoices Manifest
const INVOICE_PDF_MAP = {
  ajanta_57: 'documents/ajanta/057 - 1900424350 - SF SKLM - 31-10-26.pdf',
  ajanta_59: 'documents/ajanta/059 - 1900421530 - SBE RGDA - 26-10-26.pdf',
  ajanta_60: 'documents/ajanta/060 - 1900421549 - SBE RGDA - 26-10-26.pdf',
  ajanta_61: 'documents/ajanta/061 - 1900421566 - SBE RGDA - 26-10-26.pdf',
  ajanta_62: 'documents/ajanta/062 - 1900421995 - SLGC RJM - 27-10-26.pdf',
  ajanta_63: 'documents/ajanta/063 - 1900422025 - SLGC RJM - 27-10-26.pdf',
  ajanta_64: 'documents/ajanta/064 - 1900422267 - Alaka Nayagarh - 28-10-26.pdf',
  ajanta_65: 'documents/ajanta/065 - 1900422237 - Alaka Nayagarh - 28-10-26.pdf',
  ajanta_66: 'documents/ajanta/066 - 1900422215 - Alaka Nayagarh - 28-10-26.pdf',
  ajanta_67: 'documents/ajanta/067 - 1900423284 - SLGC RJM - 30-10-26.pdf',
  ajanta_68: 'documents/ajanta/068 - 1900423490 - KGN PVM - 31-10-26.pdf',
  ajanta_69: 'documents/ajanta/069 - 1900423507 - KGN PVM - 31-10-26.pdf',
  ajanta_70: 'documents/ajanta/070 - 1900423667 - SF SKLM - 31-10-26.pdf',
  ajanta_71: 'documents/ajanta/071 - 1900423838 - Delight VZM - 31-10-26.pdf',
  ajanta_72: 'documents/ajanta/072 - 1900424102 - Sharvani SKLM - 31-10-26.pdf',
  ajanta_73: 'documents/ajanta/073 - 1900424231 - SF SKLM - 31-10-26.pdf',
  ajanta_74: 'documents/ajanta/074 - 1900424235 - SF SKLM - 31-10-26.pdf',
  ajanta_75: 'documents/ajanta/075 - 1900424392 - SF SKLM - 31-10-26.pdf',
  ajanta_76: 'documents/ajanta/076 - 1900424427 - SF SKLM - 31-10-26.pdf',
  ajanta_78: 'documents/ajanta/078 - 1900426119 - Jyothi Anakapalli - 12-11-26.pdf',
  ajanta_79: 'documents/ajanta/079 - 1900426120 - SF SKLM - 12-11-26.pdf',
  ajanta_80: 'documents/ajanta/080 - 1900426153 - Sri Laxmi Narasimha Nellore - 12-11-26.pdf',
  ajanta_81: 'documents/ajanta/081 - 1900426275 - Sri Laxmi Narasimha Nellore - 13-11-26.pdf',
  ajanta_82: 'documents/ajanta/082 - 1900426475 - Sharvani VZAG - 13-11-26.pdf',
  ajanta_83: 'documents/ajanta/083 - 1900427149 - Sharvani VZAG - 16-11-26.pdf',
  ajanta_84: 'documents/ajanta/084 - 1900427151 - Sri Laxmi Narasimha Nellore - 16-11-26.pdf',
  ajanta_85: 'documents/ajanta/085 - 1900427150 - Jyothi Anakapalli - 16-11-26.pdf',
  ajanta_87: 'documents/ajanta/087 - 1900428077 - KGN PVM - 19-11-26.pdf',
  ajanta_88: 'documents/ajanta/088 - 1900428078 - SF SKLM - 19-11-26.pdf',
  ajanta_89: 'documents/ajanta/089 - 1900428079 - SBE RGDA - 19-11-26.pdf',
  ajanta_91: 'documents/ajanta/091 - 1900428134 - SBE RGDA - 19-11-26.pdf',
  ajanta_92: 'documents/ajanta/092 - 1900428206 - Delight VZM - 19-11-26.pdf',
  ajanta_93: 'documents/ajanta/093 - 1900428135 - Delight VZM - 19-11-26.pdf',
  ajanta_94: 'documents/ajanta/094 - 1900428080 - Delight VZM - 19-11-26.pdf',
  ajanta_95: 'documents/ajanta/095 - 1900428205 - SBE RGDA - 19-11-26.pdf',
  ajanta_96: 'documents/ajanta/096 - 1900428997 - SVF Sompeta - 23-11-26.pdf',
  ajanta_97: 'documents/ajanta/097 - 1900429137 - SVF Sompeta - 23-11-26.pdf',
  ajanta_98: 'documents/ajanta/098 - 1900429136 - SF SKLM - 23-11-26.pdf',
  ajanta_99: 'documents/ajanta/099 - 1900429263 - SVF Sompeta - 23-11-26.pdf',
  ajanta_100: 'documents/ajanta/100 - 1900429266 - Jyothi Anakapalli - 23-11-26.pdf',
  ajanta_101: 'documents/ajanta/101 - 1900429264 - Delight VZM - 23-11-26.pdf',
  ajanta_102: 'documents/ajanta/102 - 1900429720 - SF SKLM - 25-11-26.pdf',
  ajanta_103: 'documents/ajanta/103 - 1900429750 - SF SKLM - 25-11-26.pdf',
  ajanta_104: 'documents/ajanta/104 - 1900430187 - SF SKLM - 26-11-26.pdf',
  ajanta_105: 'documents/ajanta/105 - 1900430267 - SF SKLM - 26-11-26.pdf',
  ajanta_106: 'documents/ajanta/106 - 1900430385 - SF SKLM - 26-11-26.pdf',
  ajanta_107: 'documents/ajanta/107 - 1900429796 - SF SKLM - 25-11-26.pdf',
  ajanta_108: 'documents/ajanta/108 - 1900431201 - SVF Sompeta - 28-11-26.pdf',
  ajanta_109: 'documents/ajanta/109 - 1900431416 - Jyothi Anakapalli - 28-11-26.pdf',
  ajanta_110: 'documents/ajanta/110 - 1900432232 - SF SKLM - 30-11-26.pdf',
  ajanta_111: 'documents/ajanta/111 - 1900432196 - SF SKLM - 30-11-26.pdf',
  ajanta_112: 'documents/ajanta/112 - 1900432212 - SF SKLM - 30-11-26.pdf',
  ajanta_115: 'documents/ajanta/115 - 1900433445 - SBE RGDA - 07-12-26.pdf',
  ajanta_116: 'documents/ajanta/116 - 1900433494 - SBE RGDA - 07-12-26.pdf',
  ajanta_117: 'documents/ajanta/117 - 1900433465 - SBE RGDA - 07-12-26.pdf',
  xpania_23: 'documents/xpania/023 - XPL-2041-26-27 - Sushila JSG - 09-09-26.pdf',
  xpania_35: 'documents/xpania/035 - XPL-2140-26-27 - Mahavir DNKL - 19-09-26.pdf',
  xpania_54: 'documents/xpania/054 - XPL-2327-26-27 - Mahavir DNKL - 08-10-26.pdf',
  xpania_55: 'documents/xpania/055 - XPL-2367-26-27 - Shree Aditya VZM - 10-10-26.pdf',
  xpania_56: 'documents/xpania/056 - XPL-2366-26-27 - Rajan Jajpur - 10-10-26.pdf',
  xpania_57: 'documents/xpania/057 - XPL-2369-26-27 - Shree Aditya VZM - 12-10-26.pdf',
  xpania_114: 'documents/xpania/114 - XPL-2943-26-27 - Paramount GNT - 04-12-26.pdf',
  cubix_58: 'documents/cubix/058 - 2026-27-2155 - Famous VZM - 21-10-26.pdf',
  cubix_77: 'documents/cubix/077 - 2026-27-2383 - SF SKLM - 09-11-26.pdf',
  cubix_86: 'documents/cubix/086 - 2026-27-2420 - SF SKLM - 14-11-26.pdf',
  cubix_90: 'documents/cubix/090 - 2026-27-2459 - Famous VZM - 19-11-26.pdf',
  cubix_113: 'documents/cubix/113 - 2026-27-2595 - SF SKLM - 02-12-26.pdf'
};

function resolveInvoicePdfPath(vchNo, supplier = '') {
  const s = (supplier || '').toLowerCase();
  const sKey = s.includes('cubix') ? 'cubix' : (s.includes('xpania') ? 'xpania' : 'ajanta');
  const num = parseInt(String(vchNo).replace(/\D/g, ''), 10);
  return INVOICE_PDF_MAP[`${sKey}_${num}`] || null;
}

window.openInvoicePdf = function(vchNo, supplier = '') {
  const path = resolveInvoicePdfPath(vchNo, supplier);
  if (path) {
    window.openPdfDocument(path, `${supplier} Bill #${vchNo}`);
  } else {
    alert(`PDF for ${supplier || 'Supplier'} voucher #${vchNo} is not uploaded yet.`);
  }
};

window.downloadInvoicePdf = function(vchNo, supplier = '') {
  const path = resolveInvoicePdfPath(vchNo, supplier);
  if (path) {
    window.downloadPdfDocument(path);
  } else {
    alert(`PDF for ${supplier || 'Supplier'} voucher #${vchNo} is not uploaded yet.`);
  }
};

async function loadInvoiceManifest() {
  const urls = [`./documents/invoice-manifest.json?v=${Date.now()}`, `${GITHUB_RAW_BASE}/documents/invoice-manifest.json?v=${Date.now()}`];
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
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

// Formatting Helpers
function formatINR(val, includePaisa = false) {
  if (val === undefined || val === null || isNaN(val)) return '₹0';
  const num = Number(val);
  const isNegative = num < 0;
  const absNum = Math.abs(num);
  const formatted = absNum.toLocaleString('en-IN', {
    maximumFractionDigits: includePaisa ? 2 : 0,
    minimumFractionDigits: includePaisa ? 2 : 0
  });
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

function escapeJsStr(str) {
  return String(str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function formatDateStr(d) {
  if (!d) return '—';
  const s = String(d).replace(/-/g, '').trim();
  if (s.length === 8 && /^\d{8}$/.test(s)) {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mName = monthNames[parseInt(s.slice(4, 6), 10) - 1] || s.slice(4, 6);
    return `${s.slice(6, 8)} ${mName} ${s.slice(0, 4)}`;
  }
  return String(d);
}

function getLocalIsoDate(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIsoLocal(isoStr, deltaDays) {
  const [y, m, d] = isoStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalIsoDate(dt);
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

// Universal Off-Screen PDF Renderer + Native Android Share / Download Dispatcher
window.renderHtmlToPdfAndDispatch = async function({ html, filename, mode = 'share', shareTitle = 'SKIL Master PDF', shareText = '' }) {
  const safeName = (filename || 'SKIL_Document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  const printArea = document.getElementById('printStatementContainer');

  if (mode === 'print') {
    if (printArea) printArea.innerHTML = html;
    window.skilTriggerPrint(safeName.replace(/\.pdf$/i, ''));
    return;
  }

  if (!window.html2pdf) {
    if (printArea) printArea.innerHTML = html;
    window.skilTriggerPrint(safeName.replace(/\.pdf$/i, ''));
    return;
  }

  const hostWrap = document.createElement('div');
  hostWrap.style.cssText = 'position:fixed;left:-12000px;top:0;width:760px;background:#FFFFFF;color:#0F172A;z-index:-1;pointer-events:none;opacity:1;';
  hostWrap.innerHTML = html;
  document.body.appendChild(hostWrap);

  const renderElem = hostWrap.firstElementChild || hostWrap;
  const opt = {
    margin: [8, 8, 8, 8],
    filename: safeName,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#FFFFFF' },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  try {
    const worker = window.html2pdf().set(opt).from(renderElem);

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
  } finally {
    if (hostWrap.parentNode) hostWrap.parentNode.removeChild(hostWrap);
  }
};

function csvEscapeCell(val) {
  const s = String(val === null || val === undefined ? '' : val);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function safeFilePart(name) {
  return String(name || 'Ledger').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
}

// ==========================================================================
// INITIALIZATION
// ==========================================================================
document.addEventListener('DOMContentLoaded', async () => {
  setupAppSecurityLock();
  setupNavigation();
  setupSyncButton();
  setupModalEvents();
  setupFilterEvents();

  const mkDate = document.getElementById('mkDate');
  if (mkDate && !mkDate.value) mkDate.value = getLocalIsoDate();

  const reloadBtn = document.getElementById('btnRefreshApp');
  if (reloadBtn) reloadBtn.addEventListener('click', () => refreshAllData());

  await refreshAllData();
});

// ==========================================================================
// NAVIGATION
// ==========================================================================
function setupNavigation() {
  const appSidebar = document.getElementById('appSidebar');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  const btnMobileMenu = document.getElementById('btnMobileMenuToggle');
  const btnCloseSidebar = document.getElementById('btnSidebarClose');
  const btnBottomMore = document.getElementById('btnBottomMore');

  function openMobileDrawer() {
    if (appSidebar) appSidebar.classList.add('sidebar-open');
    if (sidebarOverlay) sidebarOverlay.classList.add('active');
  }
  function closeMobileDrawer() {
    if (appSidebar) appSidebar.classList.remove('sidebar-open');
    if (sidebarOverlay) sidebarOverlay.classList.remove('active');
  }

  if (btnMobileMenu) btnMobileMenu.addEventListener('click', openMobileDrawer);
  if (btnCloseSidebar) btnCloseSidebar.addEventListener('click', closeMobileDrawer);
  if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeMobileDrawer);
  if (btnBottomMore) btnBottomMore.addEventListener('click', openMobileDrawer);

  const navItems = document.querySelectorAll('.sidebar-menu .nav-item');
  const bottomNavBtns = document.querySelectorAll('.mobile-bottom-nav .mobile-nav-btn');

  const titleMap = {
    'dashboard': 'Dashboard',
    'payment-aging': 'Aging & Parties',
    'party-statement-45d': '45-Day Sheet',
    'ledger-book': 'Ledger Book',
    'suppliers': 'Suppliers & Vouchers',
    'sales-metrics': 'Sales & Routes',
    'manual-khata': 'Bahi Khata'
  };

  function switchTab(tab) {
    if (!tab) return;
    navItems.forEach(n => n.classList.toggle('active', n.getAttribute('data-tab') === tab));
    bottomNavBtns.forEach(b => {
      if (b.getAttribute('data-tab')) {
        b.classList.toggle('active', b.getAttribute('data-tab') === tab);
      }
    });

    document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active-view'));
    const activePanel = document.getElementById(`view-${tab}`);
    if (activePanel) activePanel.classList.add('active-view');

    const titleElem = document.getElementById('activePageTitle');
    if (titleElem) titleElem.innerText = titleMap[tab] || tab;

    const mobilePill = document.getElementById('mobilePagePill');
    if (mobilePill) mobilePill.innerText = titleMap[tab] || tab;

    state.activeTab = tab;
    const mainEl = document.querySelector('.app-main');
    if (mainEl) mainEl.scrollTop = 0;
    closeMobileDrawer();

    renderCurrentView();
    if (window.lucide) lucide.createIcons();
  }

  window.navigateToTab = switchTab;

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      const tab = item.getAttribute('data-tab');
      if (!tab) return;
      e.preventDefault();
      switchTab(tab);
    });
  });

  bottomNavBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tab = btn.getAttribute('data-tab');
      if (tab) {
        e.preventDefault();
        switchTab(tab);
      }
    });
  });
}

// ==========================================================================
// DATA FETCHING (LIVE SERVER -> SUPABASE -> GITHUB -> LOCAL CACHE)
// ==========================================================================
function getApiBaseUrl() {
  const customHost = localStorage.getItem('skil_server_host');
  if (customHost) return customHost.replace(/\/$/, '');
  if (window.location.hostname === 'localhost' && window.location.port !== '9050') {
    return 'http://192.168.1.14:9050';
  }
  return '';
}

function getApiUrl(endpoint) {
  const base = getApiBaseUrl();
  return base ? `${base}${endpoint}` : endpoint;
}

function setupSyncButton() {
  const syncBtn = document.getElementById('syncNowBtn');
  const mobileSyncBtn = document.getElementById('btnMobileQuickSync');

  async function triggerSyncAction() {
    [syncBtn, mobileSyncBtn].forEach(b => {
      if (b) { b.classList.add('syncing'); b.disabled = true; }
    });
    try {
      if (!window._serverOffline) {
        try {
          const controller = new AbortController();
          const tid = setTimeout(() => controller.abort(), 1500);
          await fetch(getApiUrl('/api/sync/run'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ full: false }),
            signal: controller.signal
          });
          clearTimeout(tid);
        } catch {
          window._serverOffline = true;
        }
      }
    } finally {
      await refreshAllData();
      [syncBtn, mobileSyncBtn].forEach(b => {
        if (b) { b.classList.remove('syncing'); b.disabled = false; }
      });
    }
  }

  if (syncBtn) syncBtn.addEventListener('click', triggerSyncAction);
  if (mobileSyncBtn) mobileSyncBtn.addEventListener('click', triggerSyncAction);
}

async function supabaseFetchSnapshot(snapshotKey) {
  if (!navigator.onLine || window._supabaseUnavailable) return null;
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/skil_snapshots?key=eq.${encodeURIComponent(snapshotKey)}&select=payload,updated_at`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      signal: controller.signal
    });
    clearTimeout(tid);
    if (res.status === 404 || res.status === 401 || res.status === 403) {
      window._supabaseUnavailable = true;
      return null;
    }
    if (res.ok) {
      const rows = await res.json();
      if (rows && rows.length > 0 && rows[0].payload) return rows[0].payload;
    }
  } catch {
    // Transient timeout/network error on one snapshot should fall back without blacklisting Supabase for all calls
  }
  return null;
}

async function smartFetch(apiEndpoint, fallbackFile) {
  const snapshotKey = (fallbackFile || '').replace('.json', '').replace(/-/g, '_');
  const serverHost = getApiBaseUrl();

  if (serverHost && !window._serverOffline) {
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 1100);
      const res = await fetch(`${serverHost}${apiEndpoint}`, { signal: controller.signal });
      clearTimeout(tid);
      if (res.ok) {
        state.dataSource = 'server';
        return await res.json();
      }
    } catch {
      window._serverOffline = true;
    }
  }

  if (snapshotKey && navigator.onLine && !window._supabaseUnavailable) {
    const supaPayload = await supabaseFetchSnapshot(snapshotKey);
    if (supaPayload) {
      state.dataSource = 'supabase';
      return supaPayload;
    }
  }

  const isGitHubPages = window.location.hostname.includes('github.io');
  const isCapacitorNative = Boolean(
    window.Capacitor?.isNativePlatform?.() ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'file:' ||
    (window.location.hostname === 'localhost' && window.location.port !== '9050')
  );

  if (isCapacitorNative && fallbackFile && navigator.onLine) {
    try {
      const res = await fetch(`${GITHUB_RAW_BASE}/data/${fallbackFile}?v=${Date.now()}`, { cache: 'no-cache' });
      if (res.ok) {
        state.dataSource = 'github';
        return await res.json();
      }
    } catch {}
  }

  if (fallbackFile) {
    try {
      const cacheBuster = isGitHubPages ? `?v=${Date.now()}` : '';
      const res = await fetch(`./data/${fallbackFile}${cacheBuster}`, isGitHubPages ? { cache: 'no-cache' } : undefined);
      if (res.ok) {
        state.dataSource = isGitHubPages ? 'github-pages' : 'local';
        return await res.json();
      }
    } catch {}
  }

  if (!isCapacitorNative && fallbackFile && navigator.onLine) {
    try {
      const res = await fetch(`${GITHUB_RAW_BASE}/data/${fallbackFile}?v=${Date.now()}`, { cache: 'no-cache' });
      if (res.ok) {
        state.dataSource = 'github';
        return await res.json();
      }
    } catch {}
  }
  return null;
}

async function refreshAllData() {
  try {
    const [statusRes, agingRes, vchRes, ledgersRes, daybookRes, stmt45Res, ledgerDataRes] = await Promise.all([
      smartFetch('/api/status', 'status.json'),
      smartFetch('/api/data/aging', 'aging.json'),
      smartFetch('/api/data/vouchers?limit=1000', 'vouchers.json'),
      smartFetch('/api/data/ledgers?limit=500', 'ledgers.json'),
      smartFetch('/api/daybook/notes', 'daybook-notes.json'),
      smartFetch('/api/data/statement-45d', 'statement-45d.json'),
      smartFetch('/api/data/ledger-data', 'ledger-data.json'),
      loadInvoiceManifest()
    ]);

    state.status = statusRes;
    state.aging = agingRes;
    state.rawVouchers = Array.isArray(vchRes)
      ? vchRes
      : (vchRes?.items ? vchRes.items : Object.values(vchRes || {}));
    state.ledgers = Array.isArray(ledgersRes)
      ? ledgersRes
      : (ledgersRes?.items ? ledgersRes.items : Object.values(ledgersRes || {}));
    state.daybookNotes = Array.isArray(daybookRes) ? daybookRes : [];
    state.statement45 = stmt45Res;
    state.ledgerData = ledgerDataRes || null;

    populateMonthDropdowns();
    updateTopBarInfo();
    renderCurrentView();
    if (window.lucide) lucide.createIcons();
  } catch (err) {
    console.error('Error refreshing data:', err);
  }
}

function updateTopBarInfo() {
  const ts = state.status?.stats?.lastSyncTimestamp || state.status?.lastSyncTimestamp;
  const lastSyncedText = document.getElementById('lastSyncedText');
  let timeStr = '—';
  if (ts) {
    const dt = new Date(ts);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    timeStr = `${dt.getDate()}-${months[dt.getMonth()]} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
  if (lastSyncedText) {
    const prefix = state.dataSource === 'supabase' ? 'Cloud Live'
      : (state.dataSource === 'server' ? 'PC Live' : 'Synced');
    lastSyncedText.innerText = `${prefix}: ${timeStr}`;
  }
}

function renderCurrentView() {
  switch (state.activeTab) {
    case 'dashboard': renderDashboardView(); break;
    case 'payment-aging': renderPaymentAgingView(); break;
    case 'party-statement-45d': render45DayStatementView(); break;
    case 'ledger-book': loadLedgerBookDropdown(); break;
    case 'suppliers': renderSuppliersView(); break;
    case 'sales-metrics': renderSalesMetricsView(); break;
    case 'manual-khata': loadManualKhataView(); break;
  }
}

// ==========================================================================
// LIVE AGGREGATION HELPERS (NO HARDCODED DATA)
// ==========================================================================
function getMonthlyStatsFromVouchers() {
  const map = new Map();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  (state.rawVouchers || []).forEach(v => {
    const raw = String(v.date || '').replace(/-/g, '');
    if (raw.length < 6) return;
    const key = `${raw.slice(0, 4)}-${raw.slice(4, 6)}`;
    if (!map.has(key)) {
      const mIdx = parseInt(raw.slice(4, 6), 10) - 1;
      map.set(key, {
        key,
        label: `${monthNames[mIdx] || raw.slice(4, 6)} ${raw.slice(0, 4)}`,
        shortLabel: `${monthNames[mIdx] || raw.slice(4, 6)} ${raw.slice(2, 4)}`,
        sales: 0,
        grossSales: 0,
        salesReturns: 0,
        purchase: 0,
        grossPurchase: 0,
        purchaseReturns: 0,
        salesCount: 0,
        salesReturnCount: 0,
        purchaseCount: 0
      });
    }
    const bucket = map.get(key);
    const amt = Math.abs(Number(v.amount) || 0);
    if (v.voucherType === 'Sales') {
      bucket.grossSales += amt;
      bucket.sales += amt;
      bucket.salesCount++;
    } else if (v.voucherType === 'Purchase') {
      bucket.grossPurchase += amt;
      bucket.purchase += amt;
      bucket.purchaseCount++;
    } else if (v.voucherType === 'Credit Note') {
      const isSalesReturn = (v.ledgerEntries || []).some(le =>
        (le.ledgerName || '').toLowerCase().includes('gst sales')
      );
      if (isSalesReturn) {
        bucket.salesReturns += amt;
        bucket.sales -= amt;
        bucket.salesReturnCount++;
      }
    } else if (v.voucherType === 'Debit Note') {
      const isPurchaseReturn = (v.ledgerEntries || []).some(le =>
        (le.ledgerName || '').toLowerCase().includes('gst purchase')
      );
      if (isPurchaseReturn) {
        bucket.purchaseReturns += amt;
        bucket.purchase -= amt;
      }
    }
  });
  return Array.from(map.values())
    .filter(m => m.grossSales > 0 || m.grossPurchase > 0)
    .sort((a, b) => a.key.localeCompare(b.key));
}

function populateMonthDropdowns() {
  const sel = document.getElementById('monthFilterSelect');
  if (!sel) return;
  const prev = sel.value || 'all';
  const months = getMonthlyStatsFromVouchers().slice().reverse();
  sel.innerHTML = `<option value="all">All Months</option>` +
    months.map(m => `<option value="${m.key}">${m.label}</option>`).join('');
  if (prev && (prev === 'all' || months.some(m => m.key === prev))) {
    sel.value = prev;
  }
}

// Compute clean 5-bucket breakdown (0-30, 31-45, 46-60, 61-90, 90+) & exact days for any party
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
  const overdue45 = d46_60 + d61_90 + o90;

  return {
    u30: Math.round(u30),
    d31_45: Math.round(d31_45),
    d46_60: Math.round(d46_60),
    d61_90: Math.round(d61_90),
    o90: Math.round(o90),
    overdue45: Math.round(overdue45),
    c30, c45, c60, c90, c90p,
    oldestOpen,
    oldestDays,
    oldestDate,
    openBillsCount: openBills.length
  };
}

function getBucketBadgeHtml(days) {
  if (days <= 30) return `<span class="badge-pill badge-success">0–30d</span>`;
  if (days <= 45) return `<span class="badge-pill badge-warning">31–45d</span>`;
  if (days <= 60) return `<span class="badge-pill" style="background:#FFEDD5;color:#C2410C;">46–60d</span>`;
  if (days <= 90) return `<span class="badge-pill" style="background:#FFE4E6;color:#BE123C;">61–90d</span>`;
  return `<span class="badge-pill badge-danger">90+d</span>`;
}

function getAgeStatusLabel(days, isCleared) {
  if (isCleared) return `<span class="badge-pill badge-success">Cleared</span>`;
  if (days <= 30) return `<span class="badge-pill badge-success">Prompt ≤30d</span>`;
  if (days <= 45) return `<span class="badge-pill badge-warning">Due 31–45d</span>`;
  if (days <= 60) return `<span class="badge-pill" style="background:#FFEDD5;color:#C2410C;">Overdue 46–60d</span>`;
  if (days <= 90) return `<span class="badge-pill" style="background:#FFE4E6;color:#BE123C;">High Risk 61–90d</span>`;
  return `<span class="badge-pill badge-danger">Critical 90+d</span>`;
}

// ==========================================================================
// 1. DASHBOARD VIEW
// ==========================================================================
function renderDashboardView() {
  const monthSelect = document.getElementById('monthFilterSelect');
  const selectedMonth = monthSelect ? monthSelect.value : 'all';
  const monthlyList = getMonthlyStatsFromVouchers();

  let sales = 0, purchase = 0, salesCount = 0, purchaseCount = 0;
  let activeLabel = 'All Months';

  if (selectedMonth === 'all') {
    monthlyList.forEach(m => {
      sales += m.sales;
      purchase += m.purchase;
      salesCount += m.salesCount;
      purchaseCount += m.purchaseCount;
    });
  } else {
    const hit = monthlyList.find(m => m.key === selectedMonth);
    if (hit) {
      sales = hit.sales;
      purchase = hit.purchase;
      salesCount = hit.salesCount;
      purchaseCount = hit.purchaseCount;
      activeLabel = hit.label;
    }
  }

  const debtors = state.aging?.debtors || { summary: {}, parties: [] };
  const creditors = state.aging?.creditors || { summary: {}, parties: [] };
  const debtorParties = debtors.parties || [];

  const receivables = Number(debtors.summary?.totalOutstanding || 0);
  const payables = Number(creditors.summary?.totalOutstanding || 0);

  let sumU30 = 0, sum31_45 = 0, sum46_60 = 0, sum61_90 = 0, sum90p = 0, critical90Parties = 0;
  debtorParties.filter(p => (p.netDue || 0) > 0).forEach(p => {
    const m = getPartyAgingMetrics(p);
    sumU30 += m.u30;
    sum31_45 += m.d31_45;
    sum46_60 += m.d46_60;
    sum61_90 += m.d61_90;
    sum90p += m.o90;
    if (m.o90 > 0) critical90Parties++;
  });

  const overdueAbove45 = sum46_60 + sum61_90 + sum90p;
  const openDebtorsCount = debtorParties.filter(p => (p.netDue || 0) > 0).length;

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setTxt('kpiTotalSales', formatINR(sales));
  setTxt('kpiSalesSub', `${salesCount} sales invoices`);
  setTxt('kpiTotalPurchase', formatINR(purchase));
  setTxt('kpiPurchaseSub', `${purchaseCount} purchase bills`);
  setTxt('kpiReceivables', formatINR(receivables));
  setTxt('kpiReceivablesSub', `${openDebtorsCount} open debtors`);
  setTxt('kpiOverdue', formatINR(overdueAbove45));
  setTxt('kpiOverdueSub', `${critical90Parties} parties in 90+d`);

  setTxt('kpiBadgeSales', activeLabel);
  setTxt('kpiBadgePurchase', activeLabel);
  setTxt('dashboardSnapshotSubtitle', selectedMonth === 'all'
    ? `Live Tally data across ${monthlyList.length} active months`
    : `Live Tally turnover for ${activeLabel}`);

  setTxt('dashBucketUnder30', formatINR(sumU30));
  setTxt('dashBucket31to45', formatINR(sum31_45));
  setTxt('dashBucket46to60', formatINR(sum46_60));
  setTxt('dashBucket61to90', formatINR(sum61_90));
  setTxt('dashBucketOver90', formatINR(sum90p));

  setTxt('receivablesValue', formatINR(receivables));
  setTxt('payablesValue', formatINR(payables));

  renderIncomeExpenseChart(monthlyList);
  renderLiabilityDonut(receivables, payables);
  renderDashboardPriorityParties(debtorParties);
}

window.jumpToAgingBucket = function(bucketKey) {
  window.navigateToTab('payment-aging');
  setTimeout(() => {
    window.setAgingPartyType('debtor');
    window.setAgingDisplayMode('buckets');
    window.filterAgingByBucket(bucketKey);
  }, 50);
};

function renderDashboardPriorityParties(debtorParties) {
  const tbody = document.getElementById('dashPriorityTbody');
  const mobile = document.getElementById('dashPriorityMobileCards');
  if (!tbody || !mobile) return;

  const openList = debtorParties
    .filter(p => (p.netDue || 0) > 0)
    .map(p => ({ p, m: getPartyAgingMetrics(p) }))
    .sort((a, b) => (b.m.overdue45 - a.m.overdue45) || (b.m.oldestDays - a.m.oldestDays))
    .slice(0, 6);

  if (openList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#94A3B8;padding:24px;">All debtor accounts are cleared!</td></tr>`;
    mobile.innerHTML = `<div style="text-align:center;color:#94A3B8;padding:16px;">All debtor accounts are cleared!</div>`;
    return;
  }

  tbody.innerHTML = openList.map(({ p, m }) => `
    <tr>
      <td>
        <div class="td-bold">${escapeHtml(p.partyName)}</div>
        <div style="font-size:11px;color:#64748B;">${m.openBillsCount} open bill(s) &bull; Oldest: ${m.oldestDate}</div>
      </td>
      <td style="text-align:right;font-weight:800;">${formatINR(p.netDue)}</td>
      <td style="text-align:right;font-weight:800;color:${m.overdue45 > 0 ? '#DC2626' : '#059669'};">${m.overdue45 > 0 ? formatINR(m.overdue45) : '—'}</td>
      <td style="text-align:center;">${getAgeStatusLabel(m.oldestDays, false)} <span style="font-size:11px;font-weight:700;color:#475569;margin-left:4px;">(${m.oldestDays}d)</span></td>
      <td style="text-align:center;white-space:nowrap;">
        <button class="btn-download-sm" style="background:#16A34A;color:#fff;border:none;" onclick="openCustomerSettlementModal('${escapeJsStr(p.partyName)}')">Settle</button>
        <button class="btn-download-sm" style="background:#0F172A;color:#fff;border:none;" onclick="openPartyLedgerInBook('${escapeJsStr(p.partyName)}')">Ledger</button>
      </td>
    </tr>
  `).join('');

  mobile.innerHTML = openList.map(({ p, m }) => `
    <div class="mobile-data-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div style="min-width:0;">
          <div style="font-weight:800;font-size:13.5px;">${escapeHtml(p.partyName)}</div>
          <div style="font-size:11px;color:#64748B;">Oldest: ${m.oldestDate} (${m.oldestDays}d)</div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="font-weight:800;font-size:14.5px;color:#0F172A;">${formatINR(p.netDue)}</div>
          ${m.overdue45 > 0 ? `<div style="font-size:10.5px;font-weight:700;color:#DC2626;">&gt;45d: ${formatINR(m.overdue45)}</div>` : ''}
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <button class="btn-download-sm" style="flex:1;justify-content:center;background:#16A34A;color:#fff;border:none;padding:7px;" onclick="openCustomerSettlementModal('${escapeJsStr(p.partyName)}')">WhatsApp &amp; PDF</button>
        <button class="btn-download-sm" style="flex:1;justify-content:center;background:#0F172A;color:#fff;border:none;padding:7px;" onclick="openPartyLedgerInBook('${escapeJsStr(p.partyName)}')">Ledger</button>
      </div>
    </div>
  `).join('');
}

function renderIncomeExpenseChart(monthlyList) {
  const canvas = document.getElementById('incomeExpenseChart');
  if (!canvas || typeof Chart === 'undefined') return;
  const ctx = canvas.getContext('2d');
  if (state.charts.incomeExpense) state.charts.incomeExpense.destroy();

  const labels = monthlyList.map(m => m.shortLabel);
  const salesData = monthlyList.map(m => Math.round(m.sales));
  const purchaseData = monthlyList.map(m => Math.round(m.purchase));

  const limeGradient = ctx.createLinearGradient(0, 0, 0, 240);
  limeGradient.addColorStop(0, 'rgba(132, 204, 22, 0.35)');
  limeGradient.addColorStop(1, 'rgba(132, 204, 22, 0.0)');

  state.charts.incomeExpense = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Purchase',
          data: purchaseData,
          borderColor: '#8B5CF6',
          borderWidth: 3,
          borderDash: [6, 4],
          backgroundColor: 'transparent',
          tension: 0.35,
          pointRadius: 5,
          pointBackgroundColor: '#8B5CF6'
        },
        {
          label: 'Net Sales',
          data: salesData,
          borderColor: '#84CC16',
          borderWidth: 3,
          backgroundColor: limeGradient,
          fill: true,
          tension: 0.35,
          pointRadius: 4,
          pointBackgroundColor: '#84CC16'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => {
              const m = monthlyList[c.dataIndex];
              if (c.dataset.label === 'Net Sales' && m?.salesReturns > 0) {
                return ` Net Sales: ${formatINR(c.raw)} (Gross ${formatINR(m.grossSales)} - Return ${formatINR(m.salesReturns)})`;
              }
              return ` ${c.dataset.label}: ${formatINR(c.raw)}`;
            },
            footer: (items) => {
              const idx = items?.[0]?.dataIndex;
              if (idx === undefined || !monthlyList[idx]) return '';
              const m = monthlyList[idx];
              const gap = Math.round(m.sales - m.purchase);
              return `Gap (Sales - Purchase): ${gap >= 0 ? '+' : ''}${formatINR(gap)}`;
            }
          }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#94A3B8', font: { size: 11, weight: '600' } } },
        y: {
          grid: { color: '#F1F5F9' },
          ticks: {
            color: '#94A3B8',
            font: { size: 11, weight: '600' },
            callback: (val) => `₹${(val / 100000).toFixed(1)}L`
          }
        }
      }
    }
  });
}

function renderLiabilityDonut(receivables, payables) {
  const canvas = document.getElementById('liabilityDonutChart');
  if (!canvas || typeof Chart === 'undefined') return;
  const ctx = canvas.getContext('2d');
  if (state.charts.liabilityDonut) state.charts.liabilityDonut.destroy();

  state.charts.liabilityDonut = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Payables', 'Receivables'],
      datasets: [{
        data: [payables || 0, receivables || 0],
        backgroundColor: ['#A78BFA', '#A3E635'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (c) => ` ${c.label}: ${formatINR(c.raw)}` } }
      }
    }
  });
}

// ==========================================================================
// 2. AGING & PARTIES (DUAL MODE: 30/45/60/90+ BUCKETS VS EXACT DAYS)
// ==========================================================================
window.setAgingPartyType = function(type) {
  state.agingPartyType = type === 'creditor' ? 'creditor' : 'debtor';
  const btnD = document.getElementById('btnAgingPartyDebtor');
  const btnC = document.getElementById('btnAgingPartyCreditor');
  if (btnD) btnD.classList.toggle('active', state.agingPartyType === 'debtor');
  if (btnC) btnC.classList.toggle('active', state.agingPartyType === 'creditor');
  renderPaymentAgingView();
};

window.setAgingDisplayMode = function(mode) {
  state.agingDisplayMode = mode === 'days' ? 'days' : 'buckets';
  try { localStorage.setItem('skil_aging_mode', state.agingDisplayMode); } catch {}
  const btnBuckets = document.getElementById('btnAgingModeBuckets');
  const btnDays = document.getElementById('btnAgingModeDays');
  if (btnBuckets) btnBuckets.classList.toggle('active', state.agingDisplayMode === 'buckets');
  if (btnDays) btnDays.classList.toggle('active', state.agingDisplayMode === 'days');
  renderPaymentAgingView();
};

window.filterAgingByBucket = function(bucketKey) {
  state.agingFilterMode = (state.agingFilterMode === bucketKey) ? 'all' : bucketKey;
  renderPaymentAgingView();
};

function renderPaymentAgingView() {
  const isDebtor = state.agingPartyType !== 'creditor';
  const groupData = (isDebtor ? state.aging?.debtors : state.aging?.creditors) || { summary: {}, parties: [] };
  const parties = groupData.parties || [];
  const currentMode = state.agingDisplayMode === 'days' ? 'days' : 'buckets';

  const btnBuckets = document.getElementById('btnAgingModeBuckets');
  const btnDays = document.getElementById('btnAgingModeDays');
  if (btnBuckets) btnBuckets.classList.toggle('active', currentMode === 'buckets');
  if (btnDays) btnDays.classList.toggle('active', currentMode === 'days');

  const btnD = document.getElementById('btnAgingPartyDebtor');
  const btnC = document.getElementById('btnAgingPartyCreditor');
  if (btnD) btnD.classList.toggle('active', isDebtor);
  if (btnC) btnC.classList.toggle('active', !isDebtor);

  // Sync bucket card highlight & filter pills
  const cardMap = {
    under30: 'cardBucketUnder30',
    '31to45': 'cardBucket31to45',
    '46to60': 'cardBucket46to60',
    '61to90': 'cardBucket61to90',
    over90: 'cardBucketOver90'
  };
  document.querySelectorAll('.bucket-kpi-card').forEach(c => c.classList.remove('bucket-active'));
  if (cardMap[state.agingFilterMode]) {
    document.getElementById(cardMap[state.agingFilterMode])?.classList.add('bucket-active');
  }
  document.querySelectorAll('#view-payment-aging .filter-strip .segment-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-aging-filter') === state.agingFilterMode);
  });

  // Compute live totals from parties
  let totalOutstanding = 0;
  let totU30 = 0, tot31_45 = 0, tot46_60 = 0, tot61_90 = 0, tot90p = 0;
  let b30 = 0, b45 = 0, b60 = 0, b90 = 0, b90p = 0;
  let globalOldestDays = 0, globalOldestDate = '—';

  const enriched = parties.map(p => {
    const m = getPartyAgingMetrics(p);
    if ((p.netDue || 0) > 0) {
      totalOutstanding += p.netDue;
      totU30 += m.u30;
      tot31_45 += m.d31_45;
      tot46_60 += m.d46_60;
      tot61_90 += m.d61_90;
      tot90p += m.o90;
      b30 += m.c30; b45 += m.c45; b60 += m.c60; b90 += m.c90; b90p += m.c90p;
      if (m.oldestDays > globalOldestDays) {
        globalOldestDays = m.oldestDays;
        globalOldestDate = m.oldestDate;
      }
    }
    return { p, m };
  });

  const dueCount = enriched.filter(x => (x.p.netDue || 0) > 0).length;
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };

  setTxt('agingHeroBadge', isDebtor ? 'DEBTORS AGING' : 'CREDITORS AGING');
  if (state.aging?.asOfDate) {
    const dt = new Date(state.aging.asOfDate);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    setTxt('valAgingAsOfDate', `As of ${String(dt.getUTCDate()).padStart(2, '0')}-${months[dt.getUTCMonth()]}-${dt.getUTCFullYear()}`);
  }
  setTxt('valAgingTotalReceivables', formatINR(totalOutstanding));
  setTxt('valAgingPartiesCount', `${dueCount} / ${parties.length}`);
  setTxt('lblAgingCdStake', isDebtor ? '5% CD Window (≤30d)' : '3% CD Window (≤30d)');
  setTxt('valAgingCdAtStake', formatINR(totU30 * (isDebtor ? 0.05 : 0.03)));
  setTxt('subAgingCdStake', `On ${b30} bills ≤30 days`);
  setTxt('valAgingOldestBill', globalOldestDate);
  setTxt('valAgingOldestDays', `${globalOldestDays} days elapsed`);
  setTxt('pillBucket30', isDebtor ? '5% CD' : '3% CD');

  setTxt('valBucketUnder30', formatINR(totU30));
  setTxt('subBucketUnder30', `${b30} open bill(s)`);
  setTxt('valBucket31to45', formatINR(tot31_45));
  setTxt('subBucket31to45', `${b45} open bill(s)`);
  setTxt('valBucket46to60', formatINR(tot46_60));
  setTxt('subBucket46to60', `${b60} open bill(s)`);
  setTxt('valBucket61to90', formatINR(tot61_90));
  setTxt('subBucket61to90', `${b90} open bill(s)`);
  setTxt('valBucketOver90', formatINR(tot90p));
  setTxt('subBucketOver90', `${b90p} open bill(s)`);

  setTxt('agingTableTitle', currentMode === 'days'
    ? `${isDebtor ? 'Debtors' : 'Creditors'} — Exact Days Elapsed`
    : `${isDebtor ? 'Debtors' : 'Creditors'} — 30 / 45 / 60 / 90+ Buckets`);

  // Filter & Sort
  const query = (document.getElementById('agingPartySearchInput')?.value || '').toLowerCase().trim();
  const fMode = state.agingFilterMode || 'all';
  const filtered = enriched.filter(({ p, m }) => {
    if (query && !(p.partyName || '').toLowerCase().includes(query) && !(p.state || '').toLowerCase().includes(query)) {
      return false;
    }
    const isDue = (p.netDue || 0) > 0;
    if (fMode === 'due') return isDue;
    if (fMode === 'cleared') return !isDue;
    if (fMode === 'under30') return isDue && m.u30 > 0;
    if (fMode === '31to45') return isDue && m.d31_45 > 0;
    if (fMode === '46to60') return isDue && m.d46_60 > 0;
    if (fMode === '61to90') return isDue && m.d61_90 > 0;
    if (fMode === 'over90') return isDue && m.o90 > 0;
    return true;
  });

  const sortMode = document.getElementById('agingSortSelect')?.value || 'balance';
  filtered.sort((a, b) => {
    if (sortMode === 'days') return b.m.oldestDays - a.m.oldestDays || (b.p.netDue || 0) - (a.p.netDue || 0);
    if (sortMode === 'name') return (a.p.partyName || '').localeCompare(b.p.partyName || '');
    return (b.p.netDue || 0) - (a.p.netDue || 0);
  });

  // Render Desktop Table Header & Body
  const thead = document.getElementById('partyAgingThead');
  const tbody = document.getElementById('partyAgingTbody');
  const mobileContainer = document.getElementById('partyAgingMobileCards');
  if (!thead || !tbody || !mobileContainer) return;

  if (currentMode === 'days') {
    thead.innerHTML = `
      <tr>
        <th>PARTY</th>
        <th style="text-align: right;">NET DUE</th>
        <th>OLDEST BILL</th>
        <th style="text-align: center;">DAYS ELAPSED</th>
        <th style="text-align: center;">AGE BAND</th>
        <th style="text-align: center;">OPEN BILLS</th>
        <th style="text-align: center;">ACTIONS</th>
      </tr>
    `;
  } else {
    thead.innerHTML = `
      <tr>
        <th>PARTY</th>
        <th style="text-align: right;">NET DUE</th>
        <th style="text-align: right;">0–30d</th>
        <th style="text-align: right;">31–45d</th>
        <th style="text-align: right;">46–60d</th>
        <th style="text-align: right;">61–90d</th>
        <th style="text-align: right;">90+d</th>
        <th style="text-align: center;">ACTIONS</th>
      </tr>
    `;
  }

  const colSpan = currentMode === 'days' ? 7 : 8;
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${colSpan}" style="text-align:center;color:#94A3B8;padding:28px;">No matching parties found.</td></tr>`;
    mobileContainer.innerHTML = `<div class="card-white" style="text-align:center;color:#94A3B8;padding:24px;">No matching parties found.</div>`;
    return;
  }

  tbody.innerHTML = filtered.map(({ p, m }, idx) => {
    const isCleared = (p.netDue || 0) <= 0;
    const bills = p.bills || [];
    const rowId = `party-row-${idx}`;
    const drillId = `party-drill-${idx}`;
    const netLabel = isCleared
      ? (p.isAdvance ? `${formatINR(p.advanceAmount)} Adv` : '₹0 Cleared')
      : formatINR(p.netDue);

    const actionsHtml = `
      <div style="display:inline-flex;align-items:center;gap:5px;">
        ${!isCleared ? `
          <button class="btn-download-sm" style="background:#0284C7;color:#fff;border:none;" onclick="event.stopPropagation(); openAgingPdfForParty('${escapeJsStr(p.partyName)}', ${isDebtor})" title="Choose columns & Share Aging PDF">
            <i data-lucide="share-2" style="width:12px;height:12px;"></i> PDF
          </button>
        ` : ''}
        ${isDebtor && !isCleared ? `
          <button class="btn-download-sm" style="background:#16A34A;color:#fff;border:none;" onclick="event.stopPropagation(); openCustomerSettlementModal('${escapeJsStr(p.partyName)}')">
            <i data-lucide="message-circle" style="width:12px;height:12px;"></i> Settle
          </button>
        ` : ''}
        <button class="btn-download-sm" style="background:#0F172A;color:#fff;border:none;" onclick="event.stopPropagation(); openPartyLedgerInBook('${escapeJsStr(p.partyName)}')">
          Ledger
        </button>
        <button class="btn-icon-action" style="width:28px;height:28px;" onclick="event.stopPropagation(); togglePartyDrilldown('${rowId}', '${drillId}')">
          <i data-lucide="chevron-down" class="party-chevron-icon" id="chev-${rowId}" style="width:14px;height:14px;"></i>
        </button>
      </div>
    `;

    const mainRow = currentMode === 'days' ? `
      <tr class="party-row-main" id="${rowId}" onclick="togglePartyDrilldown('${rowId}', '${drillId}')">
        <td>
          <div style="font-weight:800;color:#0F172A;">${escapeHtml(p.partyName)}</div>
          <div style="font-size:11px;color:#64748B;">${escapeHtml(p.state || '')}</div>
        </td>
        <td style="text-align:right;font-weight:800;color:${isCleared ? '#16A34A' : '#0F172A'};">${netLabel}</td>
        <td style="font-weight:600;color:#334155;">${isCleared ? '—' : m.oldestDate}</td>
        <td style="text-align:center;">
          ${isCleared ? '<span class="badge-pill badge-success">0 Days</span>' : `<strong style="font-size:14px;color:${m.oldestDays > 45 ? '#DC2626' : '#0F172A'};">${m.oldestDays} Days</strong>`}
        </td>
        <td style="text-align:center;">${getAgeStatusLabel(m.oldestDays, isCleared)}</td>
        <td style="text-align:center;">${m.openBillsCount} / ${bills.length}</td>
        <td style="text-align:center;">${actionsHtml}</td>
      </tr>
    ` : `
      <tr class="party-row-main" id="${rowId}" onclick="togglePartyDrilldown('${rowId}', '${drillId}')">
        <td>
          <div style="font-weight:800;color:#0F172A;">${escapeHtml(p.partyName)}</div>
          <div style="font-size:11px;color:#64748B;">${m.openBillsCount} open &bull; Oldest: ${isCleared ? 'Settled' : m.oldestDays + 'd'}</div>
        </td>
        <td style="text-align:right;font-weight:800;color:${isCleared ? '#16A34A' : '#0F172A'};">${netLabel}</td>
        <td style="text-align:right;font-weight:700;color:${m.u30 > 0 ? '#059669' : '#94A3B8'};">${m.u30 > 0 ? formatINR(m.u30) : '—'}</td>
        <td style="text-align:right;font-weight:700;color:${m.d31_45 > 0 ? '#D97706' : '#94A3B8'};">${m.d31_45 > 0 ? formatINR(m.d31_45) : '—'}</td>
        <td style="text-align:right;font-weight:700;color:${m.d46_60 > 0 ? '#EA580C' : '#94A3B8'};">${m.d46_60 > 0 ? formatINR(m.d46_60) : '—'}</td>
        <td style="text-align:right;font-weight:700;color:${m.d61_90 > 0 ? '#E11D48' : '#94A3B8'};">${m.d61_90 > 0 ? formatINR(m.d61_90) : '—'}</td>
        <td style="text-align:right;font-weight:700;color:${m.o90 > 0 ? '#DC2626' : '#94A3B8'};">${m.o90 > 0 ? formatINR(m.o90) : '—'}</td>
        <td style="text-align:center;">${actionsHtml}</td>
      </tr>
    `;

    const drillRow = `
      <tr class="party-drilldown-row" id="${drillId}" style="display:none;">
        <td colspan="${colSpan}">
          <div class="party-drilldown-box">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;flex-wrap:wrap;gap:8px;">
              <strong style="font-size:13px;">Bill-by-Bill Aging — ${escapeHtml(p.partyName)}</strong>
              <span style="font-size:11.5px;color:#64748B;">${m.openBillsCount} open of ${bills.length} total bills</span>
            </div>
            <div class="table-responsive">
              <table class="biz-table" style="font-size:12px;">
                <thead>
                  <tr>
                    <th>BILL #</th>
                    <th>DATE</th>
                    <th style="text-align:right;">GROSS</th>
                    <th style="text-align:right;">UNPAID</th>
                    <th style="text-align:center;">DAYS</th>
                    <th style="text-align:center;">BUCKET</th>
                    <th style="text-align:center;">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  ${bills.length === 0 ? '<tr><td colspan="7" style="text-align:center;color:#94A3B8;">No bills found.</td></tr>' : bills.map(b => `
                    <tr>
                      <td style="font-weight:800;color:#0284C7;">#${escapeHtml(b.voucherNumber)}</td>
                      <td>${b.formattedDate || '—'}</td>
                      <td style="text-align:right;">${formatINR(b.amount)}</td>
                      <td style="text-align:right;font-weight:800;color:${b.unpaidAmount > 0 ? '#DC2626' : '#16A34A'};">${formatINR(b.unpaidAmount)}</td>
                      <td style="text-align:center;font-weight:700;">${b.daysElapsed || 0}d</td>
                      <td style="text-align:center;">${getBucketBadgeHtml(b.daysElapsed || 0)}</td>
                      <td style="text-align:center;"><span class="badge-pill ${b.unpaidAmount > 0 ? 'badge-danger' : 'badge-success'}">${b.status || (b.unpaidAmount > 0 ? 'OPEN' : 'PAID')}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </td>
      </tr>
    `;
    return mainRow + drillRow;
  }).join('');

  // Render Touch-Optimized Mobile Cards
  mobileContainer.innerHTML = filtered.map(({ p, m }, idx) => {
    const isCleared = (p.netDue || 0) <= 0;
    const bills = p.bills || [];
    const openBills = bills.filter(b => b.unpaidAmount > 0);
    const listId = `m-bills-${idx}`;

    return `
      <div class="party-card-mobile">
        <div class="party-card-header" onclick="toggleMobilePartyBills('${listId}')">
          <div style="min-width:0;">
            <div style="font-weight:800;font-size:14px;color:#0F172A;word-break:break-word;">${escapeHtml(p.partyName)}</div>
            <div style="font-size:11px;color:#64748B;margin-top:2px;">${m.openBillsCount} open / ${bills.length} bills ${p.state ? '&bull; ' + escapeHtml(p.state) : ''}</div>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <div style="font-size:15.5px;font-weight:800;color:${isCleared ? '#16A34A' : '#0F172A'};">
              ${isCleared ? (p.isAdvance ? formatINR(p.advanceAmount) + ' Adv' : '₹0') : formatINR(p.netDue)}
            </div>
            <span class="badge-pill ${isCleared ? 'badge-success' : 'badge-danger'}" style="font-size:9.5px;margin-top:3px;">
              ${isCleared ? 'CLEARED' : 'DUE'}
            </span>
          </div>
        </div>

        ${currentMode === 'days' ? `
          <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:10px;margin:10px 0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-size:11px;color:#64748B;">Oldest Open Bill</div>
              <strong style="font-size:12.5px;color:#0F172A;">${isCleared ? 'All Settled' : m.oldestDate}</strong>
            </div>
            <div style="text-align:right;">
              <div style="font-weight:800;font-size:14px;color:${m.oldestDays > 45 ? '#DC2626' : '#0F172A'};">${isCleared ? '0d' : m.oldestDays + ' Days'}</div>
              ${getAgeStatusLabel(m.oldestDays, isCleared)}
            </div>
          </div>
        ` : `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0;background:#F8FAFC;border:1px solid #E2E8F0;padding:8px 10px;border-radius:10px;font-size:11.5px;">
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B;">0–30d:</span><strong class="text-emerald">${m.u30 > 0 ? formatINR(m.u30) : '—'}</strong></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B;">31–45d:</span><strong class="text-amber">${m.d31_45 > 0 ? formatINR(m.d31_45) : '—'}</strong></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B;">46–60d:</span><strong class="text-orange">${m.d46_60 > 0 ? formatINR(m.d46_60) : '—'}</strong></div>
            <div style="display:flex;justify-content:space-between;"><span style="color:#64748B;">61–90d:</span><strong class="text-rose">${m.d61_90 > 0 ? formatINR(m.d61_90) : '—'}</strong></div>
            <div style="grid-column:span 2;display:flex;justify-content:space-between;border-top:1px dashed #CBD5E1;padding-top:4px;"><span style="color:#64748B;">90+ Days:</span><strong class="text-red">${m.o90 > 0 ? formatINR(m.o90) : '—'}</strong></div>
          </div>
        `}

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${!isCleared ? `
            <button class="btn-download-sm" style="flex:1;justify-content:center;background:#0284C7;color:#fff;border:none;padding:8px;" onclick="openAgingPdfForParty('${escapeJsStr(p.partyName)}', ${isDebtor})">
              <i data-lucide="share-2" style="width:13px;height:13px;"></i> Share PDF
            </button>
          ` : ''}
          ${isDebtor && !isCleared ? `
            <button class="btn-download-sm" style="flex:1;justify-content:center;background:#16A34A;color:#fff;border:none;padding:8px;" onclick="openCustomerSettlementModal('${escapeJsStr(p.partyName)}')">
              <i data-lucide="message-circle" style="width:13px;height:13px;"></i> Settle
            </button>
          ` : ''}
          <button class="btn-download-sm" style="flex:1;justify-content:center;background:#0F172A;color:#fff;border:none;padding:8px;" onclick="openPartyLedgerInBook('${escapeJsStr(p.partyName)}')">
            Ledger
          </button>
        </div>

        <div class="party-card-bills-toggle" onclick="toggleMobilePartyBills('${listId}')">
          <span>Inspect ${openBills.length} Open / ${bills.length} Bills</span>
          <i data-lucide="chevron-down" id="chev-${listId}" style="width:15px;height:15px;"></i>
        </div>
        <div class="party-mobile-bills-list" id="${listId}">
          ${(openBills.length > 0 ? openBills : bills).map(b => `
            <div class="party-mobile-bill-item">
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;">
                <strong>#${escapeHtml(b.voucherNumber)}</strong>
                <strong style="color:${b.unpaidAmount > 0 ? '#DC2626' : '#16A34A'};">${formatINR(b.unpaidAmount)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#64748B;margin-top:4px;">
                <span>${b.formattedDate || '—'} &bull; ${b.daysElapsed || 0}d</span>
                ${getBucketBadgeHtml(b.daysElapsed || 0)}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
  if (window.lucide) lucide.createIcons();
}

window.togglePartyDrilldown = function(rowId, drillId) {
  const row = document.getElementById(rowId);
  const drill = document.getElementById(drillId);
  const chev = document.getElementById(`chev-${rowId}`);
  if (!drill) return;
  const isOpen = drill.style.display !== 'none';
  drill.style.display = isOpen ? 'none' : 'table-row';
  if (row) row.classList.toggle('party-row-expanded', !isOpen);
  if (chev) chev.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
};

window.toggleMobilePartyBills = function(listId) {
  const list = document.getElementById(listId);
  const chev = document.getElementById(`chev-${listId}`);
  if (!list) return;
  const isOpen = list.classList.contains('open');
  list.classList.toggle('open', !isOpen);
  if (chev) chev.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
};

// ==========================================================================
// 3. CUSTOMER WHATSAPP SETTLEMENT & PDF DISPATCH MODAL
// ==========================================================================
window.openCustomerSettlementModal = function(partyName) {
  const modal = document.getElementById('customerSettlementModal');
  if (!modal) return;

  const parties = state.aging?.debtors?.parties || [];
  const p = parties.find(x => x.partyName === partyName) || { partyName, bills: [], netDue: 0, sessions: [] };

  const modalPartyName = document.getElementById('settleModalPartyName');
  if (modalPartyName) modalPartyName.innerText = p.partyName;
  const modalPartyMeta = document.getElementById('settleModalPartyMeta');
  if (modalPartyMeta) {
    modalPartyMeta.innerText = `GSTIN: ${p.gstin || 'Unregistered'} • Ledger Balance: ${formatINR(p.netDue || 0)}`;
  }

  const allBills = p.bills || [];
  const openBills = allBills.filter(b => (b.unpaidAmount || b.amount) > 0);
  const billsToTrack = openBills.length > 0 ? openBills : allBills;
  const sessions = p.sessions || [];

  const isKgn = p.partyName.toLowerCase().includes('k g n') || p.partyName.toLowerCase().includes('kgn');
  const initialOldMonth = isKgn ? 'August' : '';
  const initialOldAmt = isKgn ? 6113 : 0;

  const mappedBills = billsToTrack.map(b => {
    const isSepBill = isKgn ? (b.voucherNumber === 'SKIL-027' || b.voucherNumber === 'SKIL-028' || b.voucherNumber === 'SKIL-029') : true;
    return {
      ...b,
      checked: isSepBill,
      daysElapsed: b.daysElapsed || 0,
      gross: b.amount,
      settledAmount: b.settledAmount || 0,
      unpaidAmount: b.unpaidAmount !== undefined ? b.unpaidAmount : b.amount,
      taxable: b.taxableAmount || Math.round((b.amount / 1.05) * 100) / 100,
      cartons: b.cartons || 1
    };
  });

  const selectedBills = mappedBills.filter(b => b.checked);
  let autoPartPayment = selectedBills.reduce((sum, b) => sum + (b.settledAmount || 0), 0);
  if (isKgn) autoPartPayment = 100000;

  const txtOldMonth = document.getElementById('txtOldBalanceMonth');
  const txtOldAmt = document.getElementById('txtOldBalanceAmt');
  const txtPartPayment = document.getElementById('txtPartPaymentAmt');
  if (txtOldMonth) txtOldMonth.value = initialOldMonth;
  if (txtOldAmt) txtOldAmt.value = initialOldAmt > 0 ? initialOldAmt : '';
  if (txtPartPayment) txtPartPayment.value = autoPartPayment > 0 ? autoPartPayment : '';
  const advDetails = document.getElementById('settleAdvDetails');
  if (advDetails) advDetails.open = (initialOldAmt > 0 || autoPartPayment > 0);

  const badgeContainer = document.getElementById('settleSessionBadges');
  if (badgeContainer) {
    if (sessions.length > 0) {
      badgeContainer.innerHTML = sessions.map(sess => `
        <button type="button" class="btn-session-filter" onclick="selectSettlementSession(${sess.sessionNumber})" style="background:#F1F5F9;border:1px solid #CBD5E1;color:#0F172A;padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">
          Session ${sess.sessionNumber} (${sess.latestDate}) &bull; ${formatINR(sess.unpaidAmount > 0 ? sess.unpaidAmount : sess.grossAmount)}
        </button>
      `).join('') + `
        <button type="button" class="btn-session-filter" onclick="selectSettlementSession('all')" style="background:#0F172A;border:1px solid #0F172A;color:#FFFFFF;padding:4px 9px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">
          All Bills
        </button>
      `;
    } else {
      badgeContainer.innerHTML = '';
    }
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
  const txtPartPayment = document.getElementById('txtPartPaymentAmt');
  if (sessNum === 'all') {
    window.currentSettlement.bills.forEach(b => b.checked = true);
    const sumRecd = window.currentSettlement.bills.reduce((s, b) => s + (b.settledAmount || 0), 0);
    if (txtPartPayment) txtPartPayment.value = sumRecd > 0 ? sumRecd : '';
  } else {
    const targetSess = (window.currentSettlement.sessions || []).find(s => s.sessionNumber === sessNum);
    const billNums = targetSess ? targetSess.billNumbers : [];
    window.currentSettlement.bills.forEach(b => { b.checked = billNums.includes(b.voucherNumber); });
    const credits = targetSess ? (targetSess.creditsApplied || 0) : 0;
    if (txtPartPayment) txtPartPayment.value = credits > 0 ? credits : '';
  }
  renderSettlementChecklist();
  recalculateSettlement();
};

function renderSettlementChecklist() {
  const container = document.getElementById('settleBillsChecklist');
  if (!container || !window.currentSettlement) return;
  const bills = window.currentSettlement.bills || [];
  if (bills.length === 0) {
    container.innerHTML = '<div style="color:#94A3B8;text-align:center;padding:12px;">No pending invoices found.</div>';
    return;
  }
  container.innerHTML = bills.map((b, idx) => {
    const isOver45 = (b.daysElapsed || 0) > 45;
    return `
      <div class="settle-bill-row ${b.checked ? 'checked' : ''}" onclick="toggleSettleBill(${idx})" style="border:1px solid ${b.checked ? (isOver45 ? '#FCA5A5' : '#86EFAC') : '#E2E8F0'};background:${b.checked ? (isOver45 ? '#FEF2F2' : '#F0FDF4') : '#FFFFFF'};">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;">
          <input type="checkbox" ${b.checked ? 'checked' : ''} style="accent-color:${isOver45 ? '#DC2626' : '#16A34A'};pointer-events:none;">
          <div>
            <div style="font-weight:800;font-size:12.5px;color:#0F172A;">
              #${escapeHtml(b.voucherNumber)} <span style="font-size:11px;color:#64748B;font-weight:600;">(${b.cartons} CTN)</span>
            </div>
            <div style="font-size:11px;color:#64748B;">${b.formattedDate || b.date} &bull; ${b.daysElapsed || 0}d</div>
          </div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="font-weight:800;font-size:13px;color:${isOver45 ? '#DC2626' : '#0F172A'};">${formatINR(b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross)}</div>
          ${b.settledAmount > 0 ? `<div style="font-size:10px;color:#16A34A;">Paid: ${formatINR(b.settledAmount)}</div>` : ''}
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
  if (btn) btn.innerText = active ? 'Show All Invoices' : 'Filter: Overdue (>45d) Only';
  window.currentSettlement.bills.forEach(b => { b.checked = active ? (b.daysElapsed || 0) > 45 : true; });
  renderSettlementChecklist();
  recalculateSettlement();
};

function recalculateSettlement() {
  if (!window.currentSettlement) return;
  const selectedBills = (window.currentSettlement.bills || []).filter(b => b.checked);
  const applyCd = document.getElementById('chkApply5Cd')?.checked ?? true;
  const oldMonth = document.getElementById('txtOldBalanceMonth')?.value.trim() || '';
  const oldAmt = parseFloat(document.getElementById('txtOldBalanceAmt')?.value) || 0;
  const partPaymentAmt = parseFloat(document.getElementById('txtPartPaymentAmt')?.value) || 0;

  let grossSubtotal = 0, taxableSubtotal = 0, totalCartons = 0, latestBillTime = 0;
  selectedBills.forEach(b => {
    grossSubtotal += b.gross;
    totalCartons += (b.cartons || 1);
    if (applyCd) taxableSubtotal += b.taxable;
    const bDate = b.date ? (b.date.length === 8
      ? new Date(parseInt(b.date.slice(0, 4)), parseInt(b.date.slice(4, 6)) - 1, parseInt(b.date.slice(6, 8))).getTime()
      : new Date(b.date).getTime()) : 0;
    if (bDate > latestBillTime) latestBillTime = bDate;
  });

  const overdueAmountAbove45 = selectedBills.filter(b => (b.daysElapsed || 0) > 45)
    .reduce((sum, b) => sum + (b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross), 0);
  const currentAmountUnder45 = selectedBills.filter(b => (b.daysElapsed || 0) <= 45)
    .reduce((sum, b) => sum + (b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross), 0);

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setTxt('bannerOverdueAbove45Amt', formatINR(overdueAmountAbove45));
  setTxt('bannerCurrentUnder45Amt', formatINR(currentAmountUnder45));
  setTxt('bannerTotalLedgerAmt', formatINR(grossSubtotal));

  let cdDueDateStr = '';
  if (latestBillTime > 0) {
    const dDue = new Date(latestBillTime + 30 * 86400000);
    cdDueDateStr = `${String(dDue.getDate()).padStart(2, '0')}-${String(dDue.getMonth() + 1).padStart(2, '0')}-${dDue.getFullYear()}`;
  }

  const cdDeduction = applyCd ? Math.round(taxableSubtotal * 0.05 * 100) / 100 : 0;
  const netBills = Math.round((grossSubtotal - cdDeduction) * 100) / 100;
  const netBillsAfterPayment = Math.max(0, Math.round((netBills - partPaymentAmt) * 100) / 100);
  const finalPayable = Math.round((netBillsAfterPayment + oldAmt) * 100) / 100;

  setTxt('settleSelectedCount', selectedBills.length);
  setTxt('settleGrossSubtotal', formatINR(grossSubtotal));
  setTxt('settleTaxableSubtotal', formatINR(taxableSubtotal));
  setTxt('settleCdDeduction', `-${formatINR(cdDeduction)}`);
  setTxt('settleNetBills', formatINR(netBills));

  const rowPart = document.getElementById('mathPartPaymentRow');
  if (rowPart) {
    rowPart.style.display = partPaymentAmt > 0 ? 'flex' : 'none';
    setTxt('mathPartPaymentAmt', `-${formatINR(partPaymentAmt)}`);
  }
  const rowOld = document.getElementById('mathOldBalRow');
  if (rowOld) {
    rowOld.style.display = oldAmt > 0 ? 'flex' : 'none';
    setTxt('mathOldBalMonth', oldMonth || 'Prior');
    setTxt('mathOldBalAmt', `+${formatINR(oldAmt)}`);
  }
  setTxt('settleFinalPayable', formatINR(finalPayable));

  let waText = '';
  if ((state.statementStyle || 'biz') === 'biz') {
    const todayStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });
    if (overdueAmountAbove45 > 0) {
      waText = `Hello! This is a reminder that your account balance of *₹${Number(overdueAmountAbove45).toLocaleString('en-IN')}* was overdue as of *${todayStr}*.\n\n`;
      if (currentAmountUnder45 > 0) {
        waText += `*(Total balance: ₹${Number(grossSubtotal).toLocaleString('en-IN')}, of which ₹${Number(currentAmountUnder45).toLocaleString('en-IN')} is within 45 days)*\n\n`;
      }
    } else {
      waText = `Hello! Please find your Statement of Account from *SKIL LIFESTYLE LLP* as of *${todayStr}*.\n\n`;
    }
    waText += `📋 *Outstanding Bill-Wise Details:*\n\n`;
    selectedBills.forEach(b => {
      const tag = (b.daysElapsed || 0) > 45 ? `🔴 ${b.daysElapsed}d overdue` : `🟢 ${b.daysElapsed}d`;
      waText += `• *${b.formattedDate || b.date}* | *#${b.voucherNumber}*: *₹${Number(b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross).toLocaleString('en-IN')}* (${tag})\n`;
    });
    waText += `────────────────────────\n`;
    waText += `*Total Outstanding (${selectedBills.length} Bills): ₹${Number(grossSubtotal).toLocaleString('en-IN')}*\n`;
    if (applyCd && taxableSubtotal > 0) {
      waText += `*Less: 5% CD on Taxable (₹${Number(taxableSubtotal).toLocaleString('en-IN')}): -₹${Number(cdDeduction).toLocaleString('en-IN')}*\n`;
      waText += `👉 *TOTAL TO TRANSFER (with CD): ₹${Number(netBills).toLocaleString('en-IN')}*\n`;
    }
  } else {
    waText = `Dear ${window.currentSettlement.partyName},\n\nPlease find the settlement details for your pending bills:\n\n`;
    waText += `📦 *${selectedBills.length} Invoices (${totalCartons} CTN):*\n`;
    selectedBills.forEach(b => {
      waText += `• #${b.voucherNumber} (${b.cartons} CTN): *₹${Number(b.gross).toLocaleString('en-IN')}*\n`;
    });
    waText += `────────────────────────\n`;
    waText += `*Total of ${selectedBills.length} Bills: ₹${Number(grossSubtotal).toLocaleString('en-IN')}*\n`;
    waText += `*Less: 5% CD on Taxable (₹${Number(taxableSubtotal).toLocaleString('en-IN')}): -₹${Number(cdDeduction).toLocaleString('en-IN')}*\n`;
    waText += `👉 *Net for ${selectedBills.length} Bills: ₹${Number(netBills).toLocaleString('en-IN')}*\n\n`;
    if (partPaymentAmt > 0) {
      waText += `➖ *Less: Payment Received: -₹${Number(partPaymentAmt).toLocaleString('en-IN')}*\n\n`;
    }
    if (oldAmt > 0) {
      waText += `➕ *Add: Old ${oldMonth || 'Prior'} Balance: +₹${Number(oldAmt).toLocaleString('en-IN')}* (Net)\n`;
      waText += `────────────────────────\n`;
    }
    waText += `*👉 TOTAL TO TRANSFER: ₹${Number(finalPayable).toLocaleString('en-IN')}*\n`;
  }

  waText += `────────────────────────\n\n*Bank Details:*\nSKIL LIFESTYLE LLP\nUnion Bank of India | Rayagada\nA/c: *348621010000129*\nIFSC: *UBIN0934861*\n\nPlease process the transfer and share the screenshot so we can issue your CD credit note. Thank you! 🙏`;

  const txtPreview = document.getElementById('txtWhatsAppPreview');
  if (txtPreview) txtPreview.value = waText;

  window.currentSettlement.calculated = {
    grossSubtotal, taxableSubtotal, totalCartons, cdDeduction, netBills,
    partPaymentAmt, netBillsAfterPayment, oldMonth, oldAmt, finalPayable,
    cdDueDateStr, overdueAmountAbove45, currentAmountUnder45, waText
  };
}

const AGING_PDF_COLS_STORAGE_KEY = 'skil_aging_pdf_cols_v1';
const DEFAULT_AGING_PDF_COLS = {
  date: true,
  invoiceNo: true,
  amount: true,
  aging: true,
  dueDate: false,
  gross: false,
  paid: false,
  status: false,
  cdBox: false,
  bankFooter: false
};

function getAgingPdfColsFromStorage() {
  try {
    const raw = localStorage.getItem(AGING_PDF_COLS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_AGING_PDF_COLS, ...parsed };
    }
  } catch {}
  return { ...DEFAULT_AGING_PDF_COLS };
}

function applyAgingPdfColsToModal(cols) {
  const setChk = (id, val) => { const el = document.getElementById(id); if (el) el.checked = Boolean(val); };
  setChk('pdfColDate', cols.date);
  setChk('pdfColInvoiceNo', cols.invoiceNo);
  setChk('pdfColAmount', cols.amount);
  setChk('pdfColAging', cols.aging);
  setChk('pdfColDueDate', cols.dueDate);
  setChk('pdfColGross', cols.gross);
  setChk('pdfColPaid', cols.paid);
  setChk('pdfColStatus', cols.status);
  setChk('pdfOptCdBox', cols.cdBox);
  setChk('pdfOptBank', cols.bankFooter);
}

function readAgingPdfColsFromModal() {
  const isChk = (id) => Boolean(document.getElementById(id)?.checked);
  const cols = {
    date: isChk('pdfColDate'),
    invoiceNo: isChk('pdfColInvoiceNo'),
    amount: isChk('pdfColAmount'),
    aging: isChk('pdfColAging'),
    dueDate: isChk('pdfColDueDate'),
    gross: isChk('pdfColGross'),
    paid: isChk('pdfColPaid'),
    status: isChk('pdfColStatus'),
    cdBox: isChk('pdfOptCdBox'),
    bankFooter: isChk('pdfOptBank')
  };
  try { localStorage.setItem(AGING_PDF_COLS_STORAGE_KEY, JSON.stringify(cols)); } catch {}
  return cols;
}

function openAgingPdfColumnsModalWithContext(ctx) {
  window.activeAgingPdfContext = ctx;
  const modal = document.getElementById('agingPdfColumnsModal');
  if (!modal) return;
  const partyLbl = document.getElementById('pdfColModalPartyName');
  if (partyLbl) partyLbl.innerText = `${ctx.partyName} • ${ctx.bills.length} bill(s) • Total: ${formatINR(ctx.totalBalance)}`;
  const statusEl = document.getElementById('pdfColStatusMsg');
  if (statusEl) statusEl.style.display = 'none';
  applyAgingPdfColsToModal(getAgingPdfColsFromStorage());
  modal.style.display = 'flex';
  if (window.lucide) lucide.createIcons();
}

window.openAgingPdfForParty = function(partyName, isDebtor = true) {
  const parties = (isDebtor ? state.aging?.debtors?.parties : state.aging?.creditors?.parties) || [];
  const p = parties.find(x => x.partyName === partyName);
  if (!p) return;
  const allBills = p.bills || [];
  const openBills = allBills.filter(b => (b.unpaidAmount !== undefined ? b.unpaidAmount : b.amount) > 0);
  const bills = openBills.length > 0 ? openBills : allBills;
  const totalBalance = bills.reduce((sum, b) => sum + Number(b.unpaidAmount !== undefined ? b.unpaidAmount : b.amount || 0), 0);
  const taxableSubtotal = bills.reduce((sum, b) => sum + Number(b.taxableAmount || Math.round(((b.amount || 0) / 1.05) * 100) / 100), 0);
  const cdDeduction = Math.round(taxableSubtotal * 0.05 * 100) / 100;
  const netBills = Math.round((totalBalance - cdDeduction) * 100) / 100;

  openAgingPdfColumnsModalWithContext({
    partyName: p.partyName,
    party: p,
    bills,
    totalBalance,
    taxableSubtotal,
    cdDeduction,
    netBills,
    shareText: `Aging Statement for ${p.partyName} — Total Balance: ${formatINR(totalBalance)}`
  });
};

window.openAgingPdfFromSettlement = function() {
  if (!window.currentSettlement?.calculated) return;
  const { partyName, party } = window.currentSettlement;
  const { taxableSubtotal, cdDeduction, netBills, waText } = window.currentSettlement.calculated;
  const selectedBills = (window.currentSettlement.bills || []).filter(b => b.checked);
  if (selectedBills.length === 0) {
    alert('Please select at least one invoice first.');
    return;
  }
  const totalBalance = selectedBills.reduce((sum, b) => sum + Number(b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross || 0), 0);
  openAgingPdfColumnsModalWithContext({
    partyName,
    party,
    bills: selectedBills,
    totalBalance,
    taxableSubtotal,
    cdDeduction,
    netBills,
    shareText: waText
  });
};

function buildAgingStatementPdfHtml(ctx, cols) {
  const { partyName, party, bills, totalBalance, taxableSubtotal, cdDeduction, netBills } = ctx;
  const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const headers = [];
  if (cols.date) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:left;">Date</th>');
  if (cols.invoiceNo) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:left;">Invoice No.</th>');
  if (cols.gross) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:right;">Bill Amt (₹)</th>');
  if (cols.paid) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:right;">Paid (₹)</th>');
  if (cols.amount) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:right;">Amount (₹)</th>');
  if (cols.dueDate) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:center;">Due Date</th>');
  if (cols.aging) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:center;">Aging</th>');
  if (cols.status) headers.push('<th style="border:1px solid #334155;padding:7px 8px;text-align:center;">Status</th>');

  const colCount = headers.length;
  const rowsHtml = bills.map((b, idx) => {
    const unpaid = Number(b.unpaidAmount !== undefined ? b.unpaidAmount : (b.gross !== undefined ? b.gross : b.amount) || 0);
    const grossAmt = Number(b.gross !== undefined ? b.gross : b.amount || 0);
    const paidAmt = Number(b.settledAmount || Math.max(0, grossAmt - unpaid));
    const days = Number(b.daysElapsed || 0);
    const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    const cells = [];
    if (cols.date) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:left;white-space:nowrap;">${escapeHtml(b.formattedDate || b.date || '—')}</td>`);
    if (cols.invoiceNo) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:left;font-weight:700;color:#0F172A;">#${escapeHtml(b.voucherNumber || '—')}</td>`);
    if (cols.gross) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;">${formatINR(grossAmt)}</td>`);
    if (cols.paid) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;color:#15803D;">${paidAmt > 0 ? formatINR(paidAmt) : '—'}</td>`);
    if (cols.amount) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:right;font-weight:700;color:#0F172A;">${formatINR(unpaid)}</td>`);
    if (cols.dueDate) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;white-space:nowrap;">${escapeHtml(b.formattedDueDate || b.dueDate || '—')}</td>`);
    if (cols.aging) cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;font-weight:700;color:${days > 45 ? '#DC2626' : '#0F172A'};">${days}d</td>`);
    if (cols.status) {
      const tag = unpaid <= 0 ? 'PAID' : (days > 90 ? '90+d' : days > 60 ? '61-90d' : days > 45 ? '46-60d' : days > 30 ? '31-45d' : '0-30d');
      cells.push(`<td style="border:1px solid #CBD5E1;padding:6px 8px;text-align:center;font-size:10.5px;font-weight:700;">${tag}</td>`);
    }
    return `<tr style="background:${bg};">${cells.join('')}</tr>`;
  }).join('');

  return `
    <div id="pdfStatementRenderArea" style="font-family:'Segoe UI',Arial,sans-serif;color:#0F172A;background:#FFFFFF;width:720px;margin:0 auto;padding:20px;">
      <div style="border-bottom:2px solid #1E293B;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-end;">
        <div>
          <div style="font-size:17px;font-weight:800;color:#0F172A;letter-spacing:-0.2px;">SKIL LIFESTYLE LLP</div>
          <div style="font-size:10.5px;color:#475569;margin-top:2px;">GSTIN: 37AFZFS2777J1ZV &bull; Visakhapatnam</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:12px;font-weight:800;color:#1E293B;text-transform:uppercase;">Aging Statement</div>
          <div style="font-size:10.5px;color:#475569;">As of ${todayStr}</div>
        </div>
      </div>

      <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;padding:10px 12px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;">
        <div>
          <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">Party</div>
          <div style="font-size:13.5px;font-weight:800;color:#0F172A;">${escapeHtml(partyName)}</div>
          ${party?.gstin || party?.state ? `<div style="font-size:10.5px;color:#475569;margin-top:1px;">${party.gstin ? 'GSTIN: ' + escapeHtml(party.gstin) : ''} ${party.state ? '• ' + escapeHtml(party.state) : ''}</div>` : ''}
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">Total Balance (${bills.length} Bills)</div>
          <div style="font-size:16px;font-weight:800;color:#0F172A;">${formatINR(totalBalance)}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:11.5px;">
        <thead>
          <tr style="background:#1E293B;color:#FFFFFF;">${headers.join('')}</tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr style="background:#E2E8F0;font-weight:800;color:#0F172A;">
            <td colspan="${Math.max(1, colCount)}" style="border:1px solid #334155;padding:8px 10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span>TOTAL BALANCE (${bills.length} Bill${bills.length === 1 ? '' : 's'})</span>
                <span style="font-size:13.5px;">${formatINR(totalBalance)}</span>
              </div>
            </td>
          </tr>
        </tfoot>
      </table>

      ${cols.cdBox ? `
        <div style="background:#F0FDF4;border:1px solid #BBF7D0;border-radius:6px;padding:10px 14px;margin-bottom:12px;font-size:11.5px;">
          <div>Total Balance: <b>${formatINR(totalBalance)}</b></div>
          <div>Less 5% CD on Taxable (${formatINR(taxableSubtotal)}): <b>-${formatINR(cdDeduction)}</b></div>
          <div style="font-size:13px;font-weight:800;color:#15803D;margin-top:4px;">NET PAYABLE (WITH 5% CD): ${formatINR(netBills)}</div>
        </div>
      ` : ''}

      ${cols.bankFooter ? `
        <div style="font-size:10.5px;color:#475569;border-top:1px solid #CBD5E1;padding-top:10px;">
          <b>Bank Details:</b> SKIL LIFESTYLE LLP &bull; Union Bank of India | Rayagada &bull; <b>A/c:</b> 348621010000129 &bull; <b>IFSC:</b> UBIN0934861
        </div>
      ` : ''}
    </div>
  `;
}

window.executeAgingPdfExport = async function(mode = 'share') {
  const ctx = window.activeAgingPdfContext;
  if (!ctx) return;
  const cols = readAgingPdfColsFromModal();
  const hasTableCol = cols.date || cols.invoiceNo || cols.amount || cols.aging || cols.dueDate || cols.gross || cols.paid || cols.status;
  if (!hasTableCol) {
    alert('Please select at least one table column to include in the PDF.');
    return;
  }

  const statusEl = document.getElementById('pdfColStatusMsg');
  if (statusEl) {
    statusEl.innerText = mode === 'share' ? 'Preparing PDF to share...' : (mode === 'download' ? 'Saving PDF...' : 'Preparing print...');
    statusEl.style.display = 'block';
  }

  const todayTag = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\s+/g, '_');
  const cleanParty = safeFilePart(ctx.partyName || 'Party');
  const pdfFileName = `Aging_${cleanParty}_${todayTag}.pdf`;
  const html = buildAgingStatementPdfHtml(ctx, cols);

  try {
    await window.renderHtmlToPdfAndDispatch({
      html,
      filename: pdfFileName,
      mode,
      shareTitle: `Aging Statement - ${ctx.partyName}`,
      shareText: ctx.shareText || ''
    });
    const modal = document.getElementById('agingPdfColumnsModal');
    if (modal) modal.style.display = 'none';
  } catch (err) {
    alert('Could not generate PDF: ' + (err?.message || err));
  } finally {
    if (statusEl) statusEl.style.display = 'none';
  }
};

window.generateAndShareStatementPdf = async function(mode = 'share') {
  window.openAgingPdfFromSettlement(mode);
};

// ==========================================================================
// 4. 45-DAY DETAILED PARTY STATEMENT SHEET
// ==========================================================================
function formatShortDayMonth(isoOrCompact) {
  const s = String(isoOrCompact || '').replace(/-/g, '');
  if (s.length !== 8) return isoOrCompact || '—';
  return `${s.slice(6, 8)}/${s.slice(4, 6)}`;
}

function formatCompactVoucherRef(vchNo) {
  const s = String(vchNo || '').trim();
  if (!s) return '—';
  return '#' + s.replace(/^SKIL-?/i, '');
}

function formatSlashDate(isoStr) {
  if (!isoStr || isoStr.length < 10) return isoStr || '';
  return `${isoStr.slice(8, 10)}/${isoStr.slice(5, 7)}/${isoStr.slice(0, 4)}`;
}

function extractCityClean(ledger) {
  if (ledger.city) return ledger.city;
  const addr = ledger.address || '';
  const name = ledger.name || ledger.partyName || '';
  const match = addr.match(/City\/Town\/Village\s*:\s*([^,\n]+)/i);
  if (match && match[1].trim()) return match[1].trim();
  const towns = ['Rayagada', 'Malkangiri', 'Parvathipuram', 'Srikakulam', 'Vizianagaram', 'Visakhapatnam', 'Rajahmundry', 'Dhenkanal', 'Jajpur Road', 'Jajpur', 'Jharsuguda', 'Brajrajnagar', 'Nayagarh', 'Rajam', 'Anakapalli', 'Nellore', 'Sompeta'];
  for (const t of towns) {
    if (addr.toLowerCase().includes(t.toLowerCase()) || name.toLowerCase().includes(t.toLowerCase())) return t;
  }
  return ledger.state || '';
}

function compute45DayPartyStatement(groupParent = state.stmt45Group || 'Sundry Debtors') {
  const vouchers = state.rawVouchers || [];
  if (vouchers.length === 0 && state.statement45) {
    const pre = groupParent === 'Sundry Creditors' ? state.statement45.creditors : state.statement45.debtors;
    if (pre && pre.rows) return pre;
  }

  const endIso = state.ledgerData?.asOfDate || getLocalIsoDate(new Date());
  const startIso = addDaysIsoLocal(endIso, -45);
  const rawLedgers = (state.ledgers && state.ledgers.length > 0)
    ? state.ledgers
    : (state.aging?.[groupParent === 'Sundry Creditors' ? 'creditors' : 'debtors']?.parties || []).map(p => ({
        name: p.partyName, parent: groupParent, city: extractCityClean(p), state: p.state || '', gstin: p.gstin || '', openingBalance: 0
      }));
  const ledgers = rawLedgers.filter(l => !l.parent || l.parent === groupParent);

  const rows = ledgers.map(p => {
    const pName = p.name || p.partyName;
    const pLower = pName.toLowerCase();
    const pVchs = vouchers.filter(v =>
      (v.partyName && v.partyName.toLowerCase() === pLower) ||
      (v.ledgerEntries || []).some(le => le.ledgerName && le.ledgerName.toLowerCase() === pLower)
    ).sort((a, b) => String(a.date || '').replace(/-/g, '').localeCompare(String(b.date || '').replace(/-/g, '')));

    const rawOpen = Number(p.openingBalance) || 0;
    let preDr = rawOpen < 0 ? Math.abs(rawOpen) : 0;
    let preCr = rawOpen > 0 ? rawOpen : 0;
    const preBills = [], bills45d = [], payments45d = [];

    pVchs.forEach(v => {
      const compact = String(v.date || '').replace(/-/g, '').slice(0, 8);
      if (compact.length !== 8) return;
      const iso = `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`;
      const entries = (v.ledgerEntries || []).filter(le => le.ledgerName && le.ledgerName.toLowerCase() === pLower);
      let deltaDr = 0;
      if (entries.length > 0) {
        entries.forEach(le => {
          if (le.rawAmount !== undefined) deltaDr += -(Number(le.rawAmount) || 0);
          else deltaDr += (le.isDeemedPositive ? 1 : -1) * Math.abs(Number(le.amount) || 0);
        });
      } else {
        const amt = Number(v.amount) || 0;
        const isDr = v.voucherType === 'Sales' || v.voucherType === 'Payment' || v.voucherType === 'Debit Note';
        deltaDr = isDr ? amt : -amt;
      }

      const signedImpact = groupParent === 'Sundry Debtors' ? deltaDr : -deltaDr;
      const allOtherLedgers = (v.ledgerEntries || [])
        .filter(le => le.ledgerName && le.ledgerName.toLowerCase() !== pLower)
        .map(le => le.ledgerName);
      const hasUnionBank = allOtherLedgers.some(n => /union bank/i.test(n));
      const hasCash = allOtherLedgers.some(n => /^cash$/i.test(n.trim()) || /\bcash\b/i.test(n));
      const nar = v.narration || '';
      let modeHint = '';
      if (/upi/i.test(nar)) modeHint = 'UPI';
      else if (/rtgs/i.test(nar)) modeHint = 'RTGS';
      else if (/neft|imps/i.test(nar)) modeHint = 'NEFT';
      else if (/cash discount|cd/i.test(nar) && (v.voucherType || '').includes('Note')) modeHint = '5% CD';
      else if (hasCash) modeHint = 'Cash';
      else if (hasUnionBank) modeHint = 'Bank';

      const ctnMatch = nar.match(/(\d+)\s*(?:CTN|BOX|CS|CARTON)/i);
      const cartons = ctnMatch ? parseInt(ctnMatch[1], 10) : null;

      if (iso < startIso) {
        if (signedImpact > 0) {
          preDr += signedImpact;
          preBills.push({ date: iso, voucherType: v.voucherType, voucherNumber: v.voucherNumber, originalAmount: Math.round(signedImpact * 100) / 100, remainingAmount: Math.round(signedImpact * 100) / 100, cartons });
        } else if (signedImpact < 0) {
          preCr += Math.abs(signedImpact);
        }
      } else if (iso <= endIso) {
        if (signedImpact > 0) {
          bills45d.push({ date: iso, voucherType: v.voucherType, voucherNumber: v.voucherNumber, amount: Math.round(signedImpact * 100) / 100, cartons, narration: nar });
        } else if (signedImpact < 0) {
          payments45d.push({ date: iso, voucherType: v.voucherType, voucherNumber: v.voucherNumber, amount: Math.round(Math.abs(signedImpact) * 100) / 100, modeHint, narration: nar });
        }
      }
    });

    const openingBalance = Math.round((preDr - preCr) * 100) / 100;
    let crPool = preCr;
    preBills.forEach(b => {
      if (crPool <= 0) return;
      const alloc = Math.min(b.remainingAmount, crPool);
      b.remainingAmount = Math.round((b.remainingAmount - alloc) * 100) / 100;
      crPool = Math.round((crPool - alloc) * 100) / 100;
    });

    const openingBills = preBills.filter(b => b.remainingAmount > 0.01);
    const billsTotal45d = Math.round(bills45d.reduce((s, b) => s + b.amount, 0) * 100) / 100;
    const paymentsTotal45d = Math.round(payments45d.reduce((s, c) => s + c.amount, 0) * 100) / 100;
    const closingBalance = Math.round((openingBalance + billsTotal45d - paymentsTotal45d) * 100) / 100;

    return {
      partyName: pName,
      city: extractCityClean(p),
      state: p.state || '',
      gstin: p.gstin || '',
      openingBalance,
      openingBills,
      bills45d,
      billsTotal45d,
      payments45d,
      paymentsTotal45d,
      closingBalance
    };
  });

  rows.sort((a, b) => b.closingBalance - a.closingBalance);
  return {
    company: 'SKIL LIFESTYLE LLP',
    group: groupParent,
    periodStartIso: startIso,
    periodEndIso: endIso,
    periodLabel: `${formatSlashDate(startIso)} to ${formatSlashDate(endIso)}`,
    rows
  };
}

function formatStmtOpeningHtml(r, isPrint = false) {
  if (r.openingBalance === 0 && (!r.openingBills || r.openingBills.length === 0)) return `<div class="stmt45-dash">—</div>`;
  if (r.openingBalance < 0) {
    return `<div class="stmt45-stack"><div class="stmt45-line"><span class="stmt45-line-left"><span class="stmt45-tag tag-cn">ADV</span><span>Pre-45d Cr</span></span><span class="stmt45-amt" style="color:#059669;">-${formatINR(Math.abs(r.openingBalance))}</span></div></div>`;
  }
  const billLines = (r.openingBills || []).map(b => `
    <div class="stmt45-line">
      <span class="stmt45-line-left"><span class="stmt45-dt">${formatShortDayMonth(b.date)}</span><strong class="stmt45-ref">${formatCompactVoucherRef(b.voucherNumber)}</strong></span>
      <span class="stmt45-amt">${formatINR(b.remainingAmount)}</span>
    </div>
  `).join('');
  return `<div class="stmt45-stack">${billLines}<div class="stmt45-total-line"><span>Open (${r.openingBills.length})</span><span class="stmt45-amt">${formatINR(r.openingBalance)}</span></div></div>`;
}

function formatStmtBills45dHtml(r, isPrint = false) {
  if (!r.bills45d || r.bills45d.length === 0) return `<div class="stmt45-dash">—</div>`;
  const lines = r.bills45d.map(b => {
    const isPay = b.voucherType === 'Payment';
    const refHtml = isPay
      ? `<strong class="stmt45-ref">P-${b.voucherNumber}</strong><span class="stmt45-tag tag-pay">Pay</span>`
      : `<strong class="stmt45-ref">${formatCompactVoucherRef(b.voucherNumber)}</strong>`;
    return `
    <div class="stmt45-line">
      <span class="stmt45-line-left"><span class="stmt45-dt">${formatShortDayMonth(b.date)}</span>${refHtml}</span>
      <span class="stmt45-amt">${formatINR(b.amount)}</span>
    </div>
  `;
  }).join('');
  return `<div class="stmt45-stack">${lines}${r.bills45d.length > 1 || isPrint ? `<div class="stmt45-total-line"><span>Total (${r.bills45d.length})</span><span class="stmt45-amt">${formatINR(r.billsTotal45d)}</span></div>` : ''}</div>`;
}

function formatStmtPayments45dHtml(r, isPrint = false) {
  if (!r.payments45d || r.payments45d.length === 0) return `<div class="stmt45-dash">—</div>`;
  const lines = r.payments45d.map(c => {
    const isCn = c.voucherType === 'Credit Note';
    const isDn = c.voucherType === 'Debit Note';
    const isPay = c.voucherType === 'Payment';
    const modeLabel = c.modeHint === 'NEFT/RTGS' ? 'NEFT' : c.modeHint;
    const tag = isCn
      ? `<span class="stmt45-tag tag-cn">CN</span>`
      : (isDn ? `<span class="stmt45-tag tag-cn">DN</span>` : (modeLabel ? `<span class="stmt45-tag tag-mode">${modeLabel}</span>` : ''));
    const refLabel = (isCn || isDn)
      ? `#${c.voucherNumber}`
      : (c.voucherNumber ? `${isPay ? 'P' : 'R'}-${c.voucherNumber}` : c.voucherType);
    return `
      <div class="stmt45-line">
        <span class="stmt45-line-left"><span class="stmt45-dt">${formatShortDayMonth(c.date)}</span><strong class="stmt45-ref">${refLabel}</strong>${tag}</span>
        <span class="stmt45-amt" style="color:#059669;">${formatINR(c.amount)}</span>
      </div>
    `;
  }).join('');
  return `<div class="stmt45-stack">${lines}${r.payments45d.length > 1 || isPrint ? `<div class="stmt45-total-line"><span>Cr (${r.payments45d.length})</span><span class="stmt45-amt" style="color:#059669;">${formatINR(r.paymentsTotal45d)}</span></div>` : ''}</div>`;
}

window.setStmt45Group = function(group) {
  state.stmt45Group = group;
  document.getElementById('btnStmtGroupDebtor')?.classList.toggle('active', group === 'Sundry Debtors');
  document.getElementById('btnStmtGroupCreditor')?.classList.toggle('active', group === 'Sundry Creditors');
  render45DayStatementView();
};

function getFilteredStmt45Data() {
  const dataset = compute45DayPartyStatement(state.stmt45Group || 'Sundry Debtors');
  const hideZero = document.getElementById('chkStmtHideZero')?.checked ?? true;
  const query = (document.getElementById('stmt45SearchInput')?.value || '').toLowerCase().trim();
  const rows = dataset.rows.filter(r => {
    if (hideZero && r.openingBalance === 0 && r.billsTotal45d === 0 && r.paymentsTotal45d === 0 && r.closingBalance === 0) return false;
    if (query) {
      return r.partyName.toLowerCase().includes(query) || (r.city || '').toLowerCase().includes(query) || (r.state || '').toLowerCase().includes(query);
    }
    return true;
  });
  return { dataset, rows };
}

window.render45DayStatementView = function() {
  const { dataset, rows } = getFilteredStmt45Data();
  const periodEl = document.getElementById('stmt45PeriodText');
  if (periodEl) periodEl.innerText = `Period: ${dataset.periodLabel}`;

  const totOpen = rows.reduce((s, r) => s + r.openingBalance, 0);
  const totBills = rows.reduce((s, r) => s + r.billsTotal45d, 0);
  const totPay = rows.reduce((s, r) => s + r.paymentsTotal45d, 0);
  const totClose = rows.reduce((s, r) => s + r.closingBalance, 0);

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setTxt('stmt45KpiOpen', formatINR(totOpen));
  setTxt('stmt45KpiBills', formatINR(totBills));
  setTxt('stmt45KpiPayments', formatINR(totPay));
  setTxt('stmt45KpiClose', formatINR(totClose));

  const tbody = document.getElementById('stmt45Tbody');
  const tfoot = document.getElementById('stmt45Tfoot');
  const mobileList = document.getElementById('stmt45MobileList');
  if (!tbody || !mobileList) return;

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#94A3B8;padding:30px;">No matching parties found.</td></tr>`;
    if (tfoot) tfoot.innerHTML = '';
    mobileList.innerHTML = `<div class="card-white" style="text-align:center;color:#94A3B8;">No matching parties found.</div>`;
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const closeColor = r.closingBalance > 0 ? '#0F172A' : (r.closingBalance < 0 ? '#059669' : '#16A34A');
    const closeLabel = r.closingBalance < 0
      ? `-${formatINR(Math.abs(r.closingBalance))}<div style="font-size:9.5px;color:#059669;font-weight:700;">Advance Cr</div>`
      : (r.closingBalance === 0 ? `₹0<div style="font-size:9.5px;color:#16A34A;font-weight:700;">Cleared</div>` : formatINR(r.closingBalance));
    return `
      <tr>
        <td>
          <div class="stmt45-party-name">${escapeHtml(r.partyName)}</div>
          <div class="stmt45-party-loc">${escapeHtml(r.city)}${r.state ? ' • ' + escapeHtml(r.state) : ''}</div>
          ${r.gstin ? `<div class="stmt45-party-meta">${escapeHtml(r.gstin)}</div>` : ''}
        </td>
        <td>${formatStmtOpeningHtml(r, false)}</td>
        <td>${formatStmtBills45dHtml(r, false)}</td>
        <td>${formatStmtPayments45dHtml(r, false)}</td>
        <td class="stmt45-closing-cell" style="color:${closeColor};">${closeLabel}</td>
      </tr>
    `;
  }).join('');

  if (tfoot) {
    tfoot.innerHTML = `
      <tr style="background:#1E293B;color:#FFFFFF;font-weight:800;">
        <td style="padding:11px 12px;border:1px solid #334155;">TOTAL (${rows.length})</td>
        <td style="padding:11px 12px;border:1px solid #334155;text-align:right;font-family:monospace;">${formatINR(totOpen)}</td>
        <td style="padding:11px 12px;border:1px solid #334155;text-align:right;font-family:monospace;">${formatINR(totBills)}</td>
        <td style="padding:11px 12px;border:1px solid #334155;text-align:right;font-family:monospace;color:#A3E635;">${formatINR(totPay)}</td>
        <td style="padding:11px 12px;border:1px solid #334155;text-align:right;font-family:monospace;color:#FFFFFF;">${formatINR(totClose)}</td>
      </tr>
    `;
  }

  mobileList.innerHTML = rows.map(r => {
    const closeBadge = r.closingBalance > 0
      ? `<span style="font-size:15.5px;font-weight:800;color:#DC2626;font-family:monospace;">${formatINR(r.closingBalance)}</span>`
      : (r.closingBalance < 0
        ? `<span style="font-size:14.5px;font-weight:800;color:#059669;">-${formatINR(Math.abs(r.closingBalance))} (Adv)</span>`
        : `<span style="font-size:14.5px;font-weight:800;color:#16A34A;">₹0 Cleared</span>`);
    return `
      <div class="stmt45-mobile-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
          <div>
            <div class="stmt45-party-name">${escapeHtml(r.partyName)}</div>
            <div class="stmt45-party-loc">${escapeHtml(r.city)}${r.state ? ' • ' + escapeHtml(r.state) : ''}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:9.5px;font-weight:800;color:#64748B;text-transform:uppercase;">Closing</div>
            ${closeBadge}
          </div>
        </div>
        <div class="stmt45-mobile-sec"><div class="stmt45-mobile-sec-title">Opening (&gt;45d)</div>${formatStmtOpeningHtml(r, false)}</div>
        <div class="stmt45-mobile-sec"><div class="stmt45-mobile-sec-title">Bills (Dr) — Past 45d</div>${formatStmtBills45dHtml(r, false)}</div>
        <div class="stmt45-mobile-sec"><div class="stmt45-mobile-sec-title">Payments / CNs (Cr)</div>${formatStmtPayments45dHtml(r, false)}</div>
      </div>
    `;
  }).join('');
};

function getStmt45PrintStyles() {
  return `
    @page { size: A4 portrait; margin: 7mm 7mm 8mm 7mm; }
    .print-stmt-sheet { font-family: 'Segoe UI', system-ui, -apple-system, Arial, sans-serif; color: #0F172A; width: 100%; }
    .print-stmt-header { text-align: center; margin-bottom: 5px; }
    .print-stmt-title { font-size: 14pt; font-weight: 800; color: #0F172A; letter-spacing: -0.2px; }
    .print-stmt-sub { font-size: 8.5pt; color: #475569; margin-top: 1px; }
    .print-stmt-meta { display: flex; justify-content: space-between; align-items: center; font-size: 9pt; font-weight: 700; color: #1E293B; margin: 5px 0 6px; border-bottom: 1.5px solid #1E293B; padding-bottom: 4px; }
    .print-stmt-table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 8pt; font-variant-numeric: tabular-nums; }
    .print-stmt-table thead { display: table-header-group; }
    .print-stmt-table tr { break-inside: avoid; page-break-inside: avoid; }
    .print-stmt-table th { background: #1E293B !important; color: #FFFFFF !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 5.5px 6px; border: 1px solid #334155; font-size: 7.8pt; font-weight: 700; text-transform: uppercase; text-align: left; letter-spacing: 0.2px; }
    .print-stmt-table td { padding: 5px 6px; border: 1px solid #CBD5E1; vertical-align: top; word-wrap: break-word; }
    .print-stmt-table tbody tr:nth-child(even) td { background: #F8FAFC !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .print-stmt-party { font-weight: 800; font-size: 8.5pt; line-height: 1.2; color: #0F172A; }
    .print-stmt-city { font-size: 7.6pt; color: #475569; font-weight: 600; margin-top: 1.5px; }
    .print-stmt-close { text-align: right; font-weight: 800; font-size: 8.8pt; white-space: nowrap; font-variant-numeric: tabular-nums; }
    .print-stmt-table .stmt45-stack { display: flex; flex-direction: column; gap: 1.5px; }
    .print-stmt-table .stmt45-line { display: flex; align-items: center; justify-content: space-between; gap: 4px; font-size: 8pt; line-height: 1.28; padding-bottom: 1px; border-bottom: 0.5px solid #F1F5F9; }
    .print-stmt-table .stmt45-line:last-of-type { border-bottom: none; padding-bottom: 0; }
    .print-stmt-table .stmt45-line-left { display: inline-flex; align-items: center; gap: 3px; flex-wrap: nowrap; white-space: nowrap; min-width: 0; overflow: hidden; }
    .print-stmt-table .stmt45-dt { font-size: 7.6pt; color: #64748B; min-width: 24px; display: inline-block; }
    .print-stmt-table .stmt45-ref { font-size: 8pt; font-weight: 700; color: #0F172A; }
    .print-stmt-table .stmt45-amt { font-family: inherit; font-weight: 600; font-size: 8.1pt; color: #0F172A; white-space: nowrap; flex-shrink: 0; font-variant-numeric: tabular-nums; }
    .print-stmt-table .stmt45-tag { font-size: 6.5pt; font-weight: 800; padding: 0.5px 3px; border-radius: 3px; line-height: 1.15; letter-spacing: 0.1px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .print-stmt-table .tag-cn { background: #DCFCE7 !important; color: #166534 !important; }
    .print-stmt-table .tag-pay { background: #FEE2E2 !important; color: #991B1B !important; }
    .print-stmt-table .tag-mode { background: #EFF6FF !important; color: #1E40AF !important; }
    .print-stmt-table .stmt45-total-line { margin-top: 2.5px; padding-top: 2.5px; border-top: 1px solid #64748B; display: flex; justify-content: space-between; gap: 4px; font-size: 8pt; font-weight: 800; color: #0F172A; white-space: nowrap; }
    .print-stmt-table .stmt45-dash { text-align: center; color: #94A3B8; font-weight: 600; padding-top: 2px; font-size: 8pt; }
    .print-stmt-table tfoot { display: table-row-group; }
    .print-stmt-tfoot td { background: #E2E8F0 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 6px; border: 1px solid #334155; font-weight: 800; font-size: 8.6pt; font-variant-numeric: tabular-nums; }
  `;
}

function buildPrintable45DaySheetHtml() {
  const { dataset, rows } = getFilteredStmt45Data();
  const totOpen = rows.reduce((s, r) => s + r.openingBalance, 0);
  const totBills = rows.reduce((s, r) => s + r.billsTotal45d, 0);
  const totPay = rows.reduce((s, r) => s + r.paymentsTotal45d, 0);
  const totClose = rows.reduce((s, r) => s + r.closingBalance, 0);
  const nowStr = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  const groupLabel = dataset.group === 'Sundry Creditors' ? 'SUPPLIERS' : 'DISTRIBUTORS';

  return `
    <div class="print-stmt-sheet">
      <div class="print-stmt-header">
        <div class="print-stmt-title">SKIL LIFESTYLE LLP, Rayagada</div>
        <div class="print-stmt-sub">Updated: ${nowStr} &bull; 45-Day Detailed Party Statement</div>
      </div>
      <div class="print-stmt-meta">
        <span>Group: ${groupLabel} (${rows.length} Accounts)</span>
        <span>Period: ${dataset.periodLabel}</span>
      </div>
      <table class="print-stmt-table">
        <thead>
          <tr>
            <th style="width:20%;">Party Name</th>
            <th style="width:22%;">Old (&gt;45d)</th>
            <th style="width:21%;">Bills (Dr) &mdash; 45d</th>
            <th style="width:24%;">Payments / CN (Cr)</th>
            <th style="width:13%;text-align:right;">Closing</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => {
            const closeColor = r.closingBalance < 0 ? '#059669' : (r.closingBalance === 0 ? '#16A34A' : '#0F172A');
            const closeTxt = r.closingBalance < 0
              ? `-${formatINR(Math.abs(r.closingBalance))}<div style="font-size:7pt;font-weight:700;color:#059669;">Adv Cr</div>`
              : (r.closingBalance === 0 ? `₹0<div style="font-size:7pt;font-weight:700;color:#16A34A;">Cleared</div>` : formatINR(r.closingBalance));
            return `
              <tr>
                <td><div class="print-stmt-party">${escapeHtml(r.partyName)}</div><div class="print-stmt-city">${escapeHtml(r.city)}</div></td>
                <td>${formatStmtOpeningHtml(r, true)}</td>
                <td>${formatStmtBills45dHtml(r, true)}</td>
                <td>${formatStmtPayments45dHtml(r, true)}</td>
                <td class="print-stmt-close" style="color:${closeColor};">${closeTxt}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr class="print-stmt-tfoot">
            <td>TOTAL (${rows.length})</td>
            <td style="text-align:right;">${formatINR(totOpen)}</td>
            <td style="text-align:right;">${formatINR(totBills)}</td>
            <td style="text-align:right;color:#065F46;">${formatINR(totPay)}</td>
            <td style="text-align:right;">${formatINR(totClose)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  `;
}

window.print45DayStatementPdf = function() {
  const printContainer = document.getElementById('printStatementContainer');
  if (!printContainer) return;
  printContainer.innerHTML = buildPrintable45DaySheetHtml();
  window.skilTriggerPrint('SKIL_45Day_Party_Statement');
};

window.openAndPrint45DaySheet = function() {
  window.navigateToTab('party-statement-45d');
  setTimeout(() => window.print45DayStatementPdf(), 250);
};

window.download45DayStatementHtml = function() {
  const inner = buildPrintable45DaySheetHtml();
  const fullHtml = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SKIL 45-Day Statement</title><style>body{font-family:'Segoe UI',system-ui,Arial,sans-serif;color:#0F172A;margin:14px auto;max-width:196mm;background:#fff}${getStmt45PrintStyles()}@media print{.toolbar{display:none!important}body{margin:0;max-width:none}}</style></head><body><div class="toolbar" style="text-align:right;margin-bottom:10px;"><button onclick="window.print()" style="background:#0F172A;color:#fff;border:none;padding:8px 14px;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save A4 PDF</button></div>${inner}</body></html>`;
  triggerBlobDownload(fullHtml, 'text/html;charset=utf-8', `SKIL_45Day_Statement_${getLocalIsoDate()}.html`);
};

// ==========================================================================
// 5. LEDGER BOOK & POINT-IN-TIME STATEMENT ENGINE
// ==========================================================================
async function ensureLedgerDataLoaded() {
  if (state.ledgerData && Array.isArray(state.ledgerData.parties)) return state.ledgerData;
  const loaded = await smartFetch('/api/data/ledger-data', 'ledger-data.json');
  if (loaded && Array.isArray(loaded.parties)) state.ledgerData = loaded;
  return state.ledgerData;
}

function getFallbackPartyRecord(ledgerName) {
  const targetLower = String(ledgerName || '').trim().toLowerCase();
  const ledgerMeta = (state.ledgers || []).find(l => (l.name || '').trim().toLowerCase() === targetLower) || {};
  const vchs = (state.rawVouchers || []).filter(v =>
    (v.partyName && v.partyName.trim().toLowerCase() === targetLower) ||
    (v.ledgerEntries || []).some(le => le.ledgerName && le.ledgerName.trim().toLowerCase() === targetLower)
  ).sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));

  const openRaw = Number(ledgerMeta.openingBalance || 0);
  let runSigned = openRaw < 0 ? Math.abs(openRaw) : -openRaw;
  const transactions = vchs.map(v => {
    const entries = (v.ledgerEntries || []).filter(le => le.ledgerName && le.ledgerName.trim().toLowerCase() === targetLower);
    let debit = 0, credit = 0;
    if (entries.length > 0) {
      entries.forEach(le => {
        const val = le.rawAmount !== undefined ? Number(le.rawAmount) : Number(le.amount || 0);
        if (val < 0) debit += Math.abs(val);
        else if (val > 0) credit += val;
      });
    } else {
      const amt = Math.abs(Number(v.amount || 0));
      if (v.voucherType === 'Sales' || v.voucherType === 'Payment' || v.voucherType === 'Debit Note') debit = amt;
      else credit = amt;
    }
    const iso = String(v.date || '').length === 8
      ? `${v.date.slice(0, 4)}-${v.date.slice(4, 6)}-${v.date.slice(6, 8)}`
      : String(v.date || '').slice(0, 10);
    runSigned += (debit - credit);
    return {
      date: iso, formattedDate: fmtDmyDash(iso), voucherType: v.voucherType, voucherNumber: v.voucherNumber || '',
      reference: v.reference || '', narration: v.narration || '',
      debit: Math.round(debit * 100) / 100, credit: Math.round(credit * 100) / 100,
      runningSigned: Math.round(runSigned * 100) / 100
    };
  });

  return {
    partyName: ledgerMeta.name || ledgerName, group: ledgerMeta.parent || 'Ledger',
    category: (ledgerMeta.parent || '').toLowerCase().includes('debtor') ? 'debtor' : ((ledgerMeta.parent || '').toLowerCase().includes('creditor') ? 'creditor' : 'other'),
    city: '', state: ledgerMeta.state || '', gstin: ledgerMeta.gstin || '', mobile: ledgerMeta.mobile || '',
    openingBalance: openRaw, bills: [], settlements: [], transactions
  };
}

function computePointInTimeLedger(ledgerName, asOfIso, fromIso = '') {
  const targetLower = String(ledgerName || '').trim().toLowerCase();
  const baseParty = (state.ledgerData?.parties || []).find(p => (p.partyName || '').trim().toLowerCase() === targetLower)
    || getFallbackPartyRecord(ledgerName);
  const effAsOf = asOfIso || state.ledgerData?.asOfDate || getLocalIsoDate();
  const effFrom = fromIso && fromIso <= effAsOf ? fromIso : '';

  const openRaw = Number(baseParty.openingBalance || 0);
  let openingSigned = Math.round((openRaw < 0 ? Math.abs(openRaw) : -openRaw) * 100) / 100;
  const allUpTo = (baseParty.transactions || []).filter(t => !t.date || t.date <= effAsOf);
  const inRange = [];

  for (const t of allUpTo) {
    const debit = Number(t.debit || 0), credit = Number(t.credit || 0);
    if (effFrom && t.date < effFrom) openingSigned = Math.round((openingSigned + debit - credit) * 100) / 100;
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
      ...t, debit, credit, runningSigned,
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
    if (isDebtor) {
      if (cancelledAsOf) { cdStatus = 'CANCELLED'; cdAmount = 0; }
      else if (b.cdStatus === 'GIVEN' && b.cdCreditNoteDate && b.cdCreditNoteDate <= effAsOf) cdStatus = 'GIVEN';
      else { cdStatus = 'PENDING'; cdAmount = Math.round((b.taxableAmount || 0) * 0.05); }
    }
    return {
      ...b, agingDaysFromBilling: agingDays, cdStatus, cdAmount,
      settledAmount: cancelledAsOf ? b.grossAmount : 0,
      unpaidAmount: cancelledAsOf ? 0 : b.grossAmount,
      status: cancelledAsOf ? 'CANCELLED' : 'OPEN'
    };
  });

  if (isDebtor || isCreditor) {
    let fifoPool = 0;
    for (const s of rawSettlements) {
      if (isDebtor && baseParty.partyName === 'DELIGHT FOOT WEAR' && s.voucherType === 'Credit Note' && s.voucherNumber === '8') continue;
      fifoPool = Math.round((fifoPool + Number(s.amount || 0)) * 100) / 100;
    }
    const chron = [...bills].filter(b => b.status !== 'CANCELLED')
      .sort((a, b) => (a.billingDate || '').localeCompare(b.billingDate || '') || String(a.voucherNumber || '').localeCompare(String(b.voucherNumber || ''), undefined, { numeric: true }));
    for (const b of chron) {
      if (fifoPool <= 0.005) break;
      const alloc = Math.round(Math.min(b.grossAmount, fifoPool) * 100) / 100;
      b.settledAmount = alloc;
      b.unpaidAmount = Math.round((b.grossAmount - alloc) * 100) / 100;
      fifoPool = Math.round((fifoPool - alloc) * 100) / 100;
      b.status = b.unpaidAmount <= 0.5 ? 'PAID' : (alloc > 0 ? 'PARTIAL' : 'OPEN');
    }
  }

  bills.sort((a, b) => (b.billingDate || '').localeCompare(a.billingDate || ''));
  const activeBills = bills.filter(b => b.status !== 'CANCELLED');
  const openBills = activeBills.filter(b => b.unpaidAmount > 0.5);
  const oldestOpen = openBills.reduce((min, b) => (!min || b.billingDate < min.billingDate ? b : min), null);

  return {
    partyName: baseParty.partyName, group: baseParty.group || '', category: baseParty.category || 'other',
    city: baseParty.city || '', state: baseParty.state || '', gstin: baseParty.gstin || '',
    fromDate: effFrom || null, asOfDate: effAsOf,
    formattedFromDate: effFrom ? fmtDmyDash(effFrom) : 'Start (01-04-2026)', formattedAsOfDate: fmtDmyDash(effAsOf),
    openingSigned, openingBalance: Math.round(Math.abs(openingSigned) * 100) / 100,
    openingBalanceType: openingSigned > 0.005 ? 'Dr' : (openingSigned < -0.005 ? 'Cr' : 'Nil'),
    totalDebits, totalCredits,
    closingSigned: runningSigned, closingBalance: Math.round(Math.abs(runningSigned) * 100) / 100,
    balanceType: runningSigned > 0.005 ? 'Dr' : (runningSigned < -0.005 ? 'Cr' : 'Nil'),
    totalBillsActive: activeBills.length, totalCartons: activeBills.reduce((s, b) => s + (b.cartons || 0), 0),
    totalBilled: Math.round(activeBills.reduce((s, b) => s + (b.grossAmount || 0), 0) * 100) / 100,
    totalCdGiven: Math.round(activeBills.filter(b => b.cdStatus === 'GIVEN').reduce((s, b) => s + (b.cdAmount || 0), 0) * 100) / 100,
    totalCdPendingEstimate: Math.round(activeBills.filter(b => b.cdStatus === 'PENDING').reduce((s, b) => s + (b.cdAmount || 0), 0) * 100) / 100,
    oldestOpenAgingDays: oldestOpen ? oldestOpen.agingDaysFromBilling : 0,
    bills, transactions
  };
}

async function loadLedgerBookDropdown() {
  const select = document.getElementById('ledgerBookSelect');
  const triggerBtn = document.getElementById('ledgerDropdownBtn');
  const menu = document.getElementById('ledgerDropdownMenu');
  const searchInput = document.getElementById('ledgerSearchInput');
  const itemsList = document.getElementById('ledgerItemsList');
  const triggerText = document.getElementById('ledgerTriggerText');
  const fromInput = document.getElementById('ledgerFromDate');
  const asOfInput = document.getElementById('ledgerAsOfDate');

  await ensureLedgerDataLoaded();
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
      name: p.partyName, group: p.group || p.category,
      balanceLabel: p.closingBalance > 0 ? `${formatINR(p.closingBalance)} ${p.balanceType}` : 'Nil'
    }));
  } else {
    const set = new Set(['Union Bank Current A/c']);
    (state.ledgers || []).forEach(l => l.name && set.add(l.name.trim()));
    ledgerItems = Array.from(set).sort().map(name => ({ name, group: '', balanceLabel: '' }));
  }

  if (select) {
    select.innerHTML = `<option value="">Select Ledger...</option>` + ledgerItems.map(l => `<option value="${escapeHtml(l.name)}">${escapeHtml(l.name)}</option>`).join('');
  }
  if (!itemsList) return;

  function renderDropdownItems(filter = '') {
    const q = filter.toLowerCase().trim();
    const filtered = ledgerItems.filter(l => l.name.toLowerCase().includes(q) || (l.group || '').toLowerCase().includes(q));
    if (filtered.length === 0) {
      itemsList.innerHTML = `<div style="padding:12px;font-size:12px;color:#94A3B8;text-align:center;">No matching ledgers</div>`;
      return;
    }
    itemsList.innerHTML = filtered.map(l => {
      const sel = l.name === state.selectedLedger;
      return `
        <div class="dropdown-item ${sel ? 'selected' : ''}" data-ledger="${escapeHtml(l.name)}">
          <div style="min-width:0;">
            <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(l.name)}</div>
            ${l.group ? `<div style="font-size:10px;color:#64748B;">${escapeHtml(l.group)}${l.balanceLabel ? ' • ' + l.balanceLabel : ''}</div>` : ''}
          </div>
          ${sel ? '<i data-lucide="check" style="width:14px;height:14px;color:#0284C7;flex-shrink:0;"></i>' : ''}
        </div>
      `;
    }).join('');
    if (window.lucide) lucide.createIcons();
    itemsList.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        const ledger = item.getAttribute('data-ledger');
        state.selectedLedger = ledger;
        if (triggerText) triggerText.innerText = ledger;
        if (menu) menu.classList.remove('dropdown-open');
        loadLedgerStatement(ledger);
        renderDropdownItems(searchInput ? searchInput.value : '');
      });
    });
  }
  renderDropdownItems('');

  if (triggerBtn && menu) {
    triggerBtn.onclick = (e) => {
      e.stopPropagation();
      const isOpen = menu.classList.toggle('dropdown-open');
      if (isOpen && searchInput) {
        searchInput.value = '';
        renderDropdownItems('');
        setTimeout(() => searchInput.focus(), 50);
      }
    };
  }
  if (searchInput) {
    searchInput.oninput = (e) => renderDropdownItems(e.target.value);
    searchInput.onclick = (e) => e.stopPropagation();
  }
  if (!window._ledgerDropdownDocBound) {
    window._ledgerDropdownDocBound = true;
    document.addEventListener('click', (e) => {
      const cw = document.getElementById('ledgerCustomDropdown');
      const m = document.getElementById('ledgerDropdownMenu');
      if (cw && !cw.contains(e.target) && m) m.classList.remove('dropdown-open');
    });
  }

  const namesList = ledgerItems.map(x => x.name);
  if (!state.selectedLedger) {
    state.selectedLedger = namesList.includes('Union Bank Current A/c') ? 'Union Bank Current A/c' : (namesList[0] || '');
  }
  if (state.selectedLedger) {
    if (triggerText) triggerText.innerText = state.selectedLedger;
    loadLedgerStatement(state.selectedLedger);
  }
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
  if (state.selectedLedger) loadLedgerStatement(state.selectedLedger);
};

window.openPartyLedgerInBook = function(partyName) {
  state.selectedLedger = partyName;
  window.navigateToTab('ledger-book');
  setTimeout(() => {
    const triggerText = document.getElementById('ledgerTriggerText');
    if (triggerText) triggerText.innerText = partyName;
    loadLedgerStatement(partyName);
  }, 60);
};

async function loadLedgerStatement(ledgerName) {
  if (!ledgerName) return;
  await ensureLedgerDataLoaded();
  const fromIso = document.getElementById('ledgerFromDate')?.value || '';
  const asOfIso = document.getElementById('ledgerAsOfDate')?.value || state.ledgerData?.asOfDate || getLocalIsoDate();
  const report = computePointInTimeLedger(ledgerName, asOfIso, fromIso);
  state.currentLedgerReport = report;

  const openStr = report.openingBalance > 0 ? `${formatINR(report.openingBalance)} ${report.openingBalanceType}` : '₹0';
  const closeStr = report.closingBalance > 0 ? `${formatINR(report.closingBalance)} ${report.balanceType}` : '₹0 (Settled)';
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };

  setTxt('ledgerOpeningBalance', openStr);
  setTxt('ledgerTotalDebits', formatINR(report.totalDebits));
  setTxt('ledgerTotalCredits', formatINR(report.totalCredits));
  setTxt('ledgerClosingBalance', closeStr);
  setTxt('ledgerVoucherCount', report.bills.length > 0 ? `${report.transactions.length} / ${report.totalBillsActive}b` : `${report.transactions.length}`);
  setTxt('ledgerOldestAging', report.oldestOpenAgingDays > 0 ? `${report.oldestOpenAgingDays}d` : '—');

  const metaStrip = document.getElementById('ledgerPartyMetaStrip');
  if (metaStrip) {
    metaStrip.style.display = 'flex';
    metaStrip.innerHTML = `<span>${[
      `<strong>Group:</strong> ${escapeHtml(report.group || 'Ledger')}`,
      report.gstin ? `<strong>GSTIN:</strong> ${escapeHtml(report.gstin)}` : '',
      report.city || report.state ? `<strong>Location:</strong> ${escapeHtml([report.city, report.state].filter(Boolean).join(', '))}` : '',
      `<strong>Window:</strong> ${report.formattedFromDate} to ${report.formattedAsOfDate}`
    ].filter(Boolean).join(' &bull; ')}</span>`;
  }

  const billsSec = document.getElementById('ledgerBillsSection');
  const billsTbody = document.getElementById('ledgerBillsTbody');
  if (billsSec && billsTbody) {
    if (report.bills.length > 0) {
      billsSec.style.display = 'block';
      setTxt('ledgerBillsSubtitle', `${report.bills.length} bills up to ${report.formattedAsOfDate}`);
      setTxt('ledgerCdSummaryBadge', report.category === 'debtor'
        ? `CD Given: ${formatINR(report.totalCdGiven)} | Est Pending: ${formatINR(report.totalCdPendingEstimate)}`
        : `Total Billed: ${formatINR(report.totalBilled)}`);
      billsTbody.innerHTML = report.bills.map(b => {
        const statusCls = b.status === 'PAID' ? 'badge-success' : (b.status === 'CANCELLED' ? 'badge-neutral' : (b.status === 'PARTIAL' ? 'badge-warning' : 'badge-danger'));
        const ageCls = b.status === 'PAID' || b.status === 'CANCELLED' ? '#64748B' : (b.agingDaysFromBilling > 45 ? '#DC2626' : '#0F172A');
        return `
          <tr>
            <td>${b.formattedBillingDate || fmtDmyDash(b.billingDate)}</td>
            <td class="td-bold">${escapeHtml(b.voucherNumber)}</td>
            <td style="color:#64748B;">${escapeHtml(b.reference || '—')}</td>
            <td style="text-align:right;">${b.cartons || '—'}</td>
            <td style="text-align:right;font-weight:700;">${formatINR(b.grossAmount)}</td>
            <td style="text-align:right;font-size:11.5px;">${b.cdStatus === 'GIVEN' ? formatINR(b.cdAmount) : (b.cdStatus === 'PENDING' ? 'Pending' : '—')}</td>
            <td style="text-align:right;color:#15803D;">${b.settledAmount > 0 ? formatINR(b.settledAmount) : '—'}</td>
            <td style="text-align:right;font-weight:800;color:${b.unpaidAmount > 0 ? '#B91C1C' : '#16A34A'};">${formatINR(b.unpaidAmount)}</td>
            <td style="text-align:center;font-weight:800;color:${ageCls};">${b.status === 'CANCELLED' ? '—' : b.agingDaysFromBilling + 'd'}</td>
            <td style="text-align:center;"><span class="badge-pill ${statusCls}">${b.status}</span></td>
          </tr>
        `;
      }).join('');
    } else {
      billsSec.style.display = 'none';
      billsTbody.innerHTML = '';
    }
  }

  const tbody = document.getElementById('ledgerStatementTbody');
  const mobile = document.getElementById('ledgerStatementMobileCards');
  if (!tbody) return;

  const openRowHtml = report.openingBalance > 0 || report.fromDate ? `
    <tr style="background:#F8FAFC;font-weight:700;">
      <td>${report.fromDate ? fmtDmyDash(report.fromDate) : '01-04-2026'}</td>
      <td><span class="stint-tag-pill">Opening</span></td>
      <td>—</td><td>—</td>
      <td style="color:#475569;">Opening Balance b/f</td>
      <td style="text-align:right;">${report.openingSigned > 0 ? formatINR(report.openingBalance) : '—'}</td>
      <td style="text-align:right;">${report.openingSigned < 0 ? formatINR(report.openingBalance) : '—'}</td>
      <td style="text-align:right;font-weight:800;">${openStr}</td>
    </tr>
  ` : '';

  const txHtml = report.transactions.map(t => `
    <tr>
      <td>${t.formattedDate || fmtDmyDash(t.date)}</td>
      <td><span class="stint-tag-pill">${escapeHtml(t.voucherType)}</span></td>
      <td class="td-bold">${escapeHtml(t.voucherNumber || '—')}</td>
      <td style="color:#64748B;">${escapeHtml(t.reference || '—')}</td>
      <td style="max-width:260px;font-size:12px;color:#64748B;">${escapeHtml(t.narration || (t.counterLedgers?.length ? t.counterLedgers.join(', ') : '—'))}</td>
      <td style="text-align:right;color:#15803D;font-weight:700;">${t.debit > 0 ? formatINR(t.debit) : '—'}</td>
      <td style="text-align:right;color:#B91C1C;font-weight:700;">${t.credit > 0 ? formatINR(t.credit) : '—'}</td>
      <td style="text-align:right;font-weight:800;">${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</td>
    </tr>
  `).join('');

  tbody.innerHTML = openRowHtml + (txHtml || `<tr><td colspan="8" style="text-align:center;color:#94A3B8;padding:24px;">No transactions in selected window.</td></tr>`);

  if (mobile) {
    mobile.innerHTML = report.transactions.length === 0
      ? `<div class="mobile-data-card" style="text-align:center;color:#94A3B8;">No transactions in selected window.</div>`
      : report.transactions.map(t => `
        <div class="mobile-data-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <span class="stint-tag-pill">${escapeHtml(t.voucherType)}</span>
              <strong style="margin-left:5px;font-size:13px;">${escapeHtml(t.voucherNumber || '—')}</strong>
            </div>
            <span style="font-size:11.5px;color:#64748B;">${t.formattedDate || fmtDmyDash(t.date)}</span>
          </div>
          ${t.narration ? `<div style="font-size:11.5px;color:#475569;margin-top:6px;">${escapeHtml(t.narration)}</div>` : ''}
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;padding-top:6px;border-top:1px dashed #E2E8F0;font-size:12px;">
            <span style="font-weight:700;color:${t.debit > 0 ? '#15803D' : '#B91C1C'};">
              ${t.debit > 0 ? 'Dr ' + formatINR(t.debit) : 'Cr ' + formatINR(t.credit)}
            </span>
            <span style="font-weight:800;color:#0F172A;">Bal: ${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</span>
          </div>
        </div>
      `).join('');
  }
}

function buildPartyLedgerPrintHtml(report, includeToolbar = false) {
  const openStr = report.openingBalance > 0 ? `${formatINR(report.openingBalance)} ${report.openingBalanceType}` : '₹0';
  const closeStr = report.closingBalance > 0 ? `${formatINR(report.closingBalance)} ${report.balanceType}` : '₹0 (Nil)';
  const genTime = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

  return `
    <div id="pdfPartyLedgerRenderArea" style="font-family:'Segoe UI',Arial,sans-serif;color:#0F172A;background:#FFFFFF;padding:14px;max-width:820px;margin:0 auto;">
      ${includeToolbar ? `<div class="toolbar" style="margin-bottom:12px;text-align:right;"><button onclick="window.print()" style="background:#0F172A;color:#fff;border:none;padding:8px 14px;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save PDF</button></div>` : ''}
      <div style="text-align:center;border-bottom:2px solid #0F172A;padding-bottom:8px;margin-bottom:10px;">
        <div style="font-size:14pt;font-weight:800;">SKIL LIFESTYLE LLP</div>
        <div style="font-size:8pt;color:#475569;">GSTIN: 37AFZFS2777J1ZV &bull; Mob: 9348343310</div>
        <div style="font-size:11pt;font-weight:800;margin-top:6px;">LEDGER STATEMENT — ${escapeHtml(report.partyName)}</div>
        <div style="font-size:8.5pt;font-weight:700;">Period: ${report.formattedFromDate} to ${report.formattedAsOfDate}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:8.5pt;margin-bottom:12px;">
        <tr>
          <td style="border:1px solid #CBD5E1;padding:6px;">Opening: <strong>${openStr}</strong></td>
          <td style="border:1px solid #CBD5E1;padding:6px;">Dr: <strong>${formatINR(report.totalDebits)}</strong></td>
          <td style="border:1px solid #CBD5E1;padding:6px;">Cr: <strong>${formatINR(report.totalCredits)}</strong></td>
          <td style="border:1px solid #1E293B;padding:6px;background:#1E293B;color:#fff;">Closing: <strong>${closeStr}</strong></td>
        </tr>
      </table>
      <table style="width:100%;border-collapse:collapse;font-size:8pt;">
        <thead>
          <tr style="background:#1E293B;color:#fff;">
            <th style="padding:5px;border:1px solid #334155;text-align:left;">Date</th>
            <th style="padding:5px;border:1px solid #334155;text-align:left;">Type</th>
            <th style="padding:5px;border:1px solid #334155;text-align:left;">Vch No</th>
            <th style="padding:5px;border:1px solid #334155;text-align:left;">Particulars</th>
            <th style="padding:5px;border:1px solid #334155;text-align:right;">Dr</th>
            <th style="padding:5px;border:1px solid #334155;text-align:right;">Cr</th>
            <th style="padding:5px;border:1px solid #334155;text-align:right;">Balance</th>
          </tr>
        </thead>
        <tbody>
          ${report.transactions.map((t, i) => `
            <tr style="background:${i % 2 === 1 ? '#F8FAFC' : '#FFFFFF'};">
              <td style="padding:4px 5px;border:1px solid #CBD5E1;">${t.formattedDate || fmtDmyDash(t.date)}</td>
              <td style="padding:4px 5px;border:1px solid #CBD5E1;">${escapeHtml(t.voucherType)}</td>
              <td style="padding:4px 5px;border:1px solid #CBD5E1;font-weight:700;">${escapeHtml(t.voucherNumber || '—')}</td>
              <td style="padding:4px 5px;border:1px solid #CBD5E1;">${escapeHtml(t.narration || '—')}</td>
              <td style="padding:4px 5px;border:1px solid #CBD5E1;text-align:right;">${t.debit > 0 ? formatINR(t.debit) : '—'}</td>
              <td style="padding:4px 5px;border:1px solid #CBD5E1;text-align:right;">${t.credit > 0 ? formatINR(t.credit) : '—'}</td>
              <td style="padding:4px 5px;border:1px solid #CBD5E1;text-align:right;font-weight:700;">${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <div style="margin-top:10px;font-size:7.5pt;color:#475569;display:flex;justify-content:space-between;">
        <span>Union Bank of India | Rayagada | A/c: 348621010000129 | IFSC: UBIN0934861</span>
        <span>${genTime}</span>
      </div>
    </div>
  `;
}

function getActiveLedgerReport() {
  const name = state.selectedLedger || document.getElementById('ledgerBookSelect')?.value;
  if (!name) return null;
  return computePointInTimeLedger(
    name,
    document.getElementById('ledgerAsOfDate')?.value || state.ledgerData?.asOfDate || getLocalIsoDate(),
    document.getElementById('ledgerFromDate')?.value || ''
  );
}

window.downloadPartyLedgerPdf = async function() {
  const report = getActiveLedgerReport();
  if (!report) return;
  const html = buildPartyLedgerPrintHtml(report, false);
  const fileBase = `SKIL_Ledger_${safeFilePart(report.partyName)}_as_of_${report.asOfDate}`;
  try {
    await window.renderHtmlToPdfAndDispatch({
      html,
      filename: `${fileBase}.pdf`,
      mode: 'download',
      shareTitle: `Ledger Statement - ${report.partyName}`
    });
  } catch {
    window.skilTriggerPrint(fileBase);
  }
};

window.downloadPartyLedgerHtml = function() {
  const report = getActiveLedgerReport();
  if (!report) return;
  const body = buildPartyLedgerPrintHtml(report, true);
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>SKIL Ledger - ${escapeHtml(report.partyName)}</title><style>@media print{.toolbar{display:none!important}}</style></head><body>${body}</body></html>`;
  triggerBlobDownload(html, 'text/html;charset=utf-8', `SKIL_Ledger_${safeFilePart(report.partyName)}.html`);
};

window.downloadPartyLedgerCsv = function() {
  const report = getActiveLedgerReport();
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
// 6. SUPPLIERS & LIVE VOUCHERS HUB (100% DYNAMIC)
// ==========================================================================
window.setSupplierTabFilter = function(key) {
  state.supplierFilter = key || 'all';
  document.querySelectorAll('#supplierFilterBar .supplier-tab-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-supp-filter') === state.supplierFilter);
  });
  renderSuppliersView();
};

window.setSupplierVoucherType = function(vType) {
  state.supplierVoucherType = vType || 'all';
  document.querySelectorAll('#vchTypeFilterPills .segment-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-vch-type') === state.supplierVoucherType);
  });
  renderSuppliersView();
};

function renderSuppliersView() {
  const vouchers = state.rawVouchers || [];
  const creditors = (state.ledgers || []).filter(l => l.parent === 'Sundry Creditors');

  const matchSupplier = (partyName, filterKey) => {
    const p = (partyName || '').toLowerCase();
    if (filterKey === 'ajanta') return p.includes('ajanta');
    if (filterKey === 'xpania') return p.includes('xpania');
    if (filterKey === 'cubix') return p.includes('cubix');
    return true;
  };

  // Update counts on supplier tabs (live from Purchase vouchers)
  const purAll = vouchers.filter(v => v.voucherType === 'Purchase');
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.innerText = val; };
  setTxt('badgeSuppAll', purAll.length);
  setTxt('badgeSuppAjanta', purAll.filter(v => matchSupplier(v.partyName, 'ajanta')).length);
  setTxt('badgeSuppXpania', purAll.filter(v => matchSupplier(v.partyName, 'xpania')).length);
  setTxt('badgeSuppCubix', purAll.filter(v => matchSupplier(v.partyName, 'cubix')).length);

  // Live Supplier KPIs
  const fKey = state.supplierFilter || 'all';
  const purFiltered = purAll.filter(v => matchSupplier(v.partyName, fKey));
  const purTotal = purFiltered.reduce((s, v) => s + (Math.abs(Number(v.amount)) || 0), 0);
  const paidVchs = vouchers.filter(v => (v.voucherType === 'Payment' || v.voucherType === 'Debit Note') && matchSupplier(v.partyName, fKey));
  const paidTotal = paidVchs.reduce((s, v) => s + (Math.abs(Number(v.amount)) || 0), 0);
  const payableTotal = creditors.filter(c => matchSupplier(c.name, fKey)).reduce((s, c) => s + (Number(c.closingBalance) || 0), 0);

  setTxt('valSuppPurchases', formatINR(purTotal));
  setTxt('subSuppPurchases', `${purFiltered.length} purchase bill(s)`);
  setTxt('valSuppPaid', formatINR(paidTotal));
  setTxt('subSuppPaid', `${paidVchs.length} payments & DNs`);
  setTxt('valSuppPayable', formatINR(payableTotal));

  // Filter vouchers table
  const q = (document.getElementById('supplierVoucherSearch')?.value || '').toLowerCase().trim();
  const vType = state.supplierVoucherType || 'Purchase';
  const filteredVchs = vouchers.filter(v => {
    if (vType !== 'all' && v.voucherType !== vType) return false;
    if (fKey !== 'all') {
      const pName = v.partyName || '';
      const nar = v.narration || '';
      if (!matchSupplier(pName, fKey) && !matchSupplier(nar, fKey)) return false;
    }
    if (q) {
      const hit = (v.partyName || '').toLowerCase().includes(q) ||
        (v.voucherNumber || '').toLowerCase().includes(q) ||
        (v.reference || '').toLowerCase().includes(q) ||
        (v.narration || '').toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const tbody = document.getElementById('suppliersVouchersTbody');
  const mobile = document.getElementById('suppliersVouchersMobile');
  if (!tbody || !mobile) return;

  if (filteredVchs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#94A3B8;padding:24px;">No matching vouchers found.</td></tr>`;
    mobile.innerHTML = `<div class="mobile-data-card" style="text-align:center;color:#94A3B8;">No matching vouchers found.</div>`;
    return;
  }

  const getPdfKey = (v) => {
    if (v.voucherType !== 'Purchase') return null;
    const num = parseInt(String(v.voucherNumber || '').replace(/\D/g, ''), 10);
    const p = (v.partyName || '').toLowerCase();
    const sKey = p.includes('cubix') ? 'cubix' : (p.includes('xpania') ? 'xpania' : (p.includes('ajanta') ? 'ajanta' : ''));
    return sKey && INVOICE_PDF_MAP[`${sKey}_${num}`] ? `${sKey}_${num}` : null;
  };

  tbody.innerHTML = filteredVchs.slice(0, 150).map(v => {
    const pdfKey = getPdfKey(v);
    return `
      <tr>
        <td>${formatDateStr(v.date)}</td>
        <td><span class="stint-tag-pill">${escapeHtml(v.voucherType)}</span></td>
        <td class="td-bold">${escapeHtml(v.voucherNumber || '—')}</td>
        <td class="td-bold">${escapeHtml(v.partyName || '—')}</td>
        <td style="color:#64748B;">${escapeHtml(v.reference || '—')}</td>
        <td style="text-align:right;font-weight:800;">${formatINR(v.amount)}</td>
        <td style="max-width:220px;font-size:11.5px;color:#64748B;">${escapeHtml(v.narration || '—')}</td>
        <td style="text-align:center;white-space:nowrap;">
          ${pdfKey ? `<div style="display:inline-flex;gap:4px;align-items:center;"><button class="btn-download-sm" style="background:#0F172A;color:#fff;border:none;" onclick="openInvoicePdf('${escapeJsStr(v.voucherNumber)}', '${escapeJsStr(v.partyName)}')" title="View PDF">View</button><button class="btn-download-sm" style="background:#0284C7;color:#fff;border:none;" onclick="downloadInvoicePdf('${escapeJsStr(v.voucherNumber)}', '${escapeJsStr(v.partyName)}')" title="Download PDF">↓ PDF</button></div>` : '—'}
        </td>
      </tr>
    `;
  }).join('');

  mobile.innerHTML = filteredVchs.slice(0, 80).map(v => {
    const pdfKey = getPdfKey(v);
    return `
      <div class="mobile-data-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <div style="min-width:0;">
            <span class="stint-tag-pill">${escapeHtml(v.voucherType)}</span>
            <strong style="margin-left:5px;">#${escapeHtml(v.voucherNumber || '—')}</strong>
            <div style="font-weight:700;font-size:13px;margin-top:4px;">${escapeHtml(v.partyName || '—')}</div>
          </div>
          <div style="text-align:right;flex-shrink:0;">
            <div style="font-weight:800;font-size:14px;">${formatINR(v.amount)}</div>
            <div style="font-size:11px;color:#64748B;">${formatDateStr(v.date)}</div>
          </div>
        </div>
        ${v.reference || v.narration ? `<div style="font-size:11.5px;color:#64748B;margin-top:6px;">${escapeHtml([v.reference, v.narration].filter(Boolean).join(' • '))}</div>` : ''}
        ${pdfKey ? `<div style="margin-top:8px;display:flex;gap:8px;"><button class="btn-download-sm" style="background:#0F172A;color:#fff;border:none;" onclick="openInvoicePdf('${escapeJsStr(v.voucherNumber)}', '${escapeJsStr(v.partyName)}')">View PDF</button><button class="btn-download-sm" style="background:#0284C7;color:#fff;border:none;" onclick="downloadInvoicePdf('${escapeJsStr(v.voucherNumber)}', '${escapeJsStr(v.partyName)}')">Download PDF</button></div>` : ''}
      </div>
    `;
  }).join('');
}

// ==========================================================================
// 7. SALES & ROUTES VIEW (100% LIVE)
// ==========================================================================
function renderSalesMetricsView() {
  const list = getMonthlyStatsFromVouchers();
  const tbody = document.getElementById('salesMetricsTbody');
  const mobile = document.getElementById('salesMetricsMobile');

  if (tbody && mobile) {
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#94A3B8;padding:24px;">No monthly data yet.</td></tr>`;
      mobile.innerHTML = '';
    } else {
      tbody.innerHTML = list.map(m => {
        const spread = m.sales - m.purchase;
        return `
          <tr>
            <td class="td-bold">${m.label}</td>
            <td style="text-align:center;">${m.salesCount} / ${m.purchaseCount}</td>
            <td style="text-align:right;font-weight:800;">${formatINR(m.sales)}</td>
            <td style="text-align:right;color:#64748B;">${formatINR(m.purchase)}</td>
            <td style="text-align:right;"><span class="badge-pill ${spread >= 0 ? 'badge-success' : 'badge-danger'}">${spread >= 0 ? '+' : ''}${formatINR(spread)}</span></td>
          </tr>
        `;
      }).join('');

      mobile.innerHTML = list.map(m => {
        const spread = m.sales - m.purchase;
        return `
          <div class="mobile-data-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${m.label}</strong>
              <span class="badge-pill ${spread >= 0 ? 'badge-success' : 'badge-danger'}">${spread >= 0 ? '+' : ''}${formatINR(spread)}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;font-size:12px;">
              <div>Sales (${m.salesCount}): <strong>${formatINR(m.sales)}</strong></div>
              <div>Purchase (${m.purchaseCount}): <strong>${formatINR(m.purchase)}</strong></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  const canvas = document.getElementById('monthlyVolumeBarChart');
  if (canvas && typeof Chart !== 'undefined') {
    const ctx = canvas.getContext('2d');
    if (state.charts.monthlyVolume) state.charts.monthlyVolume.destroy();
    state.charts.monthlyVolume = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: list.map(m => m.shortLabel),
        datasets: [
          { label: 'Purchase', data: list.map(m => Math.round(m.purchase)), backgroundColor: '#C4B5FD', borderRadius: 6 },
          { label: 'Sales', data: list.map(m => Math.round(m.sales)), backgroundColor: '#BEF264', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${formatINR(c.raw)}` } } },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: '#F1F5F9' }, ticks: { callback: (v) => `₹${(v / 100000).toFixed(1)}L` } }
        }
      }
    });
  }

  // Territory / City Breakdown from live Aging + Ledgers
  const routeTbody = document.getElementById('routeSummaryTbody');
  const routeMobile = document.getElementById('routeSummaryMobile');
  const debtors = state.aging?.debtors?.parties || [];
  if (routeTbody && routeMobile) {
    const ledgerByName = new Map((state.ledgers || []).map(l => [(l.name || '').toLowerCase(), l]));
    const routeMap = new Map();
    debtors.forEach(p => {
      const ledgerMeta = ledgerByName.get((p.partyName || '').toLowerCase()) || p;
      const city = extractCityClean(ledgerMeta) || p.state || 'Other';
      if (!routeMap.has(city)) routeMap.set(city, { city, count: 0, billed: 0, due: 0, overdue45: 0 });
      const r = routeMap.get(city);
      const m = getPartyAgingMetrics(p);
      r.count++;
      r.billed += Number(p.totalBilled || 0);
      r.due += Math.max(0, Number(p.netDue || 0));
      r.overdue45 += m.overdue45;
    });
    const routes = Array.from(routeMap.values()).sort((a, b) => b.due - a.due);

    routeTbody.innerHTML = routes.map(r => `
      <tr>
        <td class="td-bold">${escapeHtml(r.city)}</td>
        <td style="text-align:center;">${r.count}</td>
        <td style="text-align:right;">${formatINR(r.billed)}</td>
        <td style="text-align:right;font-weight:800;">${formatINR(r.due)}</td>
        <td style="text-align:right;font-weight:800;color:${r.overdue45 > 0 ? '#DC2626' : '#059669'};">${r.overdue45 > 0 ? formatINR(r.overdue45) : '—'}</td>
      </tr>
    `).join('');

    routeMobile.innerHTML = routes.map(r => `
      <div class="mobile-data-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong>${escapeHtml(r.city)} (${r.count})</strong>
          <strong style="color:#0F172A;">Due: ${formatINR(r.due)}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#64748B;margin-top:6px;">
          <span>Billed: ${formatINR(r.billed)}</span>
          <span style="color:${r.overdue45 > 0 ? '#DC2626' : '#059669'};font-weight:700;">&gt;45d: ${formatINR(r.overdue45)}</span>
        </div>
      </div>
    `).join('');
  }
}

// ==========================================================================
// 8. MANUAL BAHI KHATA
// ==========================================================================
async function supabaseUpsert(table, rows, onConflict) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : ''}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal'
    },
    body: JSON.stringify(rows)
  });
  return { ok: res.ok, status: res.status, body: await res.text() };
}

window.loadManualKhataView = async function() {
  const dl = document.getElementById('mkPartyOptions');
  if (dl) {
    const names = new Set();
    (state.ledgers || []).forEach(l => l.name && names.add(l.name));
    (state.aging?.debtors?.parties || []).forEach(p => p.partyName && names.add(p.partyName));
    dl.innerHTML = Array.from(names).sort().map(n => `<option value="${escapeHtml(n)}"></option>`).join('');
  }

  const notesEl = document.getElementById('mkDaybookNotesList');
  if (notesEl) {
    const notes = state.daybookNotes || [];
    notesEl.innerHTML = notes.length === 0
      ? `<div style="color:#94A3B8;font-size:12.5px;padding:12px;">No daybook notes loaded.</div>`
      : notes.map(n => `
        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;">
          <div style="font-size:11.5px;font-weight:800;color:#0F172A;margin-bottom:4px;">${escapeHtml(n.date)}</div>
          <pre style="white-space:pre-wrap;font-family:inherit;font-size:12px;color:#334155;margin:0;line-height:1.5;">${escapeHtml((n.remarks || '').trim())}</pre>
        </div>
      `).join('');
  }

  let localList = [];
  try { localList = JSON.parse(localStorage.getItem('skil_manual_khata_entries') || '[]'); } catch {}
  let supaList = [];
  if (navigator.onLine && !window._supabaseUnavailable) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/skil_manual_entries?select=*&order=entry_date.desc,created_at.desc&limit=100`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      });
      if (res.ok) supaList = await res.json();
    } catch {}
  }

  const mergedMap = new Map();
  localList.forEach(item => mergedMap.set(item.id, { ...item, synced: false }));
  supaList.forEach(item => mergedMap.set(item.id, { ...item, synced: true }));
  const merged = Array.from(mergedMap.values()).sort((a, b) => String(b.entry_date || '').localeCompare(String(a.entry_date || '')));

  const tbody = document.getElementById('mkEntriesTbody');
  const mobile = document.getElementById('mkEntriesMobile');
  if (!tbody || !mobile) return;

  if (merged.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94A3B8;padding:22px;">No manual entries recorded yet.</td></tr>`;
    mobile.innerHTML = `<div class="mobile-data-card" style="text-align:center;color:#94A3B8;">No manual entries yet.</div>`;
    return;
  }

  tbody.innerHTML = merged.map(m => `
    <tr>
      <td>${escapeHtml(m.entry_date)}</td>
      <td><span class="stint-tag-pill">${escapeHtml(m.entry_type)}</span></td>
      <td style="font-weight:700;">${escapeHtml(m.party_name)}</td>
      <td>${escapeHtml(m.mode || '—')}</td>
      <td style="color:#475569;font-size:12px;">${escapeHtml(m.narration || '—')}</td>
      <td style="text-align:right;font-weight:800;font-family:monospace;">${formatINR(m.amount)}</td>
      <td><span class="badge-pill ${m.synced ? 'badge-success' : 'badge-warning'}">${m.synced ? 'Cloud' : 'Device'}</span></td>
    </tr>
  `).join('');

  mobile.innerHTML = merged.map(m => `
    <div class="mobile-data-card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong>${escapeHtml(m.party_name)}</strong>
        <strong>${formatINR(m.amount)}</strong>
      </div>
      <div style="font-size:11.5px;color:#64748B;margin-top:4px;">${escapeHtml(m.entry_date)} &bull; ${escapeHtml(m.entry_type)} &bull; ${escapeHtml(m.mode || '—')}</div>
      ${m.narration ? `<div style="font-size:11.5px;color:#475569;margin-top:4px;">${escapeHtml(m.narration)}</div>` : ''}
    </div>
  `).join('');
};

window.submitManualKhataEntry = async function(ev) {
  ev.preventDefault();
  const entry = {
    id: 'MK-' + Date.now(),
    entry_date: document.getElementById('mkDate')?.value || getLocalIsoDate(),
    entry_type: document.getElementById('mkType')?.value || 'Receipt',
    party_name: (document.getElementById('mkParty')?.value || '').trim(),
    amount: parseFloat(document.getElementById('mkAmount')?.value || '0'),
    mode: document.getElementById('mkMode')?.value || 'UPI',
    narration: (document.getElementById('mkNarration')?.value || '').trim(),
    status: 'ACTIVE'
  };

  let localList = [];
  try { localList = JSON.parse(localStorage.getItem('skil_manual_khata_entries') || '[]'); } catch {}
  localList.unshift(entry);
  localStorage.setItem('skil_manual_khata_entries', JSON.stringify(localList));

  const fb = document.getElementById('mkSaveFeedback');
  let ok = false;
  try {
    const res = await supabaseUpsert('skil_manual_entries', [entry], 'id');
    ok = res.ok;
  } catch {}
  if (fb) {
    fb.style.color = ok ? '#059669' : '#D97706';
    fb.innerText = ok ? 'Saved to Cloud & Device!' : 'Saved to Device Cache';
  }
  ev.target.reset();
  const dIn = document.getElementById('mkDate');
  if (dIn) dIn.value = getLocalIsoDate();
  await window.loadManualKhataView();
};

// ==========================================================================
// 9. MODAL & FILTER EVENT WIRING
// ==========================================================================
function setupModalEvents() {
  const agreementModal = document.getElementById('ajantaAgreementModal');
  const btnOpenAgreement = document.getElementById('btnOpenAjantaAgreement');
  const btnCloseAgreement = document.getElementById('btnCloseAgreementModal');
  if (btnOpenAgreement && agreementModal) btnOpenAgreement.addEventListener('click', () => agreementModal.style.display = 'flex');
  if (btnCloseAgreement && agreementModal) btnCloseAgreement.addEventListener('click', () => agreementModal.style.display = 'none');
  if (agreementModal) agreementModal.addEventListener('click', (e) => { if (e.target === agreementModal) agreementModal.style.display = 'none'; });

  const settleModal = document.getElementById('customerSettlementModal');
  const btnCloseSettle = document.getElementById('btnCloseSettlementModal');
  if (btnCloseSettle && settleModal) btnCloseSettle.addEventListener('click', () => settleModal.style.display = 'none');
  if (settleModal) settleModal.addEventListener('click', (e) => { if (e.target === settleModal) settleModal.style.display = 'none'; });

  document.getElementById('chkApply5Cd')?.addEventListener('change', recalculateSettlement);
  document.getElementById('txtOldBalanceMonth')?.addEventListener('input', recalculateSettlement);
  document.getElementById('txtOldBalanceAmt')?.addEventListener('input', recalculateSettlement);
  document.getElementById('txtPartPaymentAmt')?.addEventListener('input', recalculateSettlement);

  document.getElementById('btnToggleAllSettleBills')?.addEventListener('click', () => {
    if (!window.currentSettlement?.bills) return;
    const allChecked = window.currentSettlement.bills.every(b => b.checked);
    window.currentSettlement.bills.forEach(b => b.checked = !allChecked);
    renderSettlementChecklist();
    recalculateSettlement();
  });

  document.getElementById('btnCopyWhatsAppText')?.addEventListener('click', () => {
    const text = document.getElementById('txtWhatsAppPreview')?.value || '';
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      const toast = document.getElementById('copyToast');
      if (toast) { toast.style.display = 'block'; setTimeout(() => toast.style.display = 'none', 2500); }
    }).catch(() => {});
  });

  document.getElementById('btnOpenWhatsAppDirect')?.addEventListener('click', () => {
    const text = document.getElementById('txtWhatsAppPreview')?.value || '';
    if (text) window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  });

  document.getElementById('btnShareStatementPdf')?.addEventListener('click', () => openAgingPdfFromSettlement('share'));
  document.getElementById('btnDownloadStatementPdf')?.addEventListener('click', () => openAgingPdfFromSettlement('download'));
  document.getElementById('btnPrintStatementPdf')?.addEventListener('click', () => openAgingPdfFromSettlement('print'));

  const pdfColModal = document.getElementById('agingPdfColumnsModal');
  document.getElementById('btnClosePdfColumnsModal')?.addEventListener('click', () => { if (pdfColModal) pdfColModal.style.display = 'none'; });
  if (pdfColModal) pdfColModal.addEventListener('click', (e) => { if (e.target === pdfColModal) pdfColModal.style.display = 'none'; });
  document.getElementById('btnResetPdfColsDefault')?.addEventListener('click', () => {
    try { localStorage.setItem(AGING_PDF_COLS_STORAGE_KEY, JSON.stringify(DEFAULT_AGING_PDF_COLS)); } catch {}
    applyAgingPdfColsToModal(DEFAULT_AGING_PDF_COLS);
  });
  document.getElementById('btnConfirmSharePdf')?.addEventListener('click', () => executeAgingPdfExport('share'));
  document.getElementById('btnConfirmDownloadPdf')?.addEventListener('click', () => executeAgingPdfExport('download'));
  document.getElementById('btnConfirmPrintPdf')?.addEventListener('click', () => executeAgingPdfExport('print'));
}

function setupFilterEvents() {
  document.getElementById('monthFilterSelect')?.addEventListener('change', renderDashboardView);
  document.getElementById('agingPartySearchInput')?.addEventListener('input', renderPaymentAgingView);

  document.querySelectorAll('#view-payment-aging .filter-strip .segment-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.agingFilterMode = btn.getAttribute('data-aging-filter') || 'all';
      renderPaymentAgingView();
    });
  });

  const globalSearch = document.getElementById('globalSearchInput');
  if (globalSearch) {
    globalSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const query = globalSearch.value.trim();
        if (!query) return;
        window.navigateToTab('payment-aging');
        const pSearch = document.getElementById('agingPartySearchInput');
        if (pSearch) {
          pSearch.value = query;
          renderPaymentAgingView();
        }
      }
    });
  }
}

/* ==========================================================================
   APP SECURITY LOCK (PASSWORD "admin123", PIN & BIOMETRIC — UNTOUCHED)
   ========================================================================== */
let currentEnteredPin = '';

function setupAppSecurityLock() {
  const overlay = document.getElementById('appSecurityLockOverlay');
  if (!overlay) return;

  if (sessionStorage.getItem('skil_unlocked') === 'true') {
    overlay.style.display = 'none';
    return;
  }
  overlay.style.display = 'flex';

  const isSetupDone = localStorage.getItem('skil_auth_setup_done') === 'true';
  const savedPin = localStorage.getItem('skil_pin');
  const bioEnabled = localStorage.getItem('skil_bio') === 'true';

  if (isSetupDone && (savedPin || bioEnabled)) showQuickUnlockView();
  else showPasswordView();

  document.getElementById('btnLockAppManual')?.addEventListener('click', () => window.lockApp());
  document.getElementById('btnMobileLockApp')?.addEventListener('click', () => window.lockApp());

  const pwdInput = document.getElementById('lockPasswordInput');
  const btnSubmitPwd = document.getElementById('btnSubmitLockPassword');
  const btnToggleEye = document.getElementById('btnToggleLockPwd');
  const pwdError = document.getElementById('lockPasswordError');

  if (btnToggleEye && pwdInput) {
    btnToggleEye.addEventListener('click', () => {
      const isPwd = pwdInput.type === 'password';
      pwdInput.type = isPwd ? 'text' : 'password';
      btnToggleEye.innerHTML = isPwd ? `<i data-lucide="eye-off" style="width:16px;height:16px;"></i>` : `<i data-lucide="eye" style="width:16px;height:16px;"></i>`;
      if (window.lucide) lucide.createIcons();
    });
  }

  function handlePasswordSubmit() {
    if (!pwdInput) return;
    const val = pwdInput.value.trim();
    if (val === 'admin123') {
      if (pwdError) pwdError.style.display = 'none';
      pwdInput.value = '';
      if (localStorage.getItem('skil_auth_setup_done') === 'true') unlockApp();
      else showSetupOptionsView();
    } else {
      if (pwdError) {
        pwdError.innerText = 'Incorrect password. Please enter "admin123".';
        pwdError.style.display = 'block';
      }
      pwdInput.focus();
    }
  }

  btnSubmitPwd?.addEventListener('click', handlePasswordSubmit);
  pwdInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') handlePasswordSubmit(); });

  const setupPinInput = document.getElementById('setupPinInput');
  document.getElementById('btnSavePin')?.addEventListener('click', () => {
    const pin = (setupPinInput ? setupPinInput.value : '').trim();
    if (!/^\d{4}$/.test(pin)) {
      alert('Please enter a valid 4-digit numeric PIN (e.g. 1234).');
      setupPinInput?.focus();
      return;
    }
    localStorage.setItem('skil_pin', pin);
    localStorage.setItem('skil_auth_setup_done', 'true');
    unlockApp();
  });

  document.getElementById('btnEnableBiometrics')?.addEventListener('click', async () => {
    const pin = (setupPinInput ? setupPinInput.value : '').trim();
    if (/^\d{4}$/.test(pin)) localStorage.setItem('skil_pin', pin);
    const bioSuccess = await registerBiometrics();
    localStorage.setItem('skil_auth_setup_done', 'true');
    if (bioSuccess) localStorage.setItem('skil_bio', 'true');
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
  document.getElementById('btnTriggerBiometric')?.addEventListener('click', async () => {
    if (await authenticateBiometrics()) unlockApp();
  });
  document.getElementById('btnSwitchToPassword')?.addEventListener('click', showPasswordView);

  window.addEventListener('keydown', (e) => {
    const quickEl = document.getElementById('lockQuickUnlock');
    if (!quickEl || quickEl.style.display === 'none' || overlay.style.display === 'none') return;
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
  if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 120); }
}

function showSetupOptionsView() {
  document.getElementById('lockPasswordForm').style.display = 'none';
  document.getElementById('lockSetupOptions').style.display = 'block';
  document.getElementById('lockQuickUnlock').style.display = 'none';
  document.getElementById('securityLockSubtitle').innerText = 'Quick Unlock Setup (PIN & Biometric)';
}

function showQuickUnlockView() {
  document.getElementById('lockPasswordForm').style.display = 'none';
  document.getElementById('lockSetupOptions').style.display = 'none';
  document.getElementById('lockQuickUnlock').style.display = 'block';
  document.getElementById('securityLockSubtitle').innerText = 'Enter 4-Digit PIN or Tap Fingerprint';
  currentEnteredPin = '';
  updatePinDots(0);
  if (localStorage.getItem('skil_bio') === 'true') {
    setTimeout(async () => { if (await authenticateBiometrics()) unlockApp(); }, 400);
  }
}

function handlePinDigit(digit) {
  if (currentEnteredPin.length >= 4) return;
  currentEnteredPin += digit;
  updatePinDots(currentEnteredPin.length);
  const pinErr = document.getElementById('lockPinError');
  if (pinErr) pinErr.style.display = 'none';
  if (currentEnteredPin.length === 4) {
    setTimeout(() => {
      const savedPin = localStorage.getItem('skil_pin') || '1234';
      if (currentEnteredPin === savedPin) unlockApp();
      else {
        if (pinErr) { pinErr.innerText = 'Incorrect PIN. Try again.'; pinErr.style.display = 'block'; }
        currentEnteredPin = '';
        updatePinDots(0);
      }
    }, 180);
  }
}

function handlePinBackspace() {
  if (currentEnteredPin.length > 0) {
    currentEnteredPin = currentEnteredPin.slice(0, -1);
    updatePinDots(currentEnteredPin.length);
  }
}

function updatePinDots(count) {
  document.querySelectorAll('#pinDisplayDots .pin-dot').forEach((dot, idx) => dot.classList.toggle('filled', idx < count));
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
  const isSetupDone = localStorage.getItem('skil_auth_setup_done') === 'true';
  if (isSetupDone && (localStorage.getItem('skil_pin') || localStorage.getItem('skil_bio') === 'true')) showQuickUnlockView();
  else showPasswordView();
};

async function registerBiometrics() {
  if (!window.PublicKeyCredential) return false;
  try {
    if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return false;
    const challenge = new Uint8Array(32); window.crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16); window.crypto.getRandomValues(userId);
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge, rp: { name: 'SKIL Master' },
        user: { id: userId, name: 'admin@skilmaster', displayName: 'SKIL Master Admin' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'preferred' },
        timeout: 60000
      }
    });
    if (credential?.rawId) {
      const rawIdArr = new Uint8Array(credential.rawId);
      let binary = '';
      for (let i = 0; i < rawIdArr.byteLength; i++) binary += String.fromCharCode(rawIdArr[i]);
      localStorage.setItem('skil_bio_cred_id', btoa(binary));
      return true;
    }
  } catch {}
  return false;
}

async function authenticateBiometrics() {
  if (!window.PublicKeyCredential) return false;
  try {
    const challenge = new Uint8Array(32); window.crypto.getRandomValues(challenge);
    const credIdStr = localStorage.getItem('skil_bio_cred_id');
    const allowCredentials = [];
    if (credIdStr) {
      const binary = atob(credIdStr);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      allowCredentials.push({ type: 'public-key', id: bytes });
    }
    const assertion = await navigator.credentials.get({
      publicKey: { challenge, allowCredentials: allowCredentials.length ? allowCredentials : undefined, userVerification: 'preferred', timeout: 60000 }
    });
    return !!assertion;
  } catch { return false; }
}
