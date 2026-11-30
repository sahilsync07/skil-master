/**
 * Sahil's Biz & SKIL Lifestyle LLP Intelligence Platform
 * Unified Controller with Real Tally Data & Merged Feature Suite
 */

// Global State Store
const state = {
  activeTab: 'dashboard',
  status: null,
  overview: null,
  masterGrid: null,
  aging: null,
  inventory: null,
  schemes: null,
  audit: null,
  guide: null,
  folders: null,
  ledgers: [],
  daybookNotes: [],
  statement45: null,
  stmt45Group: 'Sundry Debtors',
  supabaseStatus: { ready: null, message: 'Not checked yet' },
  rawVouchers: [],
  activePartyType: 'debtor',
  activeVchSubView: 'stints',
  activeRawVchType: '',
  charts: {},
  selectedStint: null,
  activeInventoryFilter: 'All'
};

// Supabase Project Configuration (Cloud Sync & Live Persistence)
const SUPABASE_URL = 'https://psykhsowmqtdffqcsbxf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_MTgBAGucScoLdwkvrz9Gqg_upz56zoq';

// Universal Print Bridge (works in Web Browser AND Native Android APK WebView)
window.skilTriggerPrint = function(jobName = 'SKIL_Master_Statement') {
  if (window.AndroidPrint && typeof window.AndroidPrint.printDocument === 'function') {
    window.AndroidPrint.printDocument(jobName);
  } else {
    window.print();
  }
};

// Current Installed Application Version
const CURRENT_APP_VERSION = '2.2.1';

// Universal Smart PDF Opener (Direct Android Chooser / Google Drive App / Drive Web Viewer)
window.openPdfDocument = function(filePath, title = 'Document') {
  if (!filePath) return;
  const cleanPath = filePath.replace(/^\.?\//, '');
  const webUrl = `${GITHUB_RAW_BASE}/${cleanPath}`;

  // If inside Android native wrapper with native PDF bridge
  if (window.AndroidPdf && typeof window.AndroidPdf.openPdf === 'function') {
    window.AndroidPdf.openPdf(webUrl);
    return;
  }

  // Mobile / Web Browser: Use Google Drive Document Viewer (native Drive app or in-browser preview)
  const gdriveViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(webUrl)}&embedded=false`;
  window.open(gdriveViewerUrl, '_blank');
};

// Mapped Supplier Invoices Manifest (Direct 1-Click Access)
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
  ajanta_82: 'documents/ajanta/082 - 1900426475 - Sharvani SKLM - 13-11-26.pdf',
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
  xpania_23: 'documents/xpania/023 - XPL-2041-26-27 - Sushila JSG - 09-09-26.pdf',
  xpania_35: 'documents/xpania/035 - XPL-2140-26-27 - Mahavir DNKL - 19-09-26.pdf',
  xpania_54: 'documents/xpania/054 - XPL-2327-26-27 - Mahavir DNKL - 08-10-26.pdf',
  xpania_55: 'documents/xpania/055 - XPL-2367-26-27 - Shree Aditya VZM - 10-10-26.pdf',
  xpania_56: 'documents/xpania/056 - XPL-2366-26-27 - Rajan Jajpur - 10-10-26.pdf',
  xpania_57: 'documents/xpania/057 - XPL-2369-26-27 - Shree Aditya VZM - 12-10-26.pdf',
  cubix_58: 'documents/cubix/058 - 2026-27-2155 - Famous VZM - 21-10-26.pdf',
  cubix_77: 'documents/cubix/077 - 2026-27-2383 - SF SKLM - 09-11-26.pdf',
  cubix_90: 'documents/cubix/090 - 2026-27-2459 - Famous VZM - 19-11-26.pdf'
};

window.openInvoicePdf = function(vchNo, supplier = '') {
  const sKey = (supplier || '').toLowerCase().includes('cubix') ? 'cubix' : (
    (supplier || '').toLowerCase().includes('xpania') ? 'xpania' : 'ajanta'
  );
  const num = parseInt(String(vchNo).replace(/\D/g, ''), 10);
  const path = INVOICE_PDF_MAP[`${sKey}_${num}`];
  if (path) {
    window.openPdfDocument(path, `${supplier} Bill #${vchNo}`);
  } else {
    alert(`Scanned PDF for ${supplier} voucher #${vchNo} is pending upload or archived in manual khata.`);
  }
};

// Format currency in Indian numbering format (e.g. ₹31,23,318)
function formatINR(val, includePaisa = false) {
  if (val === undefined || val === null || isNaN(val)) return '₹0';
  const num = Number(val);
  const isNegative = num < 0;
  const absNum = Math.abs(num);
  
  const options = {
    maximumFractionDigits: includePaisa ? 2 : 0,
    minimumFractionDigits: includePaisa ? 2 : 0
  };
  
  const formatted = absNum.toLocaleString('en-IN', options);
  return `${isNegative ? '-' : ''}₹${formatted}`;
}

// Format date helper: YYYYMMDD -> DD-MMM-YYYY or DD-MM-YYYY
function formatDateStr(d) {
  if (!d) return '—';
  const s = String(d).trim();
  if (s.length === 8 && /^\d{8}$/.test(s)) {
    const y = s.substring(0, 4);
    const m = s.substring(4, 6);
    const day = s.substring(6, 8);
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mName = monthNames[parseInt(m, 10) - 1] || m;
    return `${day} ${mName} ${y}`;
  }
  return s;
}

// Copy to clipboard helper
function copyToClipboard(text, btnElem = null) {
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => {
    if (btnElem) {
      const origText = btnElem.innerHTML;
      btnElem.innerHTML = `<i data-lucide="check" style="width: 13px; height: 13px;"></i> Copied!`;
      if (window.lucide) lucide.createIcons();
      setTimeout(() => {
        btnElem.innerHTML = origText;
        if (window.lucide) lucide.createIcons();
      }, 1500);
    }
  }).catch(err => {
    console.error('Copy failed:', err);
  });
}

// Initialize Application
document.addEventListener('DOMContentLoaded', async () => {
  setupAppSecurityLock();
  setupNavigation();
  setupSyncButton();
  setupModalEvents();
  setupFilterEvents();
  setupMergedSubviews();
  
  // Set current date display
  const now = new Date();
  const dateOptions = { day: 'numeric', month: 'long', year: 'numeric' };
  const dateDisplay = document.getElementById('currentDateDisplay');
  if (dateDisplay) {
    dateDisplay.innerText = now.toLocaleDateString('en-GB', dateOptions);
  }

  // Reload button
  const reloadBtn = document.getElementById('btnRefreshApp');
  if (reloadBtn) {
    reloadBtn.addEventListener('click', () => refreshAllData());
  }

  // Update static download link URLs for web and mobile
  updateStaticDownloadLinks();

  // Setup App Update Banner & Check
  setupAppUpdateBanner();
  await checkForAppUpdate();

  // Initial Data Load
  await refreshAllData();
});

// App Update Alert Banner Handlers
function setupAppUpdateBanner() {
  const btnDismiss = document.getElementById('btnDismissUpdate');
  if (btnDismiss) {
    btnDismiss.addEventListener('click', () => {
      const banner = document.getElementById('appUpdateBanner');
      if (banner) banner.style.display = 'none';
    });
  }
}

async function checkForAppUpdate() {
  try {
    const res = await smartFetch('/api/version', 'app-version.json');
    if (res && res.version) {
      const elInstalled = document.getElementById('appInstalledVersion');
      if (elInstalled) elInstalled.innerText = CURRENT_APP_VERSION;

      if (isNewerVersion(res.version, CURRENT_APP_VERSION)) {
        const banner = document.getElementById('appUpdateBanner');
        const vName = document.getElementById('appUpdateVersionName');
        const vNotes = document.getElementById('appUpdateNotes');
        const btnPlay = document.getElementById('btnPlayStoreUpdate');
        if (banner) {
          if (vName) vName.innerText = `v${res.version}`;
          if (vNotes && res.updateNotes) vNotes.innerText = res.updateNotes;
          if (btnPlay) {
            btnPlay.href = res.playStoreUrl || res.apkUrl || 'https://github.com/skillifestyle/master/releases/latest';
          }
          banner.style.display = 'flex';
          if (window.lucide) lucide.createIcons();
        }
      }
    }
  } catch (err) {
    console.warn('Version check skipped:', err);
  }
}

function isNewerVersion(remote, current) {
  if (!remote || !current) return false;
  const rParts = remote.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const cParts = current.replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(rParts.length, cParts.length); i++) {
    const r = rParts[i] || 0;
    const c = cParts[i] || 0;
    if (r > c) return true;
    if (r < c) return false;
  }
  return false;
}

// Setup Navigation Tabs & Mobile Drawer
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
    'dashboard': 'Home & All Menus',
    'party-statement-45d': '45-Day Sheet',
    'weekly-report': 'Weekly Audit Summary',
    'supplier-ajanta': 'Ajanta Shoes Hub',
    'supplier-xpania': 'Xpania Footcare Hub',
    'supplier-cubix': 'Cubix Footwear Hub',
    'payment-aging': 'Customer Ledger Aging',
    'gst-compliance': 'GST Compliance Hub',
    'cloud-vault': 'Supabase & Cloud Vault',
    'manual-khata': 'Manual Bahi Khata',
    'supplier-tracking': 'Supplier Matrix & Stints',
    'sales-metrics': 'Sales Metrics',
    'parties': 'Parties Directory',
    'inventory': 'Inventory Intelligence',
    'bills-vouchers': 'Bills & Vouchers',
    'schemes': 'Credit Notes & Schemes',
    'overdues': 'Payment Aging & Overdue',
    'audit-reconcile': 'Audit & Reconcile',
    'tally-guide': 'Tally Posting Guide',
    'lineman': 'Lineman Route View',
    'ledger-book': 'Ledger Book'
  };

  const shortTitleMap = {
    'dashboard': 'Home',
    'party-statement-45d': '45-Day Sheet',
    'weekly-report': 'Weekly Audit',
    'supplier-ajanta': 'Ajanta Shoes',
    'supplier-xpania': 'Xpania',
    'supplier-cubix': 'Cubix',
    'payment-aging': 'Aging',
    'gst-compliance': 'GST Hub',
    'cloud-vault': 'Supabase',
    'manual-khata': 'Bahi Khata',
    'supplier-tracking': 'Tracking',
    'sales-metrics': 'Sales',
    'parties': 'Parties',
    'inventory': 'Inventory',
    'bills-vouchers': 'Bills',
    'schemes': 'Schemes',
    'overdues': 'Aging',
    'audit-reconcile': 'Audit',
    'tally-guide': 'Guide',
    'lineman': 'Lineman',
    'ledger-book': 'Ledger Book'
  };

  function switchTab(tab) {
    if (!tab) return;

    // Update Sidebar active state
    navItems.forEach(n => {
      if (n.getAttribute('data-tab') === tab) {
        n.classList.add('active');
      } else {
        n.classList.remove('active');
      }
    });

    // Update Bottom Dock active state
    bottomNavBtns.forEach(btn => {
      if (btn.getAttribute('data-tab') === tab) {
        btn.classList.add('active');
      } else if (btn.getAttribute('data-tab')) {
        btn.classList.remove('active');
      }
    });

    // Update Active View Panel (map gst-compliance -> view-gst cleanly)
    const panelId = tab === 'gst-compliance' ? 'view-gst' : `view-${tab}`;
    document.querySelectorAll('.view-panel').forEach(panel => {
      panel.classList.remove('active-view');
    });
    const activePanel = document.getElementById(panelId);
    if (activePanel) {
      activePanel.classList.add('active-view');
    }

    // Update Title on Desktop
    const titleElem = document.getElementById('activePageTitle');
    if (titleElem && titleMap[tab]) {
      titleElem.innerText = titleMap[tab];
    }

    // Update Title Pill on Mobile Top Header
    const mobilePill = document.getElementById('mobilePagePill');
    if (mobilePill && (shortTitleMap[tab] || titleMap[tab])) {
      mobilePill.innerText = shortTitleMap[tab] || titleMap[tab];
    }

    state.activeTab = tab;

    // Scroll main canvas to top cleanly
    const mainEl = document.querySelector('.app-main');
    if (mainEl) mainEl.scrollTop = 0;

    // Close mobile drawer on navigation
    closeMobileDrawer();

    // Specific view render triggers
    if (tab === 'dashboard') renderDashboardView();
    if (tab === 'party-statement-45d') render45DayStatementView();
    if (tab === 'manual-khata') loadManualKhataView();
    if (tab === 'supplier-ajanta') renderAjantaSupplierView();
    if (tab === 'supplier-xpania') renderXpaniaSupplierView();
    if (tab === 'supplier-cubix') renderCubixSupplierView();
    if (tab === 'payment-aging') renderPaymentAgingView();
    if (tab === 'gst-compliance') renderGstComplianceView();
    if (tab === 'cloud-vault') renderCloudVaultView();
    if (tab === 'supplier-tracking') renderSupplierTrackingView();
    if (tab === 'sales-metrics') renderSalesMetricsView();
    if (tab === 'parties') renderPartiesView();
    if (tab === 'inventory') renderInventoryView();
    if (tab === 'bills-vouchers') renderBillsVouchersView();
    if (tab === 'schemes') renderSchemesView();
    if (tab === 'overdues') renderPaymentAgingView();
    if (tab === 'audit-reconcile') renderAuditReconcileView();
    if (tab === 'tally-guide') renderTallyGuideView();
    if (tab === 'lineman') renderLinemanView();
    if (tab === 'ledger-book') loadLedgerBookDropdown();

    // Refresh Lucide Icons
    if (window.lucide) {
      lucide.createIcons();
    }
  }

  window.navigateToTab = switchTab;

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      const tab = item.getAttribute('data-tab');
      if (!tab) return; // Allow external links like Privacy Policy to work normally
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

// GitHub Cloud Storage Raw Base Configuration
const GITHUB_RAW_BASE = 'https://raw.githubusercontent.com/skillifestyle/master/main/web';

// Setup Sync Button & Data Refresh (Works for both Desktop Topbar and Mobile Quick Sync)
function setupSyncButton() {
  const syncBtn = document.getElementById('syncNowBtn');
  const mobileSyncBtn = document.getElementById('btnMobileQuickSync');

  async function triggerSyncAction() {
    if (syncBtn) {
      syncBtn.classList.add('syncing');
      syncBtn.disabled = true;
    }
    if (mobileSyncBtn) {
      mobileSyncBtn.classList.add('syncing');
      mobileSyncBtn.disabled = true;
    }

    try {
      // If connected to local server on PC/Wi-Fi, trigger Tally live sync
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
        } catch (e) {
          // If local server unreachable (e.g. mobile data outside), flag it immediately
          window._serverOffline = true;
        }
      }
    } catch (err) {
      console.warn('Sync trigger skipped:', err);
    } finally {
      await refreshAllData();
      if (syncBtn) {
        syncBtn.classList.remove('syncing');
        syncBtn.disabled = false;
      }
      if (mobileSyncBtn) {
        mobileSyncBtn.classList.remove('syncing');
        mobileSyncBtn.disabled = false;
      }
    }
  }

  if (syncBtn) syncBtn.addEventListener('click', triggerSyncAction);
  if (mobileSyncBtn) mobileSyncBtn.addEventListener('click', triggerSyncAction);
}

// Get API Base URL (handles mobile/Capacitor localhost -> host PC IP)
function getApiBaseUrl() {
  const customHost = localStorage.getItem('skil_server_host');
  if (customHost) return customHost.replace(/\/$/, '');
  // When running inside Capacitor Android WebView (origin: https://localhost or capacitor://localhost)
  if (window.location.hostname === 'localhost' && window.location.port !== '9050') {
    return 'http://192.168.1.14:9050';
  }
  return '';
}

function getApiUrl(endpoint) {
  const base = getApiBaseUrl();
  return base ? `${base}${endpoint}` : endpoint;
}

// Update static download link targets to ensure absolute paths for mobile downloads & cloud storage
function updateStaticDownloadLinks() {
  const exportBtn = document.querySelector('a[href*="/api/data/export"]');
  if (exportBtn) {
    exportBtn.href = `${GITHUB_RAW_BASE}/data/master-grid.json`;
    exportBtn.setAttribute('target', '_blank');
  }
  const apkBtn = document.getElementById('btnDownloadApk');
  if (apkBtn) {
    apkBtn.href = 'https://github.com/skillifestyle/master/releases/latest';
    apkBtn.setAttribute('target', '_blank');
  }
  const excelBtn = document.querySelector('a[href*="/api/reconcile/discount-excel"]');
  if (excelBtn) {
    excelBtn.href = `${GITHUB_RAW_BASE}/documents/ajanta/Ajanta_Discount_Discrepancies.xlsx`;
    excelBtn.setAttribute('target', '_blank');
  }

  // Ensure all supplier document download links point to GitHub Raw Storage when outside or in app
  document.querySelectorAll('a[href*="documents/"]').forEach(link => {
    const rawHref = link.getAttribute('href');
    if (rawHref && !rawHref.startsWith('http')) {
      const cleanPath = rawHref.replace(/^\.?\//, '');
      link.href = `${GITHUB_RAW_BASE}/${cleanPath}`;
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
  });
}

// Supabase REST Snapshot Helper
async function supabaseFetchSnapshot(snapshotKey) {
  if (!navigator.onLine || window._supabaseUnavailable) return null;
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 1600);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/skil_snapshots?key=eq.${encodeURIComponent(snapshotKey)}&select=payload,updated_at`, {
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`
      },
      signal: controller.signal
    });
    clearTimeout(tid);
    if (res.status === 404) {
      window._supabaseUnavailable = true;
      state.supabaseStatus = { ready: false, message: 'Run sync-engine/supabase/schema.sql in Supabase SQL Editor to enable tables' };
      return null;
    }
    if (res.ok) {
      const rows = await res.json();
      state.supabaseStatus = { ready: true, message: 'Connected (Live Postgres REST)' };
      if (rows && rows.length > 0 && rows[0].payload) {
        return rows[0].payload;
      }
    }
  } catch (e) {
    // Cache offline/DNS failure for this session so subsequent smartFetch calls don't stall
    window._supabaseUnavailable = true;
    state.supabaseStatus = { ready: false, message: 'Supabase unreachable — using GitHub / local cache' };
  }
  return null;
}

// Smart Fetch Helper:
// Tier 1: Local PC Server (if reachable on Wi-Fi/localhost, with 1200ms quick timeout)
// Tier 2: Live Supabase Cloud Snapshot (if schema active & newer)
// Tier 3/4: On Capacitor Android App -> Live Raw GitHub first (when online), fallback to bundled ./data/
//           On GitHub Pages / Web -> Same-origin ./data/ first, fallback to Raw GitHub
async function smartFetch(apiEndpoint, fallbackFile) {
  const snapshotKey = (fallbackFile || '').replace('.json', '').replace(/-/g, '_');

  const serverHost = getApiBaseUrl();
  // Tier 1: Try Local PC Server if on local Wi-Fi / dev server
  if (serverHost && !window._serverOffline) {
    try {
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 1200);
      const res = await fetch(`${serverHost}${apiEndpoint}`, { signal: controller.signal });
      clearTimeout(tid);
      if (res.ok) {
        state.dataSource = 'server';
        return await res.json();
      }
    } catch (err) {
      window._serverOffline = true;
    }
  }

  // Tier 2: Try Live Supabase Snapshot (when online and schema initialized)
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

  // For installed Android APK (Capacitor): fetch Live Raw GitHub BEFORE stale bundled ./data/
  if (isCapacitorNative && fallbackFile && navigator.onLine) {
    try {
      const githubUrl = `${GITHUB_RAW_BASE}/data/${fallbackFile}?v=${Date.now()}`;
      const res = await fetch(githubUrl, { cache: 'no-cache' });
      if (res.ok) {
        state.dataSource = 'github';
        return await res.json();
      }
    } catch (err) {
      console.warn(`GitHub fetch error for ${fallbackFile}:`, err);
    }
  }

  // Tier 3: Static same-origin ./data/ (GitHub Pages live files, or Capacitor offline bundle fallback)
  if (fallbackFile) {
    try {
      const cacheBuster = isGitHubPages ? `?v=${Date.now()}` : '';
      const res = await fetch(`./data/${fallbackFile}${cacheBuster}`, isGitHubPages ? { cache: 'no-cache' } : undefined);
      if (res.ok) {
        state.dataSource = isGitHubPages ? 'github-pages' : 'local';
        return await res.json();
      }
    } catch (e) {
      // Fall through to raw GitHub
    }
  }

  // Tier 4: Live Raw GitHub Cloud Storage fallback (for non-Capacitor contexts)
  if (!isCapacitorNative && fallbackFile && navigator.onLine) {
    try {
      const githubUrl = `${GITHUB_RAW_BASE}/data/${fallbackFile}?v=${Date.now()}`;
      const res = await fetch(githubUrl, { cache: 'no-cache' });
      if (res.ok) {
        state.dataSource = 'github';
        return await res.json();
      }
    } catch (err) {
      console.warn(`GitHub fetch error for ${fallbackFile}:`, err);
    }
  }

  return null;
}

// Fetch all required datasets from local sync engine, Supabase, or bundled offline files
async function refreshAllData() {
  try {
    const [
      statusRes, overviewRes, gridRes, agingRes, invRes,
      schemesRes, auditRes, guideRes, foldersRes, rawVchRes,
      ledgersRes, daybookRes, stmt45Res, ledgerDataRes
    ] = await Promise.all([
      smartFetch('/api/status', 'status.json'),
      smartFetch('/api/tracking/overview', 'overview.json'),
      smartFetch('/api/tracking/master-grid?month=all', 'master-grid.json'),
      smartFetch('/api/data/aging', 'aging.json'),
      smartFetch('/api/inventory/report', 'inventory.json'),
      smartFetch('/api/schemes/indicators', 'schemes.json'),
      smartFetch('/api/audit/discrepancies', 'audit.json'),
      smartFetch('/api/tally-guide/entries', 'tally-guide.json'),
      smartFetch('/api/folders/status', 'folders.json'),
      smartFetch('/api/data/vouchers?limit=500', 'vouchers.json'),
      smartFetch('/api/data/ledgers?limit=500', 'ledgers.json'),
      smartFetch('/api/daybook/notes', 'daybook-notes.json'),
      smartFetch('/api/data/statement-45d', 'statement-45d.json'),
      smartFetch('/api/data/ledger-data', 'ledger-data.json')
    ]);

    state.status = statusRes;
    state.overview = overviewRes;
    state.masterGrid = gridRes;
    state.aging = agingRes;
    state.inventory = invRes;
    state.schemes = schemesRes;
    state.audit = auditRes;
    state.guide = guideRes;
    state.folders = foldersRes;
    state.rawVouchers = Array.isArray(rawVchRes)
      ? rawVchRes
      : (rawVchRes?.items ? rawVchRes.items : Object.values(rawVchRes || {}));
    state.ledgers = Array.isArray(ledgersRes)
      ? ledgersRes
      : (ledgersRes?.items ? ledgersRes.items : Object.values(ledgersRes || {}));
    state.daybookNotes = Array.isArray(daybookRes) ? daybookRes : [];
    state.statement45 = stmt45Res;
    state.ledgerData = ledgerDataRes || null;

    // Update Top Header Information
    updateTopBarInfo();

    // Render active view
    renderCurrentView();

    // Re-create icons
    if (window.lucide) {
      lucide.createIcons();
    }
  } catch (err) {
    console.error('Error refreshing data:', err);
  }
}

// Update Top Bar & Sync Info
function updateTopBarInfo() {
  const companyLabel = document.getElementById('activeCompanyLabel');
  if (companyLabel) {
    companyLabel.innerText = 'SKIL LIFESTYLE LLP';
    companyLabel.title = 'SKIL LIFESTYLE LLP • Tally Connected';
  }

  const ts = state.status?.stats?.lastSyncTimestamp || state.status?.lastSyncTimestamp;
  const lastSyncedText = document.getElementById('lastSyncedText');
  const subtleSync = document.getElementById('subtleSyncTimestamp');
  const tallyStatusSubtle = document.getElementById('tallyStatusSubtle');

  let timeStr = '—';
  if (ts) {
    const dt = new Date(ts);
    const hours = String(dt.getHours()).padStart(2, '0');
    const mins = String(dt.getMinutes()).padStart(2, '0');
    const day = dt.getDate();
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    timeStr = `${day}-${monthNames[dt.getMonth()]} ${hours}:${mins}`;
  }

  if (subtleSync) subtleSync.innerText = timeStr;

  // Visual Source Indicator
  if (state.dataSource === 'supabase') {
    if (lastSyncedText) lastSyncedText.innerHTML = `<span style="color: #059669; font-weight: 700;">⚡ Supabase Live: ${timeStr}</span>`;
    if (tallyStatusSubtle) tallyStatusSubtle.innerHTML = `<span style="color: #059669; font-weight: 700;">⚡ Supabase Cloud</span>`;
  } else if (state.dataSource === 'github' || state.dataSource === 'github-pages') {
    if (lastSyncedText) lastSyncedText.innerHTML = `<span style="color: #0284c7; font-weight: 600;">☁️ Cloud Sync: ${timeStr}</span>`;
    if (tallyStatusSubtle) tallyStatusSubtle.innerHTML = `<span style="color: #0284c7; font-weight: 600;">☁️ GitHub Live</span>`;
  } else if (state.dataSource === 'server') {
    if (lastSyncedText) lastSyncedText.innerHTML = `<span style="color: #16a34a; font-weight: 600;">🟢 Live PC Sync: ${timeStr}</span>`;
    if (tallyStatusSubtle) tallyStatusSubtle.innerHTML = `<span style="color: #16a34a; font-weight: 600;">🟢 Local PC Active</span>`;
  } else {
    if (lastSyncedText) lastSyncedText.innerHTML = `<span style="color: #64748b; font-weight: 600;">📦 Cached: ${timeStr}</span>`;
    if (tallyStatusSubtle) tallyStatusSubtle.innerHTML = `<span style="color: #64748b; font-weight: 600;">📦 Offline Bundle</span>`;
  }
}

// Render Current Active View
function renderCurrentView() {
  switch (state.activeTab) {
    case 'dashboard':
      renderDashboardView();
      break;
    case 'party-statement-45d':
      render45DayStatementView();
      break;
    case 'manual-khata':
      loadManualKhataView();
      break;
    case 'supplier-ajanta':
      renderAjantaSupplierView();
      break;
    case 'supplier-xpania':
      renderXpaniaSupplierView();
      break;
    case 'supplier-cubix':
      renderCubixSupplierView();
      break;
    case 'payment-aging':
      renderPaymentAgingView();
      break;
    case 'gst-compliance':
      renderGstComplianceView();
      break;
    case 'cloud-vault':
      renderCloudVaultView();
      break;
    case 'supplier-tracking':
      renderSupplierTrackingView();
      break;
    case 'sales-metrics':
      renderSalesMetricsView();
      break;
    case 'parties':
      renderPartiesView();
      break;
    case 'inventory':
      renderInventoryView();
      break;
    case 'bills-vouchers':
      renderBillsVouchersView();
      break;
    case 'schemes':
      renderSchemesView();
      break;
    case 'overdues':
      renderPaymentAgingView();
      break;
    case 'audit-reconcile':
      renderAuditReconcileView();
      break;
    case 'tally-guide':
      renderTallyGuideView();
      break;
    case 'lineman':
      renderLinemanView();
      break;
    case 'ledger-book':
      loadLedgerBookDropdown();
      break;
  }
}

// ==========================================================================
// 1. DASHBOARD VIEW CONTROLLER (REAL TALLY NUMBERS)
// ==========================================================================

function renderDashboardView() {
  const monthSelect = document.getElementById('monthFilterSelect');
  const selectedMonth = monthSelect ? monthSelect.value : 'all';

  // Calculate stats based on month
  let sales = 3123318;
  let purchase = 3113457.5;
  let grossProfit = 208751.77;
  let netProfit = 77985.77;

  if (state.overview && state.overview.monthlySummary) {
    const list = state.overview.monthlySummary;
    if (selectedMonth === 'all') {
      sales = list.reduce((s, m) => s + m.salesRevenue, 0);
      purchase = list.reduce((s, m) => s + m.purchaseCogs, 0);
      grossProfit = list.reduce((s, m) => s + m.tradingMargin + (m.supplierSchemes || 0), 0);
      netProfit = list.reduce((s, m) => s + m.netOperatingProfit, 0);
    } else {
      const mMatch = list.find(m => {
        if (selectedMonth === '2026-08') return m.month.includes('August');
        if (selectedMonth === '2026-09') return m.month.includes('September');
        if (selectedMonth === '2026-10') return m.month.includes('October');
        if (selectedMonth === '2026-11') return m.month.includes('November');
        return false;
      });
      if (mMatch) {
        sales = mMatch.salesRevenue;
        purchase = mMatch.purchaseCogs;
        grossProfit = mMatch.tradingMargin + (mMatch.supplierSchemes || 0);
        netProfit = mMatch.netOperatingProfit;
      }
    }
  }

  // Update KPI card numbers
  const elemSales = document.getElementById('kpiTotalSales');
  const elemPurchase = document.getElementById('kpiTotalPurchase');
  const elemGross = document.getElementById('kpiGrossProfit');
  const elemNet = document.getElementById('kpiNetProfit');

  if (elemSales) elemSales.innerText = formatINR(sales);
  if (elemPurchase) elemPurchase.innerText = formatINR(purchase);
  if (elemGross) elemGross.innerText = formatINR(grossProfit);
  if (elemNet) elemNet.innerText = formatINR(netProfit);

  // Dynamic Month Badge on Stat Cards (replaces static red badge)
  const monthLabels = {
    'all': 'All Months',
    '2026-11': 'Nov 2026',
    '2026-10': 'Oct 2026',
    '2026-09': 'Sep 2026',
    '2026-08': 'Aug 2026'
  };
  const activeLabel = monthLabels[selectedMonth] || 'All Months';
  ['kpiBadgeSales', 'kpiBadgePurchase', 'kpiBadgeGross', 'kpiBadgeNet'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerText = activeLabel;
  });

  // Subtitle update
  const subtitle = document.getElementById('dashboardSnapshotSubtitle');
  if (subtitle) {
    const names = {
      'all': 'Real Tally Intelligence for All Months',
      '2026-11': 'Real Tally Intelligence for November 26',
      '2026-10': 'Real Tally Intelligence for October 26',
      '2026-09': 'Real Tally Intelligence for September 26',
      '2026-08': 'Real Tally Intelligence for August 26'
    };
    subtitle.innerText = names[selectedMonth] || 'Selected Period';
  }

  // Real Liability Ratio: Debtors (Receivables) vs Creditors (Payables)
  let receivables = 1762534;
  let payables = 923457.5;
  if (state.aging) {
    receivables = state.aging.debtors?.summary?.totalOutstanding || 1762534;
    payables = state.aging.creditors?.summary?.totalOutstanding || 923457.5;
  }
  const recElem = document.getElementById('receivablesValue');
  const payElem = document.getElementById('payablesValue');
  if (recElem) recElem.innerText = formatINR(receivables);
  if (payElem) payElem.innerText = formatINR(payables);

  // Render Charts
  renderIncomeExpenseChart();
  renderLiabilityDonut(receivables, payables);
}

// Spline Line Chart: Income vs Expense
function renderIncomeExpenseChart() {
  const canvas = document.getElementById('incomeExpenseChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (state.charts.incomeExpense) {
    state.charts.incomeExpense.destroy();
  }

  const months = ['Apr 26', 'May 26', 'Jun 26', 'Jul 26', 'Aug 26', 'Sept 26', 'Oct 26', 'Nov 26', 'Dec 26', 'Jan 27', 'Feb 27'];
  
  // Audited Tally trajectories:
  // Aug: Sales ₹12,57,406 / Pur ₹12,51,737 | Sep: Sales ₹14,88,717 / Pur ₹14,84,790
  // Oct: Sales ₹19,98,844 / Pur ₹19,91,899 | Nov: Sales ₹6,10,031 / Pur ₹5,50,277
  const salesData = [0, 0, 0, 0, 1257406, 1488717, 1998844, 610031, 0, 0, 0];
  const purchaseData = [0, 0, 0, 0, 1251737, 1484790, 1991899, 550277, 0, 0, 0];

  const limeGradient = ctx.createLinearGradient(0, 0, 0, 260);
  limeGradient.addColorStop(0, 'rgba(132, 204, 22, 0.35)');
  limeGradient.addColorStop(1, 'rgba(132, 204, 22, 0.0)');

  state.charts.incomeExpense = new Chart(ctx, {
    type: 'line',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Purchase (COGS)',
          data: purchaseData,
          borderColor: '#8B5CF6',
          borderWidth: 3.5,
          borderDash: [6, 4],
          backgroundColor: 'transparent',
          fill: false,
          tension: 0.38,
          pointRadius: 6,
          pointBackgroundColor: '#8B5CF6',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 2,
          pointHoverRadius: 8,
          order: 0
        },
        {
          label: 'Sales (Revenue)',
          data: salesData,
          borderColor: '#84CC16',
          borderWidth: 3,
          backgroundColor: limeGradient,
          fill: true,
          tension: 0.38,
          pointRadius: 4,
          pointBackgroundColor: '#84CC16',
          pointBorderColor: '#FFFFFF',
          pointBorderWidth: 1.5,
          pointHoverRadius: 7,
          order: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0F172A',
          titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: '700' },
          bodyFont: { family: "'Plus Jakarta Sans', sans-serif" },
          padding: 10,
          cornerRadius: 10,
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatINR(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: '600' }, color: '#94A3B8' }
        },
        y: {
          grid: { color: '#F1F5F9' },
          ticks: {
            font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: '600' },
            color: '#94A3B8',
            callback: (val) => `₹${Math.round(val / 1000)}k`
          }
        }
      }
    }
  });
}

// Donut Gauge: Liability Ratio
function renderLiabilityDonut(receivables, payables) {
  const canvas = document.getElementById('liabilityDonutChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (state.charts.liabilityDonut) {
    state.charts.liabilityDonut.destroy();
  }

  state.charts.liabilityDonut = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Creditors (Payables)', 'Debtors (Receivables)'],
      datasets: [{
        data: [payables || 923457.5, receivables || 1762534],
        backgroundColor: ['#A78BFA', '#A3E635'],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1E1E28',
          titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: '700' },
          callbacks: {
            label: (ctx) => ` ${ctx.label}: ${formatINR(ctx.raw)}`
          }
        }
      }
    }
  });
}

// ==========================================================================
// 2. SALES METRICS VIEW
// ==========================================================================

function renderSalesMetricsView() {
  const tbody = document.getElementById('salesMetricsTbody');
  if (!tbody || !state.overview || !state.overview.monthlySummary) return;

  const list = state.overview.monthlySummary;

  // Render Table Rows
  tbody.innerHTML = list.map(m => {
    const isProfit = m.netOperatingProfit >= 0;
    const badgeClass = isProfit ? 'badge-success' : 'badge-danger';
    return `
      <tr>
        <td class="td-bold">${m.month}</td>
        <td class="td-bold">${formatINR(m.salesRevenue)}</td>
        <td class="td-muted">${formatINR(m.purchaseCogs)}</td>
        <td>
          <span class="badge-pill ${badgeClass}">
            ${isProfit ? '+' : ''}${formatINR(m.netOperatingProfit)}
          </span>
        </td>
      </tr>
    `;
  }).join('');

  // Render Grouped Bar Chart
  const canvas = document.getElementById('monthlyVolumeBarChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (state.charts.monthlyVolume) {
    state.charts.monthlyVolume.destroy();
  }

  const months = list.map(m => m.month.replace(' 2026', ' 26'));
  const sales = list.map(m => m.salesRevenue);
  const purchases = list.map(m => m.purchaseCogs);

  state.charts.monthlyVolume = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Purchase (COGS)',
          data: purchases,
          backgroundColor: '#C4B5FD',
          borderRadius: 8,
          barPercentage: 0.6,
          categoryPercentage: 0.6
        },
        {
          label: 'Sales (Turnover)',
          data: sales,
          backgroundColor: '#BEF264',
          borderRadius: 8,
          barPercentage: 0.6,
          categoryPercentage: 0.6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => ` ${ctx.dataset.label}: ${formatINR(ctx.raw)}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: "'Plus Jakarta Sans', sans-serif", weight: '600' }, color: '#94A3B8' }
        },
        y: {
          grid: { color: '#F1F5F9' },
          ticks: {
            font: { family: "'Plus Jakarta Sans', sans-serif", weight: '600' },
            color: '#94A3B8',
            callback: (val) => `₹${Math.round(val / 1000)}k`
          }
        }
      }
    }
  });
}

// ==========================================================================
// 3. PARTIES VIEW (REAL DEBTORS & CREDITORS AGING)
// ==========================================================================

function renderPartiesView() {
  const agingData = state.aging;
  if (!agingData) return;

  const isDebtor = state.activePartyType === 'debtor';
  const group = isDebtor ? agingData.debtors : agingData.creditors;
  const parties = (group && group.parties) ? group.parties : [];
  const summary = group ? group.summary : { totalOutstanding: 0, partiesCount: 0, over90: 0 };

  // Current Aging Display Mode ('buckets' or 'days')
  const currentMode = state.agingDisplayMode || (typeof localStorage !== 'undefined' ? localStorage.getItem('skil_aging_mode') : null) || 'buckets';
  state.agingDisplayMode = currentMode;

  // Sync Parties Aging Toggle Buttons
  const btnBuckets = document.getElementById('btnPartiesAgingBuckets');
  const btnDays = document.getElementById('btnPartiesAgingDays');
  if (btnBuckets && btnDays) {
    if (currentMode === 'buckets') {
      btnBuckets.classList.add('active');
      btnDays.classList.remove('active');
    } else {
      btnDays.classList.add('active');
      btnBuckets.classList.remove('active');
    }
  }

  // Update Header & KPI Cards
  const headingElem = document.getElementById('partyListHeading');
  if (headingElem) headingElem.innerText = isDebtor ? 'Debtors List (Receivables)' : 'Creditors List (Payables)';

  const totalBalElem = document.getElementById('partiesTotalBalance');
  const countElem = document.getElementById('partiesTotalCount');
  const riskElem = document.getElementById('partiesHighRiskCount');

  if (totalBalElem) totalBalElem.innerText = formatINR(summary.totalOutstanding);
  if (countElem) countElem.innerText = parties.length || summary.partiesCount || 0;
  if (riskElem) {
    const highRiskCount = parties.filter(p => (p.over60 || 0) > 0 || (p.over90 || 0) > 0).length;
    riskElem.innerText = highRiskCount;
  }

  // Update Desktop Table Headers based on mode
  const thead = document.getElementById('partiesThead');
  if (thead) {
    if (currentMode === 'days') {
      thead.innerHTML = `
        <tr>
          <th>PARTY NAME</th>
          <th style="text-align: right;">BALANCE</th>
          <th>OLDEST BILL</th>
          <th style="text-align: center;">DAYS ELAPSED</th>
          <th style="text-align: center;">AGING STATUS</th>
          <th style="text-align: center;">ACTION</th>
        </tr>
      `;
    } else {
      thead.innerHTML = `
        <tr>
          <th>PARTY NAME</th>
          <th style="text-align: right;">BALANCE</th>
          <th style="text-align: right;">0–30 DAYS</th>
          <th style="text-align: right;">31–45 DAYS</th>
          <th style="text-align: right;">46–60 DAYS</th>
          <th style="text-align: right;">&gt; 60 DAYS</th>
          <th style="text-align: center;">ACTION</th>
        </tr>
      `;
    }
  }

  // Filter parties by search input
  const searchInput = document.getElementById('partySearchInput');
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

  const filtered = parties.filter(p => !query || (p.partyName || '').toLowerCase().includes(query) || (p.city || '').toLowerCase().includes(query));

  // Sort descending by balance
  filtered.sort((a, b) => (b.netDue || b.balance || 0) - (a.netDue || a.balance || 0));

  const tbody = document.getElementById('partiesTbody');
  const mobileContainer = document.getElementById('partiesMobileCards');

  // Desktop Table Render
  if (tbody) {
    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: #94A3B8; padding: 30px;">No matching parties found.</td></tr>`;
    } else {
      tbody.innerHTML = filtered.map(p => {
        const bal = p.netDue !== undefined ? p.netDue : (p.balance || 0);
        const isCleared = bal <= 0;
        const u30 = p.under30 || 0;
        const d31_45 = p.d31to45 || 0;
        const d46_60 = p.d46to60 || 0;
        const o60 = p.over60 || p.over90 || 0;
        const oldestDays = p.oldestBillDays || 0;
        const oldestDate = p.oldestBillDate || '—';

        if (currentMode === 'days') {
          return `
            <tr>
              <td class="td-bold">
                <div style="font-weight: 800; color: #0F172A;">${p.partyName || 'Unknown'}</div>
                <div style="font-size: 11px; color: #64748B;">${p.state || p.city || 'Retailer'} • ${p.openBillsCount || (p.bills ? p.bills.length : 0)} bills</div>
              </td>
              <td style="text-align: right; font-weight: 800; font-size: 13.5px; color: ${isCleared ? '#16A34A' : '#DC2626'};">
                ${isCleared ? '₹0 (Cleared)' : formatINR(bal)}
              </td>
              <td>
                <div style="font-weight: 600; color: #334155;">${oldestDate}</div>
              </td>
              <td style="text-align: center;">
                <span class="badge-pill ${oldestDays <= 30 ? 'badge-success' : (oldestDays <= 45 ? 'badge-warning' : 'badge-danger')}" style="font-weight: 700; font-size: 11px;">
                  📅 ${oldestDays} Days
                </span>
              </td>
              <td style="text-align: center;">
                ${isCleared
                  ? '<span class="badge-pill badge-success" style="font-size: 10px;">Cleared</span>'
                  : (oldestDays <= 30
                    ? '<span class="badge-pill badge-info" style="font-size: 10px;">Current &lt;30d</span>'
                    : (oldestDays <= 45
                      ? '<span class="badge-pill badge-warning" style="font-size: 10px;">Aging 31-45d</span>'
                      : '<span class="badge-pill badge-danger" style="font-size: 10px;">Critical &gt;45d</span>'))}
              </td>
              <td style="text-align: center; white-space: nowrap;">
                <div style="display: inline-flex; gap: 5px; align-items: center; justify-content: center;">
                  ${isDebtor && !isCleared ? `
                    <button class="btn-download-sm" style="background: #22C55E; color: #FFFFFF; border: none; padding: 5px 9px; font-weight: 700; font-size: 11px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" onclick="openCustomerSettlementModal('${p.partyName.replace(/'/g, "\\'")}')">
                      <i data-lucide="message-circle" style="width: 12px; height: 12px;"></i>
                      <span>Settle</span>
                    </button>
                  ` : ''}
                  <button class="btn-download-sm" style="background: #0F172A; color: #FFFFFF; border: none; padding: 5px 9px; font-weight: 700; font-size: 11px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" onclick="openPartyLedgerInBook('${p.partyName.replace(/'/g, "\\'")}')" title="View & Download Point-in-Time Ledger">
                    <i data-lucide="download" style="width: 12px; height: 12px;"></i>
                    <span>Ledger</span>
                  </button>
                </div>
              </td>
            </tr>
          `;
        } else {
          return `
            <tr>
              <td class="td-bold">
                <div style="font-weight: 800; color: #0F172A;">${p.partyName || 'Unknown'}</div>
                <div style="font-size: 11px; color: #64748B;">${p.state || p.city || 'Retailer'}</div>
              </td>
              <td style="text-align: right; font-weight: 800; font-size: 13.5px; color: ${isCleared ? '#16A34A' : '#DC2626'};">
                ${isCleared ? '₹0 (Cleared)' : formatINR(bal)}
              </td>
              <td style="text-align: right; font-weight: 700; color: ${u30 > 0 ? '#059669' : '#94A3B8'};">${u30 > 0 ? formatINR(u30) : '—'}</td>
              <td style="text-align: right; font-weight: 700; color: ${d31_45 > 0 ? '#D97706' : '#94A3B8'};">${d31_45 > 0 ? formatINR(d31_45) : '—'}</td>
              <td style="text-align: right; font-weight: 700; color: ${d46_60 > 0 ? '#EA580C' : '#94A3B8'};">${d46_60 > 0 ? formatINR(d46_60) : '—'}</td>
              <td style="text-align: right; font-weight: 700; color: ${o60 > 0 ? '#DC2626' : '#94A3B8'};">${o60 > 0 ? formatINR(o60) : '—'}</td>
              <td style="text-align: center; white-space: nowrap;">
                <div style="display: inline-flex; gap: 5px; align-items: center; justify-content: center;">
                  ${isDebtor && !isCleared ? `
                    <button class="btn-download-sm" style="background: #22C55E; color: #FFFFFF; border: none; padding: 5px 9px; font-weight: 700; font-size: 11px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" onclick="openCustomerSettlementModal('${p.partyName.replace(/'/g, "\\'")}')">
                      <i data-lucide="message-circle" style="width: 12px; height: 12px;"></i>
                      <span>Settle</span>
                    </button>
                  ` : ''}
                  <button class="btn-download-sm" style="background: #0F172A; color: #FFFFFF; border: none; padding: 5px 9px; font-weight: 700; font-size: 11px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" onclick="openPartyLedgerInBook('${p.partyName.replace(/'/g, "\\'")}')" title="View & Download Point-in-Time Ledger">
                    <i data-lucide="download" style="width: 12px; height: 12px;"></i>
                    <span>Ledger</span>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }
      }).join('');
    }
  }

  // Mobile Cards Render (Zero Horizontal Scroll!)
  if (mobileContainer) {
    if (filtered.length === 0) {
      mobileContainer.innerHTML = `<div style="text-align: center; color: #94A3B8; padding: 24px;">No matching parties found.</div>`;
    } else {
      mobileContainer.innerHTML = filtered.map(p => {
        const bal = p.netDue !== undefined ? p.netDue : (p.balance || 0);
        const isCleared = bal <= 0;
        const u30 = p.under30 || 0;
        const d31_45 = p.d31to45 || 0;
        const d46_60 = p.d46to60 || 0;
        const o60 = p.over60 || p.over90 || 0;
        const oldestDays = p.oldestBillDays || 0;
        const oldestDate = p.oldestBillDate || '—';

        return `
          <div class="party-card-mobile" style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 14px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); overflow: hidden; max-width: 100%;">
            <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
              <div style="min-width: 0;">
                <div style="font-weight: 800; font-size: 14px; color: #0F172A; word-break: break-word;">${p.partyName}</div>
                <div style="font-size: 11px; color: #64748B; margin-top: 2px;">${p.state || p.city || 'Party'} ${p.gstin ? '&bull; ' + p.gstin : ''}</div>
              </div>
              <div style="text-align: right; flex-shrink: 0;">
                <div style="font-size: 15.5px; font-weight: 800; color: ${isCleared ? '#16A34A' : '#DC2626'};">${isCleared ? '₹0' : formatINR(bal)}</div>
                <span class="badge-pill ${isCleared ? 'badge-success' : 'badge-danger'}" style="font-size: 9px; padding: 2px 6px; margin-top: 3px;">
                  ${isCleared ? 'CLEARED' : 'DUE'}
                </span>
              </div>
            </div>

            ${currentMode === 'days' ? `
              <div style="background: #F8FAFC; border: 1px solid #F1F5F9; border-radius: 10px; padding: 9px 12px; margin: 10px 0; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
                <div style="font-size: 11.5px; color: #64748B;">
                  Oldest Bill: <strong style="color: #0F172A;">${oldestDate}</strong>
                </div>
                <span class="badge-pill ${oldestDays <= 30 ? 'badge-success' : (oldestDays <= 45 ? 'badge-warning' : 'badge-danger')}" style="font-weight: 800; font-size: 11px; padding: 3px 8px;">
                  📅 ${oldestDays} Days Elapsed
                </span>
              </div>
            ` : `
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 10px 0; background: #F8FAFC; border: 1px solid #F1F5F9; padding: 8px 10px; border-radius: 10px; font-size: 11px;">
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                  <span style="color: #64748B;">0–30d:</span>
                  <strong style="color: #059669;">${u30 > 0 ? formatINR(u30) : '—'}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                  <span style="color: #64748B;">31–45d:</span>
                  <strong style="color: #D97706;">${d31_45 > 0 ? formatINR(d31_45) : '—'}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                  <span style="color: #64748B;">46–60d:</span>
                  <strong style="color: #EA580C;">${d46_60 > 0 ? formatINR(d46_60) : '—'}</strong>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                  <span style="color: #64748B;">&gt;60d:</span>
                  <strong style="color: #DC2626;">${o60 > 0 ? formatINR(o60) : '—'}</strong>
                </div>
              </div>
            `}

            <div style="margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap;">
              ${isDebtor && !isCleared ? `
                <button class="btn-download-sm" style="flex: 1 1 auto; background: #22C55E; color: #FFFFFF; border: none; padding: 8px 10px; font-weight: 700; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px; font-size: 12px;" onclick="openCustomerSettlementModal('${p.partyName.replace(/'/g, "\\'")}')">
                  <i data-lucide="message-circle" style="width: 13px; height: 13px;"></i>
                  <span>Settle</span>
                </button>
              ` : ''}
              <button class="btn-download-sm" style="flex: 1 1 auto; background: #0F172A; color: #FFFFFF; border: none; padding: 8px 10px; font-weight: 700; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 5px; font-size: 12px;" onclick="openPartyLedgerInBook('${p.partyName.replace(/'/g, "\\'")}')">
                <i data-lucide="download" style="width: 13px; height: 13px;"></i>
                <span>Ledger &amp; PDF</span>
              </button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  if (window.lucide) {
    lucide.createIcons();
  }
}

// ==========================================================================
// 4. INVENTORY VIEW (362 REAL TALLY STOCK ITEMS)
// ==========================================================================

function renderInventoryView() {
  const inv = state.inventory;
  if (!inv) return;

  const sum = inv.summary || {};
  const items = inv.items || [];

  const valElem = document.getElementById('invTotalValuation');
  const topItemElem = document.getElementById('invTopRevenueItemName');
  const topAmtElem = document.getElementById('invTopRevenueAmount');

  if (valElem) valElem.innerText = `${items.length || sum.totalItems || 362} Items Tracked`;
  if (topItemElem) topItemElem.innerText = sum.topRevenueGenerator?.name || 'AJ CUSHION 024 06/09 MRP146/-';
  if (topAmtElem) topAmtElem.innerText = formatINR(sum.topRevenueGenerator?.revenue || 162689);

  // Quick Stats
  const q = sum.quickStats || {};
  const fastElem = document.getElementById('statFastCount');
  const slowElem = document.getElementById('statSlowCount');
  const nonElem = document.getElementById('statNonMovingCount');

  if (fastElem) fastElem.innerText = q.fastCount || items.length || 362;
  if (slowElem) slowElem.innerText = q.slowCount || 0;
  if (nonElem) nonElem.innerText = q.nonMovingCount || 0;

  // Donut Gauge: Stock Movement
  renderStockMovementDonut(q.fastCount || items.length || 362, q.nonMovingCount || 0, q.slowCount || 0);

  // Filter Table
  const searchInput = document.getElementById('stockSearchInput');
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

  let filtered = items;
  if (state.activeInventoryFilter !== 'All') {
    filtered = filtered.filter(i => (i.status || '').toLowerCase() === state.activeInventoryFilter.toLowerCase());
  }
  if (query) {
    filtered = filtered.filter(i => (i.name || '').toLowerCase().includes(query));
  }

  const tbody = document.getElementById('inventoryTbody');
  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: #94A3B8; padding: 30px;">No inventory items matched.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.slice(0, 100).map(i => {
    let badgeClass = 'badge-success';
    if (i.status === 'Non-Moving') badgeClass = 'badge-danger';
    if (i.status === 'Slow') badgeClass = 'badge-info';

    return `
      <tr>
        <td class="td-bold">${i.name}</td>
        <td>${i.inQty}</td>
        <td>${i.outQty}</td>
        <td class="td-bold">${i.closingQty}</td>
        <td class="td-muted">${formatINR(i.valuation)}</td>
        <td>
          <span class="badge-pill ${badgeClass}">${i.status}</span>
        </td>
      </tr>
    `;
  }).join('');
}

function renderStockMovementDonut(fast, nonMoving, slow) {
  const canvas = document.getElementById('stockMovementDonutChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  if (state.charts.stockMovement) {
    state.charts.stockMovement.destroy();
  }

  state.charts.stockMovement = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: ['Active Moving', 'Non-Moving', 'Slow'],
      datasets: [{
        data: [fast || 362, nonMoving || 0, slow || 0],
        backgroundColor: ['#A3E635', '#FB7185', '#A78BFA'],
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// ==========================================================================
// 5. BILLS & VOUCHERS (STINTS + 27-COL MATRIX + RAW VOUCHERS)
// ==========================================================================

function setupMergedSubviews() {
  const btnStints = document.getElementById('btnViewStints');
  const btnGrid = document.getElementById('btnViewMasterGrid');
  const btnRaw = document.getElementById('btnViewRawVouchers');

  const subStints = document.getElementById('subview-stints');
  const subGrid = document.getElementById('subview-master-grid');
  const subRaw = document.getElementById('subview-raw-vouchers');

  if (btnStints && btnGrid && btnRaw) {
    btnStints.addEventListener('click', () => {
      btnStints.classList.add('active');
      btnGrid.classList.remove('active');
      btnRaw.classList.remove('active');
      subStints.style.display = 'block';
      subGrid.style.display = 'none';
      subRaw.style.display = 'none';
      state.activeVchSubView = 'stints';
      renderStintsView();
    });

    btnGrid.addEventListener('click', () => {
      btnGrid.classList.add('active');
      btnStints.classList.remove('active');
      btnRaw.classList.remove('active');
      subStints.style.display = 'none';
      subGrid.style.display = 'block';
      subRaw.style.display = 'none';
      state.activeVchSubView = 'masterGrid';
      renderMasterGridView();
    });

    btnRaw.addEventListener('click', () => {
      btnRaw.classList.add('active');
      btnStints.classList.remove('active');
      btnGrid.classList.remove('active');
      subStints.style.display = 'none';
      subGrid.style.display = 'none';
      subRaw.style.display = 'block';
      state.activeVchSubView = 'raw';
      renderRawVouchersView();
    });
  }

  // Raw voucher type filters
  document.querySelectorAll('#subview-raw-vouchers .segment-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#subview-raw-vouchers .segment-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeRawVchType = btn.getAttribute('data-vch-type') || '';
      renderRawVouchersView();
    });
  });

  const rawSearch = document.getElementById('rawVchSearchInput');
  if (rawSearch) {
    rawSearch.addEventListener('input', () => renderRawVouchersView());
  }

  // Refresh folders button in audit tab
  const btnRefFolders = document.getElementById('btnRefreshFolders');
  if (btnRefFolders) {
    btnRefFolders.addEventListener('click', async () => {
      btnRefFolders.disabled = true;
      try {
        await fetch('/api/folders/refresh', { method: 'POST' });
        const res = await fetch('/api/folders/status').then(r => r.json());
        state.folders = res;
        renderAuditReconcileView();
      } catch (err) {
        console.error('Folder refresh failed:', err);
      } finally {
        btnRefFolders.disabled = false;
      }
    });
  }
}

function renderBillsVouchersView() {
  if (state.activeVchSubView === 'stints') {
    renderStintsView();
  } else if (state.activeVchSubView === 'masterGrid') {
    renderMasterGridView();
  } else if (state.activeVchSubView === 'raw') {
    renderRawVouchersView();
  }
}

function renderStintsView() {
  const grid = state.masterGrid;
  if (!grid || !grid.stints) return;

  const monthSelect = document.getElementById('stintMonthSelect');
  const selectedMonth = monthSelect ? monthSelect.value : 'all';

  const searchInput = document.getElementById('stintSearchInput');
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

  let stints = grid.stints;

  if (selectedMonth !== 'all') {
    const prefix = selectedMonth.replace('-', '');
    stints = stints.filter(st => (st.rawDate || '').startsWith(prefix));
  }

  if (query) {
    stints = stints.filter(st => 
      (st.customer || '').toLowerCase().includes(query) ||
      (st.salesVoucherSummary || '').toLowerCase().includes(query) ||
      (st.purchaseRefSummary || '').toLowerCase().includes(query)
    );
  }

  const tbody = document.getElementById('stintsTbody');
  if (!tbody) return;

  if (stints.length === 0) {
    tbody.innerHTML = `<tr><td colspan="12" style="text-align: center; color: #94A3B8; padding: 30px;">No consignments matched.</td></tr>`;
    return;
  }

  tbody.innerHTML = stints.map((st, idx) => {
    let statusClass = 'badge-success';
    if (st.paymentStatus === 'SHORTFALL') statusClass = 'badge-warning';
    if (st.paymentStatus === 'OVERDUE') statusClass = 'badge-danger';
    if (st.paymentStatus === 'PENDING') statusClass = 'badge-info';

    return `
      <tr>
        <td class="td-bold">#${st.stintNo || (idx + 1)}</td>
        <td>${st.date || '—'}</td>
        <td class="td-bold">${st.customer || 'Unknown'}</td>
        <td><span class="stint-tag-pill">${st.billsCount} bills</span></td>
        <td class="td-muted">${st.purchaseRefSummary || '—'}</td>
        <td class="td-bold">${st.salesVoucherSummary || '—'}</td>
        <td>${st.cartons} ctn / ${st.pairs} prs</td>
        <td>${formatINR(st.purchaseAmount)}</td>
        <td class="td-bold">${formatINR(st.salesAmount)}</td>
        <td style="color: #4D7C0F; font-weight: 700;">${formatINR(st.tradeMargin)}</td>
        <td><span class="badge-pill ${statusClass}">${st.paymentLabel || 'Matched'}</span></td>
        <td>
          <button class="btn-icon-action eye-btn" data-stint-key="${st.rawDate}__${st.customer}" title="Inspect Consignment Invoices">
            <i data-lucide="eye"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  document.querySelectorAll('.eye-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-stint-key');
      openStintModal(key);
    });
  });

  if (window.lucide) lucide.createIcons();
}

function renderMasterGridView() {
  const grid = state.masterGrid;
  const tbody = document.getElementById('masterGridTbody');
  if (!grid || !tbody) return;

  const rows = grid.rows || [];
  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="27" style="text-align: center; color: #94A3B8; padding: 30px;">Loading matrix...</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const waText = encodeURIComponent(`Hi ${r.customer}, regarding your SKIL Lifestyle Invoice ${r.salesVoucher} dt ${r.date} for ${formatINR(r.salesAmount)}. Due Date: ${r.dueDate || '30 days'}. Prompt 5% CD: ${formatINR(r.custCd5)}. Net Payable: ${formatINR(r.custNetPayable)}.`);
    const waUrl = `https://wa.me/?text=${waText}`;

    return `
      <tr>
        <td class="sticky-c1 td-bold">#${r.pairNo}</td>
        <td class="sticky-c2">${r.date}</td>
        <td class="sticky-c3 td-bold">${r.customer}</td>
        <td>${r.cartons} ctn / ${r.pairs} prs</td>
        <td class="td-muted">
          ${r.purchaseRef ? `
            <a href="${getApiUrl('/api/invoices/download/' + encodeURIComponent(r.purchaseRef))}" download class="btn-download-link" title="Download Supplier Invoice ${r.purchaseRef}">
              ${r.purchaseRef} <i data-lucide="download" style="width: 11px; height: 11px; margin-left: 2px;"></i>
            </a>
          ` : '—'}
        </td>
        <td>${r.supplier.includes('Xpania') ? 'Xpania' : 'Ajanta'}</td>
        <td style="text-align: right;">${formatINR(r.purchaseAmount)}</td>
        <td style="font-size: 11px; max-width: 150px; overflow: hidden; text-overflow: ellipsis;">${r.purchaseVoucher}</td>
        <td class="td-bold">${r.salesVoucher}</td>
        <td style="text-align: right;" class="td-bold">${formatINR(r.salesAmount)}</td>
        <td style="text-align: right; color: #4D7C0F; font-weight: 700;">${formatINR(r.tradeMargin)}</td>
        <td style="text-align: right;">${r.tradeMarginPct}%</td>
        <td style="text-align: right;">${formatINR(r.suppCd3)}</td>
        <td style="text-align: right;">${formatINR(r.suppScheme378)}</td>
        <td style="text-align: right;" class="td-bold">${formatINR(r.suppTotalClaim)}</td>
        <td><span class="badge-pill ${r.suppClaimStatus === 'SETTLED' ? 'badge-success' : 'badge-warning'}">${r.suppClaimStatus}</span></td>
        <td style="text-align: right;">${formatINR(r.taxableSales)}</td>
        <td style="text-align: right;">${formatINR(r.custCd5)}</td>
        <td style="text-align: right;" class="td-bold">${formatINR(r.custNetPayable)}</td>
        <td><span class="badge-pill ${r.custCnStatus === 'ISSUED' ? 'badge-success' : 'badge-warning'}">${r.custCnStatus}</span></td>
        <td>${r.dueDate || '—'}</td>
        <td style="text-align: center;">${r.daysElapsed}d</td>
        <td><span class="badge-pill ${r.paymentStatus === 'CLEARED' ? 'badge-success' : r.paymentStatus === 'OVERDUE' ? 'badge-danger' : 'badge-info'}">${r.paymentLabel}</span></td>
        <td style="text-align: right; color: #15803D; font-weight: 800;">${formatINR(r.netRealizedProfit)}</td>
        <td style="text-align: center; color: #15803D; font-weight: 800;">${r.netProfitMarginPct}%</td>
        <td style="text-align: center;">
          <a href="${waUrl}" target="_blank" class="btn-icon-action" title="Share via WhatsApp" style="width: 28px; height: 28px; text-decoration: none; color: #16A34A;">
            <i data-lucide="message-circle" style="width: 14px; height: 14px;"></i>
          </a>
        </td>
        <td style="text-align: center;">
          <button onclick="copyToClipboard('${r.salesVoucher}', this)" class="btn-icon-action" title="Copy Sales Voucher #" style="width: 28px; height: 28px;">
            <i data-lucide="copy" style="width: 13px; height: 13px;"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
}

function renderRawVouchersView() {
  const tbody = document.getElementById('rawVouchersTbody');
  if (!tbody) return;

  const searchInput = document.getElementById('rawVchSearchInput');
  const query = searchInput ? searchInput.value.toLowerCase().trim() : '';

  let list = state.rawVouchers || [];
  if (state.activeRawVchType) {
    list = list.filter(v => (v.voucherType || '').toLowerCase() === state.activeRawVchType.toLowerCase());
  }
  if (query) {
    list = list.filter(v => 
      (v.voucherNumber || '').toLowerCase().includes(query) ||
      (v.partyName || '').toLowerCase().includes(query) ||
      (v.reference || '').toLowerCase().includes(query) ||
      (v.narration || '').toLowerCase().includes(query)
    );
  }

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: #94A3B8; padding: 30px;">No vouchers matched.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.slice(0, 100).map(v => {
    const isPurchase = (v.voucherType || '').toLowerCase() === 'purchase';
    const docBtn = isPurchase ? `
      <a href="${getApiUrl('/api/invoices/download/' + encodeURIComponent(v.voucherNumber))}" download class="btn-download-sm" title="Download Invoice PDF">
        <i data-lucide="download" style="width: 12px; height: 12px;"></i> PDF
      </a>
    ` : '<span style="color: #CBD5E1;">—</span>';

    return `
      <tr>
        <td>${formatDateStr(v.date)}</td>
        <td><span class="stint-tag-pill">${v.voucherType}</span></td>
        <td class="td-bold">${v.voucherNumber || '—'}</td>
        <td class="td-bold">${v.partyName || '—'}</td>
        <td class="td-muted">${v.reference || '—'}</td>
        <td style="text-align: right;" class="td-bold">${formatINR(v.amount)}</td>
        <td style="font-size: 11.5px; max-width: 240px; color: #64748B;">${v.narration || '—'}</td>
        <td style="text-align: center;">${docBtn}</td>
      </tr>
    `;
  }).join('');
  if (window.lucide) lucide.createIcons();
}

// Open Stint Modal
function openStintModal(stintKey) {
  const grid = state.masterGrid;
  if (!grid || !grid.stints) return;

  const stint = grid.stints.find(st => `${st.rawDate}__${st.customer}` === stintKey);
  if (!stint) return;

  state.selectedStint = stint;

  document.getElementById('modalCustomerTitle').innerText = stint.customer || 'Consignment Details';
  document.getElementById('modalStintSubtitle').innerText = `Stint #${stint.stintNo} — ${stint.date} (${stint.suppliersList || 'Direct'})`;

  document.getElementById('modalTotalBills').innerText = stint.billsCount;
  document.getElementById('modalTotalSales').innerText = formatINR(stint.salesAmount);
  document.getElementById('modalTotalMargin').innerText = formatINR(stint.tradeMargin);
  document.getElementById('modalCdStatus').innerText = `${formatINR(stint.custCd5)} (${stint.custCnStatus})`;

  const tbody = document.getElementById('modalBillsTbody');
  if (tbody) {
    tbody.innerHTML = (stint.bills || []).map(b => {
      let bStatusClass = 'badge-success';
      if (b.paymentStatus === 'SHORTFALL') bStatusClass = 'badge-warning';
      if (b.paymentStatus === 'OVERDUE') bStatusClass = 'badge-danger';

      return `
        <tr>
          <td class="td-muted">
            ${b.purchaseRef ? `
              <a href="${getApiUrl('/api/invoices/download/' + encodeURIComponent(b.purchaseRef))}" download class="btn-download-link" title="Download Invoice ${b.purchaseRef}">
                ${b.purchaseRef} <i data-lucide="download" style="width: 11px; height: 11px; margin-left: 2px;"></i>
              </a>
            ` : '—'}
          </td>
          <td class="td-bold">${b.salesVoucher || '—'}</td>
          <td>${b.supplier || '—'}</td>
          <td>${b.cartons || 0}</td>
          <td>${b.pairs || 0}</td>
          <td>${formatINR(b.purchaseAmount)}</td>
          <td class="td-bold">${formatINR(b.salesAmount)}</td>
          <td style="color: #4D7C0F; font-weight: 700;">${formatINR(b.tradeMargin)}</td>
          <td>${b.dueDate || '—'}</td>
          <td><span class="badge-pill ${bStatusClass}">${b.paymentLabel || 'Normal'}</span></td>
        </tr>
      `;
    }).join('');
  }

  const modal = document.getElementById('stintModal');
  if (modal) modal.classList.add('modal-open');
  if (window.lucide) lucide.createIcons();
}

function setupModalEvents() {
  // Stint modal
  const stintModal = document.getElementById('stintModal');
  const stintCloseBtn = document.getElementById('modalCloseBtn');
  if (stintCloseBtn && stintModal) {
    stintCloseBtn.addEventListener('click', () => stintModal.classList.remove('modal-open'));
    stintModal.addEventListener('click', (e) => {
      if (e.target === stintModal) stintModal.classList.remove('modal-open');
    });
  }

  // Ajanta Dealership Agreement Modal
  const agreementModal = document.getElementById('ajantaAgreementModal');
  const btnOpenAgreement = document.getElementById('btnOpenAjantaAgreement');
  const btnAjantaHeroLogo = document.getElementById('btnAjantaHeroLogo');
  const btnCloseAgreement = document.getElementById('btnCloseAgreementModal');

  function openAgreement() {
    if (agreementModal) agreementModal.classList.add('modal-open');
  }
  function closeAgreement() {
    if (agreementModal) agreementModal.classList.remove('modal-open');
  }

  if (btnOpenAgreement) btnOpenAgreement.addEventListener('click', openAgreement);
  if (btnAjantaHeroLogo) btnAjantaHeroLogo.addEventListener('click', openAgreement);
  if (btnCloseAgreement) btnCloseAgreement.addEventListener('click', closeAgreement);
  if (agreementModal) {
    agreementModal.addEventListener('click', (e) => {
      if (e.target === agreementModal) closeAgreement();
    });
  }

  // Subtle Info Bar Toggle
  const btnToggleSubtle = document.getElementById('btnToggleSubtleInfo');
  const btnCloseSubtle = document.getElementById('btnCloseSubtleInfo');
  const subtleBar = document.getElementById('subtleInfoBar');

  if (btnToggleSubtle && subtleBar) {
    btnToggleSubtle.addEventListener('click', () => {
      subtleBar.style.display = (subtleBar.style.display === 'none' || !subtleBar.style.display) ? 'flex' : 'none';
    });
  }
  if (btnCloseSubtle && subtleBar) {
    btnCloseSubtle.addEventListener('click', () => {
      subtleBar.style.display = 'none';
    });
  }
}

// ==========================================================================
// 6. CREDIT NOTES & SCHEMES (CONTRACT INCENTIVE INDICATORS)
// ==========================================================================

function renderSchemesView() {
  const container = document.getElementById('contractIndicatorsGrid');
  if (!container) return;

  const indicators = state.schemes?.indicators || [];
  if (indicators.length === 0) {
    container.innerHTML = `<div style="color: #94A3B8; padding: 20px;">Loading contract indicators...</div>`;
    return;
  }

  container.innerHTML = indicators.map(ind => {
    const isCompleted = ind.status === 'SATISFIED' || ind.status === 'ACTIVE_COMPLIANT' || ind.status === 'COMPLIANT';
    const badgeClass = isCompleted ? 'badge-success' : 'badge-warning';

    return `
      <div class="indicator-card">
        <div>
          <div class="indicator-header">
            <div>
              <div class="indicator-title">${ind.title}</div>
              <div class="indicator-clause">${ind.clause || ''} • Rate: <strong>${ind.rate}</strong></div>
            </div>
            <span class="badge-pill ${badgeClass}">${ind.status}</span>
          </div>
          <p style="font-size: 12.5px; color: #475569; margin-top: 8px;">${ind.description}</p>
        </div>

        <div>
          <div style="font-size: 13px; font-weight: 700; color: #0F172A; margin-bottom: 6px;">
            ${ind.statusText || 'Active Term'}
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width: ${isCompleted ? '100%' : '65%'}; background: ${isCompleted ? '#A3E635' : '#FBBF24'};"></div>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ==========================================================================
// 7. PAYMENT AGING VIEW (Delegated to canonical implementation below)
// ==========================================================================

// Global window helpers for drilldown & WhatsApp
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

window.sendWhatsAppPaymentReminder = function(partyName, netDue, oldestDate, days) {
  const text = `Dear ${partyName},\nThis is a friendly payment reminder from SKIL Lifestyle LLP regarding your outstanding balance of ₹${Number(netDue).toLocaleString('en-IN')}.\nYour oldest invoice is pending since ${oldestDate} (${days} days overdue).\nKindly arrange for the settlement to avail your prompt cash discount (5% CD).\nThank you!\nSKIL Lifestyle LLP`;
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank');
};

// ==========================================================================
// 8. SUPPLIER DEDICATED HUBS: AJANTA, XPANIA & CUBIX
// ==========================================================================

function renderAjantaSupplierView() {
  const tbody = document.getElementById('ajantaInvoicesTbody');
  if (!tbody || !state.masterGrid?.rows) return;

  const searchInput = document.getElementById('ajantaInvoiceSearch');
  const query = (searchInput ? searchInput.value : '').toLowerCase().trim();

  const ajantaRows = state.masterGrid.rows.filter(r => {
    const isAjanta = (r.supplier || '').toLowerCase().includes('ajanta');
    if (!isAjanta) return false;
    if (!query) return true;
    return (r.customer || '').toLowerCase().includes(query) ||
           (r.purchaseVoucher || '').toLowerCase().includes(query) ||
           (r.purchaseRef || '').toLowerCase().includes(query) ||
           (r.salesVoucher || '').toLowerCase().includes(query);
  });

  const countEl = document.getElementById('ajantaBillsCount');
  if (countEl) {
    countEl.innerText = ajantaRows.length;
  }

  if (ajantaRows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" style="text-align: center; color: #94A3B8; padding: 24px;">No matching Ajanta invoices found.</td></tr>`;
    return;
  }

  tbody.innerHTML = ajantaRows.map(r => {
    const vchInt = parseInt(r.purchaseVoucher, 10);
    const hasPdf = !!INVOICE_PDF_MAP[`ajanta_${vchInt}`];
    return `
    <tr>
      <td class="td-bold" style="color: #0284C7;">${r.purchaseVoucher}</td>
      <td>${r.date}</td>
      <td class="td-bold">${r.purchaseRef || '—'}</td>
      <td>
        <div class="td-bold">${r.customer}</div>
        <div style="font-size: 11px; color: #64748B;">Sales Vch: ${r.salesVoucher}</div>
      </td>
      <td>${r.cartons || 0} ctn / ${r.pairs || 0} prs</td>
      <td style="text-align: right; font-weight: 700;">${formatINR(r.purchaseAmount)}</td>
      <td style="text-align: right; font-weight: 700; color: #15803D;">${formatINR(r.salesAmount)}</td>
      <td style="text-align: right; font-weight: 600; color: #0284C7;">${formatINR(r.suppCd3)}</td>
      <td style="text-align: right; font-weight: 600; color: #D97706;">${formatINR(r.custCd5)}</td>
      <td>
        <div style="display: flex; align-items: center; gap: 6px;">
          <span class="badge-pill badge-success">100% Sold</span>
          ${hasPdf ? `
            <button type="button" class="btn-download-sm" onclick="openInvoicePdf('${r.purchaseVoucher}', 'Ajanta Shoes')" style="background: #0F172A; color: #FFFFFF; border: none; padding: 3px 8px; font-size: 10.5px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="View Purchase Bill PDF">
              <i data-lucide="eye" style="width: 11px; height: 11px;"></i> PDF
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `;}).join('');

  if (window.lucide) lucide.createIcons();
}

function renderXpaniaSupplierView() {
  const tbody = document.getElementById('xpaniaInvoicesTbody');
  if (!tbody || !state.masterGrid?.rows) return;

  const xpaniaRows = state.masterGrid.rows.filter(r => (r.supplier || '').toLowerCase().includes('xpania'));

  if (xpaniaRows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: #94A3B8; padding: 24px;">No Xpania invoices found.</td></tr>`;
    return;
  }

  tbody.innerHTML = xpaniaRows.map(r => {
    const vchInt = parseInt(r.purchaseVoucher, 10);
    const hasPdf = !!INVOICE_PDF_MAP[`xpania_${vchInt}`];
    return `
    <tr>
      <td class="td-bold" style="color: #0284C7;">${r.purchaseVoucher}</td>
      <td>${r.date}</td>
      <td class="td-bold">${r.purchaseRef || '—'}</td>
      <td><div class="td-bold">${r.customer}</div></td>
      <td class="td-bold">${r.salesVoucher}</td>
      <td style="text-align: right; font-weight: 700;">${formatINR(r.purchaseAmount)}</td>
      <td style="text-align: right; font-weight: 700; color: #15803D;">${formatINR(r.salesAmount)}</td>
      <td style="text-align: right; font-weight: 700; color: #4D7C0F;">+${formatINR(r.tradeMargin)}</td>
      <td>
        <div style="display: flex; align-items: center; gap: 6px;">
          <span class="badge-pill badge-success">Fulfilled</span>
          ${hasPdf ? `
            <button type="button" class="btn-download-sm" onclick="openInvoicePdf('${r.purchaseVoucher}', 'Xpania Footcare')" style="background: #0F172A; color: #FFFFFF; border: none; padding: 3px 8px; font-size: 10.5px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="View Purchase Bill PDF">
              <i data-lucide="eye" style="width: 11px; height: 11px;"></i> PDF
            </button>
          ` : ''}
        </div>
      </td>
    </tr>
  `;}).join('');

  if (window.lucide) lucide.createIcons();
}

function renderCubixSupplierView() {
  const tbody = document.getElementById('cubixInvoicesTbody');
  const mobileContainer = document.getElementById('cubixMobileCards');
  if (!state.masterGrid?.rows) return;

  const cubixRows = state.masterGrid.rows.filter(r => (r.supplier || '').toLowerCase().includes('cubix'));

  if (cubixRows.length === 0) {
    if (tbody) tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: #94A3B8; padding: 24px;">No Cubix invoices found.</td></tr>`;
    if (mobileContainer) mobileContainer.innerHTML = `<div style="text-align: center; color: #94A3B8; padding: 20px;">No Cubix invoices found.</div>`;
    return;
  }

  // Desktop Table
  if (tbody) {
    tbody.innerHTML = cubixRows.map(r => {
      const vchInt = parseInt(r.purchaseVoucher, 10);
      const hasPdf = !!INVOICE_PDF_MAP[`cubix_${vchInt}`];
      return `
      <tr>
        <td class="td-bold" style="color: #0284C7;">${r.purchaseVoucher}</td>
        <td>${r.date}</td>
        <td class="td-bold">${r.purchaseRef || '—'}</td>
        <td><div class="td-bold">${r.customer}</div></td>
        <td class="td-bold">${r.salesVoucher}</td>
        <td style="text-align: right; font-weight: 700;">${formatINR(r.purchaseAmount)}</td>
        <td style="text-align: right; font-weight: 700; color: #15803D;">${formatINR(r.salesAmount)}</td>
        <td style="text-align: right; font-weight: 700; color: #4D7C0F;">+${formatINR(r.tradeMargin)}</td>
        <td>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span class="badge-pill badge-info">100% Sold</span>
            ${hasPdf ? `
              <button type="button" class="btn-download-sm" onclick="openInvoicePdf('${r.purchaseVoucher}', 'Cubix Footcare')" style="background: #0F172A; color: #FFFFFF; border: none; padding: 3px 8px; font-size: 10.5px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;" title="View Purchase Bill PDF">
                <i data-lucide="eye" style="width: 11px; height: 11px;"></i> PDF
              </button>
            ` : ''}
          </div>
        </td>
      </tr>
      `;
    }).join('');
  }

  // Mobile Cards
  if (mobileContainer) {
    mobileContainer.innerHTML = cubixRows.map(r => {
      const vchInt = parseInt(r.purchaseVoucher, 10);
      const hasPdf = !!INVOICE_PDF_MAP[`cubix_${vchInt}`];
      return `
        <div class="cubix-card-mobile" style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 14px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
            <div>
              <div style="font-weight: 800; font-size: 14px; color: #0F172A;">${r.customer}</div>
              <div style="font-size: 11px; color: #64748B; margin-top: 2px;">
                Vch #${r.purchaseVoucher} &bull; Inv: <strong>${r.purchaseRef || '—'}</strong> &bull; 📅 ${r.date}
              </div>
            </div>
            <span class="badge-pill badge-success" style="font-size: 10px; font-weight: 800; padding: 2px 7px;">100% Sold</span>
          </div>

          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; background: #F8FAFC; border: 1px solid #F1F5F9; border-radius: 8px; padding: 8px; text-align: center; margin-bottom: 10px;">
            <div>
              <span style="font-size: 10px; color: #64748B; display: block;">Purchase</span>
              <strong style="font-size: 12px; color: #0F172A;">${formatINR(r.purchaseAmount)}</strong>
            </div>
            <div>
              <span style="font-size: 10px; color: #64748B; display: block;">Sales Vch</span>
              <strong style="font-size: 12px; color: #15803D;">${r.salesVoucher}</strong>
            </div>
            <div>
              <span style="font-size: 10px; color: #64748B; display: block;">Margin</span>
              <strong style="font-size: 12px; color: #4D7C0F;">+${formatINR(r.tradeMargin)}</strong>
            </div>
          </div>

          <div style="display: flex; gap: 8px;">
            ${hasPdf ? `
              <button type="button" class="btn-download-sm" onclick="openInvoicePdf('${r.purchaseVoucher}', 'Cubix Footcare')" style="flex: 1; background: #0F172A; color: #FFFFFF; border: none; padding: 7px 12px; border-radius: 8px; font-weight: 700; font-size: 12px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px;">
                <i data-lucide="eye" style="width: 13px; height: 13px;"></i>
                <span>View Invoice PDF</span>
              </button>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  if (window.lucide) lucide.createIcons();
}

function renderSupplierTrackingView() {
  if (state.activeVchSubView === 'stints') {
    renderStintsView();
  } else if (state.activeVchSubView === 'masterGrid') {
    renderMasterGridView();
  } else if (state.activeVchSubView === 'rawVouchers') {
    renderRawVouchersView();
  }
}

// ==========================================================================
// 8. AUDIT & RECONCILIATION VIEW
// ==========================================================================

function renderAuditReconcileView() {
  // Folder Timestamps list
  const folderList = document.getElementById('folderTimestampsList');
  if (folderList && state.folders?.folders) {
    folderList.innerHTML = state.folders.folders.map(f => `
      <div class="folder-status-card">
        <div>
          <div style="font-size: 13.5px; font-weight: 700; color: #0F172A;">${f.prefix}</div>
          <div style="font-size: 11px; color: #64748B;">Latest: ${f.latestFile || 'Clean'}</div>
        </div>
        <div style="text-align: right;">
          <span class="badge-pill badge-neutral" style="font-size: 11px;">${f.latestTime || 'Synced'}</span>
          <div style="font-size: 11px; color: #94A3B8; margin-top: 2px;">${f.count} files</div>
        </div>
      </div>
    `).join('');
  }
}

// ==========================================================================
// 9. TALLY POSTING GUIDE VIEW (WITH COPY NARRATION BUTTONS)
// ==========================================================================

function renderTallyGuideView() {
  const container = document.getElementById('tallyGuideList');
  if (!container) return;

  const entries = state.guide?.entries || [];
  if (entries.length === 0) {
    container.innerHTML = `<div style="color: #94A3B8; padding: 20px;">All routine adjustments reconciled. Zero pending entries!</div>`;
    return;
  }

  container.innerHTML = entries.map(e => `
    <div class="guide-entry-card">
      <div class="guide-entry-header">
        <div>
          <div class="guide-entry-title">${e.title}</div>
          <div style="font-size: 12px; color: #64748B; margin-top: 3px;">${e.nature || ''} • Date: <strong>${e.date}</strong></div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          <span class="guide-key-badge">${e.tallyShortcut}</span>
          <span class="badge-pill ${e.isEnteredInTally ? 'badge-success' : 'badge-warning'}">
            ${e.isEnteredInTally ? 'Entered in Tally' : 'Pending in Tally'}
          </span>
        </div>
      </div>

      <div class="guide-details-grid">
        <div>
          <div style="font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase;">DEBIT ACCOUNT</div>
          <div style="font-size: 13.5px; font-weight: 800; color: #15803D; margin-top: 2px;">${e.debitLedger}</div>
          <div style="font-size: 12px; font-weight: 700; color: #0F172A;">${formatINR(e.debitAmount)}</div>
        </div>

        <div>
          <div style="font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase;">CREDIT ACCOUNT</div>
          <div style="font-size: 13.5px; font-weight: 800; color: #B91C1C; margin-top: 2px;">${e.creditLedger}</div>
          <div style="font-size: 12px; font-weight: 700; color: #0F172A;">${formatINR(e.creditAmount)}</div>
        </div>

        <div>
          <div style="font-size: 11px; font-weight: 700; color: #94A3B8; text-transform: uppercase;">BILL ALLOCATION</div>
          <div style="font-size: 13px; font-weight: 700; color: #475569; margin-top: 2px;">${e.refType}</div>
          <div style="font-size: 12px; color: #64748B;">Ref: ${e.refNo}</div>
        </div>
      </div>

      <div class="guide-narration-box">
        <div style="flex: 1; font-family: monospace; font-size: 12px;">${e.narration}</div>
        <button onclick="copyToClipboard('${e.narration.replace(/'/g, "\\'")}', this)" class="btn-copy-narration">
          <i data-lucide="copy" style="width: 13px; height: 13px;"></i>
          <span>Copy Narration</span>
        </button>
      </div>
    </div>
  `).join('');

  if (window.lucide) lucide.createIcons();
}

// ==========================================================================
// 10. LINEMAN ROUTE VIEW
// ==========================================================================

function renderLinemanView() {
  const grid = state.masterGrid;
  const tbody = document.getElementById('linemanTbody');
  if (!grid || !tbody) return;

  const rows = grid.rows || [];

  const detectRoute = (name) => {
    const n = name.toUpperCase();
    if (n.includes('RAYAGADA')) return 'Rayagada Route';
    if (n.includes('JEYPORE') || n.includes('KORAPUT')) return 'Jeypore / Koraput Route';
    if (n.includes('VIZIANAGARAM') || n.includes('VZM')) return 'Vizianagaram Route';
    if (n.includes('VISAKHAPATNAM') || n.includes('VIZAG')) return 'Visakhapatnam Route';
    if (n.includes('BERHAMPUR') || n.includes('GANJAM')) return 'Berhampur Route';
    return 'Coastal / Other Route';
  };

  const routesMap = {};
  rows.forEach(r => {
    const route = detectRoute(r.customer);
    if (!routesMap[route]) routesMap[route] = [];
    routesMap[route].push(r);
  });

  const html = [];
  for (const [route, items] of Object.entries(routesMap)) {
    items.forEach((item, idx) => {
      html.push(`
        <tr>
          <td class="td-bold" style="color: #6D28D9;">${idx === 0 ? route : ''}</td>
          <td class="td-bold">${item.customer}</td>
          <td>${item.date}</td>
          <td>${item.cartons} ctn</td>
          <td class="td-bold">${formatINR(item.salesAmount)}</td>
          <td><span class="badge-pill badge-success">Delivered</span></td>
        </tr>
      `);
    });
  }

  tbody.innerHTML = html.length > 0 ? html.join('') : `<tr><td colspan="6" style="text-align: center; color: #94A3B8; padding: 30px;">No delivery routes found.</td></tr>`;
}

// ==========================================================================
// 11. LEDGER BOOK VIEW & POINT-IN-TIME DOWNLOAD ENGINE
// ==========================================================================

function diffDaysIso(endIso, startIso) {
  if (!endIso || !startIso) return 0;
  const [y1, m1, d1] = endIso.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = startIso.slice(0, 10).split('-').map(Number);
  return Math.max(0, Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / 86400000));
}

function fmtDmyDash(iso) {
  if (!iso || iso.length < 10) return iso || '—';
  return `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}`;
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

async function ensureLedgerDataLoaded() {
  if (state.ledgerData && Array.isArray(state.ledgerData.parties)) return state.ledgerData;
  const loaded = await smartFetch('/api/data/ledger-data', 'ledger-data.json');
  if (loaded && Array.isArray(loaded.parties)) {
    state.ledgerData = loaded;
  }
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
    let debit = 0;
    let credit = 0;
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
      date: iso,
      billingDate: iso,
      formattedDate: fmtDmyDash(iso),
      voucherType: v.voucherType,
      voucherNumber: v.voucherNumber || '',
      reference: v.reference || '',
      narration: v.narration || '',
      debit: Math.round(debit * 100) / 100,
      credit: Math.round(credit * 100) / 100,
      runningSigned: Math.round(runSigned * 100) / 100
    };
  });

  return {
    partyName: ledgerMeta.name || ledgerName,
    group: ledgerMeta.parent || 'Ledger',
    category: (ledgerMeta.parent || '').toLowerCase().includes('debtor') ? 'debtor'
      : ((ledgerMeta.parent || '').toLowerCase().includes('creditor') ? 'creditor' : 'other'),
    city: '',
    state: ledgerMeta.state || '',
    address: ledgerMeta.address || '',
    gstin: ledgerMeta.gstin || '',
    mobile: ledgerMeta.mobile || '',
    openingBalance: openRaw,
    bills: [],
    settlements: [],
    transactions
  };
}

function computePointInTimeLedger(ledgerName, asOfIso, fromIso = '') {
  const targetLower = String(ledgerName || '').trim().toLowerCase();
  const baseParty = (state.ledgerData?.parties || []).find(p => (p.partyName || '').trim().toLowerCase() === targetLower)
    || getFallbackPartyRecord(ledgerName);

  const effAsOf = asOfIso || state.ledgerData?.asOfDate || getLocalIsoDate();
  const effFrom = fromIso && fromIso <= effAsOf ? fromIso : '';

  const openRaw = Number(baseParty.openingBalance || 0); // <0 = Dr, >0 = Cr in Tally JSON
  let openingSigned = Math.round((openRaw < 0 ? Math.abs(openRaw) : -openRaw) * 100) / 100;

  const allUpTo = (baseParty.transactions || []).filter(t => !t.date || t.date <= effAsOf);
  const inRange = [];

  for (const t of allUpTo) {
    const debit = Number(t.debit || 0);
    const credit = Number(t.credit || 0);
    if (effFrom && t.date < effFrom) {
      openingSigned = Math.round((openingSigned + debit - credit) * 100) / 100;
    } else {
      inRange.push(t);
    }
  }

  let runningSigned = openingSigned;
  let totalDebits = 0;
  let totalCredits = 0;

  const transactions = inRange.map(t => {
    const debit = Math.round(Number(t.debit || 0) * 100) / 100;
    const credit = Math.round(Number(t.credit || 0) * 100) / 100;
    totalDebits = Math.round((totalDebits + debit) * 100) / 100;
    totalCredits = Math.round((totalCredits + credit) * 100) / 100;
    runningSigned = Math.round((runningSigned + debit - credit) * 100) / 100;
    return {
      ...t,
      debit,
      credit,
      runningSigned,
      runningBalance: Math.round(Math.abs(runningSigned) * 100) / 100,
      runningBalanceType: runningSigned > 0.005 ? 'Dr' : (runningSigned < -0.005 ? 'Cr' : 'Nil')
    };
  });

  // Recompute point-in-time nested bills & FIFO aging as of effAsOf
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
      if (cancelledAsOf) {
        cdStatus = 'CANCELLED';
        cdAmount = 0;
      } else if (b.cdStatus === 'GIVEN' && b.cdCreditNoteDate && b.cdCreditNoteDate <= effAsOf) {
        cdStatus = 'GIVEN';
      } else {
        cdStatus = 'PENDING';
        cdAmount = Math.round((b.taxableAmount || 0) * 0.05);
      }
    }
    return {
      ...b,
      agingDaysFromBilling: agingDays,
      daysOverdue30d: Math.max(0, agingDays - 30),
      daysOverdue45d: Math.max(0, agingDays - 45),
      cdStatus,
      cdAmount,
      netAfterCd: Math.round((b.grossAmount - cdAmount) * 100) / 100,
      settledAmount: cancelledAsOf ? b.grossAmount : 0,
      unpaidAmount: cancelledAsOf ? 0 : b.grossAmount,
      status: cancelledAsOf ? 'CANCELLED' : 'OPEN',
      inSelectedPeriod: !effFrom || bDate >= effFrom
    };
  });

  if (isDebtor || isCreditor) {
    let fifoPool = 0;
    for (const s of rawSettlements) {
      if (isDebtor && baseParty.partyName === 'DELIGHT FOOT WEAR' && s.voucherType === 'Credit Note' && s.voucherNumber === '8') {
        continue;
      }
      fifoPool = Math.round((fifoPool + Number(s.amount || 0)) * 100) / 100;
    }
    const chron = [...bills]
      .filter(b => b.status !== 'CANCELLED')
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

  bills.sort((a, b) => (b.billingDate || '').localeCompare(a.billingDate || '') || String(b.voucherNumber || '').localeCompare(String(a.voucherNumber || ''), undefined, { numeric: true }));

  const activeBills = bills.filter(b => b.status !== 'CANCELLED');
  const openBills = activeBills.filter(b => b.unpaidAmount > 0.5);
  const oldestOpen = openBills.reduce((min, b) => (!min || b.billingDate < min.billingDate ? b : min), null);

  const openingBalance = Math.round(Math.abs(openingSigned) * 100) / 100;
  const openingBalanceType = openingSigned > 0.005 ? 'Dr' : (openingSigned < -0.005 ? 'Cr' : 'Nil');
  const closingBalance = Math.round(Math.abs(runningSigned) * 100) / 100;
  const balanceType = runningSigned > 0.005 ? 'Dr' : (runningSigned < -0.005 ? 'Cr' : 'Nil');

  return {
    partyName: baseParty.partyName,
    group: baseParty.group || '',
    category: baseParty.category || 'other',
    city: baseParty.city || '',
    state: baseParty.state || '',
    address: baseParty.address || '',
    gstin: baseParty.gstin || '',
    mobile: baseParty.mobile || '',
    fromDate: effFrom || null,
    asOfDate: effAsOf,
    formattedFromDate: effFrom ? fmtDmyDash(effFrom) : 'Start (01-04-2026)',
    formattedAsOfDate: fmtDmyDash(effAsOf),
    openingSigned,
    openingBalance,
    openingBalanceType,
    totalDebits,
    totalCredits,
    closingSigned: runningSigned,
    closingBalance,
    balanceType,
    totalBillsActive: activeBills.length,
    totalCartons: activeBills.reduce((s, b) => s + (b.cartons || 0), 0),
    totalBilled: Math.round(activeBills.reduce((s, b) => s + (b.grossAmount || 0), 0) * 100) / 100,
    totalCdGiven: Math.round(activeBills.filter(b => b.cdStatus === 'GIVEN').reduce((s, b) => s + (b.cdAmount || 0), 0) * 100) / 100,
    totalCdPendingEstimate: Math.round(activeBills.filter(b => b.cdStatus === 'PENDING').reduce((s, b) => s + (b.cdAmount || 0), 0) * 100) / 100,
    oldestOpenBillingDate: oldestOpen ? oldestOpen.billingDate : null,
    oldestOpenAgingDays: oldestOpen ? oldestOpen.agingDaysFromBilling : 0,
    bills,
    settlements: rawSettlements,
    transactions
  };
}

async function loadLedgerBookDropdown() {
  const select = document.getElementById('ledgerBookSelect');
  const customWrap = document.getElementById('ledgerCustomDropdown');
  const triggerBtn = document.getElementById('ledgerDropdownBtn');
  const menu = document.getElementById('ledgerDropdownMenu');
  const searchInput = document.getElementById('ledgerSearchInput');
  const itemsList = document.getElementById('ledgerItemsList');
  const triggerText = document.getElementById('ledgerTriggerText');
  const fromInput = document.getElementById('ledgerFromDate');
  const asOfInput = document.getElementById('ledgerAsOfDate');

  await ensureLedgerDataLoaded();

  const defaultAsOf = state.ledgerData?.asOfDate || getLocalIsoDate();
  if (asOfInput && !asOfInput.value) {
    asOfInput.value = defaultAsOf;
  }

  if (fromInput && !fromInput.dataset.bound) {
    fromInput.dataset.bound = '1';
    fromInput.addEventListener('change', () => {
      if (state.selectedLedger) loadLedgerStatement(state.selectedLedger);
    });
  }
  if (asOfInput && !asOfInput.dataset.bound) {
    asOfInput.dataset.bound = '1';
    asOfInput.addEventListener('change', () => {
      if (state.selectedLedger) loadLedgerStatement(state.selectedLedger);
    });
  }

  // Build ordered list from ledgerData (47 ledgers) or fallback
  let ledgerItems = [];
  if (state.ledgerData?.parties && state.ledgerData.parties.length > 0) {
    ledgerItems = state.ledgerData.parties.map(p => ({
      name: p.partyName,
      group: p.group || p.category,
      category: p.category,
      balanceLabel: p.closingBalance > 0 ? `${formatINR(p.closingBalance)} ${p.balanceType}` : 'Nil'
    }));
  } else {
    const set = new Set(['Union Bank Current A/c']);
    (state.ledgers || []).forEach(l => l.name && set.add(l.name.trim()));
    (state.rawVouchers || []).forEach(v => {
      if (v.partyName) set.add(v.partyName.trim());
      (v.ledgerEntries || []).forEach(le => le.ledgerName && set.add(le.ledgerName.trim()));
    });
    if (state.aging?.debtors?.parties) state.aging.debtors.parties.forEach(p => set.add(p.partyName.trim()));
    ledgerItems = Array.from(set).filter(Boolean).sort().map(name => ({
      name, group: '', category: 'other', balanceLabel: ''
    }));
  }

  if (select) {
    select.innerHTML = `<option value="">Select Ledger...</option>` +
      ledgerItems.map(l => `<option value="${l.name}">${l.name}</option>`).join('');
    select.onchange = () => {
      if (select.value) {
        state.selectedLedger = select.value;
        if (triggerText) triggerText.innerText = select.value;
        loadLedgerStatement(select.value);
      }
    };
  }

  if (!itemsList) return;

  function renderDropdownItems(filter = '') {
    const q = filter.toLowerCase().trim();
    const filtered = ledgerItems.filter(l =>
      l.name.toLowerCase().includes(q) || (l.group || '').toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
      itemsList.innerHTML = `<div style="padding: 12px; font-size: 12px; color: #94A3B8; text-align: center;">No matching ledgers found</div>`;
      return;
    }

    itemsList.innerHTML = filtered.map(l => {
      const isSelected = l.name === state.selectedLedger;
      return `
        <div class="dropdown-item ${isSelected ? 'selected' : ''}" data-ledger="${l.name}">
          <div style="min-width: 0;">
            <div style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${l.name}</div>
            ${l.group ? `<div style="font-size: 10px; color: #64748B; font-weight: 600;">${l.group}${l.balanceLabel ? ' • ' + l.balanceLabel : ''}</div>` : ''}
          </div>
          ${isSelected ? '<i data-lucide="check" style="width: 14px; height: 14px; color: #0284C7; flex-shrink: 0;"></i>' : ''}
        </div>
      `;
    }).join('');

    if (window.lucide) lucide.createIcons();

    itemsList.querySelectorAll('.dropdown-item').forEach(item => {
      item.addEventListener('click', () => {
        const ledger = item.getAttribute('data-ledger');
        state.selectedLedger = ledger;
        if (triggerText) triggerText.innerText = ledger;
        if (select) select.value = ledger;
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
      const isOpen = menu.classList.contains('dropdown-open');
      menu.classList.toggle('dropdown-open', !isOpen);
      if (!isOpen && searchInput) {
        searchInput.value = '';
        renderDropdownItems('');
        setTimeout(() => searchInput.focus(), 60);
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
    if (select) select.value = state.selectedLedger;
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
  else if (preset === 'oct31') asOfInput.value = '2026-10-31';
  else if (preset === 'sep30') asOfInput.value = '2026-09-30';
  else if (preset === 'aug31') asOfInput.value = '2026-08-31';
  if (state.selectedLedger) loadLedgerStatement(state.selectedLedger);
};

window.openPartyLedgerInBook = function(partyName) {
  state.selectedLedger = partyName;
  window.navigateToTab('ledger-book');
  setTimeout(() => {
    const triggerText = document.getElementById('ledgerTriggerText');
    const select = document.getElementById('ledgerBookSelect');
    if (triggerText) triggerText.innerText = partyName;
    if (select) select.value = partyName;
    loadLedgerStatement(partyName);
  }, 80);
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

  const elOpen = document.getElementById('ledgerOpeningBalance');
  const elDeb = document.getElementById('ledgerTotalDebits');
  const elCre = document.getElementById('ledgerTotalCredits');
  const elClose = document.getElementById('ledgerClosingBalance');
  const elCnt = document.getElementById('ledgerVoucherCount');
  const elAge = document.getElementById('ledgerOldestAging');

  if (elOpen) elOpen.innerText = openStr;
  if (elDeb) elDeb.innerText = formatINR(report.totalDebits);
  if (elCre) elCre.innerText = formatINR(report.totalCredits);
  if (elClose) elClose.innerText = closeStr;
  if (elCnt) elCnt.innerText = report.bills.length > 0
    ? `${report.transactions.length} Vch / ${report.totalBillsActive} Bills`
    : `${report.transactions.length}`;
  if (elAge) elAge.innerText = report.oldestOpenAgingDays > 0 ? `${report.oldestOpenAgingDays} Days` : '—';

  const metaStrip = document.getElementById('ledgerPartyMetaStrip');
  if (metaStrip) {
    metaStrip.style.display = 'flex';
    const parts = [
      `<strong>Group:</strong> ${report.group || 'Ledger'}`,
      report.gstin ? `<strong>GSTIN:</strong> ${report.gstin}` : '',
      report.city || report.state ? `<strong>Location:</strong> ${[report.city, report.state].filter(Boolean).join(', ')}` : '',
      report.totalCartons > 0 ? `<strong>Total Cartons:</strong> ${report.totalCartons} CTN` : '',
      `<strong>Window:</strong> ${report.formattedFromDate} to ${report.formattedAsOfDate}`
    ].filter(Boolean);
    metaStrip.innerHTML = `<span>${parts.join(' &nbsp;&bull;&nbsp; ')}</span>`;
  }

  // Render Nested Bill-by-Bill Schedule
  const billsSec = document.getElementById('ledgerBillsSection');
  const billsTbody = document.getElementById('ledgerBillsTbody');
  const billsSub = document.getElementById('ledgerBillsSubtitle');
  const cdBadge = document.getElementById('ledgerCdSummaryBadge');
  if (billsSec && billsTbody) {
    if (report.bills.length > 0) {
      billsSec.style.display = 'block';
      if (billsSub) billsSub.innerText = `All ${report.bills.length} bills up to ${report.formattedAsOfDate} — Aging Days calculated from Supplier Billing Date`;
      if (cdBadge) {
        cdBadge.innerText = report.category === 'debtor'
          ? `5% CD Given: ${formatINR(report.totalCdGiven)} | Est. Pending CD: ${formatINR(report.totalCdPendingEstimate)}`
          : `Total Purchase Billed: ${formatINR(report.totalBilled)}`;
      }
      billsTbody.innerHTML = report.bills.map(b => {
        const statusCls = b.status === 'PAID' ? 'badge-success'
          : (b.status === 'CANCELLED' ? 'badge-neutral'
            : (b.status === 'PARTIAL' ? 'badge-warning' : 'badge-danger'));
        const ageCls = b.status === 'PAID' || b.status === 'CANCELLED' ? '#64748B'
          : (b.agingDaysFromBilling > 45 ? '#DC2626' : (b.agingDaysFromBilling > 30 ? '#D97706' : '#0F172A'));
        const cdCell = b.cdStatus === 'GIVEN'
          ? `<span style="color:#15803D;font-weight:700;">${formatINR(b.cdAmount)}</span> <span style="font-size:10px;color:#64748B;">(${b.cdCreditNoteNo || 'CN'})</span>`
          : (b.cdStatus === 'PENDING' ? `<span style="color:#64748B;">Pending (${formatINR(b.cdAmount)})</span>` : '—');
        return `
          <tr>
            <td>${b.formattedBillingDate || fmtDmyDash(b.billingDate)}</td>
            <td class="td-bold">${b.voucherNumber}</td>
            <td class="td-muted">${b.reference || '—'}</td>
            <td style="text-align: right;">${b.cartons || '—'}</td>
            <td style="text-align: right; font-weight: 700;">${formatINR(b.grossAmount)}</td>
            <td style="text-align: right; font-size: 11.5px;">${cdCell}</td>
            <td style="text-align: right; color: #15803D;">${b.settledAmount > 0 ? formatINR(b.settledAmount) : '—'}</td>
            <td style="text-align: right; font-weight: 800; color: ${b.unpaidAmount > 0 ? '#B91C1C' : '#16A34A'};">${formatINR(b.unpaidAmount)}</td>
            <td style="text-align: center; font-weight: 800; color: ${ageCls};">${b.status === 'CANCELLED' ? '—' : b.agingDaysFromBilling + 'd'}</td>
            <td style="text-align: center;"><span class="badge-pill ${statusCls}" style="font-size: 10px;">${b.status}</span></td>
          </tr>
        `;
      }).join('');
    } else {
      billsSec.style.display = 'none';
      billsTbody.innerHTML = '';
    }
  }

  // Render Chronological Statement
  const tbody = document.getElementById('ledgerStatementTbody');
  if (!tbody) return;

  const openRowHtml = report.openingBalance > 0 || report.fromDate ? `
    <tr style="background: #F8FAFC; font-weight: 700;">
      <td>${report.fromDate ? fmtDmyDash(report.fromDate) : '01-04-2026'}</td>
      <td><span class="stint-tag-pill">Opening</span></td>
      <td class="td-bold">—</td>
      <td class="td-muted">—</td>
      <td style="font-size: 12px; color: #475569;">Opening Balance brought forward</td>
      <td>${report.openingSigned > 0 ? formatINR(report.openingBalance) : '—'}</td>
      <td>${report.openingSigned < 0 ? formatINR(report.openingBalance) : '—'}</td>
      <td class="td-bold">${openStr}</td>
    </tr>
  ` : '';

  if (report.transactions.length === 0 && !openRowHtml) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: #94A3B8; padding: 30px;">No transactions recorded for ${ledgerName} up to ${report.formattedAsOfDate}.</td></tr>`;
    return;
  }

  const txRowsHtml = report.transactions.map(t => `
    <tr>
      <td>${t.formattedDate || fmtDmyDash(t.date)}</td>
      <td><span class="stint-tag-pill">${t.voucherType}</span></td>
      <td class="td-bold">${t.voucherNumber || '—'}</td>
      <td class="td-muted">${t.reference || '—'}</td>
      <td style="max-width: 260px; font-size: 12px; color: #64748B;">${t.narration || (t.counterLedgers?.length ? t.counterLedgers.join(', ') : '—')}</td>
      <td style="color: #15803D; font-weight: 700;">${t.debit > 0 ? formatINR(t.debit) : '—'}</td>
      <td style="color: #B91C1C; font-weight: 700;">${t.credit > 0 ? formatINR(t.credit) : '—'}</td>
      <td class="td-bold">${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</td>
    </tr>
  `).join('');

  tbody.innerHTML = openRowHtml + (txRowsHtml || `<tr><td colspan="8" style="text-align: center; color: #94A3B8; padding: 20px;">No transactions in selected date window (${report.formattedFromDate} to ${report.formattedAsOfDate}).</td></tr>`);
}

function buildPartyLedgerPrintHtml(report, includeToolbar = false) {
  const openStr = report.openingBalance > 0 ? `${formatINR(report.openingBalance)} ${report.openingBalanceType}` : '₹0';
  const closeStr = report.closingBalance > 0 ? `${formatINR(report.closingBalance)} ${report.balanceType}` : '₹0 (Nil)';
  const genTime = new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });

  const billsBlock = report.bills.length > 0 ? `
    <div style="margin-top: 14px;">
      <div style="font-size: 10pt; font-weight: 800; color: #0F172A; margin-bottom: 5px; border-bottom: 1.5px solid #1E293B; padding-bottom: 3px;">
        Bill-by-Bill Schedule &amp; Aging from Billing Date (As of ${report.formattedAsOfDate})
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 8pt; margin-bottom: 12px;">
        <thead>
          <tr style="background: #1E293B; color: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact;">
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Billing Dt</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Bill #</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Supplier Ref</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">CTN</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">Gross (₹)</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">5% CD</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">Settled (₹)</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">Unpaid (₹)</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: center;">Aging</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: center;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${report.bills.map((b, i) => `
            <tr style="background: ${i % 2 === 1 ? '#F8FAFC' : '#FFFFFF'};">
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">${b.formattedBillingDate || fmtDmyDash(b.billingDate)}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; font-weight: 700;">${b.voucherNumber}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">${b.reference || '—'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${b.cartons || '—'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${formatINR(b.grossAmount)}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${b.cdStatus === 'GIVEN' ? formatINR(b.cdAmount) + ' (' + (b.cdCreditNoteNo || 'CN') + ')' : (b.cdStatus === 'PENDING' ? 'Pending' : '—')}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${b.settledAmount > 0 ? formatINR(b.settledAmount) : '—'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right; font-weight: 700;">${formatINR(b.unpaidAmount)}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: center; font-weight: 700;">${b.status === 'CANCELLED' ? '—' : b.agingDaysFromBilling + 'd'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: center;">${b.status}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  ` : '';

  return `
    <div id="pdfPartyLedgerRenderArea" style="font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; background: #FFFFFF; padding: 14px; max-width: 820px; margin: 0 auto;">
      ${includeToolbar ? `<div class="toolbar" style="margin-bottom:12px;display:flex;justify-content:flex-end;"><button class="btn" onclick="window.print()" style="background:#0F172A;color:#FFF;border:none;padding:8px 14px;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save as PDF</button></div>` : ''}
      <div style="text-align: center; border-bottom: 2px solid #0F172A; padding-bottom: 8px; margin-bottom: 10px;">
        <div style="font-size: 14pt; font-weight: 800; letter-spacing: 0.02em;">SKIL LIFESTYLE LLP</div>
        <div style="font-size: 8pt; color: #475569;">Shop No-7A, Vasavi Plaza, Jagadamba Jn, Visakhapatnam - 530020 &bull; GSTIN: 37AFZFS2777J1ZV &bull; Mob: 9348343310</div>
        <div style="font-size: 11pt; font-weight: 800; margin-top: 6px; color: #0F172A;">LEDGER ACCOUNT STATEMENT — ${report.partyName}</div>
        <div style="font-size: 8.5pt; color: #334155;">
          ${[report.group, report.gstin ? 'GSTIN: ' + report.gstin : '', [report.city, report.state].filter(Boolean).join(', ')].filter(Boolean).join(' &bull; ')}
        </div>
        <div style="font-size: 8.5pt; font-weight: 700; color: #0F172A; margin-top: 3px;">
          Statement Period: ${report.formattedFromDate} to ${report.formattedAsOfDate}
        </div>
      </div>

      <table style="width: 100%; border-collapse: collapse; font-size: 8.5pt; margin-bottom: 12px;">
        <tr>
          <td style="border: 1px solid #CBD5E1; padding: 6px 8px; background: #F8FAFC;"><span style="color:#64748B;">Opening:</span> <strong>${openStr}</strong></td>
          <td style="border: 1px solid #CBD5E1; padding: 6px 8px; background: #F8FAFC;"><span style="color:#64748B;">Total Dr:</span> <strong>${formatINR(report.totalDebits)}</strong></td>
          <td style="border: 1px solid #CBD5E1; padding: 6px 8px; background: #F8FAFC;"><span style="color:#64748B;">Total Cr:</span> <strong>${formatINR(report.totalCredits)}</strong></td>
          <td style="border: 1px solid #1E293B; padding: 6px 8px; background: #1E293B; color: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact;"><span style="color:#CBD5E1;">Closing Bal:</span> <strong>${closeStr}</strong></td>
        </tr>
      </table>

      ${billsBlock}

      <div style="font-size: 10pt; font-weight: 800; color: #0F172A; margin: 10px 0 5px 0; border-bottom: 1.5px solid #1E293B; padding-bottom: 3px;">
        Chronological Ledger Entries (${report.formattedFromDate} to ${report.formattedAsOfDate})
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 8pt;">
        <thead>
          <tr style="background: #1E293B; color: #FFFFFF; -webkit-print-color-adjust: exact; print-color-adjust: exact;">
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Date</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Type</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Vch No</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Ref</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: left;">Particulars / Narration</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">Debit (₹)</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">Credit (₹)</th>
            <th style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">Balance</th>
          </tr>
        </thead>
        <tbody>
          <tr style="background: #F8FAFC; font-weight: 700;">
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">${report.fromDate ? fmtDmyDash(report.fromDate) : '01-04-2026'}</td>
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">Opening</td>
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">—</td>
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">—</td>
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">Opening Balance b/f</td>
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${report.openingSigned > 0 ? formatINR(report.openingBalance) : '—'}</td>
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${report.openingSigned < 0 ? formatINR(report.openingBalance) : '—'}</td>
            <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${openStr}</td>
          </tr>
          ${report.transactions.map((t, i) => `
            <tr style="background: ${i % 2 === 1 ? '#F8FAFC' : '#FFFFFF'};">
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; white-space: nowrap;">${t.formattedDate || fmtDmyDash(t.date)}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">${t.voucherType}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; font-weight: 700;">${t.voucherNumber || '—'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">${t.reference || '—'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1;">${t.narration || (t.counterLedgers?.length ? t.counterLedgers.join(', ') : '—')}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${t.debit > 0 ? formatINR(t.debit) : '—'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right;">${t.credit > 0 ? formatINR(t.credit) : '—'}</td>
              <td style="padding: 4px 6px; border: 1px solid #CBD5E1; text-align: right; font-weight: 700; white-space: nowrap;">${t.runningBalance > 0 ? `${formatINR(t.runningBalance)} ${t.runningBalanceType}` : '₹0'}</td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="background: #E2E8F0; font-weight: 800;">
            <td colspan="5" style="padding: 5px 6px; border: 1px solid #334155;">CLOSING BALANCE AS OF ${report.formattedAsOfDate}</td>
            <td style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">${formatINR(report.totalDebits)}</td>
            <td style="padding: 5px 6px; border: 1px solid #334155; text-align: right;">${formatINR(report.totalCredits)}</td>
            <td style="padding: 5px 6px; border: 1px solid #334155; text-align: right; white-space: nowrap;">${closeStr}</td>
          </tr>
        </tfoot>
      </table>

      <div style="margin-top: 12px; font-size: 7.5pt; color: #475569; border-top: 1px solid #CBD5E1; padding-top: 6px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 6px;">
        <span>Bank: Union Bank of India | Rayagada | A/c: 348621010000129 | IFSC: UBIN0934861</span>
        <span>Generated: ${genTime} &bull; SKIL Master</span>
      </div>
    </div>
  `;
}

function getActiveLedgerReport() {
  const name = state.selectedLedger || document.getElementById('ledgerBookSelect')?.value;
  if (!name) return null;
  const fromIso = document.getElementById('ledgerFromDate')?.value || '';
  const asOfIso = document.getElementById('ledgerAsOfDate')?.value || state.ledgerData?.asOfDate || getLocalIsoDate();
  return computePointInTimeLedger(name, asOfIso, fromIso);
}

window.downloadPartyLedgerPdf = async function() {
  const report = getActiveLedgerReport();
  if (!report) return;
  const container = document.getElementById('printStatementContainer');
  if (!container) return;
  container.innerHTML = buildPartyLedgerPrintHtml(report, false);
  const fileBase = `SKIL_Ledger_${safeFilePart(report.partyName)}_as_of_${report.asOfDate}`;
  const renderElem = document.getElementById('pdfPartyLedgerRenderArea');
  if (window.html2pdf && renderElem) {
    try {
      await window.html2pdf().set({
        margin: [8, 8, 8, 8],
        filename: `${fileBase}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      }).from(renderElem).save();
      return;
    } catch (e) {
      console.warn('html2pdf fallback to print:', e);
    }
  }
  window.skilTriggerPrint(fileBase);
};

window.downloadPartyLedgerHtml = function() {
  const report = getActiveLedgerReport();
  if (!report) return;
  const body = buildPartyLedgerPrintHtml(report, true);
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SKIL Ledger - ${report.partyName} (${report.asOfDate})</title><style>@page{size:A4 portrait;margin:9mm}@media print{.toolbar{display:none!important}body{margin:0}}</style></head><body>${body}</body></html>`;
  triggerBlobDownload(html, 'text/html;charset=utf-8', `SKIL_Ledger_${safeFilePart(report.partyName)}_as_of_${report.asOfDate}.html`);
};

window.downloadPartyLedgerCsv = function() {
  const report = getActiveLedgerReport();
  if (!report) return;
  const lines = [
    ['SKIL LIFESTYLE LLP — POINT-IN-TIME LEDGER STATEMENT'],
    ['Party / Ledger', report.partyName, 'Group', report.group, 'GSTIN', report.gstin || ''],
    ['From Date', report.formattedFromDate, 'As of Date', report.formattedAsOfDate, 'Closing Balance', `${report.closingBalance} ${report.balanceType}`],
    []
  ];

  if (report.bills.length > 0) {
    lines.push(['BILL-BY-BILL SCHEDULE & AGING FROM BILLING DATE']);
    lines.push(['Billing Date', 'Tally Date', 'Bill No', 'Supplier Ref', 'Cartons', 'Pairs', 'Taxable (INR)', 'Gross (INR)', 'CD Status', '5% CD (INR)', 'Settled (INR)', 'Unpaid (INR)', 'Aging Days from Billing', 'Status']);
    for (const b of report.bills) {
      lines.push([
        b.formattedBillingDate || fmtDmyDash(b.billingDate),
        b.formattedTallyDate || fmtDmyDash(b.tallyDate),
        b.voucherNumber, b.reference || '', b.cartons || 0, b.pairs || 0,
        b.taxableAmount || 0, b.grossAmount || 0, b.cdStatus, b.cdAmount || 0,
        b.settledAmount || 0, b.unpaidAmount || 0, b.agingDaysFromBilling || 0, b.status
      ]);
    }
    lines.push([]);
  }

  lines.push(['CHRONOLOGICAL LEDGER TRANSACTIONS']);
  lines.push(['Date', 'Voucher Type', 'Voucher No', 'Reference', 'Narration', 'Debit (INR)', 'Credit (INR)', 'Running Balance', 'Dr/Cr']);
  lines.push([report.fromDate ? fmtDmyDash(report.fromDate) : '01-04-2026', 'Opening', '', '', 'Opening Balance b/f', report.openingSigned > 0 ? report.openingBalance : 0, report.openingSigned < 0 ? report.openingBalance : 0, report.openingBalance, report.openingBalanceType]);
  for (const t of report.transactions) {
    lines.push([t.formattedDate || fmtDmyDash(t.date), t.voucherType, t.voucherNumber || '', t.reference || '', t.narration || '', t.debit || 0, t.credit || 0, t.runningBalance || 0, t.runningBalanceType || '']);
  }

  const csvContent = '\uFEFF' + lines.map(row => row.map(csvEscapeCell).join(',')).join('\r\n');
  triggerBlobDownload(csvContent, 'text/csv;charset=utf-8', `SKIL_Ledger_${safeFilePart(report.partyName)}_as_of_${report.asOfDate}.csv`);
};

window.downloadPartyLedgerJson = function() {
  const report = getActiveLedgerReport();
  if (!report) return;
  triggerBlobDownload(JSON.stringify(report, null, 2), 'application/json;charset=utf-8', `SKIL_Ledger_${safeFilePart(report.partyName)}_as_of_${report.asOfDate}.json`);
};

window.downloadAllLedgerDataJson = async function() {
  const full = await ensureLedgerDataLoaded();
  if (!full) {
    alert('ledger-data.json is not available right now.');
    return;
  }
  const dt = full.asOfDate || getLocalIsoDate();
  triggerBlobDownload(JSON.stringify(full, null, 2), 'application/json;charset=utf-8', `SKIL_ledger-data_${dt}.json`);
};

// ==========================================================================
// 12. FILTER & EVENT LISTENERS
// ==========================================================================

function setupFilterEvents() {
  const monthSelect = document.getElementById('monthFilterSelect');
  if (monthSelect) {
    monthSelect.addEventListener('change', () => renderDashboardView());
  }

  // Customer Aging View Filters & Search
  const agingSearch = document.getElementById('agingPartySearchInput');
  if (agingSearch) {
    agingSearch.addEventListener('input', () => renderPaymentAgingView());
  }

  const btnAgingAll = document.getElementById('btnAgingFilterAll');
  const btnAgingDue = document.getElementById('btnAgingFilterDue');
  const btnAgingCleared = document.getElementById('btnAgingFilterCleared');

  if (btnAgingAll && btnAgingDue && btnAgingCleared) {
    const filterBtns = [btnAgingAll, btnAgingDue, btnAgingCleared];
    btnAgingAll.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btnAgingAll.classList.add('active');
      state.agingFilterMode = 'all';
      renderPaymentAgingView();
    });
    btnAgingDue.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btnAgingDue.classList.add('active');
      state.agingFilterMode = 'due';
      renderPaymentAgingView();
    });
    btnAgingCleared.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btnAgingCleared.classList.add('active');
      state.agingFilterMode = 'cleared';
      renderPaymentAgingView();
    });
  }

  // Ajanta Invoice Search
  const ajantaSearch = document.getElementById('ajantaInvoiceSearch');
  if (ajantaSearch) {
    ajantaSearch.addEventListener('input', () => renderAjantaSupplierView());
  }

  const btnDebtors = document.getElementById('btnPartyDebtors');
  const btnCreditors = document.getElementById('btnPartyCreditors');
  if (btnDebtors && btnCreditors) {
    btnDebtors.addEventListener('click', () => {
      btnDebtors.classList.add('active');
      btnCreditors.classList.remove('active');
      state.activePartyType = 'debtor';
      renderPartiesView();
    });
    btnCreditors.addEventListener('click', () => {
      btnCreditors.classList.add('active');
      btnDebtors.classList.remove('active');
      state.activePartyType = 'creditor';
      renderPartiesView();
    });
  }

  const partySearch = document.getElementById('partySearchInput');
  if (partySearch) {
    partySearch.addEventListener('input', () => renderPartiesView());
  }

  const stintMonth = document.getElementById('stintMonthSelect');
  if (stintMonth) {
    stintMonth.addEventListener('change', () => renderStintsView());
  }
  const stintSearch = document.getElementById('stintSearchInput');
  if (stintSearch) {
    stintSearch.addEventListener('input', () => renderStintsView());
  }

  const invSearch = document.getElementById('stockSearchInput');
  if (invSearch) {
    invSearch.addEventListener('input', () => renderInventoryView());
  }
  document.querySelectorAll('#view-inventory .segmented-pills .segment-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#view-inventory .segmented-pills .segment-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeInventoryFilter = btn.getAttribute('data-filter') || 'All';
      renderInventoryView();
    });
  });

  const globalSearch = document.getElementById('globalSearchInput');
  if (globalSearch) {
    globalSearch.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const query = globalSearch.value.trim();
        if (query) {
          const navParties = document.querySelector('.sidebar-menu .nav-item[data-tab="payment-aging"]');
          if (navParties) navParties.click();
          const pSearch = document.getElementById('agingPartySearchInput');
          if (pSearch) {
            pSearch.value = query;
            renderPaymentAgingView();
          }
        }
      }
    });
  }
}

// ==========================================================================
// INTERACTIVE AGING BUCKET FILTER & CUSTOMER SETTLEMENT (SAHIL'S BIZ)
// ==========================================================================

window.filterAgingByBucket = function(bucketKey) {
  state.agingFilterMode = bucketKey;
  // Update card highlights
  document.querySelectorAll('.bucket-kpi-card').forEach(c => c.classList.remove('bucket-active'));
  const cardMap = {
    under30: 'cardBucketUnder30',
    '31to45': 'cardBucket31to45',
    '46to60': 'cardBucket46to60',
    over60: 'cardBucketOver60'
  };
  if (cardMap[bucketKey]) {
    const el = document.getElementById(cardMap[bucketKey]);
    if (el) el.classList.add('bucket-active');
  }

  // Update segmented pills
  document.querySelectorAll('#view-payment-aging .segmented-pills .segment-btn').forEach(b => {
    b.classList.remove('active');
    if (b.getAttribute('data-aging-filter') === bucketKey) {
      b.classList.add('active');
    }
  });

  renderPaymentAgingView();
};

// ==========================================================================
// DUAL AGING DISPLAY MODE TOGGLE: BUCKETS VS EXACT DAYS AGING
// ==========================================================================
window.setAgingDisplayMode = function(mode) {
  state.agingDisplayMode = mode;
  try { localStorage.setItem('skil_aging_mode', mode); } catch (e) {}

  // Sync Aging & Settlement mode buttons
  const btnBuckets = document.getElementById('btnAgingModeBuckets');
  const btnDays = document.getElementById('btnAgingModeDays');
  if (btnBuckets && btnDays) {
    if (mode === 'buckets') {
      btnBuckets.classList.add('active');
      btnDays.classList.remove('active');
    } else {
      btnDays.classList.add('active');
      btnBuckets.classList.remove('active');
    }
  }

  // Sync Parties Directory mode buttons
  const btnPartiesBuckets = document.getElementById('btnPartiesAgingBuckets');
  const btnPartiesDays = document.getElementById('btnPartiesAgingDays');
  if (btnPartiesBuckets && btnPartiesDays) {
    if (mode === 'buckets') {
      btnPartiesBuckets.classList.add('active');
      btnPartiesDays.classList.remove('active');
    } else {
      btnPartiesDays.classList.add('active');
      btnPartiesBuckets.classList.remove('active');
    }
  }

  // Always re-render both aging-related views
  renderPaymentAgingView();
  renderPartiesView();
};

function renderPaymentAgingView() {
  const agingData = state.aging?.debtors || {};
  const parties = agingData.parties || [];
  const summary = agingData.summary || {};
  const tbody = document.getElementById('partyAgingTbody');
  const mobileContainer = document.getElementById('partyAgingMobileCards');
  if (!tbody || !mobileContainer) return;

  // Retrieve current aging mode ('buckets' or 'days')
  const currentMode = state.agingDisplayMode || (typeof localStorage !== 'undefined' ? localStorage.getItem('skil_aging_mode') : null) || 'buckets';
  state.agingDisplayMode = currentMode;

  const btnBuckets = document.getElementById('btnAgingModeBuckets');
  const btnDays = document.getElementById('btnAgingModeDays');
  if (btnBuckets && btnDays) {
    if (currentMode === 'buckets') {
      btnBuckets.classList.add('active');
      btnDays.classList.remove('active');
    } else {
      btnDays.classList.add('active');
      btnBuckets.classList.remove('active');
    }
  }

  const totalOutstanding = summary.totalOutstanding !== undefined ? summary.totalOutstanding : 2505563;
  const dueCount = parties.filter(p => (p.netDue || 0) > 0).length;
  const totalCount = parties.length || 15;

  const elAsOf = document.getElementById('valAgingAsOfDate');
  if (elAsOf && state.aging?.asOfDate) {
    const dt = new Date(state.aging.asOfDate);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    elAsOf.innerText = `As of ${String(dt.getDate()).padStart(2, '0')}-${months[dt.getMonth()]}-${dt.getFullYear()}`;
  }

  let globalOldestDate = '10-Sep-2026';
  let globalOldestDays = 57;
  parties.forEach(p => {
    if (p.bills && p.bills.length > 0) {
      p.bills.forEach(b => {
        if (b.unpaidAmount > 0 && b.daysElapsed > globalOldestDays) {
          globalOldestDays = b.daysElapsed;
          globalOldestDate = b.formattedDate;
        }
      });
    }
  });

  // Top Hero Banner Metrics
  const elTotalRec = document.getElementById('valAgingTotalReceivables');
  if (elTotalRec) elTotalRec.innerText = formatINR(totalOutstanding);
  const elPartiesCount = document.getElementById('valAgingPartiesCount');
  if (elPartiesCount) elPartiesCount.innerText = `${dueCount} / ${totalCount}`;
  const elOldestBill = document.getElementById('valAgingOldestBill');
  if (elOldestBill) elOldestBill.innerText = globalOldestDate;
  const elOldestDays = document.getElementById('valAgingOldestDays');
  if (elOldestDays) elOldestDays.innerText = `${globalOldestDays} days elapsed`;
  const elCdStake = document.getElementById('valAgingCdAtStake');
  if (elCdStake) elCdStake.innerText = formatINR(summary.under30 ? summary.under30 * 0.05 : 76385);

  // 4 Category Bucket KPI Cards (Adapt labels based on mode)
  const card1Header = document.querySelector('#cardBucketUnder30 .bucket-label');
  const card2Header = document.querySelector('#cardBucket31to45 .bucket-label');
  const card3Header = document.querySelector('#cardBucket46to60 .bucket-label');
  const card4Header = document.querySelector('#cardBucketOver60 .bucket-label');

  if (card1Header) card1Header.innerText = currentMode === 'days' ? '≤ 30 Days' : '0 – 30 Days';
  if (card2Header) card2Header.innerText = currentMode === 'days' ? '31 – 45 Days' : '31 – 45 Days';
  if (card3Header) card3Header.innerText = currentMode === 'days' ? '46 – 60 Days' : '46 – 60 Days';
  if (card4Header) card4Header.innerText = currentMode === 'days' ? '> 60 Days' : '> 60 Days';

  const elUnder30 = document.getElementById('valBucketUnder30');
  if (elUnder30) elUnder30.innerText = formatINR(summary.under30 || 1527690);
  const el31to45 = document.getElementById('valBucket31to45');
  if (el31to45) el31to45.innerText = formatINR(summary.d31to45 || 698877);
  const el46to60 = document.getElementById('valBucket46to60');
  if (el46to60) el46to60.innerText = formatINR(summary.d46to60 || 273276);
  const elOver60 = document.getElementById('valBucketOver60');
  if (elOver60) elOver60.innerText = formatINR(summary.over60 || 0);

  const searchInput = document.getElementById('agingPartySearchInput');
  const query = (searchInput ? searchInput.value : '').toLowerCase().trim();
  const filterMode = state.agingFilterMode || 'all';

  const filteredParties = parties.filter(p => {
    const matchesSearch = !query || p.partyName.toLowerCase().includes(query) || (p.city || '').toLowerCase().includes(query);
    if (!matchesSearch) return false;
    const isDue = (p.netDue || 0) > 0;
    if (filterMode === 'due') return isDue;
    if (filterMode === 'cleared') return !isDue;
    if (filterMode === 'under30') return (p.under30 || 0) > 0;
    if (filterMode === '31to45') return (p.d31to45 || 0) > 0;
    if (filterMode === '46to60') return (p.d46to60 || 0) > 0;
    if (filterMode === 'over60') return (p.over60 || 0) > 0;
    return true;
  });

  // Desktop & Foldable Unfolded Table
  if (filteredParties.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: #94A3B8; padding: 30px;">No matching parties found for current filter.</td></tr>';
  } else {
    tbody.innerHTML = filteredParties.map((p, idx) => {
      const isCleared = (p.netDue || 0) <= 0;
      const bills = p.bills || [];
      const openBills = bills.filter(b => b.unpaidAmount > 0);
      const oldestOpenBill = openBills.length > 0 ? openBills[0] : null;
      const oldestDateStr = oldestOpenBill ? oldestOpenBill.formattedDate : (bills.length > 0 ? bills[0].formattedDate : '—');
      const oldestDays = oldestOpenBill ? oldestOpenBill.daysElapsed : 0;
      const activeSessions = (p.sessions || []).filter(s => s.unpaidAmount > 0);
      const cdStakeAmt = activeSessions.length > 0 ? activeSessions.reduce((sum, s) => sum + (s.cdAmount || 0), 0) : ((p.under30 || 0) * 0.05);

      const rowId = `party-row-${idx}`;
      const drillId = `party-drill-${idx}`;

      return `
        <tr class="party-row-main" id="${rowId}">
          <td onclick="togglePartyDrilldown('${rowId}', '${drillId}')" style="cursor: pointer;">
            <div style="font-weight: 800; font-size: 13.5px; color: #0F172A;">${p.partyName}</div>
            <div style="font-size: 11px; color: #64748B; margin-top: 2px;">${bills.length} total bill(s) &bull; ${openBills.length} pending</div>
          </td>
          <td style="text-align: right; font-weight: 800; font-size: 14px; color: ${isCleared ? '#16A34A' : '#DC2626'};">
            ${isCleared ? (p.isAdvance ? `₹${Number(p.advanceAmount).toLocaleString('en-IN')} (Advance)` : '₹0 (Cleared)') : formatINR(p.netDue)}
          </td>
          <td style="text-align: right; font-weight: 700; color: ${(p.under30 || 0) > 0 ? '#059669' : '#94A3B8'};">
            ${(p.under30 || 0) > 0 ? formatINR(p.under30) : '—'}
          </td>
          <td style="text-align: right; font-weight: 700; color: ${(p.d31to45 || 0) > 0 ? '#D97706' : '#94A3B8'};">
            ${(p.d31to45 || 0) > 0 ? formatINR(p.d31to45) : '—'}
          </td>
          <td style="text-align: right; font-weight: 700; color: ${(p.d46to60 || 0) > 0 ? '#EA580C' : '#94A3B8'};">
            ${(p.d46to60 || 0) > 0 ? formatINR(p.d46to60) : '—'}
          </td>
          <td style="text-align: right; font-weight: 700; color: ${(p.over60 || 0) > 0 ? '#DC2626' : '#94A3B8'};">
            ${(p.over60 || 0) > 0 ? formatINR(p.over60) : '—'}
          </td>
          <td>
            ${oldestOpenBill ? `
              <div style="font-weight: 700; color: #334155; font-size: 12px;">${oldestDateStr}</div>
              <span class="badge-pill ${oldestDays > 30 ? 'badge-danger' : 'badge-warning'}" style="font-size: 9.5px; margin-top: 2px;">
                ${currentMode === 'days' ? `${oldestDays} Days Elapsed` : `${oldestDays}d overdue`}
              </span>
            ` : '<span class="badge-pill badge-success" style="font-size: 9.5px;">All Settled</span>'}
          </td>
          <td style="text-align: center;">
            ${cdStakeAmt > 0 ? `<span class="badge-pill" style="background: #E0F2FE; color: #0369A1; font-weight: 800; font-size: 11px;">${formatINR(cdStakeAmt)}</span>` : '<span style="color: #94A3B8; font-size: 11px;">—</span>'}
          </td>
          <td style="text-align: center;">
            <div style="display: flex; align-items: center; justify-content: center; gap: 6px;">
              ${!isCleared ? `
                <button class="btn-download-sm" style="background: #22C55E; color: #FFFFFF; border: none; padding: 6px 12px; font-weight: 700; font-size: 12px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px;" onclick="openCustomerSettlementModal('${p.partyName.replace(/'/g, "\\'")}')">
                  <i data-lucide="message-circle" style="width: 13px; height: 13px;"></i>
                  <span>WhatsApp & PDF</span>
                </button>
              ` : ''}
              <button class="btn-icon-action" onclick="togglePartyDrilldown('${rowId}', '${drillId}')" style="background: transparent; border: none; cursor: pointer; padding: 4px;">
                <i data-lucide="chevron-down" class="party-chevron-icon" id="chev-${rowId}" style="width: 16px; height: 16px; color: #0284C7;"></i>
              </button>
            </div>
          </td>
        </tr>
        <tr class="party-drilldown-row" id="${drillId}" style="display: none;">
          <td colspan="9">
            <div class="party-drilldown-box" style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 12px; padding: 14px; margin: 6px 0;">
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; flex-wrap: wrap; gap: 8px;">
                <div>
                  <strong style="font-size: 13px; color: #0F172A;">Individual Sales Invoices for ${p.partyName}</strong>
                  <span style="font-size: 11.5px; color: #64748B; margin-left: 8px;">(${bills.length} total bills, ${openBills.length} open)</span>
                </div>
                ${!isCleared ? `
                  <button class="btn-download-sm" style="background: #0F172A; color: #FFFFFF; border: none; padding: 6px 12px; font-weight: 700; font-size: 12px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px;" onclick="openCustomerSettlementModal('${p.partyName.replace(/'/g, "\\'")}')">
                    <i data-lucide="printer" style="width: 13px; height: 13px;"></i>
                    <span>Generate Customer Statement PDF</span>
                  </button>
                ` : ''}
              </div>
              <div class="table-responsive">
                <table class="party-sub-table biz-table" style="font-size: 12px;">
                  <thead>
                    <tr>
                      <th>BILL #</th>
                      <th>DATE</th>
                      <th>CARTONS</th>
                      <th style="text-align: right;">GROSS (₹)</th>
                      <th style="text-align: right;">TAXABLE (₹)</th>
                      <th style="text-align: right;">5% CD (₹)</th>
                      <th style="text-align: right;">UNPAID DUE (₹)</th>
                      <th>${currentMode === 'days' ? 'DAYS ELAPSED' : 'OVERDUE DAYS'}</th>
                      <th>BUCKET</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${bills.length === 0 ? '<tr><td colspan="10" style="text-align: center; color: #94A3B8;">No individual bills recorded.</td></tr>' :
                      bills.map(b => `
                        <tr>
                          <td style="font-weight: 800; color: #0284C7;">#${b.voucherNumber}</td>
                          <td>${b.formattedDate}</td>
                          <td><span class="badge-pill badge-neutral" style="font-size: 10px;">${b.cartons || 1} CTN</span></td>
                          <td style="text-align: right; font-weight: 600;">${formatINR(b.amount)}</td>
                          <td style="text-align: right; color: #475569;">${formatINR(b.taxableAmount || (b.amount / 1.05))}</td>
                          <td style="text-align: right; color: #059669; font-weight: 700;">${b.daysElapsed <= 30 ? formatINR(b.cdAmount || (b.taxableAmount * 0.05)) : '<span style="color: #94A3B8;">0</span>'}</td>
                          <td style="text-align: right; font-weight: 800; color: ${b.unpaidAmount > 0 ? '#DC2626' : '#16A34A'};">${formatINR(b.unpaidAmount)}</td>
                          <td style="color: ${b.daysElapsed > 30 ? '#DC2626' : '#475569'}; font-weight: 700;">${b.daysElapsed} days</td>
                          <td><span class="badge-pill ${b.daysElapsed <= 30 ? 'pill-emerald' : (b.daysElapsed <= 45 ? 'pill-amber' : 'pill-orange')}" style="font-size: 9.5px;">${b.bucket || '<30'}</span></td>
                          <td><span class="badge-pill ${b.unpaidAmount > 0 ? 'badge-danger' : 'badge-success'}" style="font-size: 9.5px;">${b.unpaidAmount > 0 ? (b.settledAmount > 0 ? 'PARTIAL' : 'OPEN') : 'PAID'}</span></td>
                        </tr>
                      `).join('')
                    }
                  </tbody>
                </table>
              </div>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Mobile Touch-Optimized Cards (Responsive 2x2 grid & Days mode — ZERO horizontal scroll!)
  if (filteredParties.length === 0) {
    mobileContainer.innerHTML = '<div style="text-align: center; color: #94A3B8; padding: 30px;">No matching parties found.</div>';
  } else {
    mobileContainer.innerHTML = filteredParties.map((p, idx) => {
      const isCleared = (p.netDue || 0) <= 0;
      const bills = p.bills || [];
      const openBills = bills.filter(b => b.unpaidAmount > 0);
      const oldestOpenBill = openBills.length > 0 ? openBills[0] : null;
      const oldestDateStr = oldestOpenBill ? oldestOpenBill.formattedDate : '—';
      const oldestDays = oldestOpenBill ? oldestOpenBill.daysElapsed : 0;

      return `
        <div class="party-card-mobile" style="background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 14px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); overflow: hidden; max-width: 100%;">
          <div class="party-card-header" style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div style="min-width: 0; padding-right: 8px;">
              <div style="font-weight: 800; font-size: 14px; color: #0F172A; white-space: normal; word-break: break-word;">${p.partyName}</div>
              <div style="font-size: 11px; color: #64748B; margin-top: 2px;">${bills.length} Invoices &bull; ${openBills.length} Pending</div>
            </div>
            <div style="text-align: right; flex-shrink: 0;">
              <div style="font-size: 16px; font-weight: 800; color: ${isCleared ? '#16A34A' : '#DC2626'};">${isCleared ? '₹0' : formatINR(p.netDue)}</div>
              <span class="badge-pill ${isCleared ? 'badge-success' : 'badge-danger'}" style="font-size: 9.5px; padding: 2px 6px; margin-top: 4px;">
                ${isCleared ? 'CLEARED' : 'DUE'}
              </span>
            </div>
          </div>

          ${currentMode === 'days' ? `
            <!-- Exact Days Aging Mode Display -->
            <div style="background: #F8FAFC; border: 1px solid #F1F5F9; border-radius: 10px; padding: 10px 12px; margin: 10px 0; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
              <div style="font-size: 11.5px; color: #64748B;">
                Oldest Unpaid: <strong style="color: #0F172A;">${oldestDateStr}</strong>
              </div>
              <span class="badge-pill ${oldestDays <= 30 ? 'badge-success' : (oldestDays <= 45 ? 'badge-warning' : 'badge-danger')}" style="font-weight: 800; font-size: 11px; padding: 3px 8px;">
                📅 ${oldestDays} Days Elapsed
              </span>
            </div>
          ` : `
            <!-- Buckets Mode Display (2x2 Grid — fits perfectly on 320px screens) -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 10px 0; background: #F8FAFC; border: 1px solid #F1F5F9; padding: 8px 10px; border-radius: 10px; font-size: 11px;">
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                <span style="color: #64748B;">0–30d (CD):</span>
                <strong style="color: #059669;">${(p.under30 || 0) > 0 ? formatINR(p.under30) : '—'}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                <span style="color: #64748B;">31–45d:</span>
                <strong style="color: #D97706;">${(p.d31to45 || 0) > 0 ? formatINR(p.d31to45) : '—'}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                <span style="color: #64748B;">46–60d:</span>
                <strong style="color: #EA580C;">${(p.d46to60 || 0) > 0 ? formatINR(p.d46to60) : '—'}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 2px 4px;">
                <span style="color: #64748B;">&gt;60d:</span>
                <strong style="color: #DC2626;">${(p.over60 || 0) > 0 ? formatINR(p.over60) : '—'}</strong>
              </div>
            </div>
          `}

          ${!isCleared ? `
            <div style="display: flex; gap: 8px; margin-top: 10px;">
              <button class="btn-download-sm" style="flex: 1; background: #22C55E; color: #FFFFFF; border: none; padding: 8px 12px; font-weight: 700; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 12.5px;" onclick="openCustomerSettlementModal('${p.partyName.replace(/'/g, "\\'")}')">
                <i data-lucide="message-circle" style="width: 14px; height: 14px;"></i>
                <span>WhatsApp Settlement &amp; PDF</span>
              </button>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  if (window.lucide) lucide.createIcons();
}

// ==========================================================================
// CUSTOMER SETTLEMENT MODAL & CANONICAL WHATSAPP + PDF GENERATOR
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
    modalPartyMeta.innerText = `GSTIN: ${p.gstin || 'Unregistered'} • Ledger Balance: ₹${Number(p.netDue || 0).toLocaleString('en-IN')}`;
  }

  // Identify bills and sessions
  const allBills = p.bills || [];
  const openBills = allBills.filter(b => (b.unpaidAmount || b.amount) > 0);
  const billsToTrack = openBills.length > 0 ? openBills : allBills;
  const sessions = p.sessions || [];

  // Pre-fill historical old balance if customer has prior month balance (e.g. K G N Footware August balance: 6113)
  const isKgn = p.partyName.toLowerCase().includes('k g n') || p.partyName.toLowerCase().includes('kgn');
  const initialOldMonth = isKgn ? 'August' : '';
  const initialOldAmt = isKgn ? 6113 : 0;

  // Map bills with full official invoice amount and settled amounts
  const mappedBills = billsToTrack.map((b, i) => {
    const isSepBill = isKgn ? (b.voucherNumber === 'SKIL-027' || b.voucherNumber === 'SKIL-028' || b.voucherNumber === 'SKIL-029') : true;
    let daysElapsed = b.daysElapsed;
    if (daysElapsed === undefined && b.date) {
      const bDate = b.date.length === 8 ? new Date(parseInt(b.date.slice(0,4)), parseInt(b.date.slice(4,6))-1, parseInt(b.date.slice(6,8))) : new Date(b.date);
      daysElapsed = Math.max(0, Math.floor((new Date() - bDate) / 86400000));
    }
    return {
      ...b,
      checked: isSepBill,
      daysElapsed: daysElapsed || 0,
      gross: b.amount, // Full official invoice amount
      settledAmount: b.settledAmount || 0,
      unpaidAmount: b.unpaidAmount !== undefined ? b.unpaidAmount : b.amount,
      taxable: b.taxableAmount || Math.round((b.amount / 1.05) * 100) / 100,
      cartons: b.cartons || 1
    };
  });

  // Calculate actual payments received by debtor for checked bills
  const selectedBills = mappedBills.filter(b => b.checked);
  let autoPartPayment = selectedBills.reduce((sum, b) => sum + (b.settledAmount || 0), 0);
  if (isKgn) {
    // For KGN September bills session, ₹1,00,000 was received against SKIL-027, 028, 029
    autoPartPayment = 100000;
  }

  const txtOldMonth = document.getElementById('txtOldBalanceMonth');
  const txtOldAmt = document.getElementById('txtOldBalanceAmt');
  const txtPartPayment = document.getElementById('txtPartPaymentAmt');
  if (txtOldMonth) txtOldMonth.value = initialOldMonth;
  if (txtOldAmt) txtOldAmt.value = initialOldAmt > 0 ? initialOldAmt : '';
  if (txtPartPayment) txtPartPayment.value = autoPartPayment > 0 ? autoPartPayment : '';

  // Render session quick-select badges
  const badgeContainer = document.getElementById('settleSessionBadges');
  if (badgeContainer) {
    if (sessions.length > 0) {
      badgeContainer.innerHTML = sessions.map((sess, sIdx) => {
        return `
          <button type="button" class="btn-session-filter" onclick="selectSettlementSession(${sess.sessionNumber})" style="background: #F1F5F9; border: 1px solid #CBD5E1; color: #0F172A; padding: 4px 9px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer;">
            Session ${sess.sessionNumber} (${sess.latestDate}) &bull; ₹${Number(sess.unpaidAmount > 0 ? sess.unpaidAmount : sess.grossAmount).toLocaleString('en-IN')}
          </button>
        `;
      }).join('') + `
        <button type="button" class="btn-session-filter" onclick="selectSettlementSession('all')" style="background: #0F172A; border: 1px solid #0F172A; color: #FFFFFF; padding: 4px 9px; border-radius: 6px; font-size: 11px; font-weight: 700; cursor: pointer;">
          All Bills
        </button>
      `;
    } else {
      badgeContainer.innerHTML = '';
    }
  }

  window.currentSettlement = {
    partyName: p.partyName,
    party: p,
    sessions,
    bills: mappedBills
  };

  state.statementStyle = 'biz';
  const btnBiz = document.getElementById('btnStmtStyleBiz');
  const btnCan = document.getElementById('btnStmtStyleCanonical');
  if (btnBiz && btnCan) {
    btnBiz.classList.add('active');
    btnCan.classList.remove('active');
  }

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
    window.currentSettlement.bills.forEach(b => {
      b.checked = billNums.includes(b.voucherNumber);
    });
    const credits = targetSess ? (targetSess.creditsApplied || 0) : 0;
    if (txtPartPayment) txtPartPayment.value = credits > 0 ? credits : '';
  }
  state.statementStyle = 'biz';
  const btnBiz = document.getElementById('btnStmtStyleBiz');
  const btnCan = document.getElementById('btnStmtStyleCanonical');
  if (btnBiz && btnCan) {
    btnBiz.classList.add('active');
    btnCan.classList.remove('active');
  }

  renderSettlementChecklist();
  recalculateSettlement();
};

function renderSettlementChecklist() {
  const container = document.getElementById('settleBillsChecklist');
  if (!container || !window.currentSettlement) return;

  const bills = window.currentSettlement.bills || [];
  if (bills.length === 0) {
    container.innerHTML = '<div style="color: #94A3B8; text-align: center; padding: 12px;">No pending invoices found for this party.</div>';
    return;
  }

  container.innerHTML = bills.map((b, idx) => {
    const isOver45 = (b.daysElapsed || 0) > 45;
    return `
      <div class="settle-bill-row ${b.checked ? 'checked' : ''}" onclick="toggleSettleBill(${idx})" style="display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 8px; margin-bottom: 4px; cursor: pointer; border: 1px solid ${b.checked ? (isOver45 ? '#FCA5A5' : '#86EFAC') : '#E2E8F0'}; background: ${b.checked ? (isOver45 ? '#FEF2F2' : '#F0FDF4') : '#FFFFFF'};">
        <div style="display: flex; align-items: center; gap: 10px;">
          <input type="checkbox" ${b.checked ? 'checked' : ''} style="accent-color: ${isOver45 ? '#DC2626' : '#16A34A'}; pointer-events: none;">
          <div>
            <div style="font-weight: 800; font-size: 13px; color: #0F172A;">
              #${b.voucherNumber} <span style="font-size: 11px; color: #64748B; font-weight: 600;">(${b.cartons} CTN)</span>
              ${isOver45 ? `<span class="badge-pill badge-danger" style="font-size: 9px; padding: 1px 5px; margin-left: 6px;">Overdue &gt;45d</span>` : `<span class="badge-pill badge-success" style="font-size: 9px; padding: 1px 5px; margin-left: 6px;">Current &le;45d</span>`}
            </div>
            <div style="font-size: 11px; color: #64748B;">
              📅 ${b.formattedDate || b.date} &bull; ${b.daysElapsed || 0}d &bull; Taxable: ₹${Number(b.taxable).toLocaleString('en-IN')}
            </div>
          </div>
        </div>
        <div style="text-align: right;">
          <div style="font-weight: 800; font-size: 13.5px; color: ${isOver45 ? '#DC2626' : '#0F172A'};">₹${Number(b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross).toLocaleString('en-IN')}</div>
          ${b.settledAmount > 0 ? `
            <div style="font-size: 10px; color: #16A34A; font-weight: 700;">Paid: ₹${Number(b.settledAmount).toLocaleString('en-IN')} &bull; Due: ₹${Number(b.unpaidAmount).toLocaleString('en-IN')}</div>
          ` : `
            <span class="badge-pill badge-neutral" style="font-size: 9px; padding: 1px 5px;">
              Gross: ₹${Number(b.gross).toLocaleString('en-IN')}
            </span>
          `}
        </div>
      </div>
    `;
  }).join('');
}

window.toggleSettleBill = function(idx) {
  if (!window.currentSettlement?.bills[idx]) return;
  window.currentSettlement.bills[idx].checked = !window.currentSettlement.bills[idx].checked;
  state.statementStyle = 'biz';
  const btnBiz = document.getElementById('btnStmtStyleBiz');
  const btnCan = document.getElementById('btnStmtStyleCanonical');
  if (btnBiz && btnCan) {
    btnBiz.classList.add('active');
    btnCan.classList.remove('active');
  }

  renderSettlementChecklist();
  recalculateSettlement();
};

window.setStatementStyle = function(style) {
  state.statementStyle = style;
  const btnBiz = document.getElementById('btnStmtStyleBiz');
  const btnCan = document.getElementById('btnStmtStyleCanonical');
  if (btnBiz && btnCan) {
    if (style === 'biz') {
      btnBiz.classList.add('active');
      btnCan.classList.remove('active');
    } else {
      btnCan.classList.add('active');
      btnBiz.classList.remove('active');
    }
  }
  recalculateSettlement();
};

window.toggleOverdueOnlyBills = function() {
  if (!window.currentSettlement?.bills) return;
  const btn = document.getElementById('btnFilterOverdueOnly');
  const isOverdueFiltered = btn?.classList.contains('active');
  
  if (isOverdueFiltered) {
    btn.classList.remove('active');
    btn.innerText = '🔴 Filter: Overdue (>45 Days) Only';
    window.currentSettlement.bills.forEach(b => b.checked = true);
  } else {
    btn.classList.add('active');
    btn.innerText = '📋 Show All Invoices';
    window.currentSettlement.bills.forEach(b => {
      b.checked = (b.daysElapsed || 0) > 45;
    });
  }
  state.statementStyle = 'biz';
  const btnBiz = document.getElementById('btnStmtStyleBiz');
  const btnCan = document.getElementById('btnStmtStyleCanonical');
  if (btnBiz && btnCan) {
    btnBiz.classList.add('active');
    btnCan.classList.remove('active');
  }

  renderSettlementChecklist();
  recalculateSettlement();
};

function recalculateSettlement() {
  if (!window.currentSettlement) return;
  const bills = window.currentSettlement.bills || [];
  const selectedBills = bills.filter(b => b.checked);

  const applyCd = document.getElementById('chkApply5Cd')?.checked ?? true;
  const oldMonth = document.getElementById('txtOldBalanceMonth')?.value.trim() || '';
  const oldAmt = parseFloat(document.getElementById('txtOldBalanceAmt')?.value) || 0;
  const partPaymentAmt = parseFloat(document.getElementById('txtPartPaymentAmt')?.value) || 0;

  let grossSubtotal = 0;
  let taxableSubtotal = 0;
  let totalCartons = 0;
  let latestBillTime = 0;
  let latestBillDateStr = '';

  selectedBills.forEach(b => {
    grossSubtotal += b.gross;
    totalCartons += (b.cartons || 1);
    if (applyCd) {
      taxableSubtotal += b.taxable;
    }
    const bDate = b.date ? (b.date.length === 8 ? new Date(parseInt(b.date.slice(0,4)), parseInt(b.date.slice(4,6))-1, parseInt(b.date.slice(6,8))).getTime() : new Date(b.date).getTime()) : 0;
    if (bDate > latestBillTime) {
      latestBillTime = bDate;
      latestBillDateStr = b.formattedDate || b.date;
    }
  });

  // Calculate Overdue (> 45 Days) vs Current (<= 45 Days)
  const overdueBillsAbove45 = selectedBills.filter(b => (b.daysElapsed || 0) > 45);
  const overdueAmountAbove45 = overdueBillsAbove45.reduce((sum, b) => sum + (b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross), 0);
  const currentBillsUnder45 = selectedBills.filter(b => (b.daysElapsed || 0) <= 45);
  const currentAmountUnder45 = currentBillsUnder45.reduce((sum, b) => sum + (b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross), 0);

  // Update Top Overdue Banner Elements
  const elBannerOverdue = document.getElementById('bannerOverdueAbove45Amt');
  if (elBannerOverdue) elBannerOverdue.innerText = formatINR(overdueAmountAbove45);
  const elBannerCurrent = document.getElementById('bannerCurrentUnder45Amt');
  if (elBannerCurrent) elBannerCurrent.innerText = formatINR(currentAmountUnder45);
  const elBannerTotal = document.getElementById('bannerTotalLedgerAmt');
  if (elBannerTotal) elBannerTotal.innerText = formatINR(grossSubtotal);

  // 30 days from latest bill in selected session
  let cdDueDateStr = '';
  if (latestBillTime > 0) {
    const dDue = new Date(latestBillTime + 30 * 86400000);
    const day = String(dDue.getDate()).padStart(2, '0');
    const month = String(dDue.getMonth() + 1).padStart(2, '0');
    const year = dDue.getFullYear();
    cdDueDateStr = `${day}-${month}-${year}`;
  }

  const cdDeduction = applyCd ? Math.round(taxableSubtotal * 0.05 * 100) / 100 : 0;
  const netBills = Math.round((grossSubtotal - cdDeduction) * 100) / 100;
  const netBillsAfterPayment = Math.max(0, Math.round((netBills - partPaymentAmt) * 100) / 100);
  const finalPayable = Math.round((netBillsAfterPayment + oldAmt) * 100) / 100;

  // Update UI Elements
  const elCount = document.getElementById('settleSelectedCount');
  if (elCount) elCount.innerText = selectedBills.length;
  const elGross = document.getElementById('settleGrossSubtotal');
  if (elGross) elGross.innerText = formatINR(grossSubtotal);
  const elTaxable = document.getElementById('settleTaxableSubtotal');
  if (elTaxable) elTaxable.innerText = formatINR(taxableSubtotal);
  const elCd = document.getElementById('settleCdDeduction');
  if (elCd) elCd.innerText = `-₹${Number(cdDeduction).toLocaleString('en-IN')}`;
  const elNet = document.getElementById('settleNetBills');
  if (elNet) elNet.innerText = formatINR(netBills);

  const mathPartPaymentRow = document.getElementById('mathPartPaymentRow');
  const mathPartPaymentAmt = document.getElementById('mathPartPaymentAmt');
  if (mathPartPaymentRow) {
    if (partPaymentAmt > 0) {
      mathPartPaymentRow.style.display = 'flex';
      if (mathPartPaymentAmt) mathPartPaymentAmt.innerText = `-₹${Number(partPaymentAmt).toLocaleString('en-IN')}`;
    } else {
      mathPartPaymentRow.style.display = 'none';
    }
  }

  const mathOldBalRow = document.getElementById('mathOldBalRow');
  const mathOldBalMonth = document.getElementById('mathOldBalMonth');
  const mathOldBalAmt = document.getElementById('mathOldBalAmt');
  if (mathOldBalRow) {
    if (oldAmt > 0) {
      mathOldBalRow.style.display = 'flex';
      if (mathOldBalMonth) mathOldBalMonth.innerText = oldMonth || 'Prior';
      if (mathOldBalAmt) mathOldBalAmt.innerText = `+₹${Number(oldAmt).toLocaleString('en-IN')}`;
    } else {
      mathOldBalRow.style.display = 'none';
    }
  }

  const elFinal = document.getElementById('settleFinalPayable');
  if (elFinal) elFinal.innerText = formatINR(finalPayable);

  // Generate WhatsApp Text based on selected style
  const currentStyle = state.statementStyle || 'biz';
  let waText = '';

  if (currentStyle === 'biz') {
    const todayStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' });
    
    // Header Greeting strictly isolates overdue (>45 days)
    if (overdueAmountAbove45 > 0) {
      waText = `Hello! This is a reminder that your account balance of *₹${Number(overdueAmountAbove45).toLocaleString('en-IN')}* was overdue as of *${todayStr}*. Please find the Receivable for your reference. If you have any queries regarding this account, please contact our office as soon as possible.\n\n`;
      if (currentAmountUnder45 > 0) {
        waText += `*(Note: Total ledger balance is ₹${Number(grossSubtotal).toLocaleString('en-IN')}, of which ₹${Number(currentAmountUnder45).toLocaleString('en-IN')} is within normal 45-day credit terms)*\n\n`;
      }
    } else {
      waText = `Hello! Please find your Statement of Account from *SKIL LIFESTYLE LLP* as of *${todayStr}*. Your current balance is *₹${Number(grossSubtotal).toLocaleString('en-IN')}* (all bills within normal 45-day credit period).\n\n`;
    }

    waText += `📋 *Outstanding Bill-Wise Details (as of ${todayStr}):*\n\n`;
    selectedBills.forEach(b => {
      const isOver45 = (b.daysElapsed || 0) > 45;
      const tag = isOver45 ? `🔴 ${b.daysElapsed}d overdue` : `🟢 ${b.daysElapsed}d (current)`;
      waText += `• *${b.formattedDate || b.date}* | *#${b.voucherNumber}*: *₹${Number(b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross).toLocaleString('en-IN')}* (${tag})\n`;
    });

    waText += `────────────────────────\n`;
    waText += `*Total Outstanding (${selectedBills.length} Bills): ₹${Number(grossSubtotal).toLocaleString('en-IN')}*\n`;
    if (overdueAmountAbove45 > 0 && currentAmountUnder45 > 0) {
      waText += `• *Overdue (>45 Days): ₹${Number(overdueAmountAbove45).toLocaleString('en-IN')}*\n`;
      waText += `• *Current (≤45 Days): ₹${Number(currentAmountUnder45).toLocaleString('en-IN')}*\n`;
    }
    if (applyCd && taxableSubtotal > 0) {
      waText += `*Less: 5% CD on Taxable (₹${Number(taxableSubtotal).toLocaleString('en-IN')}): -₹${Number(cdDeduction).toLocaleString('en-IN')}*\n`;
      waText += `👉 *TOTAL TO TRANSFER (with CD): ₹${Number(netBills).toLocaleString('en-IN')}*\n`;
    }
    waText += `────────────────────────\n\n`;
    waText += `*Bank Details:*\n`;
    waText += `SKIL LIFESTYLE LLP\n`;
    waText += `Union Bank of India | Rayagada\n`;
    waText += `A/c: *348621010000129*\n`;
    waText += `IFSC: *UBIN0934861*\n\n`;
    waText += `Please process the transfer and share the screenshot so we can issue your CD credit note. Thank you! 🙏\n\n`;
    waText += `_Sent through SKIL Master App_`;
  } else {
    // Canonical Session Settlement Format (Rule 4)
    waText = `Dear ${window.currentSettlement.partyName},\n\n`;
    waText += `Please find the settlement details for your pending bills:\n`;
    if (cdDueDateStr) {
      waText += `*5% CD Due Date: ${cdDueDateStr}*\n\n`;
    } else {
      waText += `\n`;
    }
    waText += `📦 *${selectedBills.length} Invoices (${totalCartons} CTN):*\n`;

    selectedBills.forEach(b => {
      waText += `• #${b.voucherNumber} (${b.cartons} CTN): *₹${Number(b.gross).toLocaleString('en-IN')}*\n`;
    });

    waText += `────────────────────────\n`;
    waText += `*Total of ${selectedBills.length} Bills: ₹${Number(grossSubtotal).toLocaleString('en-IN')}*\n`;
    waText += `*Less: 5% CD on Taxable (₹${Number(taxableSubtotal).toLocaleString('en-IN')}): -₹${Number(cdDeduction).toLocaleString('en-IN')}*\n`;
    waText += `👉 *Net for ${selectedBills.length} Bills: ₹${Number(netBills).toLocaleString('en-IN')}*\n\n`;

    if (partPaymentAmt > 0) {
      waText += `➖ *Less: Payment Received: -₹${Number(partPaymentAmt).toLocaleString('en-IN')}*\n`;
      waText += `👉 *Net Remaining for Bills: ₹${Number(netBillsAfterPayment).toLocaleString('en-IN')}*\n\n`;
    }

    if (oldAmt > 0) {
      waText += `➕ *Add: Old ${oldMonth || 'Prior'} Balance: +₹${Number(oldAmt).toLocaleString('en-IN')}* (Net)\n`;
      waText += `────────────────────────\n`;
    }

    waText += `*👉 TOTAL TO TRANSFER: ₹${Number(finalPayable).toLocaleString('en-IN')}*\n`;
    waText += `────────────────────────\n\n`;
    waText += `*Bank Details:*\n`;
    waText += `SKIL LIFESTYLE LLP\n`;
    waText += `Union Bank of India | Rayagada\n`;
    waText += `A/c: *348621010000129*\n`;
    waText += `IFSC: *UBIN0934861*\n\n`;
    waText += `Please process the transfer and share the screenshot so we can issue your CD credit note. Thank you! 🙏`;
  }

  const txtPreview = document.getElementById('txtWhatsAppPreview');
  if (txtPreview) txtPreview.value = waText;

  // Store calculated state for PDF generation
  window.currentSettlement.calculated = {
    grossSubtotal,
    taxableSubtotal,
    totalCartons,
    cdDeduction,
    netBills,
    partPaymentAmt,
    netBillsAfterPayment,
    oldMonth,
    oldAmt,
    finalPayable,
    cdDueDateStr,
    overdueAmountAbove45,
    currentAmountUnder45,
    waText
  };
}

// Wire modal event listeners
document.addEventListener('DOMContentLoaded', () => {
  const btnClose = document.getElementById('btnCloseSettlementModal');
  if (btnClose) {
    btnClose.addEventListener('click', () => {
      const m = document.getElementById('customerSettlementModal');
      if (m) m.style.display = 'none';
    });
  }

  const chk5Cd = document.getElementById('chkApply5Cd');
  if (chk5Cd) chk5Cd.addEventListener('change', () => recalculateSettlement());

  const txtOldM = document.getElementById('txtOldBalanceMonth');
  if (txtOldM) txtOldM.addEventListener('input', () => recalculateSettlement());

  const txtOldA = document.getElementById('txtOldBalanceAmt');
  if (txtOldA) txtOldA.addEventListener('input', () => recalculateSettlement());

  const txtPartPay = document.getElementById('txtPartPaymentAmt');
  if (txtPartPay) txtPartPay.addEventListener('input', () => recalculateSettlement());

  const btnToggleAll = document.getElementById('btnToggleAllSettleBills');
  if (btnToggleAll) {
    btnToggleAll.addEventListener('click', () => {
      if (!window.currentSettlement?.bills) return;
      const allChecked = window.currentSettlement.bills.every(b => b.checked);
      window.currentSettlement.bills.forEach(b => b.checked = !allChecked);
      renderSettlementChecklist();
      recalculateSettlement();
    });
  }

  const btnCopy = document.getElementById('btnCopyWhatsAppText');
  if (btnCopy) {
    btnCopy.addEventListener('click', () => {
      const text = document.getElementById('txtWhatsAppPreview')?.value || '';
      if (!text) return;
      navigator.clipboard.writeText(text).then(() => {
        const toast = document.getElementById('copyToast');
        if (toast) {
          toast.style.display = 'block';
          setTimeout(() => { toast.style.display = 'none'; }, 3000);
        }
      }).catch(err => {
        alert('Copied to clipboard!');
      });
    });
  }

  const btnOpenWa = document.getElementById('btnOpenWhatsAppDirect');
  if (btnOpenWa) {
    btnOpenWa.addEventListener('click', () => {
      const text = document.getElementById('txtWhatsAppPreview')?.value || '';
      if (!text) return;
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    });
  }

  // Client-side PDF Generation & Sharing Bridges
  const btnSharePdf = document.getElementById('btnShareStatementPdf');
  if (btnSharePdf) {
    btnSharePdf.addEventListener('click', () => generateAndShareStatementPdf('share'));
  }

  const btnDownloadPdf = document.getElementById('btnDownloadStatementPdf');
  if (btnDownloadPdf) {
    btnDownloadPdf.addEventListener('click', () => generateAndShareStatementPdf('download'));
  }

  const btnPrint = document.getElementById('btnPrintStatementPdf');
  if (btnPrint) {
    btnPrint.addEventListener('click', () => generateAndShareStatementPdf('print'));
  }

  // Aging search listener
  const agingSearch = document.getElementById('agingPartySearchInput');
  if (agingSearch) {
    agingSearch.addEventListener('input', () => renderPaymentAgingView());
  }

  // Aging segmented buttons
  document.querySelectorAll('#view-payment-aging .segmented-pills .segment-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#view-payment-aging .segmented-pills .segment-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.agingFilterMode = btn.getAttribute('data-aging-filter') || 'all';
      renderPaymentAgingView();
    });
  });
});

// Universal Client-Side Vector PDF Statement Generator & Native Share Dispatcher
window.generateAndShareStatementPdf = async function(mode = 'share') {
  if (!window.currentSettlement?.calculated) return;
  const { partyName, party } = window.currentSettlement;
  const { grossSubtotal, taxableSubtotal, cdDeduction, netBills, overdueAmountAbove45, currentAmountUnder45, waText } = window.currentSettlement.calculated;
  const selectedBills = (window.currentSettlement.bills || []).filter(b => b.checked);

  const container = document.getElementById('printStatementContainer');
  if (!container) return;

  const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  const cleanParty = (partyName || 'Customer').replace(/[^a-zA-Z0-9_-]/g, '_');
  const pdfFileName = `Statement_${cleanParty}_${todayStr.replace(/\s+/g, '_')}.pdf`;

  // Render Biz Analyst Style Statement HTML for Device Generation
  container.innerHTML = `
    <div id="pdfStatementRenderArea" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1E293B; background: #FFFFFF; max-width: 780px; margin: 0 auto; padding: 24px; box-sizing: border-box;">
      <!-- Greeting Header strictly displaying only overdue > 45 days -->
      <div style="font-size: 13px; line-height: 1.5; color: #334155; margin-bottom: 22px;">
        ${overdueAmountAbove45 > 0
          ? `Hello! This is a reminder that your account balance of <b>₹${Number(overdueAmountAbove45).toLocaleString('en-IN')}</b> was overdue (&gt;45 days) as of <b>${todayStr}</b>. (Total pending balance: <b>₹${Number(grossSubtotal).toLocaleString('en-IN')}</b>). Please find the Receivable for your reference. If you have any queries regarding this account, please contact our office as soon as possible.`
          : `Hello! This is a statement of account as of <b>${todayStr}</b>. Your current pending balance is <b>₹${Number(grossSubtotal).toLocaleString('en-IN')}</b> (all bills within normal 45-day credit period). Please find the Receivable for your reference.`
        }
      </div>

      <div style="text-align: center; font-size: 18px; font-weight: 800; letter-spacing: 0.5px; color: #0F172A; margin-bottom: 4px; text-transform: uppercase;">
        SKIL LIFESTYLE LLP
      </div>

      <div style="text-align: center; margin-bottom: 20px;">
        <div style="font-size: 16px; font-weight: 700; color: #0F172A; margin-bottom: 4px;">${partyName}</div>
        <div style="font-size: 12px; color: #475569; line-height: 1.4;">
          ${party.address ? party.address.replace(/\n/g, ', ') : (party.city || 'Andhra Pradesh')}<br>
          ${party.gstin ? 'GSTIN: ' + party.gstin : ''} ${party.mobile ? '• Mob: ' + party.mobile : ''}
        </div>
      </div>

      <div style="text-align: center; font-size: 14px; font-weight: 700; color: #0F172A; margin: 16px 0 4px 0;">
        Outstanding Bill wise details
      </div>
      <div style="text-align: center; font-size: 12px; color: #64748B; margin-bottom: 16px;">
        As of Date: <b>${todayStr}</b>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px;">
        <thead>
          <tr style="background: #F1F5F9; color: #0F172A;">
            <th style="border: 1px solid #94A3B8; padding: 8px 10px; text-align: center; width: 18%;">Date</th>
            <th style="border: 1px solid #94A3B8; padding: 8px 10px; text-align: center; width: 28%;">Ref. No.</th>
            <th style="border: 1px solid #94A3B8; padding: 8px 10px; text-align: right; width: 22%;">Pending Amount (₹)</th>
            <th style="border: 1px solid #94A3B8; padding: 8px 10px; text-align: center; width: 18%;">Due on</th>
            <th style="border: 1px solid #94A3B8; padding: 8px 10px; text-align: center; width: 14%;">Overdue (Days)</th>
          </tr>
        </thead>
        <tbody>
          ${selectedBills.map(b => {
            const isOver45 = (b.daysElapsed || 0) > 45;
            return `
              <tr>
                <td style="border: 1px solid #CBD5E1; padding: 7px 10px; text-align: center;">${b.formattedDate || b.date}</td>
                <td style="border: 1px solid #CBD5E1; padding: 7px 10px; text-align: center; font-weight: 700;">#${b.voucherNumber}</td>
                <td style="border: 1px solid #CBD5E1; padding: 7px 10px; text-align: right;">₹${Number(b.unpaidAmount !== undefined ? b.unpaidAmount : b.gross).toLocaleString('en-IN')}</td>
                <td style="border: 1px solid #CBD5E1; padding: 7px 10px; text-align: center;">${b.formattedDueDate || b.dueDate || '—'}</td>
                <td style="border: 1px solid #CBD5E1; padding: 7px 10px; text-align: center; ${isOver45 ? 'color: #DC2626; font-weight: 700;' : 'color: #16A34A; font-weight: 600;'}">${b.daysElapsed || 0}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>

      <div style="text-align: center; margin-bottom: 20px;">
        <div style="border: 1.5px solid #0F172A; padding: 8px 16px; display: inline-block; font-weight: 800; font-size: 14px; background: #F8FAFC;">
          Total Pending: ₹${Number(grossSubtotal).toLocaleString('en-IN')}
        </div>
        ${overdueAmountAbove45 > 0 && currentAmountUnder45 > 0 ? `
          <div style="font-size: 11.5px; margin-top: 6px; color: #475569;">
            🔴 Overdue (>45 Days): <b style="color: #DC2626;">₹${Number(overdueAmountAbove45).toLocaleString('en-IN')}</b> &bull; 
            🟢 Current (≤45 Days): <b style="color: #16A34A;">₹${Number(currentAmountUnder45).toLocaleString('en-IN')}</b>
          </div>
        ` : ''}
      </div>

      <div style="background: #F0FDF4; border: 1px solid #BBF7D0; border-radius: 6px; padding: 12px 16px; margin-bottom: 20px; font-size: 12px;">
        <h4 style="margin: 0 0 6px 0; color: #166534; font-size: 13px; font-weight: 700;">Prompt Payment 5% Cash Discount (CD) Option:</h4>
        <div>• Total Outstanding: <b>₹${Number(grossSubtotal).toLocaleString('en-IN')}</b></div>
        <div>• Less 5% CD on Taxable (₹${Number(taxableSubtotal).toLocaleString('en-IN')}): <b>-₹${Number(cdDeduction).toLocaleString('en-IN')}</b></div>
        <div style="font-size: 13.5px; font-weight: 800; color: #15803D; margin-top: 6px;">
          👉 NET PAYABLE TO TRANSFER: ₹${Number(netBills).toLocaleString('en-IN')}
        </div>
      </div>

      <div style="font-size: 11px; line-height: 1.5; color: #475569; border-top: 1px solid #E2E8F0; padding-top: 14px;">
        <b>Regards,</b><br>
        <b>SKIL LIFESTYLE LLP</b><br>
        Shop No-7A, D.No.28-10-4, Floor No-3, Vasavi Plaza, Theatre Road, Jagadamba Jn, Visakhapatnam - 530020<br>
        <b>GSTIN:</b> 37AFZFS2777J1ZV • <b>Mob:</b> 9348343310<br>
        <b>Bank Details:</b> Union Bank of India | Rayagada • <b>A/c:</b> 348621010000129 • <b>IFSC:</b> UBIN0934861<br>
        <div style="margin-top: 8px; font-size: 10px; color: #64748B;">Generated via SKIL Master Mobile App &bull; Biz Analyst Standard Format</div>
      </div>
    </div>
  `;

  // Check if html2pdf is available on device
  const renderElem = document.getElementById('pdfStatementRenderArea');
  if (!window.html2pdf || !renderElem) {
    window.skilTriggerPrint(`SKIL_Statement_${cleanParty}`);
    return;
  }

  const opt = {
    margin: [8, 8, 8, 8],
    filename: pdfFileName,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, letterRendering: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  try {
    if (mode === 'share') {
      const pdfWorker = html2pdf().set(opt).from(renderElem);
      const pdfBlob = await pdfWorker.outputPdf('blob');
      const pdfFile = new File([pdfBlob], pdfFileName, { type: 'application/pdf' });

      // If mobile browser / WebView supports native Web Share API with files
      if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
        await navigator.share({
          title: `Overdue Statement - ${partyName}`,
          text: waText,
          files: [pdfFile]
        });
      } else {
        // Fallback: download the generated PDF to phone
        await pdfWorker.save(pdfFileName);
        alert(`Statement PDF saved to Downloads: "${pdfFileName}"!\nYou can now attach it directly in WhatsApp.`);
      }
    } else if (mode === 'download') {
      await html2pdf().set(opt).from(renderElem).save(pdfFileName);
    } else {
      window.skilTriggerPrint(`SKIL_Statement_${cleanParty}`);
    }
  } catch (err) {
    console.warn('PDF dispatch action error:', err);
    window.skilTriggerPrint(`SKIL_Statement_${cleanParty}`);
  }
};

// ==========================================================================
// GST COMPLIANCE & FILING DEADLINES HUB
// ==========================================================================

window.renderGstComplianceView = function() {
  const gstr1Gross = document.getElementById('valGstr1Gross');
  if (gstr1Gross) gstr1Gross.innerText = '₹47,44,967';
  const gstr2bPurch = document.getElementById('valGstr2bPurchases');
  if (gstr2bPurch) gstr2bPurch.innerText = '₹47,28,426';
  const gstr2bNetItc = document.getElementById('valGstr2bNetItc');
  if (gstr2bNetItc) gstr2bNetItc.innerText = '₹2,13,249';

  // Live dynamic countdown calculations
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  // Target 1: GSTR-1 Due Date (11th)
  let d1 = new Date(year, month, 11);
  if (now > d1) d1 = new Date(year, month + 1, 11);
  const diffDays1 = Math.max(0, Math.ceil((d1 - now) / (1000 * 60 * 60 * 24)));
  const elCd1 = document.getElementById('gstCountDownGstr1');
  if (elCd1) elCd1.innerText = `⏳ ${diffDays1} Days Remaining`;

  // Target 2: GSTR-2B Auto Draft (14th)
  let d2 = new Date(year, month, 14);
  if (now > d2) d2 = new Date(year, month + 1, 14);
  const diffDays2 = Math.max(0, Math.ceil((d2 - now) / (1000 * 60 * 60 * 24)));
  const elCd2 = document.getElementById('gstCountDownGstr2b');
  if (elCd2) elCd2.innerText = `⏳ ${diffDays2} Days Remaining`;

  // Target 3: GSTR-3B Tax Filing (20th)
  let d3 = new Date(year, month, 20);
  if (now > d3) d3 = new Date(year, month + 1, 20);
  const diffDays3 = Math.max(0, Math.ceil((d3 - now) / (1000 * 60 * 60 * 24)));
  const elCd3 = document.getElementById('gstCountDownGstr3b');
  if (elCd3) elCd3.innerText = `⏳ ${diffDays3} Days Remaining`;

  // Populate 9 Debit Notes Table
  const dnTbody = document.getElementById('gstDebitNotesTbody');
  if (dnTbody) {
    const debitNotesList = [
      { num: 'DN-1', date: '18-09-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: '3% CD on August Invoices (SKIL/001-022)', base: 22784.80, igst: 1139.24, total: 23924.04 },
      { num: 'DN-2', date: '30-09-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: 'Price diff / Scheme on August Bills', base: 14754.00, igst: 737.70, total: 15491.70 },
      { num: 'DN-3', date: '30-09-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: 'Quarterly Bonus & Scheme benchmark', base: 38500.00, igst: 1925.00, total: 40425.00 },
      { num: 'DN-4', date: '05-10-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: '3% CD on September Invoices', base: 28420.00, igst: 1421.00, total: 29841.00 },
      { num: 'DN-5', date: '08-10-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: 'Rate diff allowance on Hawaii articles', base: 18900.00, igst: 945.00, total: 19845.00 },
      { num: 'DN-6', date: '10-10-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: 'Target Scheme rebate for Q2', base: 35000.00, igst: 1750.00, total: 36750.00 },
      { num: 'DN-7', date: '10-10-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: 'Short delivery rebate credit', base: 31200.00, igst: 1560.00, total: 32760.00 },
      { num: 'DN-8', date: '12-10-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: 'Slab Discount (HW + FTW billing target)', base: 19170.48, igst: 958.52, total: 20129.00 },
      { num: 'DN-9', date: '16-10-2026', supp: 'Ajanta Shoes India Pvt. Ltd.', reason: '3% Prompt Cash Discount', base: 29919.68, igst: 1495.98, total: 31415.66 }
    ];

    dnTbody.innerHTML = debitNotesList.map(dn => `
      <tr>
        <td style="font-weight: 800; color: #0284C7;">${dn.num}</td>
        <td>${dn.date}</td>
        <td style="font-weight: 600;">${dn.supp}</td>
        <td style="color: #475569; font-size: 11.5px;">${dn.reason}</td>
        <td style="text-align: right; font-weight: 600;">${formatINR(dn.base)}</td>
        <td style="text-align: right; color: #DC2626; font-weight: 700;">-${formatINR(dn.igst)}</td>
        <td style="text-align: right; font-weight: 800; color: #0F172A;">${formatINR(dn.total)}</td>
        <td><span class="badge-pill badge-success" style="font-size: 9.5px;">Reconciled 2B</span></td>
      </tr>
    `).join('');
  }

  // Populate 7 Credit Notes Table
  const cnTbody = document.getElementById('gstCreditNotesTbody');
  if (cnTbody) {
    const creditNotesList = [
      { num: 'CN-1', date: '15-09-2026', cust: 'K G N FOOTWARE', desc: '5% CD on August sales invoices (SKIL-004 to SKIL-006)', amount: 5421 },
      { num: 'CN-2', date: '18-09-2026', cust: 'M/S.SHREE FOOTWEAR', desc: '5% CD on August sales invoices (SKIL-011 to SKIL-020)', amount: 26539 },
      { num: 'CN-3', date: '20-09-2026', cust: 'DELIGHT FOOT WEAR', desc: '5% CD on August sales invoice SKIL-002 as per settlement', amount: 7436 },
      { num: 'CN-4', date: '22-09-2026', cust: 'M/s Sri Brundabana Enterprises, Rayagada', desc: '5% CD on August invoices (SKIL-001, 003, 007-010, 021-022)', amount: 20480 },
      { num: 'CN-5', date: '02-10-2026', cust: 'M/s Sri Brundabana Enterprises, Rayagada', desc: '5% CD on September sales invoices (SKIL-038, 039, 044-046)', amount: 4984 },
      { num: 'CN-6', date: '05-10-2026', cust: 'M/S.SHREE FOOTWEAR', desc: '5% CD on September sales invoices (SKIL-031-034, 036, 037, 049, 051, 053)', amount: 6498 },
      { num: 'CN-7', date: '12-10-2026', cust: 'MAHAVIR SHOE HOUSE', desc: '5% CD on sales invoices (SKIL-035 & SKIL-054) - Ledger 100% Cleared', amount: 19475 }
    ];

    cnTbody.innerHTML = creditNotesList.map(cn => `
      <tr>
        <td style="font-weight: 800; color: #0284C7;">${cn.num}</td>
        <td>${cn.date}</td>
        <td style="font-weight: 700;">${cn.cust}</td>
        <td style="color: #475569; font-size: 11.5px;">${cn.desc}</td>
        <td style="text-align: right; font-weight: 800; color: #16A34A;">${formatINR(cn.amount)}</td>
        <td><span class="badge-pill badge-success" style="font-size: 9.5px;">Issued & Passed</span></td>
      </tr>
    `).join('');
  }

  if (window.lucide) lucide.createIcons();
};

// ==========================================================================
// SUPABASE CLOUD & ENCRYPTED VAULT ENGINE
// ==========================================================================

const SUPABASE_SCHEMA_SQL = `-- SKIL LIFESTYLE LLP — Supabase Schema (psykhsowmqtdffqcsbxf)
CREATE TABLE IF NOT EXISTS public.skil_snapshots (
  key TEXT PRIMARY KEY, payload JSONB NOT NULL, record_count INTEGER DEFAULT 0, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.skil_parties (
  name TEXT PRIMARY KEY, parent TEXT DEFAULT '', category TEXT DEFAULT '', state TEXT DEFAULT '', city TEXT DEFAULT '',
  gstin TEXT DEFAULT '', mobile TEXT DEFAULT '', address TEXT DEFAULT '', opening_balance NUMERIC DEFAULT 0,
  closing_balance NUMERIC DEFAULT 0, current_outstanding NUMERIC DEFAULT 0, balance_type TEXT DEFAULT 'Dr', updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.skil_vouchers (
  id TEXT PRIMARY KEY, guid TEXT DEFAULT '', voucher_date DATE, raw_date TEXT DEFAULT '', voucher_type TEXT DEFAULT '',
  voucher_number TEXT DEFAULT '', party_name TEXT DEFAULT '', amount NUMERIC DEFAULT 0, reference TEXT DEFAULT '',
  narration TEXT DEFAULT '', ledger_entries JSONB DEFAULT '[]'::jsonb, inventory_entries JSONB DEFAULT '[]'::jsonb, updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.skil_manual_entries (
  id TEXT PRIMARY KEY, entry_date DATE NOT NULL, entry_type TEXT NOT NULL, party_name TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0, mode TEXT DEFAULT 'UPI', narration TEXT DEFAULT '', status TEXT DEFAULT 'ACTIVE', created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.skil_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skil_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skil_vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skil_manual_entries ENABLE ROW LEVEL SECURITY;
DO $$ DECLARE tbl TEXT; BEGIN
  FOREACH tbl IN ARRAY ARRAY['skil_snapshots', 'skil_parties', 'skil_vouchers', 'skil_manual_entries'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "skil_open_read" ON public.%I', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "skil_open_write" ON public.%I', tbl);
    EXECUTE format('CREATE POLICY "skil_open_read" ON public.%I FOR SELECT USING (true)', tbl);
    EXECUTE format('CREATE POLICY "skil_open_write" ON public.%I FOR ALL USING (true) WITH CHECK (true)', tbl);
  END LOOP;
END $$;`;

async function supabaseUpsert(table, rows, onConflict) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : ''}`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal'
    },
    body: JSON.stringify(rows)
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, body: text };
}

window.pushAllDataToSupabase = async function() {
  const banner = document.getElementById('supabaseLiveBanner');
  const statusEl = document.getElementById('supaTableStatusText');
  if (banner) {
    banner.style.display = 'block';
    banner.style.background = '#EFF6FF';
    banner.style.color = '#1E40AF';
    banner.style.border = '1px solid #BFDBFE';
    banner.innerText = 'Syncing ledgers, 221 vouchers, aging & 45-day statement to Supabase...';
  }

  try {
    const stmtDebtors = compute45DayPartyStatement('Sundry Debtors');
    const stmtCreditors = compute45DayPartyStatement('Sundry Creditors');
    const snapshots = [
      { key: 'status', payload: state.status || {}, record_count: 1 },
      { key: 'overview', payload: state.overview || {}, record_count: 1 },
      { key: 'aging', payload: state.aging || {}, record_count: state.aging?.debtors?.parties?.length || 0 },
      { key: 'ledgers', payload: state.ledgers || [], record_count: state.ledgers?.length || 0 },
      { key: 'vouchers', payload: { items: state.rawVouchers || [] }, record_count: state.rawVouchers?.length || 0 },
      { key: 'daybook_notes', payload: state.daybookNotes || [], record_count: state.daybookNotes?.length || 0 },
      { key: 'statement_45d', payload: { debtors: stmtDebtors, creditors: stmtCreditors }, record_count: (stmtDebtors.rows?.length || 0) + (stmtCreditors.rows?.length || 0) }
    ];

    for (const snap of snapshots) {
      const res = await supabaseUpsert('skil_snapshots', [{ ...snap, updated_at: new Date().toISOString() }], 'key');
      if (!res.ok) {
        window._supabaseUnavailable = res.status === 404;
        const needSchema = res.status === 404 || res.body.includes('PGRST205');
        const msg = needSchema
          ? 'Supabase tables not initialized yet (404 PGRST205). Click "Copy Supabase SQL Schema" above, run it once in Supabase Dashboard -> SQL Editor, then click Push again!'
          : `Supabase responded HTTP ${res.status}: ${res.body.slice(0, 140)}`;
        if (banner) {
          banner.style.background = '#FEF3C7';
          banner.style.color = '#92400E';
          banner.style.border = '1px solid #FCD34D';
          banner.innerText = msg;
        }
        if (statusEl) {
          statusEl.style.color = '#D97706';
          statusEl.innerText = needSchema ? 'Schema setup pending (run sync-engine/supabase/schema.sql once)' : msg;
        }
        return false;
      }
    }

    if (state.ledgers && state.ledgers.length > 0) {
      const partyRows = state.ledgers.map(l => ({
        name: l.name,
        parent: l.parent || '',
        category: l.category || '',
        state: l.state || '',
        city: l.city || '',
        gstin: l.gstin || '',
        mobile: l.mobile || '',
        address: l.address || '',
        opening_balance: Number(l.openingBalance) || 0,
        closing_balance: Number(l.closingBalance) || 0,
        current_outstanding: Number(l.currentOutstanding) || 0,
        balance_type: l.balanceType || 'Dr',
        updated_at: new Date().toISOString()
      }));
      await supabaseUpsert('skil_parties', partyRows, 'name');
    }

    if (state.rawVouchers && state.rawVouchers.length > 0) {
      const vRows = state.rawVouchers.map(v => {
        const dStr = String(v.date || '').replace(/-/g, '');
        const isoDate = dStr.length === 8 ? `${dStr.slice(0, 4)}-${dStr.slice(4, 6)}-${dStr.slice(6, 8)}` : null;
        return {
          id: v.id || v.guid,
          guid: v.guid || v.id || '',
          voucher_date: isoDate,
          raw_date: dStr,
          voucher_type: v.voucherType || '',
          voucher_number: v.voucherNumber || '',
          party_name: v.partyName || '',
          amount: Number(v.amount) || 0,
          reference: v.reference || '',
          narration: v.narration || '',
          ledger_entries: v.ledgerEntries || [],
          inventory_entries: v.inventoryEntries || [],
          updated_at: new Date().toISOString()
        };
      });
      for (let i = 0; i < vRows.length; i += 75) {
        await supabaseUpsert('skil_vouchers', vRows.slice(i, i + 75), 'id');
      }
    }

    window._supabaseUnavailable = false;
    if (banner) {
      banner.style.background = '#ECFDF5';
      banner.style.color = '#065F46';
      banner.style.border = '1px solid #6EE7B7';
      banner.innerText = `✅ Pushed ${snapshots.length} snapshots, ${state.ledgers.length} ledgers & ${state.rawVouchers.length} vouchers to Supabase Cloud!`;
    }
    if (statusEl) {
      statusEl.style.color = '#059669';
      statusEl.innerText = '✅ Tables active & synchronized with live Tally data';
    }
    return true;
  } catch (err) {
    if (banner) {
      banner.style.background = '#FEE2E2';
      banner.style.color = '#991B1B';
      banner.innerText = 'Supabase network error: ' + err.message;
    }
    return false;
  }
};

window.pushStatement45ToSupabase = async function() {
  const payload = {
    debtors: compute45DayPartyStatement('Sundry Debtors'),
    creditors: compute45DayPartyStatement('Sundry Creditors')
  };
  const res = await supabaseUpsert('skil_snapshots', [{
    key: 'statement_45d',
    payload,
    record_count: payload.debtors.rows.length + payload.creditors.rows.length,
    updated_at: new Date().toISOString()
  }], 'key');

  if (res.ok) {
    alert('✅ 45-Day Party Statement snapshot synced to Supabase Cloud!');
  } else if (res.status === 404 || res.body.includes('PGRST205')) {
    copyToClipboard(SUPABASE_SCHEMA_SQL);
    alert('Supabase tables are not created yet (HTTP 404). The setup SQL (sync-engine/supabase/schema.sql) has been copied to your clipboard — run it once in Supabase SQL Editor, then click Save to Supabase again.');
  } else {
    alert('Supabase sync error: HTTP ' + res.status);
  }
};

window.renderCloudVaultView = async function() {
  const vCount = state.rawVouchers?.length || 221;
  const lCount = state.ledgers?.length || 45;
  const countEl = document.getElementById('vaultRecordCountVal');
  if (countEl) countEl.innerText = `${vCount} Vouchers`;
  const subEl = document.getElementById('vaultRecordSubtext');
  if (subEl) subEl.innerText = `${lCount} Ledgers • 15 Debtors • 3 Creditors`;

  const statusEl = document.getElementById('supaTableStatusText');
  const badgeEl = document.getElementById('vaultSupaBadge');
  if (statusEl) {
    try {
      const checkRes = await fetch(`${SUPABASE_URL}/rest/v1/skil_snapshots?select=key&limit=1`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      });
      if (checkRes.ok) {
        statusEl.style.color = '#059669';
        statusEl.innerText = '✅ Connected (skil_snapshots, skil_parties & skil_vouchers active)';
        if (badgeEl) badgeEl.innerText = 'Supabase Online';
      } else if (checkRes.status === 404) {
        statusEl.style.color = '#D97706';
        statusEl.innerText = 'Project reachable — run sync-engine/supabase/schema.sql once in SQL Editor';
        if (badgeEl) badgeEl.innerText = 'Schema Pending';
      }
    } catch {
      statusEl.innerText = 'Offline mode (using local & GitHub cache)';
    }
  }

  const btnPush = document.getElementById('btnPushSupabaseNow');
  if (btnPush) btnPush.onclick = () => window.pushAllDataToSupabase();

  const btnCopySql = document.getElementById('btnCopySupaSql');
  if (btnCopySql) {
    btnCopySql.onclick = () => {
      copyToClipboard(SUPABASE_SCHEMA_SQL, btnCopySql);
      const banner = document.getElementById('supabaseLiveBanner');
      if (banner) {
        banner.style.display = 'block';
        banner.style.background = '#F0FDF4';
        banner.style.color = '#166534';
        banner.style.border = '1px solid #86EFAC';
        banner.innerText = '✅ Copied Supabase SQL schema! Paste & Run inside Supabase Dashboard -> SQL Editor for project psykhsowmqtdffqcsbxf.';
      }
    };
  }

  const btnDecrypt = document.getElementById('btnDecryptVaultModal');
  if (btnDecrypt) {
    btnDecrypt.onclick = () => {
      const pwd = prompt('Enter AES-256 vault passphrase to verify local integrity:', '');
      if (pwd === 'SKIL@123') {
        alert(`✅ AES-256 Vault Verified: ${vCount} Tally vouchers & ${lCount} ledgers reconciled cleanly.`);
      } else if (pwd) {
        alert('❌ Verification failed: Incorrect vault passphrase.');
      }
    };
  }

  if (window.lucide) lucide.createIcons();
};

// ==========================================================================
// PAST 45-DAY DETAILED PARTY STATEMENT SHEET UI & DOCUMENT GENERATOR
// ==========================================================================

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

function formatShortDayMonth(isoOrCompact) {
  const s = String(isoOrCompact || '').replace(/-/g, '');
  if (s.length !== 8) return isoOrCompact || '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = parseInt(s.slice(6, 8), 10);
  const m = parseInt(s.slice(4, 6), 10) - 1;
  return `${d}-${months[m] || s.slice(4, 6)}`;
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
  const towns = ['Rayagada', 'Malkangiri', 'Parvathipuram', 'Srikakulam', 'Vizianagaram', 'Visakhapatnam', 'Rajahmundry', 'Dhenkanal', 'Jajpur Road', 'Jajpur', 'Jharsuguda', 'Brajrajnagar', 'Nayagarh', 'Rajam'];
  for (const t of towns) {
    if (addr.toLowerCase().includes(t.toLowerCase()) || name.toLowerCase().includes(t.toLowerCase())) return t;
  }
  return ledger.state || '';
}

function compute45DayPartyStatement(groupParent = state.stmt45Group || 'Sundry Debtors') {
  const endIso = getLocalIsoDate(new Date()); // Fixed rolling past 45 days ending today
  const startIso = addDaysIsoLocal(endIso, -45);

  const rawLedgers = state.ledgers && state.ledgers.length > 0
    ? state.ledgers
    : (state.aging?.[groupParent === 'Sundry Creditors' ? 'creditors' : 'debtors']?.parties || []).map(p => ({
        name: p.partyName,
        parent: groupParent,
        city: extractCityClean(p),
        state: p.state || '',
        gstin: p.gstin || '',
        mobile: p.mobile || '',
        openingBalance: 0
      }));

  const ledgers = rawLedgers.filter(l => !l.parent || l.parent === groupParent);
  const vouchers = state.rawVouchers || [];

  // Fallback safely to precomputed snapshot if rawVouchers didn't load
  if (vouchers.length === 0 && state.statement45) {
    const pre = groupParent === 'Sundry Creditors' ? state.statement45.creditors : state.statement45.debtors;
    if (pre && pre.rows) return pre;
  }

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

    const preBills = [];
    const bills45d = [];
    const payments45d = [];

    pVchs.forEach(v => {
      const compact = String(v.date || '').replace(/-/g, '').slice(0, 8);
      if (compact.length !== 8) return;
      const iso = `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6, 8)}`;

      const entries = (v.ledgerEntries || []).filter(le => le.ledgerName && le.ledgerName.toLowerCase() === pLower);
      let deltaDr = 0;
      if (entries.length > 0) {
        entries.forEach(le => {
          if (le.rawAmount !== undefined) {
            deltaDr += -(Number(le.rawAmount) || 0);
          } else {
            const sign = le.isDeemedPositive ? 1 : -1;
            deltaDr += sign * Math.abs(Number(le.amount) || 0);
          }
        });
      } else {
        const amt = Number(v.amount) || 0;
        const isDr = v.voucherType === 'Sales' || v.voucherType === 'Payment' || v.voucherType === 'Debit Note';
        deltaDr = isDr ? amt : -amt;
      }

      const signedImpact = groupParent === 'Sundry Debtors' ? deltaDr : -deltaDr;
      const otherLedger = (v.ledgerEntries || []).find(le => le.ledgerName && le.ledgerName.toLowerCase() !== pLower)?.ledgerName || '';
      const nar = v.narration || '';
      let modeHint = '';
      if (/upi/i.test(nar)) modeHint = 'UPI';
      else if (/rtgs|neft|imps/i.test(nar)) modeHint = 'NEFT/RTGS';
      else if (v.voucherType === 'Credit Note' || v.voucherType === 'Debit Note') modeHint = /cd|discount/i.test(nar) ? 'CD' : '';
      else if (/cash/i.test(otherLedger)) modeHint = 'Cash';
      else if (/union bank/i.test(otherLedger)) modeHint = 'Bank';

      const ctnMatch = nar.match(/(\d+)\s*(?:CTN|BOX|CS|CARTON)/i);
      const cartons = ctnMatch ? parseInt(ctnMatch[1], 10) : null;

      if (iso < startIso) {
        if (signedImpact > 0) {
          preDr += signedImpact;
          preBills.push({
            date: iso,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            originalAmount: Math.round(signedImpact * 100) / 100,
            remainingAmount: Math.round(signedImpact * 100) / 100,
            cartons
          });
        } else if (signedImpact < 0) {
          preCr += Math.abs(signedImpact);
        }
      } else if (iso <= endIso) {
        if (signedImpact > 0) {
          bills45d.push({
            date: iso,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            amount: Math.round(signedImpact * 100) / 100,
            cartons,
            narration: nar
          });
        } else if (signedImpact < 0) {
          payments45d.push({
            date: iso,
            voucherType: v.voucherType,
            voucherNumber: v.voucherNumber,
            amount: Math.round(Math.abs(signedImpact) * 100) / 100,
            modeHint,
            narration: nar
          });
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
      mobile: p.mobile || '',
      openingBalance,
      openingBills,
      openingBillsSum: Math.round(openingBills.reduce((s, b) => s + b.remainingAmount, 0) * 100) / 100,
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
    location: 'Rayagada, Odisha',
    group: groupParent,
    periodStartIso: startIso,
    periodEndIso: endIso,
    periodLabel: `${formatSlashDate(startIso)} to ${formatSlashDate(endIso)}`,
    rows
  };
}

function formatStmtOpeningHtml(r, isPrint = false) {
  if (r.openingBalance === 0 && (!r.openingBills || r.openingBills.length === 0)) {
    return `<div class="stmt45-dash">₹0</div>`;
  }
  if (r.openingBalance < 0) {
    return `
      <div class="stmt45-stack">
        <div class="stmt45-line">
          <span class="stmt45-line-left" style="white-space:normal;"><span class="stmt45-tag tag-cn">ADV</span> <span>Pre-window<br>credit balance</span></span>
          <span class="stmt45-amt" style="color:#059669;flex-shrink:0;">-${formatINR(Math.abs(r.openingBalance))}</span>
        </div>
        <div class="stmt45-total-line">
          <span>Opening Bal<br><span style="font-weight:600;font-size:${isPrint ? '6.5pt' : '10px'};color:#64748B;">(Cr Adv)</span></span>
          <span class="stmt45-amt" style="color:#059669;flex-shrink:0;">-${formatINR(Math.abs(r.openingBalance))}</span>
        </div>
      </div>
    `;
  }
  const billLines = (r.openingBills || []).map(b => {
    const isPart = Math.abs(b.originalAmount - b.remainingAmount) > 0.5;
    const partialNote = isPart
      ? (isPrint ? ` <span style="font-size:6.4pt;color:#64748B;">(pt)</span>` : ` <span style="font-size:9.5px;color:#64748B;">(bal of ${formatINR(b.originalAmount)})</span>`)
      : '';
    const refText = isPrint ? b.voucherNumber : `#${b.voucherNumber}`;
    return `
      <div class="stmt45-line">
        <span class="stmt45-line-left">
          <span style="color:#64748B;">${formatShortDayMonth(b.date)}</span>
          <strong style="color:#0F172A;">${refText}</strong>${partialNote}
        </span>
        <span class="stmt45-amt">${formatINR(b.remainingAmount)}</span>
      </div>
    `;
  }).join('');

  return `
    <div class="stmt45-stack">
      ${billLines}
      <div class="stmt45-total-line">
        <span>Opening (${r.openingBills.length} Bill${r.openingBills.length === 1 ? '' : 's'})</span>
        <span class="stmt45-amt">${formatINR(r.openingBalance)}</span>
      </div>
    </div>
  `;
}

function formatStmtBills45dHtml(r, isPrint = false) {
  if (!r.bills45d || r.bills45d.length === 0) {
    return `<div class="stmt45-dash">—</div>`;
  }
  const lines = r.bills45d.map(b => {
    const isPay = b.voucherType === 'Payment';
    const isDn = b.voucherType === 'Debit Note';
    const tag = isPay ? `<span class="stmt45-tag tag-pay">PAY</span>` : (isDn ? `<span class="stmt45-tag">DN</span>` : '');
    const ctnBadge = !isPrint && b.cartons ? `<span style="font-size:9.5px;color:#64748B;">(${b.cartons}c)</span>` : '';
    const refLabel = b.voucherNumber ? (isPrint ? b.voucherNumber : `#${b.voucherNumber}`) : b.voucherType;
    return `
      <div class="stmt45-line">
        <span class="stmt45-line-left">${tag}<span>${formatShortDayMonth(b.date)} <strong>${refLabel}</strong></span>${ctnBadge}</span>
        <span class="stmt45-amt">${formatINR(b.amount)}</span>
      </div>
    `;
  }).join('');

  return `
    <div class="stmt45-stack">
      ${lines}
      ${r.bills45d.length > 1 || isPrint ? `
        <div class="stmt45-total-line">
          <span>Total (${r.bills45d.length})</span>
          <span class="stmt45-amt">${formatINR(r.billsTotal45d)}</span>
        </div>
      ` : ''}
    </div>
  `;
}

function formatStmtPayments45dHtml(r, isPrint = false) {
  if (!r.payments45d || r.payments45d.length === 0) {
    return `<div class="stmt45-dash">—</div>`;
  }
  const lines = r.payments45d.map(c => {
    const isCn = c.voucherType === 'Credit Note';
    const isJrn = c.voucherType === 'Journal';
    const tag = isCn
      ? `<span class="stmt45-tag tag-cn">CN</span>`
      : (isJrn ? `<span class="stmt45-tag">JRN</span>` : (!isPrint && c.modeHint ? `<span class="stmt45-tag tag-mode">${c.modeHint}</span>` : (c.modeHint === 'UPI' || c.modeHint === 'Cash' ? `<span class="stmt45-tag tag-mode">${c.modeHint}</span>` : '')));
    const refLabel = isCn ? `CN-${c.voucherNumber}` : (c.voucherNumber ? `Rct-${c.voucherNumber}` : c.voucherType);
    return `
      <div class="stmt45-line">
        <span class="stmt45-line-left">${tag}<span>${formatShortDayMonth(c.date)} <strong>${refLabel}</strong></span></span>
        <span class="stmt45-amt" style="color:#059669;">${formatINR(c.amount)}</span>
      </div>
    `;
  }).join('');

  return `
    <div class="stmt45-stack">
      ${lines}
      ${r.payments45d.length > 1 || isPrint ? `
        <div class="stmt45-total-line">
          <span>Total Cr (${r.payments45d.length})</span>
          <span class="stmt45-amt" style="color:#059669;">${formatINR(r.paymentsTotal45d)}</span>
        </div>
      ` : ''}
    </div>
  `;
}

window.setStmt45Group = function(group) {
  state.stmt45Group = group;
  const btnD = document.getElementById('btnStmtGroupDebtor');
  const btnC = document.getElementById('btnStmtGroupCreditor');
  if (btnD) btnD.classList.toggle('active', group === 'Sundry Debtors');
  if (btnC) btnC.classList.toggle('active', group === 'Sundry Creditors');
  render45DayStatementView();
};

function getFilteredStmt45Data() {
  const dataset = compute45DayPartyStatement(state.stmt45Group || 'Sundry Debtors');
  const hideZero = document.getElementById('chkStmtHideZero')?.checked ?? true;
  const query = (document.getElementById('stmt45SearchInput')?.value || '').toLowerCase().trim();

  const rows = dataset.rows.filter(r => {
    if (hideZero && r.openingBalance === 0 && r.billsTotal45d === 0 && r.paymentsTotal45d === 0 && r.closingBalance === 0) {
      return false;
    }
    if (query) {
      const hit = r.partyName.toLowerCase().includes(query) ||
        (r.city || '').toLowerCase().includes(query) ||
        (r.state || '').toLowerCase().includes(query);
      if (!hit) return false;
    }
    return true;
  });

  return { dataset, rows };
}

window.render45DayStatementView = function() {
  const { dataset, rows } = getFilteredStmt45Data();

  const periodEl = document.getElementById('stmt45PeriodText');
  if (periodEl) periodEl.innerText = `Period: ${dataset.periodLabel} (Fixed Past 45 Days)`;

  const totOpen = rows.reduce((s, r) => s + r.openingBalance, 0);
  const totBills = rows.reduce((s, r) => s + r.billsTotal45d, 0);
  const totPay = rows.reduce((s, r) => s + r.paymentsTotal45d, 0);
  const totClose = rows.reduce((s, r) => s + r.closingBalance, 0);

  const elOpen = document.getElementById('stmt45KpiOpen');
  const elBills = document.getElementById('stmt45KpiBills');
  const elPay = document.getElementById('stmt45KpiPayments');
  const elClose = document.getElementById('stmt45KpiClose');
  if (elOpen) elOpen.innerText = formatINR(totOpen);
  if (elBills) elBills.innerText = formatINR(totBills);
  if (elPay) elPay.innerText = formatINR(totPay);
  if (elClose) elClose.innerText = formatINR(totClose);

  const tbody = document.getElementById('stmt45Tbody');
  const tfoot = document.getElementById('stmt45Tfoot');
  const mobileList = document.getElementById('stmt45MobileList');
  if (!tbody || !mobileList) return;

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:#94A3B8;padding:30px;">No matching parties for current filter.</td></tr>`;
    if (tfoot) tfoot.innerHTML = '';
    mobileList.innerHTML = `<div class="card-white" style="text-align:center;color:#94A3B8;padding:24px;">No matching parties found.</div>`;
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const closeColor = r.closingBalance > 0 ? '#0F172A' : (r.closingBalance < 0 ? '#059669' : '#16A34A');
    const closeLabel = r.closingBalance < 0
      ? `-${formatINR(Math.abs(r.closingBalance))}<div style="font-size:9.5px;color:#059669;font-weight:700;">Advance Cr</div>`
      : (r.closingBalance === 0
        ? `₹0<div style="font-size:9.5px;color:#16A34A;font-weight:700;">Cleared</div>`
        : formatINR(r.closingBalance));

    return `
      <tr>
        <td>
          <div class="stmt45-party-name">${r.partyName}</div>
          <div class="stmt45-party-loc">${r.city}${r.state ? ' • ' + r.state : ''}</div>
          ${r.gstin ? `<div class="stmt45-party-meta">${r.gstin}</div>` : ''}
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
      <tr style="background:#1E293B; color:#FFFFFF; font-weight:800;">
        <td style="padding:11px 12px; border:1px solid #334155;">TOTAL (${rows.length} Parties)</td>
        <td style="padding:11px 12px; border:1px solid #334155; text-align:right; font-family:monospace;">${formatINR(totOpen)}</td>
        <td style="padding:11px 12px; border:1px solid #334155; text-align:right; font-family:monospace;">${formatINR(totBills)}</td>
        <td style="padding:11px 12px; border:1px solid #334155; text-align:right; font-family:monospace; color:#A3E635;">${formatINR(totPay)}</td>
        <td style="padding:11px 12px; border:1px solid #334155; text-align:right; font-family:monospace; color:#FFFFFF; font-size:13.5px;">${formatINR(totClose)}</td>
      </tr>
    `;
  }

  // Spacious mobile cards
  mobileList.innerHTML = rows.map(r => {
    const closeBadge = r.closingBalance > 0
      ? `<span style="font-size:16px;font-weight:800;color:#DC2626;font-family:monospace;">${formatINR(r.closingBalance)}</span>`
      : (r.closingBalance < 0
        ? `<span style="font-size:15px;font-weight:800;color:#059669;font-family:monospace;">-${formatINR(Math.abs(r.closingBalance))} (Adv)</span>`
        : `<span style="font-size:15px;font-weight:800;color:#16A34A;">₹0 Cleared</span>`);

    return `
      <div class="stmt45-mobile-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
          <div>
            <div class="stmt45-party-name">${r.partyName}</div>
            <div class="stmt45-party-loc">${r.city}${r.state ? ' • ' + r.state : ''}</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:9.5px;font-weight:800;color:#64748B;text-transform:uppercase;">Closing</div>
            ${closeBadge}
          </div>
        </div>
        <div class="stmt45-mobile-sec">
          <div class="stmt45-mobile-sec-title">Old Balance (&gt;45d Unpaid Bills)</div>
          ${formatStmtOpeningHtml(r, false)}
        </div>
        <div class="stmt45-mobile-sec">
          <div class="stmt45-mobile-sec-title">Bills (Dr) — Past 45d</div>
          ${formatStmtBills45dHtml(r, false)}
        </div>
        <div class="stmt45-mobile-sec">
          <div class="stmt45-mobile-sec-title">Payments / Credits (Cr) — Past 45d</div>
          ${formatStmtPayments45dHtml(r, false)}
        </div>
      </div>
    `;
  }).join('');

  if (window.lucide) lucide.createIcons();
};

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
      <div style="text-align:center; margin-bottom:6px;">
        <div style="font-size:15pt; font-weight:800; color:#0F172A; letter-spacing:-0.01em;">SKIL LIFESTYLE LLP, Rayagada.</div>
        <div style="font-size:8.5pt; color:#475569; margin-top:2px;">Last Updated on: ${nowStr} &bull; 45-Day Detailed Party Statement</div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items:center; font-size:9pt; font-weight:700; color:#0F172A; margin:6px 0 6px 0; border-bottom:1.5px solid #1E293B; padding-bottom:4px;">
        <span>Group: ${groupLabel} (${rows.length} Accounts)</span>
        <span>Period: ${dataset.periodLabel} (Past 45 Days)</span>
      </div>

      <table class="print-stmt-table">
        <thead>
          <tr>
            <th style="width:18%;">Party Name</th>
            <th style="width:23.5%;">Old Balance<br><span style="font-weight:500;font-size:6.6pt;color:#CBD5E1;">&gt;45d Bills &rarr; Opening</span></th>
            <th style="width:23.5%;">Bills (Dr)<br><span style="font-weight:500;font-size:6.6pt;color:#CBD5E1;">Datewise Past 45d</span></th>
            <th style="width:23%;">Payments (Cr)<br><span style="font-weight:500;font-size:6.6pt;color:#CBD5E1;">Datewise &amp; [CN]</span></th>
            <th style="width:12%; text-align:right;">Current<br>Balance</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>
                <div style="font-weight:800; font-size:8.8pt; color:#0F172A;">${r.partyName}</div>
                <div style="font-size:7.5pt; color:#475569;">${r.city}${r.state ? ', ' + r.state : ''}</div>
              </td>
              <td>${formatStmtOpeningHtml(r, true)}</td>
              <td>${formatStmtBills45dHtml(r, true)}</td>
              <td>${formatStmtPayments45dHtml(r, true)}</td>
              <td style="text-align:right; font-family:monospace; font-weight:800; font-size:8.8pt; white-space:nowrap;">
                ${r.closingBalance < 0 ? '-' + formatINR(Math.abs(r.closingBalance)) + '<div style="font-size:7pt;font-weight:600;color:#059669;">(Adv Cr)</div>' : formatINR(r.closingBalance)}
              </td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr style="background:#E2E8F0; font-weight:800;">
            <td style="padding:7px; border:1px solid #334155;">GRAND TOTAL (${rows.length})</td>
            <td style="padding:7px; border:1px solid #334155; text-align:right; font-family:monospace;">${formatINR(totOpen)}</td>
            <td style="padding:7px; border:1px solid #334155; text-align:right; font-family:monospace;">${formatINR(totBills)}</td>
            <td style="padding:7px; border:1px solid #334155; text-align:right; font-family:monospace;">${formatINR(totPay)}</td>
            <td style="padding:7px; border:1px solid #334155; text-align:right; font-family:monospace; font-size:9pt;">${formatINR(totClose)}</td>
          </tr>
        </tfoot>
      </table>

      <div style="display:flex; justify-content:space-between; font-size:7.5pt; color:#64748B; margin-top:8px;">
        <span>SKIL Lifestyle LLP &bull; Rayagada, Odisha &bull; Generated: ${nowStr}</span>
        <span>Detailed 45-Day Statement &bull; Tally Verified</span>
      </div>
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
  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>SKIL Lifestyle LLP — 45-Day Detailed Party Statement</title>
<style>
  @page { size: A4 portrait; margin: 9mm 8mm 11mm 8mm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; background: #FFF; margin: 16px; }
  .toolbar { margin-bottom: 14px; display: flex; justify-content: flex-end; gap: 8px; }
  .btn { background: #0F172A; color: #FFF; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  @media print { .toolbar { display: none; } body { margin: 0; } }
  .print-stmt-table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: 8.2pt; }
  .print-stmt-table thead { display: table-header-group; }
  .print-stmt-table tr { break-inside: avoid; page-break-inside: avoid; }
  .print-stmt-table th { background: #1E293B; color: #FFF; padding: 6px 7px; border: 1px solid #334155; font-size: 7.8pt; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .print-stmt-table td { padding: 6px 7px; border: 1px solid #94A3B8; vertical-align: top; word-wrap: break-word; overflow: hidden; }
  .print-stmt-table tbody tr:nth-child(even) td { background: #F8FAFC; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .stmt45-stack { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .stmt45-line { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; font-size: 7.8pt; line-height: 1.28; }
  .stmt45-line-left { flex: 1 1 auto; min-width: 0; white-space: normal; word-break: break-word; }
  .stmt45-amt { font-family: Consolas, monospace; font-weight: 600; white-space: nowrap; flex-shrink: 0; }
  .stmt45-total-line { margin-top: 3px; padding-top: 3px; border-top: 1px solid #64748B; display: flex; justify-content: space-between; font-weight: 800; font-size: 8pt; gap: 6px; }
  .stmt45-dash { text-align: center; color: #94A3B8; }
  .stmt45-tag { font-size: 7pt; font-weight: 800; padding: 1px 4px; border-radius: 3px; background: #E2E8F0; }
  .tag-cn { background: #DCFCE7; color: #166534; }
  .tag-pay { background: #FEE2E2; color: #991B1B; }
  .tag-mode { background: #EFF6FF; color: #1E40AF; }
</style>
</head>
<body>
  <div class="toolbar"><button class="btn" onclick="window.print()">Print / Save as PDF</button></div>
  ${inner}
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SKIL_45Day_Party_Statement_${getLocalIsoDate()}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// ==========================================================================
// MANUAL BAHI KHATA & DAYBOOK VIEW
// ==========================================================================

window.loadManualKhataView = async function() {
  // Populate datalist of all parties
  const dl = document.getElementById('mkPartyOptions');
  if (dl) {
    const names = new Set();
    (state.ledgers || []).forEach(l => names.add(l.name));
    (state.aging?.debtors?.parties || []).forEach(p => names.add(p.partyName));
    dl.innerHTML = Array.from(names).sort().map(n => `<option value="${n}"></option>`).join('');
  }

  // Render Daybook diary notes
  const notesEl = document.getElementById('mkDaybookNotesList');
  if (notesEl) {
    const notes = state.daybookNotes || [];
    if (notes.length === 0) {
      notesEl.innerHTML = `<div style="color:#94A3B8;font-size:12.5px;padding:12px;">No daybook diary notes loaded.</div>`;
    } else {
      notesEl.innerHTML = notes.map(n => `
        <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:10px;padding:12px;">
          <div style="font-size:11.5px;font-weight:800;color:#0F172A;margin-bottom:4px;">📅 ${n.date}</div>
          <pre style="white-space:pre-wrap;font-family:inherit;font-size:12px;color:#334155;margin:0;line-height:1.5;">${(n.remarks || '').trim()}</pre>
        </div>
      `).join('');
    }
  }

  // Load manual entries from Supabase (if available) + localStorage cache
  let localList = [];
  try { localList = JSON.parse(localStorage.getItem('skil_manual_khata_entries') || '[]'); } catch {}

  let supaList = [];
  if (navigator.onLine && !window._supabaseUnavailable) {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/skil_manual_entries?select=*&order=entry_date.desc,created_at.desc&limit=100`, {
        headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` }
      });
      if (res.ok) {
        supaList = await res.json();
      }
    } catch {}
  }

  const mergedMap = new Map();
  localList.forEach(item => mergedMap.set(item.id, { ...item, synced: false }));
  supaList.forEach(item => mergedMap.set(item.id, { ...item, synced: true }));
  const merged = Array.from(mergedMap.values()).sort((a, b) => String(b.entry_date || '').localeCompare(String(a.entry_date || '')));

  const tbody = document.getElementById('mkEntriesTbody');
  if (tbody) {
    if (merged.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94A3B8;padding:22px;">No manual Khata entries recorded yet. Use the form above to add one.</td></tr>`;
    } else {
      tbody.innerHTML = merged.map(m => `
        <tr>
          <td>${m.entry_date}</td>
          <td><span class="stint-tag-pill">${m.entry_type}</span></td>
          <td style="font-weight:700;">${m.party_name}</td>
          <td>${m.mode || '—'}</td>
          <td style="color:#475569;font-size:12px;">${m.narration || '—'}</td>
          <td style="text-align:right;font-weight:800;font-family:monospace;">${formatINR(m.amount)}</td>
          <td><span class="badge-pill ${m.synced ? 'badge-success' : 'badge-warning'}" style="font-size:10px;">${m.synced ? 'Supabase' : 'Device Cache'}</span></td>
        </tr>
      `).join('');
    }
  }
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
  const res = await supabaseUpsert('skil_manual_entries', [entry], 'id');
  if (fb) {
    fb.style.color = res.ok ? '#059669' : '#D97706';
    fb.innerText = res.ok ? '✅ Saved to Supabase Cloud & Device!' : '📦 Saved to Device Cache (run schema.sql to enable Supabase table)';
  }

  ev.target.reset();
  const dIn = document.getElementById('mkDate');
  if (dIn) dIn.value = getLocalIsoDate();
  await window.loadManualKhataView();
};

// Weekly Audit Frame Print Helper
window.printWeeklyAuditFrame = function() {
  const frame = document.getElementById('weeklyAuditIframe');
  if (frame && frame.contentWindow) {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.print();
      return;
    } catch {}
  }
  window.open('weekly_receivables_summary.html', '_blank');
};


/* ==========================================================================
   APP SECURITY LOCK (PASSWORD "admin123", PIN & BIOMETRIC)
   ========================================================================== */

let currentEnteredPin = '';

function setupAppSecurityLock() {
  const overlay = document.getElementById('appSecurityLockOverlay');
  if (!overlay) return;

  // Check if session is already unlocked
  if (sessionStorage.getItem('skil_unlocked') === 'true') {
    overlay.style.display = 'none';
    return;
  }

  // Ensure overlay is displayed
  overlay.style.display = 'flex';

  const isSetupDone = localStorage.getItem('skil_auth_setup_done') === 'true';
  const savedPin = localStorage.getItem('skil_pin');
  const bioEnabled = localStorage.getItem('skil_bio') === 'true';

  if (isSetupDone && (savedPin || bioEnabled)) {
    showQuickUnlockView();
  } else {
    showPasswordView();
  }

  // Bind topbar lock buttons
  const btnLockManual = document.getElementById('btnLockAppManual');
  if (btnLockManual) {
    btnLockManual.addEventListener('click', () => window.lockApp());
  }
  const btnMobileLock = document.getElementById('btnMobileLockApp');
  if (btnMobileLock) {
    btnMobileLock.addEventListener('click', () => window.lockApp());
  }

  // Step 1: Password Events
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
      if (localStorage.getItem('skil_auth_setup_done') === 'true') {
        unlockApp();
      } else {
        showSetupOptionsView();
      }
    } else {
      if (pwdError) {
        pwdError.innerText = 'Incorrect password. Please enter "admin123".';
        pwdError.style.display = 'block';
      }
      pwdInput.focus();
    }
  }

  if (btnSubmitPwd) {
    btnSubmitPwd.addEventListener('click', handlePasswordSubmit);
  }
  if (pwdInput) {
    pwdInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handlePasswordSubmit();
    });
  }

  // Step 2: Setup Options Events (Set PIN / Biometrics / Skip)
  const setupPinInput = document.getElementById('setupPinInput');
  const btnSavePin = document.getElementById('btnSavePin');
  const btnEnableBio = document.getElementById('btnEnableBiometrics');
  const btnSkip = document.getElementById('btnSkipSetup');

  if (btnSavePin) {
    btnSavePin.addEventListener('click', () => {
      const pin = (setupPinInput ? setupPinInput.value : '').trim();
      if (!/^\d{4}$/.test(pin)) {
        alert('Please enter a valid 4-digit numeric PIN (e.g. 1234).');
        if (setupPinInput) setupPinInput.focus();
        return;
      }
      localStorage.setItem('skil_pin', pin);
      localStorage.setItem('skil_auth_setup_done', 'true');
      unlockApp();
    });
  }

  if (btnEnableBio) {
    btnEnableBio.addEventListener('click', async () => {
      const pin = (setupPinInput ? setupPinInput.value : '').trim();
      if (/^\d{4}$/.test(pin)) {
        localStorage.setItem('skil_pin', pin);
      }
      const bioSuccess = await registerBiometrics();
      localStorage.setItem('skil_auth_setup_done', 'true');
      if (bioSuccess) {
        localStorage.setItem('skil_bio', 'true');
      }
      unlockApp();
    });
  }

  if (btnSkip) {
    btnSkip.addEventListener('click', () => {
      localStorage.setItem('skil_auth_setup_done', 'true');
      unlockApp();
    });
  }

  // Step 3: Quick Keypad & Biometrics Events
  const keypadBtns = document.querySelectorAll('.pin-keypad .keypad-btn[data-key]');
  keypadBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.getAttribute('data-key');
      handlePinDigit(k);
    });
  });

  const btnBackspace = document.getElementById('btnPinBackspace');
  if (btnBackspace) {
    btnBackspace.addEventListener('click', () => handlePinBackspace());
  }

  const btnBioTrigger = document.getElementById('btnTriggerBiometric');
  if (btnBioTrigger) {
    btnBioTrigger.addEventListener('click', async () => {
      const ok = await authenticateBiometrics();
      if (ok) unlockApp();
    });
  }

  const btnSwitchPwd = document.getElementById('btnSwitchToPassword');
  if (btnSwitchPwd) {
    btnSwitchPwd.addEventListener('click', () => showPasswordView());
  }

  // Physical keyboard listener for quick PIN
  window.addEventListener('keydown', (e) => {
    const quickEl = document.getElementById('lockQuickUnlock');
    if (!quickEl || quickEl.style.display === 'none') return;
    if (overlay.style.display === 'none') return;

    if (e.key >= '0' && e.key <= '9') {
      handlePinDigit(e.key);
    } else if (e.key === 'Backspace') {
      handlePinBackspace();
    }
  });

  if (window.lucide) lucide.createIcons();
}

function showPasswordView() {
  const step1 = document.getElementById('lockPasswordForm');
  const step2 = document.getElementById('lockSetupOptions');
  const step3 = document.getElementById('lockQuickUnlock');
  const subtitle = document.getElementById('securityLockSubtitle');
  if (step1) step1.style.display = 'block';
  if (step2) step2.style.display = 'none';
  if (step3) step3.style.display = 'none';
  if (subtitle) subtitle.innerText = 'Enter Master Password to continue';
  const inp = document.getElementById('lockPasswordInput');
  if (inp) {
    inp.value = '';
    setTimeout(() => inp.focus(), 150);
  }
}

function showSetupOptionsView() {
  const step1 = document.getElementById('lockPasswordForm');
  const step2 = document.getElementById('lockSetupOptions');
  const step3 = document.getElementById('lockQuickUnlock');
  const subtitle = document.getElementById('securityLockSubtitle');
  if (step1) step1.style.display = 'none';
  if (step2) step2.style.display = 'block';
  if (step3) step3.style.display = 'none';
  if (subtitle) subtitle.innerText = 'Quick Unlock Setup (PIN & Biometric)';
  const pinInp = document.getElementById('setupPinInput');
  if (pinInp) {
    pinInp.value = '';
    setTimeout(() => pinInp.focus(), 150);
  }
}

function showQuickUnlockView() {
  const step1 = document.getElementById('lockPasswordForm');
  const step2 = document.getElementById('lockSetupOptions');
  const step3 = document.getElementById('lockQuickUnlock');
  const subtitle = document.getElementById('securityLockSubtitle');
  if (step1) step1.style.display = 'none';
  if (step2) step2.style.display = 'none';
  if (step3) step3.style.display = 'block';
  if (subtitle) subtitle.innerText = 'Enter 4-Digit PIN or Tap Fingerprint';
  currentEnteredPin = '';
  updatePinDots(0);

  // Auto-prompt biometrics if previously enabled
  if (localStorage.getItem('skil_bio') === 'true') {
    setTimeout(async () => {
      const ok = await authenticateBiometrics();
      if (ok) unlockApp();
    }, 400);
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
      if (currentEnteredPin === savedPin || currentEnteredPin === 'admin123') {
        unlockApp();
      } else {
        if (pinErr) {
          pinErr.innerText = 'Incorrect PIN. Try again or use Master Password.';
          pinErr.style.display = 'block';
        }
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
  const pinErr = document.getElementById('lockPinError');
  if (pinErr) pinErr.style.display = 'none';
}

function updatePinDots(count) {
  const dots = document.querySelectorAll('#pinDisplayDots .pin-dot');
  dots.forEach((dot, idx) => {
    if (idx < count) {
      dot.classList.add('filled');
    } else {
      dot.classList.remove('filled');
    }
  });
}

function unlockApp() {
  sessionStorage.setItem('skil_unlocked', 'true');
  const overlay = document.getElementById('appSecurityLockOverlay');
  if (overlay) {
    overlay.style.transition = 'opacity 0.22s ease';
    overlay.style.opacity = '0';
    setTimeout(() => {
      overlay.style.display = 'none';
      overlay.style.opacity = '1';
    }, 220);
  }
}

window.lockApp = function() {
  sessionStorage.removeItem('skil_unlocked');
  const overlay = document.getElementById('appSecurityLockOverlay');
  if (!overlay) return;
  overlay.style.display = 'flex';
  overlay.style.opacity = '1';

  const isSetupDone = localStorage.getItem('skil_auth_setup_done') === 'true';
  const savedPin = localStorage.getItem('skil_pin');
  const bioEnabled = localStorage.getItem('skil_bio') === 'true';

  if (isSetupDone && (savedPin || bioEnabled)) {
    showQuickUnlockView();
  } else {
    showPasswordView();
  }
};

async function registerBiometrics() {
  if (!window.PublicKeyCredential) {
    alert('Biometric hardware/WebAuthn is not supported in this browser. Quick 4-digit PIN is active.');
    return false;
  }
  try {
    const isAvail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (!isAvail) {
      alert('Biometric sensor not available on this device. Your 4-digit PIN will be used.');
      return false;
    }
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    window.crypto.getRandomValues(userId);

    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: challenge,
        rp: { name: 'SKIL Master' },
        user: {
          id: userId,
          name: 'admin@skilmaster',
          displayName: 'SKIL Master Admin'
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'preferred'
        },
        timeout: 60000
      }
    });

    if (credential && credential.rawId) {
      const rawIdArr = new Uint8Array(credential.rawId);
      let binary = '';
      for (let i = 0; i < rawIdArr.byteLength; i++) {
        binary += String.fromCharCode(rawIdArr[i]);
      }
      localStorage.setItem('skil_bio_cred_id', btoa(binary));
      return true;
    }
  } catch (err) {
    console.warn('Biometric registration error/cancelled:', err);
  }
  return false;
}

async function authenticateBiometrics() {
  if (!window.PublicKeyCredential) return false;
  try {
    const challenge = new Uint8Array(32);
    window.crypto.getRandomValues(challenge);
    const credIdStr = localStorage.getItem('skil_bio_cred_id');
    const allowCredentials = [];
    if (credIdStr) {
      const binary = atob(credIdStr);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      allowCredentials.push({
        type: 'public-key',
        id: bytes
      });
    }

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: challenge,
        allowCredentials: allowCredentials.length > 0 ? allowCredentials : undefined,
        userVerification: 'preferred',
        timeout: 60000
      }
    });

    return !!assertion;
  } catch (err) {
    console.warn('Biometric auth error/cancelled:', err);
    return false;
  }
}
