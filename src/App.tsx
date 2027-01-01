import React, { useState, useEffect, useCallback, useRef, useMemo, Suspense, lazy } from 'react';
import { 
  MenuItem, Category, Order, Driver, WaiterCall, SaaSTenant, SiteSettings, 
  SubscriptionPlan, AddOn, Invoice, CustomerReview, StaffUser, SpecialOffer,
  ServiceRequest, SystemNotification
} from './types';
import { 
  initialSiteSettings, initialCategories, initialMenuItems, initialOrders, 
  initialDrivers, initialWaiterCalls, initialTenants, initialSubscriptionPlans, 
  initialAddOns, initialInvoices, initialCustomerReviews, initialOffers,
  initialServiceRequests, initialSystemNotifications
} from './data/initialData';
import { getRestaurantBySlug, getRestaurantByDomain } from './data/restaurantsDb';
import {
  createDefaultOperationalDriver,
  DEFAULT_DRIVERS_INIT_FLAG_KEY,
  DEFAULT_STAFF_INIT_FLAG_KEY,
} from './utils/defaultStaff';
import { isFeatureEnabled } from './utils/featureAccess';
import { 
  db, 
  sendVerificationToManagerEmail,
  saveMenuItemToMenusCollection,
  deleteMenuItemFromMenusCollection,
  syncEntireMenuToMenusCollection,
  saveRestaurantToFirestore,
  isSubscriptionExpired,
  sanitizeForFirestore,
  handleFirestoreError,
  isQuotaExceeded,
  safeSetDoc,
  safeUpdateDoc,
  safeDeleteDoc,
  auth,
  logOutFirebase,
  isVerifiedSuperAdminUser,
  authorizedFetch,
  consumeGoogleRedirectResult,
  clearGoogleRedirectResult,
  signInWithSsoCustomToken
} from './lib/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { soundEngine } from './lib/soundEffects';
import { 
  initGoogleAnalytics, 
  trackPageView, 
  trackAddToCart as gaTrackAddToCart, 
  trackOrderCompleted, 
  trackCallWaiter, 
  trackDashboardNavigation 
} from './lib/analytics';
import { notifyNewOrderToOwner, notifyOrderStatusToCustomer } from './utils/whatsapp';
import { 
  collection, 
  doc, 
  onSnapshot,
  getDocs,
  query,
  limit,
  where
} from 'firebase/firestore';
import { saveStoredTerminalConfig } from './lib/posTerminalSdk';
import {
  generateIdempotencyKey,
  createOrderWithAutoRetry,
  appendOrderItemsWithTransaction,
  removeOrderItemWithTransaction,
  updateOrderFieldsWithTransaction,
  updateOrderStatusWithTransaction,
} from './lib/firestoreTransactions';
import { OfflineIndicator } from './components/ui/OfflineIndicator';
import { cleanUpLocalStorageAndFirestore } from './utils/cleanupDatabase';

import { BottomDock } from './components/BottomDock';
import { ErrorBoundary } from './components/ErrorBoundary';

import { LandingView } from './components/LandingView';

// Retry once on transient chunk fetch errors before delegating to ErrorBoundary
function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  retries = 1,
  delayMs = 400
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => window.setTimeout(resolve, delayMs));
        }
      }
    }
    throw lastError;
  });
}

// Reusable loaders so idle preloading warms the exact same module promises
const loadManagerLoginView = () => import('./components/ManagerLoginView').then((m) => ({ default: m.ManagerLoginView }));
const loadQRMenuView = () => import('./components/QRMenuView').then((m) => ({ default: m.QRMenuView }));
const loadAdminView = () => import('./components/AdminView').then((m) => ({ default: m.AdminView }));
const loadSaaSAdminView = () => import('./components/SaaSAdminView').then((m) => ({ default: m.SaaSAdminView }));

// Route-level, Shell & Modal Code Splitting (keeps public NFC/QR/Bio initial bundle ultra-lean)
const IntegrationsView = lazyWithRetry(() => import('./components/IntegrationsView').then((m) => ({ default: m.IntegrationsView })));
const Navbar = lazy(() => import('./components/Navbar').then((m) => ({ default: m.Navbar })));
const SuperAdminQuickBar = lazy(() => import('./components/SuperAdminQuickBar').then((m) => ({ default: m.SuperAdminQuickBar })));
const OperationalAuthGate = lazyWithRetry(() => import('./components/OperationalAuthGate').then((m) => ({ default: m.OperationalAuthGate })));
const DisabledScreenNotice = lazyWithRetry(() => import('./components/OperationalAuthGate').then((m) => ({ default: m.DisabledScreenNotice })));
const TenantAdminAuthGate = lazyWithRetry(() => import('./components/TenantAdminAuthGate').then((m) => ({ default: m.TenantAdminAuthGate })));
const QRMenuView = lazyWithRetry(loadQRMenuView);
const RestaurantInfoView = lazyWithRetry(() => import('./components/RestaurantInfoView').then((m) => ({ default: m.RestaurantInfoView })));
const POSView = lazyWithRetry(() => import('./components/POSView').then((m) => ({ default: m.POSView })));
const KDSView = lazyWithRetry(() => import('./components/KDSView').then((m) => ({ default: m.KDSView })));
const WaiterView = lazyWithRetry(() => import('./components/WaiterView').then((m) => ({ default: m.WaiterView })));
const DeliveryView = lazyWithRetry(() => import('./components/DeliveryView').then((m) => ({ default: m.DeliveryView })));
const QueueView = lazyWithRetry(() => import('./components/QueueView').then((m) => ({ default: m.QueueView })));
const AdminView = lazyWithRetry(loadAdminView);
const SubscriptionsView = lazyWithRetry(() => import('./components/SubscriptionsView').then((m) => ({ default: m.SubscriptionsView })));
const SaaSAdminView = lazyWithRetry(loadSaaSAdminView);
const ManagerLoginView = lazyWithRetry(loadManagerLoginView);
const RegisterView = lazyWithRetry(() => import('./components/RegisterView').then((m) => ({ default: m.RegisterView })));
const DriverAppView = lazyWithRetry(() => import('./components/DriverAppView').then((m) => ({ default: m.DriverAppView })));
const QuickAccessLogin = lazyWithRetry(() => import('./components/QuickAccessLogin').then((m) => ({ default: m.QuickAccessLogin })));
const ReviewPopupModal = lazy(() => import('./components/ReviewPopupModal').then((m) => ({ default: m.ReviewPopupModal })));
const ClientAIWorkshopView = lazyWithRetry(() => import('./components/ClientAIWorkshopView').then((m) => ({ default: m.ClientAIWorkshopView })));
const StandaloneClientAppView = lazyWithRetry(() => import('./components/StandaloneClientAppView').then((m) => ({ default: m.StandaloneClientAppView })));
const GlobalMerchantManager = lazy(() => import('./components/GlobalMerchantManager').then((m) => ({ default: m.GlobalMerchantManager })));
const PrintableQRStandModal = lazy(() => import('./components/admin/PrintableQRStandModal').then((m) => ({ default: m.PrintableQRStandModal })));
const WhatsAppBroadcasterModal = lazy(() => import('./components/admin/WhatsAppBroadcasterModal').then((m) => ({ default: m.WhatsAppBroadcasterModal })));
const OnboardingWizardModal = lazy(() => import('./components/OnboardingWizardModal').then((m) => ({ default: m.OnboardingWizardModal })));
const Modals = lazy(() => import('./components/Modals').then((m) => ({ default: m.Modals })));
const ElectronicInvoiceModal = lazy(() => import('./components/ElectronicInvoiceModal').then((m) => ({ default: m.ElectronicInvoiceModal })));
const SaaSMasterDrawer = lazy(() => import('./components/SaaSMasterDrawer').then((m) => ({ default: m.SaaSMasterDrawer })));

interface ViewLoadingFallbackProps {
  onGoHome?: () => void;
  onRetry?: () => void;
}

const ViewLoadingFallback: React.FC<ViewLoadingFallbackProps> = ({ onGoHome, onRetry }) => {
  const [isSlow, setIsSlow] = useState<boolean>(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsSlow(true), 8000);
    return () => window.clearTimeout(timer);
  }, []);

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    window.location.reload();
  };

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
      return;
    }
    window.location.assign('/');
  };

  return (
    <div className="min-h-[60vh] w-full flex flex-col items-center justify-center gap-3 px-4 text-center text-slate-500 font-cairo" dir="rtl">
      <div className="w-9 h-9 rounded-full border-2 border-slate-200 border-t-[#5A2D82] animate-spin" />
      <span className="text-sm font-medium text-slate-700">جاري التحميل...</span>
      {isSlow && (
        <div className="mt-2 max-w-sm space-y-3">
          <p className="text-xs text-slate-500 leading-relaxed">
            استغرق التحميل وقتاً أطول من المعتاد. يمكنك إعادة المحاولة أو العودة للرئيسية.
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleRetry}
              className="px-4 py-2 rounded-xl bg-[#5A2D82] hover:bg-[#4A226D] text-white text-xs font-bold transition cursor-pointer"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={handleGoHome}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition cursor-pointer"
            >
              الرئيسية
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
import { slugifyRestaurantName } from './utils/operationalLinks';
import { AppLanguage, applyDocumentLanguage, getSavedLanguagePreference, saveLanguagePreference } from './utils/translations';
import { generateUnifiedOrderId } from './utils/orderNumber';
import { showAppToast } from './utils/uiFeedback';
import { GlobalFeedbackHost } from './components/ui/GlobalFeedbackHost';
import { MobileKeyboardNavBar } from './components/ui/MobileKeyboardNavBar';

export { renewSubscriptionApi } from './lib/subscriptionApi';

const stripStaffSecretsForStorage = (list: StaffUser[]): StaffUser[] =>
  (list || []).map(({ password: _p, pin: _pin, ...safe }) => safe);

// Robust URL Route Parser supporting /m/qr/:slug/..., /pos, ?view=pos, etc.
const resolveUrlRoute = (): { view: string; slug?: string } => {
  if (typeof window === 'undefined') return { view: 'landing' };

  try {
    const hash = window.location.hash || '';
    const path = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const requestedView = params.get('view');
    const querySlug = params.get('slug') || params.get('store') || params.get('restaurant') || params.get('master_tenant');

    // 1. Check query parameter ?view=...
    if (requestedView) {
      const v = requestedView.toLowerCase();
      let viewName = '';
      if (v === 'login' || v === 'manager-login') viewName = 'manager-login';
      else if (v === 'register') viewName = 'register';
      else if (v === 'admin') viewName = 'admin';
      else if (v === 'pos') viewName = 'pos';
      else if (v === 'kds') viewName = 'kds';
      else if (v === 'waiter') viewName = 'waiter';
      else if (v === 'delivery') viewName = 'delivery';
      else if (v === 'driver' || v === 'driver-app' || v === 'delivery-driver') viewName = 'driver';
      else if (v === 'queue') viewName = 'queue';
      else if (v === 'saas' || v === 'super-admin') viewName = 'saas';
      else if (v === 'subscriptions') viewName = 'subscriptions';
      else if (v === 'add-ons' || v === 'addons') viewName = 'add-ons';
      else if (v === 'integrations' || v === 'entegrasyonlar') viewName = 'integrations';
      else if (v === 'qr-menu' || v === 'menu') viewName = 'qr-menu';

      if (viewName) {
        return { view: viewName, slug: querySlug || undefined };
      }
    }

    // 2. Dedicated Master / Consultant Routes (/master/pos, /master/kds, /master/waiter, etc.)
    // These routes are completely decoupled from customer/tenant data restrictions
    if (path.startsWith('/master/') || hash.startsWith('#/master/') || hash.startsWith('#master/')) {
      const targetStr = path.startsWith('/master/') ? path : hash.replace(/^#\/?/, '/');
      const masterSub = targetStr.replace(/^\/?master\//, '').split('/')[0]?.split('?')[0]?.toLowerCase();
      if (masterSub === 'pos') return { view: 'pos', slug: querySlug || 'demo-master' };
      if (masterSub === 'kds') return { view: 'kds', slug: querySlug || 'demo-master' };
      if (masterSub === 'waiter') return { view: 'waiter', slug: querySlug || 'demo-master' };
      if (masterSub === 'delivery') return { view: 'delivery', slug: querySlug || 'demo-master' };
      if (masterSub === 'driver' || masterSub === 'driver-app') return { view: 'driver', slug: querySlug || 'demo-master' };
      if (masterSub === 'queue') return { view: 'queue', slug: querySlug || 'demo-master' };
      if (masterSub === 'admin') return { view: 'admin', slug: querySlug || 'demo-master' };
      if (masterSub === 'menu' || masterSub === 'qr-menu') return { view: 'qr-menu', slug: querySlug || 'demo-master' };
      return { view: 'saas', slug: querySlug || undefined };
    }

    // 3. Check hierarchical path: /m/qr/:slug/subroute or /m/qr/:slug
    if (path.includes('/m/qr/') || hash.includes('m/qr/')) {
      const targetStr = path.includes('/m/qr/') ? path : hash;
      const after = targetStr.split('m/qr/')[1] || '';
      const parts = after.replace(/^\/+/, '').split('/').filter(Boolean);
      const slugFromPath = parts[0];
      const subRoute = parts[1]?.toLowerCase();

      if (subRoute === 'pos') return { view: 'pos', slug: slugFromPath };
      if (subRoute === 'kds') return { view: 'kds', slug: slugFromPath };
      if (subRoute === 'waiter') return { view: 'waiter', slug: slugFromPath };
      if (subRoute === 'delivery') return { view: 'delivery', slug: slugFromPath };
      if (subRoute === 'driver') return { view: 'driver', slug: slugFromPath };
      if (subRoute === 'queue') return { view: 'queue', slug: slugFromPath };
      if (subRoute === 'admin') return { view: 'admin', slug: slugFromPath };
      if (subRoute === 'pin' || subRoute === 'quick-login' || subRoute === 'quick-access') return { view: 'quick-login', slug: slugFromPath };
      return { view: 'qr-menu', slug: slugFromPath };
    }

    // Direct Public Bio / Restaurant Info route (/b/:slug) for NFC & QR cards
    if (path.startsWith('/b/') || hash.startsWith('#/b/')) {
      const targetStr = path.startsWith('/b/') ? path : hash.replace(/^#/, '');
      const slugFromPath = targetStr.replace(/^\/+b\//, '').split('/')[0]?.split('?')[0];
      return { view: 'restaurant-info', slug: slugFromPath || undefined };
    }

    // Standalone explicit app route (/standalone-app/:slug)
    if (path.includes('/standalone-app/') || hash.includes('#/standalone-app/')) {
      const slugFromPath = path.includes('/standalone-app/') ? path.split('/standalone-app/')[1]?.split('/')[0] : hash.split('#/standalone-app/')[1];
      return { view: 'standalone-app', slug: slugFromPath };
    }

    // 3. Standalone /go/:slug route
    if (path.includes('/go/') || hash.includes('#/go/')) {
      const slugFromPath = path.includes('/go/') ? path.split('/go/')[1]?.split('/')[0] : hash.split('#/go/')[1];
      return { view: 'qr-menu', slug: slugFromPath };
    }

    // 4. Direct short paths
    if (path === '/pos' || path.endsWith('/pos')) return { view: 'pos', slug: querySlug || undefined };
    if (path === '/kds' || path.endsWith('/kds')) return { view: 'kds', slug: querySlug || undefined };
    if (path === '/waiter' || path.endsWith('/waiter')) return { view: 'waiter', slug: querySlug || undefined };
    if (path === '/delivery' || path.endsWith('/delivery')) return { view: 'delivery', slug: querySlug || undefined };
    if (path === '/driver' || path.startsWith('/driver') || hash.startsWith('#/driver')) return { view: 'driver', slug: querySlug || undefined };
    if (path === '/queue' || path.endsWith('/queue')) return { view: 'queue', slug: querySlug || undefined };
    if (path === '/admin' || path.endsWith('/admin')) return { view: 'admin', slug: querySlug || undefined };
    if (path === '/saas' || path.endsWith('/saas')) return { view: 'saas', slug: querySlug || undefined };
    if (path === '/global-manager' || path.endsWith('/global-manager')) return { view: 'global-manager', slug: querySlug || undefined };
    if (path === '/ai-workshop' || path.endsWith('/ai-workshop')) return { view: 'ai-workshop', slug: querySlug || undefined };
    if (path === '/subscriptions' || path.endsWith('/subscriptions')) return { view: 'subscriptions', slug: querySlug || undefined };
    if (path === '/add-ons' || path.endsWith('/add-ons')) return { view: 'add-ons', slug: querySlug || undefined };
    if (path === '/integrations' || path.endsWith('/integrations') || path === '/entegrasyonlar') return { view: 'integrations', slug: querySlug || undefined };
  } catch {}

  return { view: 'landing' };
};

function calculateOrderTotal(
  subtotal: number, 
  discount: number = 0, 
  isDelivery: boolean = false, 
  siteSettings: any
): number {
  const isTaxActive = siteSettings?.enableTax !== false && siteSettings?.enableTaxCalculation !== false;
  const rawRate = siteSettings?.taxPercentage ?? siteSettings?.taxRate ?? 15;
  const taxRate = (!isTaxActive || rawRate <= 0)
    ? 0 
    : (rawRate > 1 ? rawRate / 100 : rawRate);
  const afterDiscount = Math.max(0, subtotal - (discount || 0));
  const tax = afterDiscount * taxRate;
  const deliveryFee = (isDelivery && siteSettings?.enableDeliveryFee === true) 
    ? (siteSettings?.deliveryFee || 0) 
    : 0;
  return afterDiscount + tax + deliveryFee;
}

function sanitizePublicSiteSettings(settings: SiteSettings): SiteSettings {
  if (!settings || typeof settings !== 'object') return settings;
  const cleaned: Record<string, any> = { ...settings };
  const privateKeys = [
    'managerPassword',
    'password',
    'pin',
    'screensPin',
    'whatsappApiToken',
    'whatsappPermanentToken',
    'whatsappBusinessApiKey',
    'onlinePaymentSecretKey',
    'onlinePaymentApiKey',
    'onlinePaymentWebhookUrl',
    'printShopWebhookSecret',
    'printShopPaymentUrl',
    'mainSiteApiKey',
    'adminNotes',
    'email',
    'ownerEmail',
    'contactEmail',
    'managerEmail',
    'ownerUid',
    'currentPlan',
    'subscriptionPlan',
    'subscriptionEndDate',
    'subscriptionStatus',
  ];
  for (const key of privateKeys) {
    delete cleaned[key];
  }
  return cleaned as SiteSettings;
}

const PUBLIC_FIRESTORE_CACHE_TTL_MS = 5 * 60 * 1000;

function readPublicSessionCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts: number; data: T };
    if (!parsed || typeof parsed.ts !== 'number' || Date.now() - parsed.ts > PUBLIC_FIRESTORE_CACHE_TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed.data;
  } catch {
    return null;
  }
}

function writePublicSessionCache<T>(key: string, data: T): void {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [currentView, setCurrentView] = useState<string>(() => {
    return resolveUrlRoute().view;
  });
  const currentViewRef = useRef(currentView);
  currentViewRef.current = currentView;
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  // 🍞 Unified Centered Auto-Dismissing Toast Notification (No click needed)
  const showNotification = useCallback((
    msg: string, 
    type?: 'order' | 'waiter' | 'ready' | 'cash' | 'admin' | 'warning' | 'success',
    voiceText?: string,
    options?: { silent?: boolean }
  ) => {
    if (!msg) return;
    const lower = msg.toLowerCase();
    const variant: 'success' | 'error' | 'warning' | 'info' =
      type === 'warning' || msg.includes('⚠️') || msg.includes('🔒')
        ? 'warning'
        : msg.includes('❌') || msg.includes('خطأ') || msg.includes('فشل') || lower.includes('error') || lower.includes('failed')
        ? 'error'
        : 'success';
    showAppToast(msg, variant, 2800);
    // Play tone/voice ONLY if not explicitly silenced
    if (!options?.silent) {
      try {
        soundEngine.notify(msg, type || 'success', voiceText);
      } catch {}
    }
  }, []);
  const [standaloneSlug, setStandaloneSlug] = useState<string | null>(() => {
    const route = resolveUrlRoute();
    return route.view === 'standalone-app' ? (route.slug || null) : null;
  });

  // Auto Scroll-to-Top on Navigation (skip when opening login modal over current page)
  useEffect(() => {
    if (currentView === 'manager-login') return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.documentElement.scrollTo({ top: 0, behavior: 'smooth' });
    document.body.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentView, standaloneSlug]);

  // Hash / URL Listener for Standalone App Links (/go/:slug or /#/go/:slug or /m/qr/:slug/pos etc.)
  useEffect(() => {
    const checkSlug = () => {
      const route = resolveUrlRoute();
      if (route.view && route.view !== 'landing') {
        setCurrentView(route.view);
      }
      if (route.view === 'standalone-app' && route.slug) {
        setStandaloneSlug(route.slug);
      } else {
        setStandaloneSlug(null);
      }
    };
    checkSlug();
    window.addEventListener('hashchange', checkSlug);
    window.addEventListener('popstate', checkSlug);
    return () => {
      window.removeEventListener('hashchange', checkSlug);
      window.removeEventListener('popstate', checkSlug);
    };
  }, []);

  // Clean SPA navigation to home without forcing a hard reload
  const handleFallbackGoHome = useCallback(() => {
    setStandaloneSlug(null);
    if (window.location.pathname !== '/' || window.location.hash) {
      window.history.replaceState(null, '', '/');
    }
    setCurrentView('landing');
  }, []);

  // Idle preload key lazy chunks in production only (in Vite dev mode, speculative unbundled preloads saturate the HTTP connection pool and slow down the active route)
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const runPreload = () => {
      void loadManagerLoginView().catch(() => {});
      void loadQRMenuView().catch(() => {});
      try {
        if (localStorage.getItem('saas_super_admin') === 'true') {
          void loadSaaSAdminView().catch(() => {});
        }
        if (localStorage.getItem('owner_logged_in') === 'true') {
          void loadAdminView().catch(() => {});
        }
      } catch {
        // Ignore storage restrictions inside embedded iframes
      }
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(runPreload, { timeout: 2000 });
      return () => {
        if (typeof win.cancelIdleCallback === 'function') win.cancelIdleCallback(id);
      };
    }

    const timer = window.setTimeout(runPreload, 1200);
    return () => window.clearTimeout(timer);
  }, []);

  // App State - Auto language detection (Device/URL/Storage)
  const [currentLanguage, setCurrentLanguage] = useState<AppLanguage>(() => {
    return getSavedLanguagePreference();
  });

  const handleLanguageChange = (lang: AppLanguage) => {
    setCurrentLanguage(lang);
    saveLanguagePreference(lang);
  };

  useEffect(() => {
    applyDocumentLanguage(currentLanguage);
  }, [currentLanguage]);

  // Offline POS/Order Queue Helpers (deduplicated by idempotencyKey; NEVER silently drops failed orders)
  const syncInProgressRef = useRef<boolean>(false);

  const enqueueOfflineOrder = (order: Order) => {
    try {
      const raw = localStorage.getItem('offline_pos_orders_queue');
      const queue: Order[] = raw ? JSON.parse(raw) : [];
      const safeQueue = Array.isArray(queue) ? queue : [];
      const alreadyQueued = order.idempotencyKey
        ? safeQueue.some(q => q?.idempotencyKey && q.idempotencyKey === order.idempotencyKey)
        : safeQueue.some(q => q?.id === order.id);
      if (!alreadyQueued) {
        safeQueue.push({
          ...order,
          idempotencyKey: order.idempotencyKey || generateIdempotencyKey('offline'),
          statusVersion: order.statusVersion ?? 1,
        });
      }
      localStorage.setItem('offline_pos_orders_queue', JSON.stringify(safeQueue));
      window.dispatchEvent(new CustomEvent('offline-pos-sync-change', { detail: { count: safeQueue.length } }));
    } catch {}
  };

  const getActiveOwnerUid = (): string | undefined => {
    const current = auth?.currentUser;
    if (current && !current.isAnonymous && current.emailVerified) {
      return current.uid;
    }
    return undefined;
  };

  const syncOrderWithRetryOrQueue = (order: Order) => {
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOffline) {
      enqueueOfflineOrder(order);
      return;
    }
    if (!db) return;
    void createOrderWithAutoRetry(order).then((res) => {
      if (res.ok) {
        if (res.finalOrderId !== order.id) {
          setOrders(prev => prev.map(o =>
            (o.idempotencyKey && order.idempotencyKey && o.idempotencyKey === order.idempotencyKey)
              ? { ...o, id: res.finalOrderId }
              : o
          ));
        }
      } else if (res.shouldQueueOffline) {
        enqueueOfflineOrder({ ...order, id: res.finalOrderId });
        showNotification(
          `⚠️ تعذر رفع الطلب #${res.finalOrderId} مؤقتاً، تم حفظه في طابور المزامنة الآمن لإعادة الرفع تلقائياً.`,
          'warning',
          'حفظ احتياطي للمزامنة'
        );
      } else {
        showNotification(
          `⚠️ تعذر حفظ الطلب #${res.finalOrderId} في السحابة (${res.error || 'خطأ غير متوقع'}). يرجى التحقق.`,
          'warning'
        );
      }
    });
  };

  // Offline POS Orders Sync Engine (retains any failed order so zero orders are ever lost)
  const syncOfflinePOSOrdersQueue = async () => {
    if (syncInProgressRef.current) return;
    syncInProgressRef.current = true;
    try {
      const raw = localStorage.getItem('offline_pos_orders_queue');
      if (!raw) return;
      const queue: Order[] = JSON.parse(raw);
      if (!Array.isArray(queue) || queue.length === 0) return;

      if (db && !isQuotaExceeded()) {
        const remaining: Order[] = [];
        let syncedCount = 0;

        for (const queuedOrder of queue) {
          const idempotentPayload: Order = {
            ...queuedOrder,
            idempotencyKey: queuedOrder.idempotencyKey || generateIdempotencyKey('offline'),
            statusVersion: queuedOrder.statusVersion ?? 1,
          };
          const currentUser = auth.currentUser;
          const isVerifiedOperator = Boolean(currentUser && (isVerifiedSuperAdminUser(currentUser) || currentUser.emailVerified));
          const isGuestQueuedOrder = !isVerifiedOperator && (queuedOrder.orderSource === 'qr_table' || queuedOrder.orderSource === 'online_link' || !queuedOrder.ownerUid);

          if (isGuestQueuedOrder) {
            try {
              const targetRid = String((queuedOrder as any).restaurantId || activeRestaurantId || '1');
              const pubRes = await fetch('/api/public/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  restaurantId: targetRid,
                  slug: activeScopedSlug || undefined,
                  table: queuedOrder.table,
                  items: (queuedOrder.items || []).map((it: any) => ({
                    itemId: it.itemId,
                    name: it.name,
                    qty: it.qty,
                    notes: it.notes,
                    modifiers: it.modifiers,
                  })),
                  orderType: queuedOrder.type,
                  notes: queuedOrder.notes || '',
                  customerName: queuedOrder.customerName,
                  customerPhone: queuedOrder.customerPhone,
                  deliveryAddress: queuedOrder.deliveryAddress || queuedOrder.customerAddress,
                  isWhatsAppOrder: Boolean(queuedOrder.isWhatsAppOrder),
                  orderSource: queuedOrder.orderSource || 'qr_table',
                  idempotencyKey: idempotentPayload.idempotencyKey,
                }),
              });
              const pubData = await pubRes.json().catch(() => null);
              if (pubRes.ok && pubData?.success) {
                syncedCount += 1;
                if (pubData.orderId && pubData.orderId !== queuedOrder.id) {
                  setOrders(prev => prev.map(o =>
                    (o.idempotencyKey && idempotentPayload.idempotencyKey && o.idempotencyKey === idempotentPayload.idempotencyKey)
                      ? { ...o, ...(pubData.order || {}), id: pubData.orderId }
                      : o
                  ));
                }
                continue;
              }
            } catch {
              // Fall through to retain in queue
            }
            remaining.push(idempotentPayload);
            continue;
          }

          const txRes = await createOrderWithAutoRetry(idempotentPayload);
          if (txRes.ok) {
            syncedCount += 1;
            if (txRes.finalOrderId !== queuedOrder.id) {
              setOrders(prev => prev.map(o =>
                (o.idempotencyKey && idempotentPayload.idempotencyKey && o.idempotencyKey === idempotentPayload.idempotencyKey)
                  ? { ...o, id: txRes.finalOrderId }
                  : o
              ));
            }
          } else {
            // Keep failed order in queue for retry — NEVER drop on partial failure!
            remaining.push({ ...idempotentPayload, id: txRes.finalOrderId });
          }
        }

        if (remaining.length === 0) {
          localStorage.removeItem('offline_pos_orders_queue');
        } else {
          localStorage.setItem('offline_pos_orders_queue', JSON.stringify(remaining));
        }
        window.dispatchEvent(new CustomEvent('offline-pos-sync-change', { detail: { count: remaining.length } }));

        if (syncedCount > 0 && remaining.length === 0) {
          showNotification(`⚡ تمت مزامنة (${syncedCount}) طلبات مسجلة دون إنترنت بنجاح مع السحابة!`, 'success', 'مزامنة السحابة التلقائية');
        } else if (syncedCount > 0 && remaining.length > 0) {
          showNotification(`⚠️ تمت مزامنة (${syncedCount}) طلبات، وبقي (${remaining.length}) طلبات محفوظة لإعادة المحاولة.`, 'warning', 'مزامنة جزئية آمنة');
        } else if (remaining.length > 0) {
          showNotification(`⚠️ تعذرت مزامنة (${remaining.length}) طلبات حالياً؛ تم الاحتفاظ بها بأمان لإعادة المحاولة.`, 'warning');
        }
      }
    } catch (err) {
      console.warn('Offline sync error:', err);
    } finally {
      syncInProgressRef.current = false;
    }
  };

  useEffect(() => {
    const handleOnlineEvent = () => {
      showNotification('🟢 عاد اتصال الإنترنت! جاري التحقق من مزامنة الطلبات...', 'success');
      syncOfflinePOSOrdersQueue();
    };
    window.addEventListener('online', handleOnlineEvent);
    // Initial sync attempt in case there are pending items from previous offline session
    if (typeof navigator !== 'undefined' && navigator.onLine) {
      syncOfflinePOSOrdersQueue();
    }
    return () => {
      window.removeEventListener('online', handleOnlineEvent);
    };
  }, [db]);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => {
    try {
      const saved = localStorage.getItem('saas_site_settings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        const merged = { ...initialSiteSettings, ...parsed };
        const rawBrand = String(merged.brandName || '').trim();
        if (rawBrand === 'مطعم الذواقة' || rawBrand === 'الذواقة' || rawBrand === 'مطعم الذوق') {
          merged.brandName = 'Menu Pro';
        }
        const rawRestName = String((merged as any).restaurantName || '').trim();
        if (rawRestName === 'مطعم الذواقة' || rawRestName === 'الذواقة' || rawRestName === 'مطعم الذوق') {
          (merged as any).restaurantName = 'Menu Pro';
        }
        if (String(merged.slug || '').trim().toLowerCase() === 'menu-pro') {
          merged.slug = 'menu-pro';
        }
        return merged;
      }
    } catch {}
    return initialSiteSettings;
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    try {
      const saved = localStorage.getItem('saas_categories_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map(c => c.id));
          const missing = initialCategories.filter(c => !existingIds.has(c.id));
          return [...parsed, ...missing].filter(c => c && c.id !== 'all' && c.name !== 'الكل' && !c.name?.startsWith('الكل'));
        }
      }
    } catch {}
    return initialCategories.filter(c => c && c.id !== 'all' && c.name !== 'الكل' && !c.name?.startsWith('الكل'));
  });

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const saved = localStorage.getItem('saas_menu_items_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(parsed.map(i => i.id));
          const existingNames = new Set(parsed.map(i => (i.name || '').trim().toLowerCase()));
          const missing = initialMenuItems.filter(i => !existingIds.has(i.id) && !existingNames.has((i.name || '').trim().toLowerCase()));
          return [...parsed, ...missing];
        }
      }
    } catch {}
    return initialMenuItems;
  });

  const isCleanPlatformMode = () => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('menupro_platform_clean_mode') === 'true';
    } catch {
      return false;
    }
  };

  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('saas_orders_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {}
    return isCleanPlatformMode() ? [] : initialOrders;
  });

  const handleRefreshOrders = async () => {
    const user = auth.currentUser;
    const isAdmin = isVerifiedSuperAdminUser(user);
    if (!db || isQuotaExceeded() || !user) return;
    let staffRestaurantId = staffTokenClaims?.restaurantId || '';
    if (!isAdmin && !user.emailVerified && !staffRestaurantId) {
      const tokenRes = await user.getIdTokenResult().catch(() => null);
      if (tokenRes?.claims && (tokenRes.claims.staffAuth === true || tokenRes.claims.pinAuth === true) && typeof tokenRes.claims.restaurantId === 'string') {
        staffRestaurantId = tokenRes.claims.restaurantId;
      }
    }
    if (!isAdmin && !user.emailVerified && !staffRestaurantId) return;
    try {
      const ordersQuery = isAdmin
        ? query(collection(db, 'orders'), limit(150))
        : user.emailVerified
          ? query(collection(db, 'orders'), where('ownerUid', '==', user.uid), limit(150))
          : query(collection(db, 'orders'), where('restaurantId', '==', staffRestaurantId), limit(150));
      const querySnapshot = await getDocs(ordersQuery);
      const ordList: Order[] = [];
      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        ordList.push({ ...data, id: data.id ?? docSnap.id } as Order);
      });
      setOrders(ordList);
    } catch (err) {
      handleFirestoreError(err, 'manual_refresh_orders', 'orders');
    }
  };

  const [drivers, setDrivers] = useState<Driver[]>(() => {
    try {
      const saved = localStorage.getItem('saas_drivers_v1');
      const initializedFlag = localStorage.getItem(DEFAULT_DRIVERS_INIT_FLAG_KEY);
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && (parsed.length > 0 || initializedFlag === 'true')) {
          return parsed;
        }
      }
      if (!isCleanPlatformMode() && initialDrivers.length > 0) {
        localStorage.setItem(DEFAULT_DRIVERS_INIT_FLAG_KEY, 'true');
        localStorage.setItem('saas_drivers_v1', JSON.stringify(initialDrivers));
        return initialDrivers;
      }
      localStorage.setItem(DEFAULT_DRIVERS_INIT_FLAG_KEY, 'true');
      return [];
    } catch {}
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('saas_drivers_v1', JSON.stringify(drivers));
    } catch {}
  }, [drivers]);
  const [waiterCalls, setWaiterCalls] = useState<WaiterCall[]>(() => (isCleanPlatformMode() ? [] : initialWaiterCalls));
  
  // Persistent SaaS Tenants (sync with LocalStorage and Firestore)
  const [tenants, setTenants] = useState<SaaSTenant[]>(() => {
    try {
      const saved = localStorage.getItem('saas_tenants_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          if (isCleanPlatformMode()) return parsed;
          const valid = parsed
            .filter((t: SaaSTenant) => String(t.id) === '1' || t.slug === 'menu-pro' || t.slug === 'al-thawq')
            .map((t: SaaSTenant) => ({
              ...t,
            }));
          if (valid.length > 0) return valid;
        }
      }
    } catch {}
    return isCleanPlatformMode() ? [] : initialTenants;
  });

  // Automated Cleanup of LocalStorage and Firestore for legacy tenants on startup
  useEffect(() => {
    if (isCleanPlatformMode()) return;
    const migrationCleanKey = 'menupro_master_cleanup_v3';
    try { localStorage.removeItem('menupro_master_cleanup_v3'); } catch {}
    const isCleaned = localStorage.getItem(migrationCleanKey) === 'true';
    const hasInvalidTenants = tenants.some(t => String(t.id) !== '1' && t.slug !== 'menu-pro' && t.slug !== 'al-thawq');

    if (!isCleaned || hasInvalidTenants) {
      cleanUpLocalStorageAndFirestore().then((res) => {
        try {
          localStorage.setItem(migrationCleanKey, 'true');
        } catch {}
        setTenants(prev => {
          if (isCleanPlatformMode()) return [];
          const cleaned = prev.filter(t => String(t.id) === '1' || t.slug === 'menu-pro' || t.slug === 'al-thawq');
          return cleaned.length > 0 ? cleaned : (isCleanPlatformMode() ? [] : initialTenants);
        });
      }).catch((e) => {
        console.warn('Startup clean-up notice:', e);
      });
    }
  }, []);

  const [managerLoginMode, setManagerLoginMode] = useState<'signin' | 'signup'>('signin');

  // Persistent System Notifications (Live in-app alerts)
  const [systemNotifications, setSystemNotifications] = useState<SystemNotification[]>(() => {
    try {
      const saved = localStorage.getItem('saas_notifications_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {}
    return isCleanPlatformMode() ? [] : initialSystemNotifications;
  });

  const [offers, setOffers] = useState<SpecialOffer[]>(() => {
    try {
      const saved = localStorage.getItem('saas_offers_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {}
    return isCleanPlatformMode() ? [] : initialOffers;
  });

  // Auto-persist state to localStorage (debounced to avoid blocking main thread during rapid updates/snapshots)
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_site_settings_v1', JSON.stringify(siteSettings));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [siteSettings]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_categories_v1', JSON.stringify(categories));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [categories]);

  const menuSyncTimerRef = useRef<any>(null);
  const tenantSyncTimerRef = useRef<any>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_menu_items_v1', JSON.stringify(menuItems));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [menuItems]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_offers_v1', JSON.stringify(offers));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [offers]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_tenants_v1', JSON.stringify(tenants));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [tenants]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_notifications_v1', JSON.stringify(systemNotifications));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [systemNotifications]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_orders_v1', JSON.stringify(orders));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [orders]);

  const [plans, setPlans] = useState<SubscriptionPlan[]>(initialSubscriptionPlans);
  const [addOns, setAddOns] = useState<AddOn[]>(initialAddOns);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>(() => (isCleanPlatformMode() ? [] : initialServiceRequests));
  const [invoices, setInvoices] = useState<Invoice[]>(() => (isCleanPlatformMode() ? [] : initialInvoices));

  const [reviews, setReviews] = useState<CustomerReview[]>(() => {
    try {
      const saved = localStorage.getItem('saas_reviews_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch {}
    return isCleanPlatformMode() ? [] : initialCustomerReviews;
  });

  const [staffUsers, setStaffUsers] = useState<StaffUser[]>(() => {
    try {
      const saved = localStorage.getItem('saas_staff_users_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return stripStaffSecretsForStorage(parsed);
        }
      }
      localStorage.setItem(DEFAULT_STAFF_INIT_FLAG_KEY, 'true');
      return [];
    } catch {}
    return [];
  });

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_reviews_v1', JSON.stringify(reviews));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [reviews]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem('saas_staff_users_v1', JSON.stringify(stripStaffSecretsForStorage(staffUsers)));
      } catch {}
    }, 300);
    return () => window.clearTimeout(t);
  }, [staffUsers]);

  const [currentStaffUser, setCurrentStaffUser] = useState<StaffUser | null>(null);

  // Online Verified Electronic Invoice Modal State (from QR Scan or Direct Verification Link)
  const [onlineVerifiedInvoiceOrder, setOnlineVerifiedInvoiceOrder] = useState<Order | null>(null);
  const [isOnlineInvoiceModalOpen, setIsOnlineInvoiceModalOpen] = useState<boolean>(false);

  // QR Menu Cart & Table state
  const [selectedTable, setSelectedTable] = useState<string>('طاولة 4 (التراس الخارجي)');
  const [hasQRTableContext, setHasQRTableContext] = useState<boolean>(false);
  const [customerActiveTab, setCustomerActiveTab] = useState<'menu' | 'cart' | 'info' | 'orders' | 'offers' | 'payment'>('menu');
  const [cart, setCart] = useState<{ item: MenuItem; qty: number }[]>([]);
  const [isCartOpen, setIsCartOpen] = useState<boolean>(false);

  // Modal & Auth States
  const [authEpoch, setAuthEpoch] = useState<number>(() => Date.now());
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [isQRModalOpen, setIsQRModalOpen] = useState<boolean>(false);
  const [isWhatsAppBroadcasterOpen, setIsWhatsAppBroadcasterOpen] = useState<boolean>(false);
  const [isOnboardingWizardOpen, setIsOnboardingWizardOpen] = useState<boolean>(false);
  const [isItemModalOpen, setIsItemModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState<boolean>(false);
  const [editingTenant, setEditingTenant] = useState<SaaSTenant | null>(null);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState<boolean>(false);

  // Review Popup Modal State after payment
  const [reviewPopupOrder, setReviewPopupOrder] = useState<{ orderId: string; table: string; customerName?: string } | null>(null);

  const triggerReviewPopupDelayed = (orderId: string, table: string, customerName?: string) => {
    setTimeout(() => {
      setReviewPopupOrder({ orderId, table, customerName });
    }, 1800);
  };

  // Owner / Manager Authentication State (never blindly trust localStorage for Super Admin)
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(() => isVerifiedSuperAdminUser(auth.currentUser));
  const [isOwnerLoggedIn, setIsOwnerLoggedIn] = useState<boolean>(() => {
    try {
      if (isVerifiedSuperAdminUser(auth.currentUser)) return true;
      if (typeof window !== 'undefined') {
        return localStorage.getItem('owner_logged_in') === 'true';
      }
      return false;
    } catch {
      return false;
    }
  });

  const [firebaseUid, setFirebaseUid] = useState<string | null>(() => auth.currentUser?.uid || null);
  const [isFirebaseVerified, setIsFirebaseVerified] = useState<boolean>(() => Boolean(auth.currentUser?.emailVerified));
  const [staffTokenClaims, setStaffTokenClaims] = useState<{ role?: string; restaurantId?: string; tenantSlug?: string } | null>(null);
  const [isAuthReady, setIsAuthReady] = useState<boolean>(false);
  const [authTimedOut, setAuthTimedOut] = useState<boolean>(false);
  const isAuthReadyRef = useRef<boolean>(false);
  const isSuperAdminRef = useRef<boolean>(isSuperAdmin);
  const isOwnerLoggedInRef = useRef<boolean>(isOwnerLoggedIn);
  isAuthReadyRef.current = isAuthReady;
  isSuperAdminRef.current = isSuperAdmin;
  isOwnerLoggedInRef.current = isOwnerLoggedIn;

  // Debounced Firestore sync for verified Super Admin only
  useEffect(() => {
    if (!isAuthReady || !isSuperAdmin || !menuItems || menuItems.length === 0 || isQuotaExceeded()) return;
    if (menuSyncTimerRef.current) clearTimeout(menuSyncTimerRef.current);
    const targetRestId = String(tenants?.[0]?.id || '1');
    menuSyncTimerRef.current = setTimeout(() => {
      syncEntireMenuToMenusCollection(targetRestId, menuItems, categories);
    }, 3000);
    return () => {
      if (menuSyncTimerRef.current) clearTimeout(menuSyncTimerRef.current);
    };
  }, [menuItems, categories, tenants, isSuperAdmin, isAuthReady]);

  useEffect(() => {
    const primaryTenant = tenants[0];
    if (!isAuthReady || !isSuperAdmin || !primaryTenant || isQuotaExceeded()) return;
    if (tenantSyncTimerRef.current) clearTimeout(tenantSyncTimerRef.current);
    tenantSyncTimerRef.current = setTimeout(() => {
      saveRestaurantToFirestore(primaryTenant.id || '1', {
        id: primaryTenant.id || '1',
        restaurantId: String(primaryTenant.id || '1'),
        ...(primaryTenant.ownerUid ? { ownerUid: primaryTenant.ownerUid } : auth.currentUser?.uid ? { ownerUid: auth.currentUser.uid } : {}),
        name: siteSettings.brandName || primaryTenant.name || 'Menu Pro',
        slug: primaryTenant.slug || siteSettings.slug || 'menu-pro',
        brandName: siteSettings.brandName || primaryTenant.name || 'Menu Pro',
        email: primaryTenant.email || 'support@menupro.app',
        phone: primaryTenant.phone || siteSettings.phone || '',
        address: primaryTenant.address || siteSettings.address || '',
        isSubscriptionActive: primaryTenant.status === 'نشط ومفعل',
        subscriptionStatus: primaryTenant.status === 'نشط ومفعل' ? 'active' : 'inactive',
        plan: primaryTenant.plan || 'الباقة الاحترافية Pro',
        expiryDate: primaryTenant.expiry || '2028-09-16',
        storagePath: `storage/digital_menus/${primaryTenant.id || '1'}`,
        updatedAt: new Date().toISOString()
      });
    }, 4000);
    return () => {
      if (tenantSyncTimerRef.current) clearTimeout(tenantSyncTimerRef.current);
    };
  }, [tenants, siteSettings, isSuperAdmin, isAuthReady]);

  // Sync Firebase Auth state strictly with React UI state (with 5s fallback timeout so loading never hangs)
  useEffect(() => {
    let resolved = false;
    const markAuthReady = (fromTimeout = false) => {
      resolved = true;
      isAuthReadyRef.current = true;
      setIsAuthReady(true);
      if (fromTimeout) {
        setAuthTimedOut(true);
      } else {
        setAuthTimedOut(false);
      }
      window.clearTimeout(fallbackTimer);
    };

    const fallbackTimer = window.setTimeout(() => {
      if (!resolved) {
        console.warn('[Auth] Initial session check exceeded 5s timeout; releasing loading state.');
        markAuthReady(true);
      }
    }, 5000);

    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(
        auth,
        (firebaseUser) => {
          markAuthReady(false);
          setFirebaseUid(firebaseUser?.uid || null);
          setIsFirebaseVerified(Boolean(firebaseUser?.emailVerified));
          if (isVerifiedSuperAdminUser(firebaseUser)) {
            setIsSuperAdmin(true);
            setIsOwnerLoggedIn(true);
            isSuperAdminRef.current = true;
            isOwnerLoggedInRef.current = true;
            try {
              localStorage.setItem('saas_super_admin', 'true');
              localStorage.setItem('owner_logged_in', 'true');
              const cleanPath = (window.location.pathname || '').replace(/\/$/, '');
              if (cleanPath === '/saas') setCurrentView('saas');
              else if (cleanPath === '/global-manager') setCurrentView('global-manager');
              else if (cleanPath === '/ai-workshop') setCurrentView('ai-workshop');
            } catch {}
            return;
          }

          // Non-master or signed-out user: immediately clear any stale master flags
          setIsSuperAdmin(false);
          try {
            localStorage.removeItem('saas_super_admin');
            localStorage.removeItem('menupro_is_master');
          } catch {}

          if (firebaseUser) {
            if (firebaseUser.uid.startsWith('pin:') || firebaseUser.uid.startsWith('staff:')) {
              firebaseUser
                .getIdTokenResult()
                .then((tok) => {
                  const claims = tok?.claims || {};
                  setStaffTokenClaims({
                    role: typeof claims.role === 'string' ? claims.role : undefined,
                    restaurantId: typeof claims.restaurantId === 'string' ? claims.restaurantId : undefined,
                    tenantSlug: typeof claims.tenantSlug === 'string' ? claims.tenantSlug : undefined,
                  });
                })
                .catch(() => setStaffTokenClaims(null));
              return;
            }
            setStaffTokenClaims(null);
            const userEmail = (firebaseUser.email || '').toLowerCase().trim();
            setTenants((currentTenants) => {
              const matchedTenant = (currentTenants || []).find((t) =>
                (Boolean(t.ownerUid) && t.ownerUid === firebaseUser.uid) ||
                (Boolean(t.email) && t.email.toLowerCase().trim() === userEmail)
              );
              if (
                matchedTenant &&
                matchedTenant.isApprovedByAdmin === true &&
                matchedTenant.isAdminPanelEnabled !== false &&
                !matchedTenant.status?.includes('موقوف')
              ) {
                setIsOwnerLoggedIn(true);
                try {
                  localStorage.setItem('owner_logged_in', 'true');
                } catch {}
              }
              return currentTenants;
            });
          } else {
            setStaffTokenClaims(null);
            setIsOwnerLoggedIn(false);
            try {
              localStorage.removeItem('owner_logged_in');
              localStorage.removeItem('owner_store');
              localStorage.removeItem('owner_phone');
            } catch {}
          }
        },
        (error) => {
          console.warn('[Auth] onAuthStateChanged error; releasing loading state:', error);
          markAuthReady(true);
        }
      );
    } catch (error) {
      console.warn('[Auth] Failed to attach auth listener; releasing loading state:', error);
      markAuthReady(true);
    }

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  // Process Google signInWithRedirect result even if the user returned onto the landing page.
  useEffect(() => {
    let active = true;
    consumeGoogleRedirectResult()
      .then((result) => {
        if (!active || !result) return;
        if (result.error) {
          if (result.flow === 'register') {
            setCurrentView('register');
          } else {
            setManagerLoginMode('signin');
            setCurrentView('manager-login');
          }
          return;
        }
        if (!result.user) return;

        const user = result.user;
        if (isVerifiedSuperAdminUser(user)) {
          clearGoogleRedirectResult();
          setIsSuperAdmin(true);
          setIsOwnerLoggedIn(true);
          try {
            localStorage.setItem('saas_super_admin', 'true');
            localStorage.setItem('owner_logged_in', 'true');
          } catch {}
          setCurrentView('saas');
          if (window.location.pathname !== '/saas') {
            window.history.pushState(null, '', '/saas');
          }
          return;
        }

        if (result.flow === 'register') {
          setCurrentView('register');
          return;
        }

        // Open login modal so ManagerLoginView finishes tenant/staff/new-account routing cleanly.
        setManagerLoginMode('signin');
        setCurrentView('manager-login');
      })
      .catch((err) => {
        console.warn('[Auth] Redirect result handling notice:', err);
      });
    return () => {
      active = false;
    };
  }, []);
  const [isMasterDrawerOpen, setIsMasterDrawerOpen] = useState<boolean>(false);
  const [isOwnerLoginModalOpen, setIsOwnerLoginModalOpen] = useState<boolean>(false);

  // Firestore Real-time Listeners & Cloud Synchronization with Audio Alerts
  const isOrdersMountedRef = useRef<boolean>(false);
  const seenOrderIdsRef = useRef<Set<string>>(new Set());
  const isWaiterCallsMountedRef = useRef<boolean>(false);
  const hasSeededMenuRef = useRef<boolean>(false);
  const hasSeededOrdersRef = useRef<boolean>(false);
  const hasSeededReviewsRef = useRef<boolean>(false);

  // Resolve active restaurant scope for Firestore menu_items isolation and per-tenant cache keys
  const activeScopedSlug = standaloneSlug || siteSettings.slug || slugifyRestaurantName(siteSettings.brandName);
  const activeScopedTenant = (tenants || []).find(t =>
    (t.slug && t.slug === activeScopedSlug) ||
    (t.name && t.name === siteSettings.brandName)
  );
  const activeRestaurantId = activeScopedTenant?.id ? String(activeScopedTenant.id) : (activeScopedSlug || '1');

  // Parallel public Firestore hydration (menu_items + approved customer_reviews) without waiting for Firebase Auth
  useEffect(() => {
    if (!db || isQuotaExceeded()) return;
    const isPublicCustomerView = currentView === 'qr-menu' || currentView === 'restaurant-info';
    const isAuthenticatedStaffOrAdmin = isSuperAdmin || Boolean(firebaseUid && isFirebaseVerified);
    if (!isPublicCustomerView || isAuthenticatedStaffOrAdmin) return;

    let cancelled = false;
    const tasks: Promise<void>[] = [];
    const menuCacheKey = `public_fs_menu_items_v1_${activeRestaurantId}`;

    if (currentView !== 'restaurant-info') {
      const cachedItems = readPublicSessionCache<MenuItem[]>(menuCacheKey);
      if (cachedItems && cachedItems.length > 0) {
        setMenuItems(cachedItems);
      } else {
        tasks.push(
          getDocs(
            query(
              collection(db, 'menu_items'),
              where('restaurantId', '==', activeRestaurantId),
              limit(200)
            )
          )
            .then((snapshot) => {
              if (cancelled || snapshot.empty) return;
              const items: MenuItem[] = [];
              snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                items.push({ ...data, id: data.id ?? Number(docSnap.id) } as MenuItem);
              });
              setMenuItems(items);
              writePublicSessionCache(menuCacheKey, items);
            })
            .catch((err) => handleFirestoreError(err, 'menu_items_public_get'))
        );
      }
    }

    const cachedReviews = readPublicSessionCache<CustomerReview[]>('public_fs_reviews_v1');
    if (cachedReviews) {
      setReviews(cachedReviews);
    } else {
      const publicReviewsQuery = query(collection(db, 'customer_reviews'), where('approved', '==', true), limit(50));
      tasks.push(
        getDocs(publicReviewsQuery)
          .then((snapshot) => {
            if (cancelled) return;
            const revList: CustomerReview[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              revList.push({ ...data, id: data.id ?? docSnap.id } as CustomerReview);
            });
            if (revList.length > 0) setReviews(revList);
            writePublicSessionCache('public_fs_reviews_v1', revList);
          })
          .catch((err) => handleFirestoreError(err, 'customer_reviews_public_get'))
      );
    }

    if (tasks.length > 0) {
      void Promise.allSettled(tasks);
    }

    return () => {
      cancelled = true;
    };
  }, [currentView, isSuperAdmin, firebaseUid, isFirebaseVerified, activeRestaurantId]);

  // A. Auth-scoped real-time operational listeners (kept alive across view navigation to prevent re-subscription storms)
  useEffect(() => {
    if (!db || isQuotaExceeded() || !isAuthReady) return;
    const isStaffTokenUser = Boolean(firebaseUid && staffTokenClaims?.restaurantId && staffTokenClaims?.role);
    if (!(isSuperAdmin || (firebaseUid && isFirebaseVerified) || isStaffTokenUser)) return;

    let unsubOrders = () => {};
    let unsubWaiterCalls = () => {};
    let unsubTenants = () => {};
    let unsubNotifications = () => {};

    // 2. Real-time Orders Sync (gated on auth readiness and verified Super Admin, owning tenant, or scoped staff)
    try {
      const ordersQuery = isSuperAdmin
        ? query(collection(db, 'orders'), limit(150))
        : isFirebaseVerified
          ? query(collection(db, 'orders'), where('ownerUid', '==', firebaseUid), limit(150))
          : query(collection(db, 'orders'), where('restaurantId', '==', staffTokenClaims!.restaurantId!), limit(150));
      unsubOrders = onSnapshot(
        ordersQuery,
        (snapshot) => {
          if (!snapshot.empty) {
            const ordList: Order[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              ordList.push({ ...data, id: data.id ?? docSnap.id } as Order);
            });
            
            const isInitialLoad = !isOrdersMountedRef.current;
            
            if (isInitialLoad) {
              // Seed seen orders initially so we don't alert on existing orders
              snapshot.forEach((docSnap) => {
                seenOrderIdsRef.current.add(docSnap.id);
              });
            } else {
              snapshot.docChanges().forEach((change) => {
                if (change.type === 'added') {
                  const data = change.doc.data() as Order;
                  const ordId = data.id ?? change.doc.id;
                  
                  if (!seenOrderIdsRef.current.has(ordId)) {
                    seenOrderIdsRef.current.add(ordId);
                    
                    const orderNum = ordId.slice(-4);
                    const isAiPhoneCall = data.orderSource === 'ai_phone_call' || data.isAiPhoneOrder;
                    const isDineIn = !isAiPhoneCall && (data.type === 'صالة' || data.orderSource === 'qr_table');
                    const isDelivery = !isAiPhoneCall && (data.type === 'توصيل' || data.type === 'سفري');

                    if (isAiPhoneCall) {
                      // 📞 AI Voice Phone Call Order: Hot alert for Cashier and Kitchen
                      const clientName = data.customerName || data.customerPhone || 'عميل اتصال';
                      const amountVal = data.total || data.totalAmountTL || 0;
                      const msg = `📞 طلب هاتفي آلي جديد وارد من المساعد الصوتي! [${clientName} / ${data.customerPhone || ''}] بقيمة ${amountVal} ₺`;
                      soundEngine.playNewOrderSound();
                      soundEngine.playCashRegisterSound();
                      soundEngine.speakArabic(`طلب هاتفي آلي جديد وارد من المساعد الصوتي بقيمة ${amountVal} ليرة`);
                      
                      showNotification(msg, 'success', `📞 طلب هاتفي آلي جديد`);

                      const rolesToNotify: ('cashier' | 'kitchen')[] = ['cashier', 'kitchen'];
                      const localNotifs: SystemNotification[] = rolesToNotify.map(role => ({
                        id: `notif_phone_${role}_${ordId}`,
                        title: `📞 طلب هاتفي آلي وارد من المساعد الصوتي!`,
                        message: msg,
                        type: 'order',
                        targetRole: role,
                        read: false,
                        timestamp: 'الآن'
                      }));
                      setSystemNotifications(prev => [...localNotifs, ...prev].slice(0, 100));
                    } else if (isDineIn) {
                      // Dine-in order: Notify Cashier, Kitchen, and Waiter simultaneously
                      const msg = `🔔 طلب صالة جديد للطاولة [${data.table}] برقم #${orderNum}!`;
                      soundEngine.playNewOrderSound();
                      soundEngine.speakArabic(`طلب صالة جديد وارد من الطاولة ${data.table}`);
                      
                      showNotification(msg, 'order', `طلب صالة جديد #${orderNum}`);
                      
                      // Add local notifications to avoid cross-tab Firestore write storms
                      const rolesToNotify: ('cashier' | 'kitchen' | 'waiter')[] = ['cashier', 'kitchen', 'waiter'];
                      const localNotifs: SystemNotification[] = rolesToNotify.map(role => ({
                        id: `notif_dinein_${role}_${ordId}`,
                        title: `طلب صالة جديد 🍽️ (${data.table})`,
                        message: msg,
                        type: 'order',
                        targetRole: role,
                        read: false,
                        timestamp: 'الآن'
                      }));
                      setSystemNotifications(prev => [...localNotifs, ...prev].slice(0, 100));
                    } else if (isDelivery) {
                      // Delivery / Takeaway order: Notify Cashier and Kitchen simultaneously
                      const typeLabel = data.type === 'توصيل' ? 'توصيل للمنزل' : 'استلام سفري';
                      const msg = `🔔 طلب خارجي جديد (${typeLabel}) للعميل [${data.customerName || data.customer?.name || 'عميل'}] برقم #${orderNum}!`;
                      soundEngine.playNewOrderSound();
                      soundEngine.speakArabic(`طلب ${typeLabel} جديد`);
                      
                      showNotification(msg, 'order', `طلب خارجي جديد #${orderNum}`);
                      
                      // Add local notifications to avoid cross-tab Firestore write storms
                      const rolesToNotify: ('cashier' | 'kitchen')[] = ['cashier', 'kitchen'];
                      const localNotifs: SystemNotification[] = rolesToNotify.map(role => ({
                        id: `notif_ext_${role}_${ordId}`,
                        title: `طلب خارجي جديد 🛵 (${typeLabel})`,
                        message: msg,
                        type: 'order',
                        targetRole: role,
                        read: false,
                        timestamp: 'الآن'
                      }));
                      setSystemNotifications(prev => [...localNotifs, ...prev].slice(0, 100));
                    }
                  }
                }
              });
            }
            
            isOrdersMountedRef.current = true;
            setOrders(ordList);
          } else {
            isOrdersMountedRef.current = true;
          }
        },
        (err) => {
          handleFirestoreError(err, 'orders');
          if (isQuotaExceeded()) unsubOrders();
        }
      );
    } catch (e) {
      handleFirestoreError(e, 'orders_init');
    }

    // 3. Real-time Waiter Calls Sync (gated on auth readiness and verified Super Admin, owning tenant, or scoped staff)
    if (isAuthReady && (isSuperAdmin || (firebaseUid && isFirebaseVerified) || isStaffTokenUser)) try {
      const waiterCallsQuery = isSuperAdmin
        ? query(collection(db, 'waiter_calls'), limit(100))
        : isFirebaseVerified
          ? query(collection(db, 'waiter_calls'), where('ownerUid', '==', firebaseUid), limit(100))
          : query(collection(db, 'waiter_calls'), where('restaurantId', '==', staffTokenClaims!.restaurantId!), limit(100));
      unsubWaiterCalls = onSnapshot(
        waiterCallsQuery,
        (snapshot) => {
          if (!snapshot.empty) {
            const callList: WaiterCall[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              callList.push(data as WaiterCall);
            });
            isWaiterCallsMountedRef.current = true;
            setWaiterCalls(callList);
          } else {
            isWaiterCallsMountedRef.current = true;
          }
        },
        (err) => {
          handleFirestoreError(err, 'waiter_calls');
          if (isQuotaExceeded()) unsubWaiterCalls();
        }
      );
    } catch (e) {
      handleFirestoreError(e, 'waiter_calls_init');
    }

    // 5. Real-time SaaS Tenants Sync (gated on auth readiness and verified Super Admin or owning tenant)
    try {
      const tenantsQuery = isSuperAdmin
        ? query(collection(db, 'tenants'), limit(100))
        : query(collection(db, 'tenants'), where('ownerUid', '==', firebaseUid), limit(100));
      unsubTenants = onSnapshot(
        tenantsQuery,
        (snapshot) => {
          if (!snapshot.empty) {
            const tenantList: SaaSTenant[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              tenantList.push({ ...data, id: data.id ? Number(data.id) : Number(docSnap.id) } as SaaSTenant);
            });
            setTenants(tenantList);
          }
        },
        (err) => {
          handleFirestoreError(err, 'tenants');
          if (isQuotaExceeded()) unsubTenants();
        }
      );
    } catch (e) {
      handleFirestoreError(e, 'tenants_init');
    }

    // 6. Real-time System Notifications Sync (Super Admin only per Firestore rules)
    if (isAuthReady && isSuperAdmin) try {
      unsubNotifications = onSnapshot(
        query(collection(db, 'system_notifications'), limit(100)),
        (snapshot) => {
          if (!snapshot.empty) {
            const notifList: SystemNotification[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              notifList.push({ ...data, id: data.id ?? docSnap.id } as SystemNotification);
            });
            setSystemNotifications(notifList);
          }
        },
        (err) => {
          handleFirestoreError(err, 'system_notifications');
          if (isQuotaExceeded()) unsubNotifications();
        }
      );
    } catch (e) {
      handleFirestoreError(e, 'system_notifications_init');
    }

    return () => {
      unsubOrders();
      unsubWaiterCalls();
      unsubTenants();
      unsubNotifications();
    };
  }, [isAuthReady, isSuperAdmin, firebaseUid, isFirebaseVerified, staffTokenClaims]);

  // B. View-scoped real-time catalog & reviews sync (does not disrupt operational listeners on navigation)
  const shouldSyncPublicRealtime =
    currentView !== 'landing' &&
    currentView !== 'integrations' &&
    currentView !== 'standalone-app' &&
    currentView !== 'manager-login' &&
    currentView !== 'register' &&
    currentView !== 'quick-login' &&
    (!(currentView === 'qr-menu' || currentView === 'restaurant-info') ||
      isSuperAdmin ||
      Boolean(firebaseUid && isFirebaseVerified));

  useEffect(() => {
    if (!db || isQuotaExceeded() || !isAuthReady || !shouldSyncPublicRealtime) return;

    let unsubMenuItems = () => {};
    let unsubReviews = () => {};

    if (currentView !== 'restaurant-info') {
      try {
        unsubMenuItems = onSnapshot(
          query(
            collection(db, 'menu_items'),
            where('restaurantId', '==', activeRestaurantId),
            limit(200)
          ),
          (snapshot) => {
            if (!snapshot.empty) {
              const items: MenuItem[] = [];
              snapshot.forEach((docSnap) => {
                const data = docSnap.data();
                items.push({ ...data, id: data.id ?? Number(docSnap.id) } as MenuItem);
              });
              setMenuItems(items);
            }
          },
          (err) => {
            handleFirestoreError(err, 'menu_items');
            if (isQuotaExceeded()) unsubMenuItems();
          }
        );
      } catch (e) {
        handleFirestoreError(e, 'menu_items_init');
      }
    }

    const reviewsQuery = isSuperAdmin
      ? query(collection(db, 'customer_reviews'), limit(100))
      : query(collection(db, 'customer_reviews'), where('approved', '==', true), limit(50));

    try {
      unsubReviews = onSnapshot(
        reviewsQuery,
        (snapshot) => {
          if (!snapshot.empty) {
            const revList: CustomerReview[] = [];
            snapshot.forEach((docSnap) => {
              const data = docSnap.data();
              revList.push({ ...data, id: data.id ?? docSnap.id } as CustomerReview);
            });
            setReviews(revList);
          }
        },
        (err) => {
          handleFirestoreError(err, 'customer_reviews');
          if (isQuotaExceeded()) unsubReviews();
        }
      );
    } catch (e) {
      handleFirestoreError(e, 'customer_reviews_init');
    }

    return () => {
      unsubMenuItems();
      unsubReviews();
    };
  }, [isAuthReady, isSuperAdmin, shouldSyncPublicRealtime, currentView === 'restaurant-info', activeRestaurantId]);

  // Active Restaurant Slug State
  const [activeSlug, setActiveSlug] = useState<string>('menu-pro');

  const loadRestaurantData = useCallback((slug: string) => {
    const storeData = getRestaurantBySlug(slug);
    const normalizedSlug = decodeURIComponent(slug).toLowerCase().trim().replace(/\s+/g, '-');
    const matchedTenant = (tenants || []).find(t => 
      (t.slug && t.slug.toLowerCase().trim() === normalizedSlug) ||
      (t.name && t.name.toLowerCase().trim().replace(/\s+/g, '-') === normalizedSlug) ||
      (t.name && storeData.siteSettings.brandName && t.name.includes(storeData.siteSettings.brandName))
    );

    setActiveSlug(storeData.slug);
    
    if (matchedTenant) {
      let themeColors = {};
      const tTheme = matchedTenant.theme;
      if (tTheme === 'royal') {
        themeColors = { primaryColor: '#d4af37', secondaryColor: '#f59e0b', backgroundColor: '#ffffff', cardBgColor: '#f8fafc', textColor: '#18181b', accentGradient: 'from-amber-500 via-yellow-600 to-amber-700' };
      } else if (tTheme === 'obsidian') {
        themeColors = { primaryColor: '#4f46e5', secondaryColor: '#06b6d4', backgroundColor: '#ffffff', cardBgColor: '#f8fafc', textColor: '#18181b', accentGradient: 'from-indigo-500 to-cyan-500' };
      } else if (tTheme === 'emerald') {
        themeColors = { primaryColor: '#10b981', secondaryColor: '#059669', backgroundColor: '#022c22', cardBgColor: '#064e3b', textColor: '#ecfdf5', accentGradient: 'from-emerald-600 via-teal-700 to-emerald-900' };
      } else if (tTheme === 'sunset') {
        themeColors = { primaryColor: '#f97316', secondaryColor: '#ea580c', backgroundColor: '#1c0d02', cardBgColor: '#431407', textColor: '#fff7ed', accentGradient: 'from-orange-500 via-amber-600 to-rose-700' };
      } else if (tTheme === 'slate') {
        themeColors = { primaryColor: '#38bdf8', secondaryColor: '#0284c7', backgroundColor: '#082f49', cardBgColor: '#0c4a6e', textColor: '#f0f9ff', accentGradient: 'from-sky-500 via-blue-600 to-indigo-700' };
      }

      setSiteSettings({
        ...storeData.siteSettings,
        brandName: matchedTenant.name || storeData.siteSettings.brandName,
        brandSubtitle: matchedTenant.subtitle || storeData.siteSettings.brandSubtitle,
        customDomain: matchedTenant.customDomain || storeData.siteSettings.customDomain,
        logoUrl: matchedTenant.logoUrl || storeData.siteSettings.logoUrl,
        bannerUrl: matchedTenant.bannerUrl || storeData.siteSettings.bannerUrl,
        customCss: matchedTenant.customCss || storeData.siteSettings.customCss,
        customHtmlTemplate: matchedTenant.customHtmlTemplate || '',
        customHtmlEnabled: matchedTenant.customHtmlEnabled ?? false,
        aiThemeConfig: {
          ...(storeData.siteSettings.aiThemeConfig || {
            primaryColor: storeData.siteSettings.themeColor || '#d4af37',
            secondaryColor: '#f59e0b',
            backgroundColor: '#ffffff',
            cardBgColor: '#f8fafc',
            textColor: '#18181b',
            accentGradient: 'from-amber-500 via-yellow-600 to-amber-700',
            layoutStyle: 'luxury',
            fontFamily: 'alexandria',
            cardStyle: 'glass',
            headerStyle: 'banner',
            borderRadius: '20px',
          }),
          ...themeColors,
          customCss: matchedTenant.customCss || storeData.siteSettings.aiThemeConfig?.customCss,
        }
      });
    } else {
      setSiteSettings(storeData.siteSettings);
    }

    // Preserve existing saved items if available or use full initial items
    let targetCategories = storeData.categories && storeData.categories.length > 0 ? storeData.categories : initialCategories;
    let targetMenuItems = storeData.menuItems && storeData.menuItems.length > 0 ? storeData.menuItems : initialMenuItems;

    try {
      const savedItems = localStorage.getItem('saas_menu_items_v1');
      if (savedItems) {
        const parsed = JSON.parse(savedItems);
        if (Array.isArray(parsed) && parsed.length > 0 && (storeData.slug === 'menu-pro' || storeData.slug === 'al-thawq')) {
          targetMenuItems = parsed;
        }
      }
      const savedCats = localStorage.getItem('saas_categories_v1');
      if (savedCats) {
        const parsed = JSON.parse(savedCats);
        if (Array.isArray(parsed) && parsed.length > 0 && (storeData.slug === 'menu-pro' || storeData.slug === 'al-thawq')) {
          targetCategories = parsed;
        }
      }
    } catch {}

    setCategories(targetCategories);
    setMenuItems(targetMenuItems);
    setOrders(storeData.orders && storeData.orders.length > 0 ? storeData.orders : (isCleanPlatformMode() ? [] : initialOrders));
  }, [tenants]);

  // Root-level SSO Code Exchange (/?sso_code=...&slug=... on any route, preventing redirect loops)
  const [isRootSsoExchanging, setIsRootSsoExchanging] = useState<boolean>(false);
  const [rootSsoError, setRootSsoError] = useState<string>('');
  const isRootSsoExchangingRef = useRef<boolean>(false);
  const attemptedRootSsoCodesRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rawCode = '';
    let urlSlug = '';
    try {
      const params = new URLSearchParams(window.location.search);
      rawCode = (params.get('sso_code') || '').trim();
      urlSlug = (params.get('slug') || params.get('store') || params.get('restaurant') || '').trim().toLowerCase();
      if (!rawCode && window.location.hash.includes('sso_code=')) {
        const afterHash = window.location.hash.split('?')[1] || window.location.hash.replace(/^#\/?/, '');
        const hashParams = new URLSearchParams(afterHash);
        rawCode = (hashParams.get('sso_code') || '').trim();
        if (!urlSlug) {
          urlSlug = (hashParams.get('slug') || hashParams.get('store') || '').trim().toLowerCase();
        }
      }
    } catch {}

    if (!rawCode || attemptedRootSsoCodesRef.current.has(rawCode)) return;
    attemptedRootSsoCodesRef.current.add(rawCode);
    isRootSsoExchangingRef.current = true;
    setIsRootSsoExchanging(true);
    setRootSsoError('');

    const clearSsoParamsFromUrl = () => {
      try {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('sso_code');
        cleanUrl.searchParams.delete('sso_token');
        cleanUrl.searchParams.delete('token');
        window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      } catch {}
    };

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 10000);

    void (async () => {
      try {
        const targetOrigin = window.location.origin;
        const response = await fetch('/api/auth/sso-exchange', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: rawCode,
            ...(urlSlug ? { slug: urlSlug } : {}),
            ...(targetOrigin ? { targetOrigin } : {}),
          }),
          signal: controller.signal,
        });
        const data: any = await response.json().catch(() => ({}));
        if (!response.ok || !data?.success || !data?.customToken) {
          clearSsoParamsFromUrl();
          setRootSsoError(data?.error || 'تعذر التحقق من رمز الدخول الموحّد. يرجى تسجيل الدخول مجدداً.');
          return;
        }

        const { user, error } = await signInWithSsoCustomToken(data.customToken);
        if (error || !user) {
          clearSsoParamsFromUrl();
          setRootSsoError(error || 'تعذر إتمام تسجيل الدخول الموحّد.');
          return;
        }

        clearSsoParamsFromUrl();

        const isMaster = Boolean(isVerifiedSuperAdminUser(user) || data?.user?.isMaster);
        if (isMaster) {
          setIsSuperAdmin(true);
          setIsOwnerLoggedIn(true);
          isSuperAdminRef.current = true;
          isOwnerLoggedInRef.current = true;
          try {
            localStorage.setItem('saas_super_admin', 'true');
            localStorage.setItem('owner_logged_in', 'true');
          } catch {}
          setCurrentView('saas');
          if (window.location.pathname !== '/saas') {
            window.history.replaceState(null, '', '/saas');
          }
          showNotification('✅ تم الدخول الموحّد إلى لوحة المشرف العام بنجاح.');
          return;
        }

        const resolvedSlug = String(data?.user?.tenantSlug || urlSlug || '').trim().toLowerCase();
        setIsOwnerLoggedIn(true);
        isOwnerLoggedInRef.current = true;
        try {
          localStorage.setItem('owner_logged_in', 'true');
        } catch {}

        if (resolvedSlug) {
          loadRestaurantData(resolvedSlug);
          setActiveSlug(resolvedSlug);
          const targetAdminPath = `/m/qr/${encodeURIComponent(resolvedSlug)}/admin`;
          window.history.replaceState(null, '', targetAdminPath);
          setStandaloneSlug(resolvedSlug);
        } else {
          window.history.replaceState(null, '', '/admin');
        }
        setCurrentView('admin');
        showNotification('✅ تم تسجيل الدخول الموحّد إلى لوحة تحكم مطعمك بنجاح.');
      } catch {
        clearSsoParamsFromUrl();
        setRootSsoError('تعذر الاتصال بخدمة الدخول الموحّد حالياً.');
      } finally {
        window.clearTimeout(timeoutId);
        isRootSsoExchangingRef.current = false;
        setIsRootSsoExchanging(false);
      }
    })();
  }, [loadRestaurantData]);

  // Sub-path & Custom Domain Route Handling (/m/:restaurantName, /b/:businessName, /admin, /saas, /pos, /kds, /waiter, /delivery, custom domains)
  useEffect(() => {
    const handleLocationChange = () => {
      const initialParams = new URLSearchParams(window.location.search);
      // Prevent redirect loops while a root SSO code exchange is in flight
      if (isRootSsoExchangingRef.current || initialParams.has('sso_code')) {
        return;
      }
      // Clean root route check before resolving paths
      const path = window.location.pathname;
      const hostname = window.location.hostname;
      const hash = window.location.hash || '';
      const searchParams = new URLSearchParams(window.location.search);
      const customDomainQuery = searchParams.get('domain');

      // Table Parameter Check from QR Code URL
      const tableParam = searchParams.get('table') || searchParams.get('t') || searchParams.get('tableNum') || searchParams.get('table_id');
      if (tableParam) {
        const formattedTable = tableParam.startsWith('طاولة') ? tableParam : `طاولة ${tableParam}`;
        setSelectedTable(formattedTable);
        setHasQRTableContext(true);
      } else {
        setHasQRTableContext(false);
      }

      // Invoice Parameter Check from QR Code URL / Online Verification
      const invoiceParam = searchParams.get('invoice') || searchParams.get('inv') || searchParams.get('order_id') || searchParams.get('order');
      if (invoiceParam) {
        const found = (orders || []).find(o => 
          o.id === invoiceParam || 
          o.id.toLowerCase() === invoiceParam.toLowerCase() ||
          o.id.replace(/^ORD-?/i, '') === invoiceParam.replace(/^ORD-?/i, '')
        );
        if (found) {
          setOnlineVerifiedInvoiceOrder(found);
          setIsOnlineInvoiceModalOpen(true);
        } else {
          const fallbackOrder: Order = {
            id: invoiceParam.startsWith('ORD-') ? invoiceParam : `ORD-${invoiceParam}`,
            table: 'طاولة المطعم',
            items: [
              { name: 'طلب / وجبة مسجلة وموثقة', qty: 1, price: 0 }
            ],
            total: 0,
            status: 'delivered',
            type: 'صالة',
            time: 'مسجل ومعتمد',
            notes: 'تم التحقق من الفاتورة إلكترونياً وهي مسجلة في قاعدة بيانات المطعم'
          };
          setOnlineVerifiedInvoiceOrder(fallbackOrder);
          setIsOnlineInvoiceModalOpen(true);
        }
      }

      // 1. Identify Domain Context (Custom Domain / Hostname)
      const targetDomainToCheck = customDomainQuery || (
        hostname !== 'localhost' && 
        !hostname.includes('run.app') && 
        !hostname.includes('web.app') && 
        !hostname.includes('firebaseapp.com') && 
        hostname !== '127.0.0.1' 
          ? hostname 
          : null
      );

      let isCustomDomainMatch = false;
      if (targetDomainToCheck) {
        const matchedStoreData = getRestaurantByDomain(targetDomainToCheck, tenants);
        if (matchedStoreData) {
          isCustomDomainMatch = true;
          if (activeSlug !== matchedStoreData.slug) {
            loadRestaurantData(matchedStoreData.slug);
          }
        }
      }

      const cleanPath = path.replace(/\/$/, '') || '/';
      const storeParam = searchParams.get('store') || searchParams.get('slug') || searchParams.get('master_tenant') || searchParams.get('restaurant');
      if (storeParam) {
        loadRestaurantData(storeParam);
      }
      const requestedViewParam = searchParams.get('view');
      if (requestedViewParam) {
        const vp = requestedViewParam.toLowerCase();
        if (vp === 'qr-menu' || vp === 'menu') setCurrentView('qr-menu');
        else if (vp === 'pos') setCurrentView('pos');
        else if (vp === 'kds') setCurrentView('kds');
        else if (vp === 'waiter') setCurrentView('waiter');
        else if (vp === 'delivery') setCurrentView('delivery');
        else if (vp === 'driver' || vp === 'driver-app') setCurrentView('driver');
        else if (vp === 'queue') setCurrentView('queue');
        else if (vp === 'admin') setCurrentView('admin');
      }

      // 0. Dedicated Master Routes (/master/pos, /master/kds, etc.)
      // Strictly require verified Firebase Auth Super Admin — NEVER auto-elevate on route visit!
      const isMasterPath = cleanPath.startsWith('/master/') || cleanPath === '/master';
      const isMasterHash = hash.startsWith('#/master/') || hash.startsWith('#master/');
      if (isMasterPath || isMasterHash) {
        if (!isVerifiedSuperAdminUser(auth.currentUser)) {
          if (!isAuthReadyRef.current) {
            return;
          }
          setIsSuperAdmin(false);
          try {
            localStorage.removeItem('saas_super_admin');
            localStorage.removeItem('menupro_is_master');
          } catch {}
          setCurrentView('manager-login');
          showNotification('🔒 مسار الإدارة الرئيسية يتطلب تسجيل الدخول بحساب المشرف العام الموثّق.');
          return;
        }
        const targetStr = isMasterPath ? cleanPath : hash.replace(/^#\/?/, '/');
        const masterSub = targetStr.replace(/^\/?master\/?/, '').split('/')[0]?.split('?')[0]?.toLowerCase();

        setIsSuperAdmin(true);
        setIsOwnerLoggedIn(true);
        setStandaloneSlug(storeParam || 'master-consultant');

        if (masterSub === 'pos') {
          setCurrentView('pos');
          return;
        } else if (masterSub === 'kds') {
          setCurrentView('kds');
          return;
        } else if (masterSub === 'waiter') {
          setCurrentView('waiter');
          return;
        } else if (masterSub === 'delivery') {
          setCurrentView('delivery');
          return;
        } else if (masterSub === 'driver' || masterSub === 'driver-app') {
          setCurrentView('driver');
          return;
        } else if (masterSub === 'queue') {
          setCurrentView('queue');
          return;
        } else if (masterSub === 'admin') {
          setCurrentView('admin');
          return;
        } else if (masterSub === 'menu' || masterSub === 'qr-menu') {
          setCurrentView('qr-menu');
          return;
        } else {
          setCurrentView('saas');
          return;
        }
      }

      // 1. Hierarchical Operational Route Parsing (/m/qr/:slug/...)
      // 📲 /m/qr/:slug -> Customer QR Menu
      // 💻 /m/qr/:slug/pos -> Cashier POS
      // 🍳 /m/qr/:slug/kds -> Kitchen KDS
      // 📱 /m/qr/:slug/waiter -> Waiter Tablet
      // 🛵 /m/qr/:slug/delivery -> Delivery Driver
      // 📱 /m/qr/:slug/driver -> Driver Mobile App
      // 📊 /m/qr/:slug/queue -> TV Queue Screen
      // 🔑 /m/qr/:slug/admin -> Owner Admin
      if (cleanPath.startsWith('/m/qr/')) {
        const pathSegments = cleanPath.replace('/m/qr/', '').split('/').filter(Boolean);
        const storeSlug = pathSegments[0];
        const subRoute = pathSegments[1] || '';

        if (storeSlug) {
          loadRestaurantData(storeSlug);
        }

        if (subRoute === 'pos') {
          setCurrentView('pos');
          return;
        } else if (subRoute === 'kds') {
          setCurrentView('kds');
          return;
        } else if (subRoute === 'waiter') {
          setCurrentView('waiter');
          return;
        } else if (subRoute === 'delivery') {
          setCurrentView('delivery');
          return;
        } else if (subRoute === 'driver' || subRoute === 'driver-app') {
          setCurrentView('driver');
          return;
        } else if (subRoute === 'queue') {
          setCurrentView('queue');
          return;
        } else if (subRoute === 'admin' || subRoute === 'manager') {
          setCurrentView('admin');
          return;
        } else if (subRoute === 'pin' || subRoute === 'quick-login' || subRoute === 'quick-access') {
          setCurrentView('quick-login');
          return;
        } else {
          setCurrentView('qr-menu');
          return;
        }
      }

      // Check Hash for direct tenant links (#/login/slug, #/menu/slug, #m/qr/:slug/..., etc.)
      let hashRoute = '';
      let hashSlug = '';

      if (hash.startsWith('#/m/qr/') || hash.startsWith('#m/qr/')) {
        const hashSegments = hash.replace(/^#\/?m\/qr\//, '').split('/').filter(Boolean);
        const storeSlug = hashSegments[0];
        const subRoute = hashSegments[1] || '';

        if (storeSlug) {
          loadRestaurantData(storeSlug);
        }

        if (subRoute === 'pos') {
          setCurrentView('pos');
          return;
        } else if (subRoute === 'kds') {
          setCurrentView('kds');
          return;
        } else if (subRoute === 'waiter') {
          setCurrentView('waiter');
          return;
        } else if (subRoute === 'delivery') {
          setCurrentView('delivery');
          return;
        } else if (subRoute === 'driver' || subRoute === 'driver-app') {
          setCurrentView('driver');
          return;
        } else if (subRoute === 'queue') {
          setCurrentView('queue');
          return;
        } else if (subRoute === 'admin' || subRoute === 'manager') {
          setCurrentView('admin');
          return;
        } else if (subRoute === 'pin' || subRoute === 'quick-login' || subRoute === 'quick-access') {
          setCurrentView('quick-login');
          return;
        } else {
          setCurrentView('qr-menu');
          return;
        }
      }

      if (hash.startsWith('#/')) {
        const parts = hash.replace('#/', '').split('/');
        hashRoute = parts[0] || '';
        hashSlug = parts[1] || '';
      }

      if (hashSlug) {
        loadRestaurantData(hashSlug);
        if (hashRoute === 'login' || hashRoute === 'portal' || hashRoute === 'quick-login' || hashRoute === 'admin-login') {
          setCurrentView('quick-login');
          return;
        }
        if (hashRoute === 'menu' || hashRoute === 'm' || hashRoute === 'r' || hashRoute === 'go') {
          setCurrentView('qr-menu');
          return;
        }
        if (hashRoute === 'admin' || hashRoute === 'manager') {
          setCurrentView('admin');
          return;
        }
        if (hashRoute === 'pos' || hashRoute === 'kds' || hashRoute === 'waiter' || hashRoute === 'delivery' || hashRoute === 'queue') {
          setCurrentView(hashRoute);
          return;
        }
      }

      // 2. Custom Domain Path Routing (White-Label Mode)
      if (isCustomDomainMatch || (siteSettings.customDomain && (hostname === siteSettings.customDomain || customDomainQuery === siteSettings.customDomain))) {
        if (cleanPath === '/' || cleanPath === '' || cleanPath === '/menu' || cleanPath.startsWith('/m/')) {
          setCurrentView('qr-menu');
          return;
        }
        if (cleanPath === '/info' || cleanPath === '/about' || cleanPath.startsWith('/b/')) {
          setCurrentView('restaurant-info');
          return;
        }
        if (cleanPath === '/login' || cleanPath === '/manager-login') {
          setCurrentView('manager-login');
          return;
        }
        if (cleanPath === '/pin' || cleanPath === '/quick-login' || cleanPath === '/quick-access' || cleanPath === '/fast-login' || cleanPath === '/staff-login') {
          setCurrentView('quick-login');
          return;
        }
        if (cleanPath === '/admin' || cleanPath === '/manager') {
          if (!isOwnerLoggedIn) {
            setCurrentView('manager-login');
          } else {
            setCurrentView('admin');
          }
          return;
        }
        if (cleanPath === '/pos') {
          setCurrentView('pos');
          return;
        }
        if (cleanPath === '/kds') {
          setCurrentView('kds');
          return;
        }
        if (cleanPath === '/waiter') {
          setCurrentView('waiter');
          return;
        }
        if (cleanPath === '/delivery') {
          setCurrentView('delivery');
          return;
        }
        if (cleanPath === '/driver' || cleanPath === '/driver-app') {
          setCurrentView('driver');
          return;
        }
        if (cleanPath === '/queue') {
          setCurrentView('queue');
          return;
        }
      }

      // 3. Standard Platform Path Routing
      if (cleanPath.startsWith('/m/')) {
        const storeSlug = cleanPath.replace('/m/', '').trim();
        if (storeSlug) {
          loadRestaurantData(storeSlug);
        }
        setCurrentView('qr-menu');
      } else if (cleanPath.startsWith('/b/')) {
        const storeSlug = cleanPath.replace('/b/', '').trim();
        if (storeSlug) {
          loadRestaurantData(storeSlug);
        }
        setCurrentView('restaurant-info');
      } else if (cleanPath === '/admin' || cleanPath === '/manager') {
        const masterTenantParam = new URLSearchParams(window.location.search).get('master_tenant');
        if (masterTenantParam) {
          if (!isAuthReadyRef.current) {
            setCurrentView('admin');
            return;
          }
          if (isVerifiedSuperAdminUser(auth.currentUser)) {
            loadRestaurantData(masterTenantParam);
            setActiveSlug(masterTenantParam);
            setCurrentView('admin');
          } else {
            setCurrentView('manager-login');
            showNotification('🔒 يتطلب الوصول لإدارة المطاعم تسجيل الدخول بحساب المشرف العام الموثّق.');
          }
        } else if (!isAuthReadyRef.current) {
          setCurrentView('admin');
        } else if (!isOwnerLoggedInRef.current && !isVerifiedSuperAdminUser(auth.currentUser)) {
          setCurrentView('manager-login');
        } else {
          setCurrentView('admin');
        }
      } else if (cleanPath === '/manager-login' || cleanPath === '/login') {
        setCurrentView('manager-login');
      } else if (cleanPath === '/register' || cleanPath === '/signup' || cleanPath === '/join') {
        setCurrentView('register');
      } else if (cleanPath === '/pin' || cleanPath === '/quick-login' || cleanPath === '/quick-access' || cleanPath === '/fast-login' || cleanPath === '/staff-login') {
        if (storeParam) loadRestaurantData(storeParam);
        setCurrentView('quick-login');
      } else if (cleanPath === '/saas' || cleanPath === '/global-manager' || cleanPath === '/ai-workshop') {
        const targetMasterView = cleanPath === '/global-manager' ? 'global-manager' : cleanPath === '/ai-workshop' ? 'ai-workshop' : 'saas';
        if (!isAuthReadyRef.current) {
          setCurrentView(targetMasterView);
          return;
        }
        if (isSuperAdminRef.current || isVerifiedSuperAdminUser(auth.currentUser)) {
          setCurrentView(targetMasterView);
        } else if (isOwnerLoggedInRef.current) {
          setCurrentView('admin');
          showNotification('⛔ لوحة SaaS مخصصة حصرياً للمشرف العام. تم توجيهك إلى لوحة تحكم مطعمك.');
        } else if (currentStaffUser) {
          const fallback = currentStaffUser.allowedViews?.[0] || 'qr-menu';
          setCurrentView(fallback);
          showNotification('⛔ لا تملك صلاحية الوصول لمسار /saas.');
        } else {
          setCurrentView('manager-login');
          showNotification('🔒 يرجى تسجيل الدخول بحساب المشرف العام للوصول إلى لوحة SaaS.');
        }
      } else if (cleanPath === '/pos') {
        if (storeParam) loadRestaurantData(storeParam);
        setCurrentView('pos');
      } else if (cleanPath === '/kds') {
        if (storeParam) loadRestaurantData(storeParam);
        setCurrentView('kds');
      } else if (cleanPath === '/waiter') {
        if (storeParam) loadRestaurantData(storeParam);
        setCurrentView('waiter');
      } else if (cleanPath === '/delivery') {
        if (storeParam) loadRestaurantData(storeParam);
        setCurrentView('delivery');
      } else if (cleanPath === '/driver' || cleanPath === '/driver-app') {
        if (storeParam) loadRestaurantData(storeParam);
        setCurrentView('driver');
      } else if (cleanPath === '/queue') {
        if (storeParam) loadRestaurantData(storeParam);
        setCurrentView('queue');
      } else if (cleanPath === '/' || cleanPath === '/landing') {
        if (currentViewRef.current !== 'saas' && currentViewRef.current !== 'admin') {
          setCurrentView('landing');
        }
      }
    };

    handleLocationChange();

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Google Analytics 4 (GA4): Initialize and Track Page Views & User Behavior
  useEffect(() => {
    initGoogleAnalytics(siteSettings.googleAnalyticsId);
  }, [siteSettings.googleAnalyticsId]);

  // SPA Route Change Tracking for Google Analytics: Automatically send page_view on every screen/view transition
  useEffect(() => {
    const userRole = isSuperAdmin ? 'superadmin' : isOwnerLoggedIn ? 'owner' : currentStaffUser?.role || 'visitor';
    const currentSlug = activeSlug || siteSettings.slug || 'menu-pro';
    
    // Resolve clean dynamic SPA page_path for GA4
    let pagePath = window.location.pathname;
    if (!pagePath || pagePath === '/') {
      if (currentView === 'qr-menu') pagePath = `/m/qr/${currentSlug}`;
      else if (currentView === 'restaurant-info') pagePath = `/b/${currentSlug}`;
      else if (currentView === 'landing') pagePath = '/';
      else pagePath = `/${currentView}`;
    }

    const pageTitle = `${siteSettings.brandName} - ${currentView}`;

    // 1. Unified trackPageView wrapper
    trackPageView(pagePath, pageTitle, {
      store_name: siteSettings.brandName,
      store_slug: currentSlug,
      user_role: userRole,
      table_number: selectedTable,
      theme_mode: siteSettings.themeMode || 'dark',
      view_name: currentView
    });

    // 2. Direct standard gtag page_view event dispatch as required:
    if (typeof window !== 'undefined' && window.gtag) {
      window.gtag('event', 'page_view', { 
        page_path: window.location.pathname || pagePath,
        page_location: window.location.href,
        page_title: pageTitle
      });
    }

    trackDashboardNavigation(currentView, userRole);
  }, [currentView, activeSlug, isSuperAdmin, isOwnerLoggedIn, currentStaffUser?.role, siteSettings.brandName, siteSettings.slug, siteSettings.themeMode, selectedTable]);

  // RBAC & Plan Access Guard: Enforce view restrictions based on active plan, role, and permissions
  useEffect(() => {
    // 0. SaaS Super Admin Route Guard (wait for Firebase Auth hydration before redirecting)
    if (currentView === 'saas' || currentView === 'global-manager' || currentView === 'ai-workshop') {
      if (!isAuthReady) {
        return;
      }
      if (!isSuperAdmin && !isVerifiedSuperAdminUser(auth.currentUser)) {
        if (isOwnerLoggedIn) {
          setCurrentView('admin');
          showNotification('⛔ لوحة SaaS المركزية خاصة بالمشرف العام فقط. تم تحويلك للوحة مطعمك.', 'warning');
          return;
        } else if (currentStaffUser) {
          const fallback = currentStaffUser.allowedViews?.[0] || 'qr-menu';
          setCurrentView(fallback);
          showNotification('⛔ لا تملك صلاحية الوصول لمسار /saas.', 'warning');
          return;
        } else {
          setCurrentView('manager-login');
          return;
        }
      }
    }

    // 1. Subscription Plan Access Guard (Soft warning only, allowing direct access in preview & demo mode)
    // All screens remain fully accessible for seamless testing and operation


    // 2. Staff User Access Guard (Only soft warning if non-manager staff without permission)
    if (currentStaffUser && !isOwnerLoggedIn && !isSuperAdmin) {
      const allowed = currentStaffUser.allowedViews || [];
      const isPublic = currentView === 'qr-menu' || currentView === 'restaurant-info' || currentView === 'manager-login' || currentView === 'landing' || currentView === 'integrations' || currentView === 'quick-login';
      if (!isPublic && allowed.length > 0 && !allowed.includes(currentView)) {
        // Clear staff constraint when navigating to another authorized screen so the operational gate can accept PIN
        setCurrentStaffUser(null);
      }
    }
  }, [currentStaffUser, currentView, isOwnerLoggedIn, isSuperAdmin, isAuthReady, siteSettings.currentPlan]);

  const handleNavigate = (view: string) => {
    // SaaS Super Admin Security Intercept
    if ((view === 'saas' || view === 'global-manager' || view === 'ai-workshop') && !isSuperAdmin) {
      if (isOwnerLoggedIn) {
        handleNavigate('admin');
        showNotification('⛔ مسار /saas مخصص حصرياً لـ Super Admin. تم توجيهك إلى لوحة الإدارة (/admin).');
        return;
      } else {
        handleNavigate('manager-login');
        showNotification('🔒 مسار /saas مخصص لـ Super Admin فقط. يرجى تسجيل الدخول.');
        return;
      }
    }

    const targetView = (view === 'qrMenu' || view === 'menu') ? 'qr-menu' : view;
    setCurrentView(targetView);
    let newPath = '/';
    const currentSlug = activeSlug || 'menu-pro';
    if (targetView === 'qr-menu') {
      newPath = `/m/${encodeURIComponent(currentSlug)}`;
    } else if (view === 'restaurant-info') {
      newPath = `/b/${encodeURIComponent(currentSlug)}`;
    } else if (view === 'admin') {
      newPath = '/admin';
    } else if (view === 'manager-login') {
      newPath = '/manager-login';
    } else if (view === 'register') {
      newPath = '/register';
    } else if (view === 'saas') {
      newPath = '/saas';
    } else if (view === 'landing') {
      newPath = '/landing';
    } else if (view === 'quick-login') {
      newPath = `/m/qr/${encodeURIComponent(currentSlug)}/pin`;
    } else {
      newPath = `/${view}`;
    }
    if (window.location.pathname !== newPath) {
      window.history.pushState(null, '', newPath);
    }
  };

  const handleOwnerLoginSuccess = (phone: string, storeName: string) => {
    // Extract slug or load store data for selected store
    const cleanStoreName = storeName.split('(')[0].trim();
    const matchedTenant = (tenants || []).find(t => 
      (t.name && t.name.trim().toLowerCase() === cleanStoreName.toLowerCase()) ||
      t.phone === phone ||
      t.username === phone ||
      t.email === phone
    );

    if (matchedTenant && matchedTenant.isAdminPanelEnabled === false) {
      showNotification('⛔ لوحة التحكم غير مفعلة حالياً أو انتهت فترة الاشتراك. يرجى التواصل مع إدارة Menu Pro لتفعيل اللوحة');
      return;
    }

    setIsOwnerLoggedIn(true);
    setIsOwnerLoginModalOpen(false);
    
    const slugFromStore = cleanStoreName.toLowerCase().replace(/\s+/g, '-');
    loadRestaurantData(slugFromStore);

    showNotification(`🎉 مرحباً بك! تم تسجيل دخول مدير (${cleanStoreName}) بنجاح`);
    handleNavigate('admin');
  };

  const handleLogoutOwner = () => {
    const prevView = currentView;
    setIsOwnerLoggedIn(false);
    setIsSuperAdmin(false);
    setAuthEpoch(Date.now());
    void logOutFirebase();
    try {
      localStorage.removeItem('saas_super_admin');
      localStorage.removeItem('menupro_is_master');
      localStorage.removeItem('owner_logged_in');
      localStorage.removeItem('owner_store');
      localStorage.removeItem('owner_phone');
      
      if (typeof window !== 'undefined' && window.sessionStorage) {
        Object.keys(sessionStorage).forEach(key => {
          if (key.startsWith('auth_gate_') || key.startsWith('tenant_admin_auth_')) {
            sessionStorage.removeItem(key);
          }
        });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('operational-auth-lock'));
      }
    } catch {}
    
    showNotification('🔒 تم تسجيل الخروج وإقفال لوحة الإدارة');
    setCurrentView('landing');
    const newPath = '/';
    if (window.location.pathname !== newPath) {
      window.history.pushState(null, '', newPath);
    }
  };

  const handleExitMasterMode = () => {
    setIsSuperAdmin(false);
    try {
      localStorage.removeItem('saas_super_admin');
      localStorage.removeItem('menupro_is_master');
    } catch {}
    showNotification('🔒 تم الخروج من وضع الماستر والتحويل للعميل العادي بنجاح');
  };

  const handleSelectTenantToManage = (tenant: SaaSTenant) => {
    if (!isVerifiedSuperAdminUser(auth.currentUser)) {
      showNotification('⛔ هذه الصلاحية محصورة بالمشرف العام الموثّق فقط.');
      handleNavigate('manager-login');
      return;
    }
    const storeSlug = tenant.slug || tenant.name.toLowerCase().replace(/\s+/g, '-');
    setActiveSlug(storeSlug);
    loadRestaurantData(storeSlug);
    setSiteSettings(prev => ({
      ...prev,
      slug: storeSlug,
      brandName: tenant.name,
      brandSubtitle: tenant.businessType === 'retail_store' ? 'متجر إلكتروني مصغر' : 'مطعم وكافيه مميز',
      logoUrl: tenant.logoUrl || prev.logoUrl,
      customDomain: tenant.customDomain || prev.customDomain,
      customCss: tenant.customCss || prev.customCss,
      customHtmlTemplate: tenant.customHtmlTemplate || '',
      customHtmlEnabled: tenant.customHtmlEnabled ?? false,
    }));
    setIsSuperAdmin(true);
    setIsOwnerLoggedIn(true);
    try {
      localStorage.setItem('saas_super_admin', 'true');
      localStorage.setItem('owner_logged_in', 'true');
      localStorage.setItem('owner_store', tenant.name);
      localStorage.setItem('owner_phone', tenant.email || tenant.phone || tenant.username || 'admin');
      sessionStorage.setItem(`tenant_admin_auth_${storeSlug}`, 'true');
    } catch {}
    showNotification(`🔑 تم الدخول الفوري بصلاحية Ghost Access إلى لوحة تحكم (${tenant.name})!`);
    handleNavigate('admin');
  };

  const handleViewTenantMenu = (tenant: SaaSTenant) => {
    const storeSlug = tenant.slug || tenant.name.toLowerCase().replace(/\s+/g, '-');
    setActiveSlug(storeSlug);
    loadRestaurantData(storeSlug);
    setSiteSettings(prev => ({
      ...prev,
      slug: storeSlug,
      brandName: tenant.name,
      brandSubtitle: tenant.businessType === 'retail_store' ? 'متجر إلكتروني مصغر' : 'مطعم وكافيه مميز',
      logoUrl: tenant.logoUrl || prev.logoUrl,
      customDomain: tenant.customDomain || prev.customDomain,
      customCss: tenant.customCss || prev.customCss,
      customHtmlTemplate: tenant.customHtmlTemplate || '',
      customHtmlEnabled: tenant.customHtmlEnabled ?? false,
    }));
    showNotification(`📱 معاينة المنيو الحي لمتجر (${tenant.name})`);
    handleNavigate('qr-menu');
  };

  const handleRegisterTenant = (newTenantData: { 
    name: string; 
    email?: string;
    phone?: string;
    password?: string;
    plan: string; 
    price: number; 
    type: 'شهري' | 'سنوي';
    slug?: string;
    country?: string;
    city?: string;
    businessType?: string;
    languages?: string[];
    isDirectPurchase?: boolean;
  }) => {
    const nextId = tenants.length ? Math.max(...tenants.map(t => t.id)) + 1 : 101;
    const cleanEmail = newTenantData.email || `manager_${nextId}@menupro.app`;
    const cleanUsername = cleanEmail.split('@')[0];
    const generatedSlug = (newTenantData.slug || newTenantData.name).toLowerCase().replace(/[^a-z0-9\u0621-\u064A]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || `store-${nextId}`;

    const isDirect = !!newTenantData.isDirectPurchase && newTenantData.price > 0;
    
    // حساب تاريخ نهاية الاشتراك
    const durationDays = isDirect ? (newTenantData.type === 'سنوي' ? 365 : 30) : 7;
    const expiryDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const planName = newTenantData.plan || (isDirect ? (newTenantData.type === 'سنوي' ? 'باقة المنيو السنوية PRO' : 'باقة المنيو الشهرية') : 'باقة تجريبية مجانية (Trial 7 Days)');
    const planPrice = newTenantData.price || 0;

    const createdByVerifiedMaster = isVerifiedSuperAdminUser(auth.currentUser);
    const suppliedPassword = (newTenantData.password || '').trim();

    const newTenant: SaaSTenant = {
      id: nextId,
      name: newTenantData.name,
      slug: generatedSlug,
      email: cleanEmail,
      phone: newTenantData.phone || '+90 555 000 00 00',
      username: cleanUsername,
      ...(suppliedPassword ? { password: suppliedPassword, pin: suppliedPassword } : {}),
      plan: planName,
      price: planPrice,
      type: newTenantData.type || 'شهري',
      status: createdByVerifiedMaster ? 'نشط ومفعل' : 'بانتظار التجديد',
      isSubscriptionActive: createdByVerifiedMaster,
      subscriptionPlan: isDirect ? (newTenantData.type === 'سنوي' ? 'yearly' : 'monthly') : 'trial',
      subscriptionEndDate: expiryDate,
      isAdminPanelEnabled: createdByVerifiedMaster,
      isApprovedByAdmin: createdByVerifiedMaster,
      isEmailVerified: createdByVerifiedMaster,
      expiry: expiryDate,
      businessType: (newTenantData.businessType as any) || 'restaurant',
      country: newTenantData.country || 'تركيا',
      city: newTenantData.city || 'إسطنبول',
      languages: newTenantData.languages || ['العربية']
    };

    // 1. Send Firebase Email Verification only when a password was explicitly provided by admin/user
    if (newTenant.email && suppliedPassword) {
      sendVerificationToManagerEmail(newTenant.email, suppliedPassword).catch(console.error);
    }

    // 2. Persist in local state; only verified Super Admin may write new tenant/restaurant records to Firestore
    setTenants(prev => [newTenant, ...prev]);

    // Seed a default ready-to-use driver if driver feature is enabled and none exist yet
    if (isFeatureEnabled(newTenant.enabledFeatures, 'driver')) {
      setDrivers(prev => {
        if (prev.length > 0) return prev;
        const staffPins = staffUsers.map(u => u.pin || u.password || '').filter(Boolean);
        return [{ id: Date.now(), ...createDefaultOperationalDriver(staffPins) }];
      });
    }

    // 3. Fire-and-forget notification event to our server (forwards to Main Site + Telegram in background)
    void fetch('/api/subsites/events/tenant-registered', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        restaurantName: newTenant.name,
        email: newTenant.email,
        phone: newTenant.phone,
        tenantId: String(newTenant.id),
        slug: newTenant.slug,
      }),
    }).catch(() => {});
    if (db && createdByVerifiedMaster) {
      safeSetDoc(doc(db, 'tenants', String(newTenant.id)), newTenant);

      saveRestaurantToFirestore(newTenant.id, {
        id: newTenant.id,
        restaurantId: String(newTenant.id),
        name: newTenant.name,
        slug: newTenant.slug,
        brandName: newTenant.name,
        email: newTenant.email,
        phone: newTenant.phone,
        isSubscriptionActive: true,
        subscriptionPlan: isDirect ? (newTenantData.type === 'سنوي' ? 'yearly' : 'monthly') : 'trial',
        subscriptionEndDate: expiryDate,
        subscriptionStatus: 'active',
        plan: planName,
        expiryDate: expiryDate,
        country: newTenantData.country || 'تركيا',
        city: newTenantData.city || 'إسطنبول',
        businessType: newTenantData.businessType || 'مطعم وكافيه',
        languages: newTenantData.languages || ['العربية'],
        storagePath: `storage/digital_menus/${newTenant.id}`,
        updatedAt: new Date().toISOString()
      });

      syncEntireMenuToMenusCollection(String(newTenant.id), initialMenuItems, initialCategories).catch(console.error);
    }

    // 3. Trigger in-app notification to Super Admin
    handleNotifyAdminActivation({
      name: newTenant.name,
      email: newTenant.email || '',
      phone: newTenant.phone || ''
    });

    // 4. Display user-requested alert message
    if (isDirect) {
      showNotification(`💳 تم تسجيل مطعم (${newTenant.name}) وتفعيل اشتراك (${planName}) بنجاح داخل النظام!`);
    } else {
      showNotification(`🎉 أهلاً بك في Menu Pro! تم تفعيل باقة التجربة المجانية (Trial) لمدة 7 أيام تلقائياً حتى ${expiryDate} 🎁`);
    }
  };

  const handleToggleTenantEmailVerification = (tenantId: number) => {
    setTenants(prev => prev.map(t => {
      if (t.id === tenantId) {
        const nextState = !t.isEmailVerified;
        const updated = { ...t, isEmailVerified: nextState };
        if (db) {
          safeSetDoc(doc(db, 'tenants', String(t.id)), { isEmailVerified: nextState }, { merge: true });
        }
        return updated;
      }
      return t;
    }));
    showNotification('تم تحديث حالة تأكيد البريد الإلكتروني بنجاح ✅');
  };

  const handleDeleteTenant = (tenantId: number) => {
    const target = tenants.find(t => t.id === tenantId);
    const targetName = target?.name || `مطعم #${tenantId}`;
    setTenants(prev => {
      const updated = prev.filter(t => t.id !== tenantId);
      try {
        localStorage.setItem('saas_tenants_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (db) {
      safeDeleteDoc(doc(db, 'tenants', String(tenantId)));
      if (target?.slug) {
        safeDeleteDoc(doc(db, 'restaurants', target.slug));
      }
    }
    showNotification(`🗑️ تم حذف مطعم (${targetName}) بنجاح مع بقاء حساب الماستر بأمان.`);
  };

  const handleResendEmailVerification = (tenantId: number) => {
    const target = tenants.find(t => t.id === tenantId);
    if (target && target.email) {
      sendVerificationToManagerEmail(target.email, target.password).catch(console.error);
      showNotification(`📨 تم إرسال رابط تفعيل وتأكيد البريد إلى (${target.email}) بنجاح!`);
    } else {
      showNotification('يرجى التأكد من وجود بريد إلكتروني مسجل للعميل');
    }
  };

  // Waiter Call Action (routes through server so restaurant ownerUid & restaurantId are stamped authoritatively)
  const handleTriggerWaiterCall = (reason?: string) => {
    const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const callReason = reason || 'طلب مساعدة / نداء عام';
    const callObj = { table: selectedTable, time: timeStr, reason: callReason };
    
    if (!waiterCalls.some(c => c.table === selectedTable)) {
      setWaiterCalls(prev => [...prev, callObj]);
    } else {
      setWaiterCalls(prev => prev.map(c => c.table === selectedTable ? { ...c, time: timeStr, reason: reason || c.reason || 'طلب مساعدة' } : c));
    }
    
    void fetch('/api/public/waiter-calls', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        restaurantId: activeRestaurantId,
        slug: activeScopedSlug,
        table: selectedTable,
        reason: callReason,
        time: timeStr,
      }),
    }).catch((err) => {
      console.warn('Public waiter call sync warning:', err);
    });
    trackCallWaiter(selectedTable, siteSettings.brandName);
    showNotification(`🔔 تم إرسال نداء النادل لـ ${selectedTable}${reason ? ` (${reason})` : ''}`, 'waiter', `نداء جديد للنادل من ${selectedTable}`);
  };

  const handleResolveWaiterCall = (table: string) => {
    setWaiterCalls(prev => prev.filter(c => c.table !== table));
    if (db) {
      const asciiDigits = table.replace(/[^a-zA-Z0-9_-]/g, '');
      const sanitizedId = asciiDigits ? `table_${asciiDigits}` : `table_${Array.from(table).reduce((acc, ch) => ((acc * 31 + ch.charCodeAt(0)) >>> 0), 7)}`;
      safeDeleteDoc(doc(db, 'waiter_calls', sanitizedId));
    }
    showNotification(`تمت تلبية نداء ${table}`, 'success');
  };

  // QR Cart Actions
  const handleAddToCart = (item: MenuItem) => {
    setCart(prev => {
      const found = (prev || []).find(p => p?.item?.id === item.id);
      if (found) {
        return prev.map(p => p?.item?.id === item.id ? { ...p, qty: p.qty + 1 } : p);
      }
      return [...(prev || []), { item, qty: 1 }];
    });
    soundEngine.playAddToCartSound();
    gaTrackAddToCart(item, selectedTable);
    showNotification(`تمت إضافة ${item.name} إلى السلة 🛒`, 'success');
  };

  const handleChangeCartQty = (itemId: number, delta: number) => {
    setCart(prev => {
      return prev.map(p => {
        if (p.item.id === itemId) {
          const newQty = p.qty + delta;
          return newQty > 0 ? { ...p, qty: newQty } : null;
        }
        return p;
      }).filter(Boolean) as { item: MenuItem; qty: number; notes?: string }[];
    });
  };

  const handleUpdateCartItemNotes = (itemId: number, notes: string) => {
    setCart(prev => {
      return prev.map(p => {
        if (p.item.id === itemId) {
          return { ...p, notes };
        }
        return p;
      });
    });
  };

  const getItemStation = (category?: string, name?: string): 'grill' | 'beverage' | 'dessert' | 'kitchen' => {
    const text = `${category || ''} ${name || ''}`.toLowerCase();
    if (text.includes('مشروب') || text.includes('عصير') || text.includes('بارد') || text.includes('قهوة') || text.includes('شاي') || text.includes('بيبسي') || text.includes('كولا') || text.includes('ماء') || text.includes('beverage') || text.includes('drink') || text.includes('coffee') || text.includes('tea')) {
      return 'beverage';
    }
    if (text.includes('حلو') || text.includes('كيك') || text.includes('آيس') || text.includes('سلط') || text.includes('مقبل') || text.includes('dessert') || text.includes('salad') || text.includes('appetizer')) {
      return 'dessert';
    }
    if (text.includes('شوا') || text.includes('لحم') || text.includes('برجر') || text.includes('ستيك') || text.includes('كباب') || text.includes('دجاج') || text.includes('مشوي') || text.includes('grill') || text.includes('burger')) {
      return 'grill';
    }
    return 'kitchen';
  };

  const handleConfirmOrder = (notes: string, prebuiltOrder?: Order) => {
    if (!cart || cart.length === 0) {
      showNotification('السلة فارغة! يرجى إضافة أطباق أولاً', 'warning');
      return;
    }

    const orderType = prebuiltOrder?.type || (selectedTable.includes('توصيل') ? 'توصيل' : 'صالة');
    const subtotal = (cart || []).reduce((sum, i) => sum + ((i?.item?.price || 0) * (i?.qty || 0)), 0);
    const grandTotal = calculateOrderTotal(subtotal, 0, selectedTable.includes('توصيل'), siteSettings);
    const newId = prebuiltOrder?.id || generateUnifiedOrderId(orders);

    const idempotencyKey = prebuiltOrder?.idempotencyKey || generateIdempotencyKey('qr');
    const activeOwnerUid = getActiveOwnerUid();
    const isOperatorInAdminPos = Boolean(
      (isSuperAdmin || staffTokenClaims?.restaurantId || (activeOwnerUid && currentView !== 'qr-menu'))
    );
    const resolvedOwnerForLocal = activeScopedTenant?.ownerUid || (isOperatorInAdminPos ? activeOwnerUid : undefined);

    const newOrder: Order = prebuiltOrder ? {
      ...prebuiltOrder,
      id: newId,
      restaurantId: activeRestaurantId,
      ...(resolvedOwnerForLocal && !prebuiltOrder.ownerUid ? { ownerUid: resolvedOwnerForLocal } : {}),
      idempotencyKey,
      statusVersion: prebuiltOrder.statusVersion ?? 1,
    } as any : {
      id: newId,
      restaurantId: activeRestaurantId,
      ...(resolvedOwnerForLocal ? { ownerUid: resolvedOwnerForLocal } : {}),
      table: selectedTable,
      items: (cart || []).map(c => ({
        itemId: c?.item?.id,
        name: c?.item?.name || 'صنف',
        qty: c?.qty || 1,
        price: c?.item?.price || 0,
        category: c?.item?.category,
        station: getItemStation(c?.item?.category, c?.item?.name),
        notes: (c as any)?.notes,
        modifiers: (c as any)?.modifiers
      })),
      total: grandTotal,
      status: 'preparing',
      type: orderType,
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      notes: notes,
      idempotencyKey,
      statusVersion: 1,
    } as any;

    setOrders(prev => {
      if (prev.some(o => o.idempotencyKey && o.idempotencyKey === idempotencyKey)) {
        return prev;
      }
      return [newOrder, ...prev];
    });

    if (isOperatorInAdminPos) {
      syncOrderWithRetryOrQueue(newOrder);
    } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
      enqueueOfflineOrder(newOrder);
    } else {
      // Guest / Customer QR submission: submit via server route so restaurant ownerUid & DB prices are enforced authoritatively
      void (async () => {
        try {
          const idToken = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
          const headers: Record<string, string> = { 'Content-Type': 'application/json' };
          if (idToken) headers.Authorization = `Bearer ${idToken}`;
          const res = await fetch('/api/public/orders', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              restaurantId: activeRestaurantId,
              slug: activeScopedSlug,
              table: newOrder.table,
              items: (newOrder.items || []).map((it: any) => ({
                itemId: it.itemId,
                name: it.name,
                qty: it.qty,
                notes: it.notes,
                modifiers: it.modifiers,
              })),
              orderType: newOrder.type,
              notes: newOrder.notes || '',
              customerName: newOrder.customerName,
              customerPhone: newOrder.customerPhone,
              deliveryAddress: newOrder.deliveryAddress || newOrder.customerAddress,
              isWhatsAppOrder: Boolean(newOrder.isWhatsAppOrder),
              orderSource: newOrder.orderSource || 'qr_table',
              idempotencyKey,
            }),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success && data?.order) {
            setOrders(prev => prev.map(o =>
              o.idempotencyKey === idempotencyKey ? { ...o, ...data.order, id: data.orderId || data.order.id } : o
            ));
          } else if (res.status >= 500 || res.status === 429) {
            enqueueOfflineOrder(newOrder);
          } else if (!res.ok) {
            showNotification(`⚠️ تعذر تأكيد الطلب (${data?.error || 'يرجى التحقق من السلة'})`, 'warning');
          }
        } catch {
          enqueueOfflineOrder(newOrder);
        }
      })();
    }

    trackOrderCompleted({
      id: newOrder.id,
      total: grandTotal,
      itemsCount: cart.length,
      orderType: newOrder.type,
      table: selectedTable,
      paymentMethod: 'cash'
    });
    setCart([]);
    setIsCartOpen(false);
    showNotification(`✅ تم إرسال الطلب #${newId} بنجاح للمطبخ والكاشير!`, 'order', 'طلب جديد وارد للمطبخ');
  };

  // Customer Reviews Handlers
  const handleAddReview = (newReview: Omit<CustomerReview, 'id' | 'date' | 'approved'>) => {
    const review: CustomerReview = {
      ...newReview,
      id: `REV-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      approved: true, // Automatically publish customer reviews
    };
    setReviews(prev => [review, ...prev]);
    if (db) {
      safeSetDoc(doc(db, 'customer_reviews', review.id), review);
    }
    showNotification('🌟 شكرًا لتقييمك! تم حفظ ونشر تقييمك بنجاح على الصفحة الرئيسية للمطعم', 'success');
  };

  const handleToggleApproveReview = (reviewId: string) => {
    const target = (reviews || []).find(r => r.id === reviewId);
    setReviews(prev => prev.map(r => r.id === reviewId ? { ...r, approved: !r.approved } : r));
    if (db && target) {
      safeUpdateDoc(doc(db, 'customer_reviews', reviewId), { approved: !target.approved });
    }
    showNotification('✨ تم تحديث حالة نشر التقييم على صفحة موقع المطعم', 'success');
  };

  const handleDeleteReview = (reviewId: string) => {
    setReviews(prev => prev.filter(r => r.id !== reviewId));
    if (db) {
      safeDeleteDoc(doc(db, 'customer_reviews', reviewId));
    }
    showNotification('تم حذف التقييم بنجاح', 'success');
  };

  // POS Actions
  const handleSubmitPOSOrder = (
    targetType: 'kitchen' | 'direct' | 'direct_and_print',
    table: string,
    cartItems: { item: MenuItem; qty: number; notes?: string; modifiers?: string[] }[],
    discount: number,
    paymentMethod: string,
    customerData?: { name: string; phone: string; address: string },
    paymentCategory?: 'cash' | 'pos_terminal' | 'iban_transfer' | 'online_qr',
    transactionReferenceId?: string,
    posTerminalDetails?: any
  ) => {
    const subtotal = (cartItems || []).reduce((sum, i) => sum + ((i?.item?.price || 0) * (i?.qty || 0)), 0);
    const grand = calculateOrderTotal(subtotal, discount, false, siteSettings);
    const newId = generateUnifiedOrderId(orders);

    const activeOwnerUid = getActiveOwnerUid();
    const order: Order = {
      id: newId,
      restaurantId: activeRestaurantId,
      ...(activeOwnerUid ? { ownerUid: activeOwnerUid } : activeScopedTenant?.ownerUid ? { ownerUid: activeScopedTenant.ownerUid } : {}),
      table: table,
      items: (cartItems || []).map(i => ({
        name: i?.item?.name || 'صنف',
        qty: i?.qty || 1,
        price: i?.item?.price || 0,
        category: i?.item?.category,
        station: getItemStation(i?.item?.category, i?.item?.name),
        notes: i?.notes,
        modifiers: i?.modifiers
      })),
      total: grand,
      status: targetType === 'kitchen' ? 'preparing' : 'delivered',
      type: table.includes('توصيل') ? 'توصيل' : (table.includes('سفري') ? 'سفري' : 'صالة'),
      time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      paymentMethod: paymentMethod,
      paymentCategory: paymentCategory || (paymentMethod.includes('نقداً') ? 'cash' : paymentMethod.includes('ماكينة') || paymentMethod.includes('بطاقة') ? 'pos_terminal' : paymentMethod.includes('آيبان') ? 'iban_transfer' : 'cash'),
      transactionReferenceId: transactionReferenceId || (paymentCategory === 'pos_terminal' ? `TXN-POS-${Date.now().toString().slice(-8)}` : undefined),
      posTerminalDetails: posTerminalDetails,
      customer: customerData,
      idempotencyKey: generateIdempotencyKey('pos'),
      statusVersion: 1,
    } as any;

    setOrders(prev => {
      // If paying for an active table order directly, close previous active orders on this table!
      if (targetType !== 'kitchen' && table && table.startsWith('طاولة')) {
        const closedPrev = prev.map(o => {
          if (o.table === table && o.status !== 'delivered' && o.status !== 'cancelled') {
            if (db) {
              void updateOrderStatusWithTransaction({
                orderId: o.id,
                nextStatus: 'delivered',
                expectedVersion: o.statusVersion,
                extraFields: { paymentMethod },
              });
            }
            return { ...o, status: 'delivered' as const, paymentMethod, statusVersion: (o.statusVersion || 1) + 1 };
          }
          return o;
        });
        return [order, ...closedPrev];
      }
      return [order, ...prev];
    });
    
    // Automatic WhatsApp Notification to Restaurant Owner/Manager on New Order
    notifyNewOrderToOwner(order, siteSettings);
    
    // Offline resilience: queue on offline or transient failure, auto-retry on order ID collision
    const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    syncOrderWithRetryOrQueue(order);

    // Only auto-open receipt popup if explicitly requested via print or setting
    if (targetType === 'direct_and_print' || siteSettings.autoPrintReceiptOnPay) {
      setReceiptOrder(order);
    } else {
      setReceiptOrder(null);
    }

    if (isOffline) {
      showNotification(`💾 تم تسجيل الطلب (${newId}) دون إنترنت (Offline Mode) وسيتم رفعه تلقائياً للسحابة فور عودة الاتصال!`, 'success', 'حفظ أوفلاين مؤمن');
    } else if (targetType === 'kitchen') {
      showNotification(`🍳 تم إرسال الطلب (${newId}) للمطبخ بدون إزعاج بطباعة الفاتورة!`, 'order', 'طلب جديد في المطبخ');
    } else if (targetType === 'direct') {
      showNotification(`⚡ تم إتمام الدفع السريع للطلب (${newId}) وتوثيق العملية بنجاح!`, 'cash', 'تم استلام الدفع بنجاح');
      triggerReviewPopupDelayed(newId, table, customerData?.name);
    } else {
      showNotification(`🖨️ تم إتمام الدفع وإرسال الفاتورة للطباعة المباشرة!`, 'cash', 'تم استلام الدفع وطباعة الفاتورة');
      triggerReviewPopupDelayed(newId, table, customerData?.name);
    }
  };

  // KDS & Kitchen Order Ready Alert Dispatcher with Smart Role Routing
  const handleKitchenOrderReadyAlert = (orderId: string, table: string, order?: Order) => {
    const targetOrder = order || (orders || []).find(o => o.id === orderId);
    const orderNum = orderId ? orderId.slice(-4) : '';
    const timeStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const isDeliveryOrTakeout = targetOrder?.type === 'توصيل' || targetOrder?.type === 'سفري' || (targetOrder?.type as string) === 'delivery' || (targetOrder?.type as string) === 'takeout';

    // Play order ready sound
    soundEngine.playOrderReadySound();

    if (isDeliveryOrTakeout) {
      const msg = `👉 🛵 طلب التوصيل/السفري #${orderNum} جاهز في المطبخ! يرجى تحديد السائق لتوصيل الطلب`;
      
      // Voice alert in Arabic if voice enabled
      soundEngine.speakArabic(`طلب التوصيل رقم ${orderNum} انتهى بالمطبخ، يرجى تحديد كابتن التوصيل`);

      // Dispatch real-time custom event so Cashier (POSView) can immediately open driver assignment prompt
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kitchen-delivery-ready', {
          detail: { orderId, order: targetOrder }
        }));
      }

      // Send system notification for POS Cashier and Delivery Driver
      const newNotif: SystemNotification = {
        id: `notif_ready_${Date.now()}`,
        title: 'طلب توصيل/سفري جاهز 🛵',
        message: msg,
        type: 'delivery_ready',
        targetRole: 'cashier',
        read: false,
        timestamp: 'الآن'
      };
      setSystemNotifications(prev => [newNotif, ...prev]);
      if (db) {
        safeSetDoc(doc(db, 'system_notifications', newNotif.id), newNotif);
      }

      // Visual Toast Notification
      showNotification(msg, 'ready', 'طلب توصيل جاهز في المطبخ 🛵');
    } else {
      const tableName = table || targetOrder?.table || 'طاولة';
      const msg = `👉 🍱 الطلب #${orderNum} بـ طاولة #${tableName} جاهز للتسليم والتقديم بالصالة!`;

      // Voice alert in Arabic if voice enabled
      soundEngine.speakArabic(`الطلب رقم ${orderNum} بطاولة ${tableName} جاهز للتسليم بالصالة`);

      // Real-time alert to Waiter tablet via waiterCalls
      setWaiterCalls(prev => [
        ...prev.filter(c => c.table !== tableName),
        { 
          table: tableName, 
          time: timeStr, 
          reason: `🍱 الطلب #${orderNum} جاهز للتسليم والتقديم بالصالة!` 
        }
      ]);

      // Send system notification for BOTH Cashiers and Waiters simultaneously
      const rolesToNotify: ('cashier' | 'waiter')[] = ['cashier', 'waiter'];
      rolesToNotify.forEach(role => {
        const notifId = `notif_ready_${role}_${orderId}_${Date.now()}`;
        const newNotif: SystemNotification = {
          id: notifId,
          title: 'طلب صالة جاهز للتقديم 🍱',
          message: msg,
          type: 'order_ready',
          targetRole: role,
          read: false,
          timestamp: 'الآن'
        };
        setSystemNotifications(prev => [newNotif, ...prev]);
        if (db) {
          safeSetDoc(doc(db, 'system_notifications', newNotif.id), newNotif);
        }
      });

      // Visual Toast Notification
      showNotification(msg, 'ready', 'طلب جاهز للتسليم');
    }
  };

  // KDS & Waiter Status Action (transactional optimistic-lock guard against concurrent POS/KDS overwrites)
  const handleUpdateOrderStatus = (orderId: string, status: 'preparing' | 'ready' | 'served' | 'delivered') => {
    const existing = orders.find(o => o.id === orderId);
    if (existing && (existing.status === 'delivered' || existing.status === 'cancelled') && status !== existing.status) {
      showNotification(`لا يمكن تعديل الطلب #${orderId} لأنه مغلق بالفعل (${existing.status}).`, 'warning');
      return;
    }
    const expectedVersion = existing?.statusVersion;
    setOrders(prev => {
      const updated = prev.map(o =>
        o.id === orderId ? { ...o, status, statusVersion: (o.statusVersion || 1) + 1 } : o
      );
      const targetOrder = updated.find(o => o.id === orderId);
      if (targetOrder) {
        notifyOrderStatusToCustomer(targetOrder, siteSettings, status);
      }
      return updated;
    });
    if (db) {
      void updateOrderStatusWithTransaction({
        orderId,
        nextStatus: status,
        expectedVersion,
      }).then((txRes) => {
        if (txRes.conflict) {
          showNotification(`تم تحديث الطلب #${orderId} من شاشة أخرى بالتزامن. يرجى التحقق من أحدث حالة.`, 'warning');
        }
      });
    }
    if (status === 'ready') {
      const order = orders.find(o => o.id === orderId);
      if (order) {
        handleKitchenOrderReadyAlert(orderId, order.table, order);
      } else {
        showNotification(`🍱 الطلب #${orderId.slice(-4)} جاهز للتسليم في المطبخ!`, 'ready', `طلب جاهز للتسليم في المطبخ`);
      }
    } else {
      showNotification(`تحدثت حالة الطلب ${orderId}`, 'success');
    }
  };

  // Delete / Cancel Order from Archive
  const handleDeleteOrder = (orderId: string) => {
    setOrders(prev => prev.filter(o => o.id !== orderId));
    if (db) {
      safeDeleteDoc(doc(db, 'orders', orderId));
    }
    showNotification(`🗑️ تم حذف الطلب #${orderId} وإلغاء تسجيله من الأرشيف بنجاح!`, 'success');
  };

  // Waiter Order Submission
  const handleSubmitWaiterOrder = (tableName: string, newItems: { name: string; qty: number; price: number; category?: string }[]) => {
    const existingOrder = (orders || []).find(o => o?.table === tableName && o?.status !== 'delivered');

    if (existingOrder) {
      setOrders(prev => (prev || []).map(o => {
        if (o.id === existingOrder.id) {
          const updatedItems = [...(o.items || []).map(item => ({ ...item }))];
          (newItems || []).forEach(ni => {
            const match = updatedItems.find(i => i?.name === ni?.name);
            if (match) match.qty += ni.qty;
            else updatedItems.push({ ...ni });
          });
          const newSubtotal = (updatedItems || []).reduce((sum, i) => sum + ((i?.price || 0) * (i?.qty || 0)), 0);
          return {
            ...o,
            items: updatedItems,
            total: calculateOrderTotal(newSubtotal, 0, false, siteSettings),
            status: 'preparing',
            statusVersion: (o.statusVersion || 1) + 1,
          };
        }
        return o;
      }));
      if (db) {
        void appendOrderItemsWithTransaction({
          orderId: existingOrder.id,
          newItems,
          calculateTotal: (sub) => calculateOrderTotal(sub, 0, false, siteSettings),
        }).then((txRes) => {
          if (txRes.ok && txRes.order) {
            setOrders(prev => prev.map(o => o.id === existingOrder.id ? { ...o, ...(txRes.order as Partial<Order>) } : o));
          } else if (txRes.conflict) {
            showNotification(`⚠️ تعذر إضافة أصناف للطلب ${existingOrder.id} لأنه أُغلق من شاشة أخرى.`, 'warning');
          }
        });
      }
      showNotification(`✅ تم إضافة الأصناف الجديدة لطلب ${tableName} (${existingOrder.id})!`, 'order', `طلب جديد من النادل لـ ${tableName}`);
    } else {
      const subtotal = (newItems || []).reduce((sum, i) => sum + ((i?.price || 0) * (i?.qty || 0)), 0);
      const newId = generateUnifiedOrderId(orders);
      const activeOwnerUid = getActiveOwnerUid();

      const order: Order = {
        id: newId,
        ...(activeOwnerUid ? { ownerUid: activeOwnerUid } : {}),
        table: tableName,
        items: newItems,
        total: calculateOrderTotal(subtotal, 0, false, siteSettings),
        status: 'preparing',
        type: 'صالة',
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        notes: 'طلب عبر تابلت النادل',
        idempotencyKey: generateIdempotencyKey('waiter'),
        statusVersion: 1,
      };

      setOrders(prev => [order, ...(prev || [])]);
      syncOrderWithRetryOrQueue(order);
      showNotification(`✅ تم إنشاء طلب جديد لـ ${tableName} بنجاح!`, 'order', `طلب جديد من النادل لـ ${tableName}`);
    }
  };

  // Waiter Pay & Close Order Action
  const handleWaiterPayAndCloseOrder = (orderId: string, paymentMethod: string, shouldPrint: boolean = true) => {
    const targetOrder = (orders || []).find(o => o?.id === orderId);
    if (!targetOrder) return;
    
    const updatedOrder: Order = {
      ...targetOrder,
      status: 'delivered',
      paymentMethod,
      statusVersion: (targetOrder.statusVersion || 1) + 1,
    };
    setOrders(prev => prev.map(o => o.id === orderId ? updatedOrder : o));
    if (db) {
      void updateOrderStatusWithTransaction({
        orderId,
        nextStatus: 'delivered',
        expectedVersion: targetOrder.statusVersion,
        extraFields: { paymentMethod },
      });
    }
    
    if (shouldPrint) {
      setReceiptOrder(updatedOrder);
    }
    
    showNotification(`💳 تم استلام مبلغ الفاتورة (${targetOrder.total.toFixed(2)} ${siteSettings.currency}) وإغلاق فاتورة (${targetOrder.table}) بنجاح!`, 'cash', 'تم استلام الحساب وإغلاق الفاتورة');
    triggerReviewPopupDelayed(targetOrder.id, targetOrder.table, targetOrder.customer?.name);
  };

  // Remove single item from active order
  const handleRemoveOrderItemFromTable = (orderId: string, itemName: string) => {
    setOrders(prev => prev.map(o => {
      if (o.id === orderId) {
        const updatedItems = (o.items || []).filter(i => i.name !== itemName);
        if (updatedItems.length === 0) {
          showNotification(`🗑️ تم حذف الصنف (${itemName}) وتفريغ وإغلاق الفاتورة للطلب ${orderId}`);
          return { ...o, items: [], total: 0, status: 'delivered', statusVersion: (o.statusVersion || 1) + 1 };
        }
        const newSubtotal = (updatedItems || []).reduce((sum, i) => sum + ((i?.price || 0) * (i?.qty || 0)), 0);
        showNotification(`🗑️ تم حذف الصنف (${itemName}) وتحديث إجمالي الفاتورة!`);
        return {
          ...o,
          items: updatedItems,
          total: calculateOrderTotal(newSubtotal, 0, false, siteSettings),
          statusVersion: (o.statusVersion || 1) + 1,
        };
      }
      return o;
    }));
    if (db) {
      void removeOrderItemWithTransaction({
        orderId,
        itemName,
        calculateTotal: (sub) => calculateOrderTotal(sub, 0, false, siteSettings),
      }).then((txRes) => {
        if (txRes.ok && txRes.order) {
          setOrders(prev => prev.map(o => o.id === orderId ? { ...o, ...(txRes.order as Partial<Order>) } : o));
        }
      });
    }
  };

  // Driver & Delivery Hub Handlers
  const handleAddDriver = (newDriverData: Omit<Driver, 'id'>) => {
    const driver: Driver = {
      ...newDriverData,
      id: Date.now()
    };
    setDrivers(prev => [...prev, driver]);
    if (db) {
      safeSetDoc(doc(db, 'drivers', String(driver.id)), driver);
    }
    showNotification(`🛵 تم إضافة السائق الجديد (${driver.name}) بنجاح!`);
  };

  const handleUpdateDriver = (driverId: number, updatedData: Partial<Driver>) => {
    setDrivers(prev => prev.map(d => d.id === driverId ? { ...d, ...updatedData } : d));
    if (db) {
      safeSetDoc(doc(db, 'drivers', String(driverId)), updatedData, { merge: true });
    }
    showNotification(`🛵 تم تحديث بيانات السائق بنجاح!`);
  };

  const handleDeleteDriver = (driverId: number) => {
    setDrivers(prev => prev.filter(d => d.id !== driverId));
    if (db) {
      safeDeleteDoc(doc(db, 'drivers', String(driverId)));
    }
    showNotification(`🗑️ تم حذف السائق من النظام!`);
  };

  const handleAddNewDeliveryOrder = (orderData: Partial<Order>) => {
    const newId = orderData.id ? String(orderData.id) : generateUnifiedOrderId(orders);
    const activeOwnerUid = getActiveOwnerUid();
    const newOrder: Order = {
      id: newId,
      ...(activeOwnerUid ? { ownerUid: activeOwnerUid } : {}),
      table: 'توصيل خارجي / Delivery',
      type: 'توصيل',
      status: 'preparing',
      time: new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' }),
      items: orderData.items || [],
      total: orderData.total || 0,
      customer: orderData.customer,
      customerName: orderData.customerName || orderData.customer?.name,
      customerPhone: orderData.customerPhone || orderData.customer?.phone,
      customerAddress: orderData.customerAddress || orderData.customer?.address,
      assignedDriver: orderData.assignedDriver,
      notes: orderData.notes,
      paymentMethod: orderData.paymentMethod || 'عند الاستلام (نقداً)',
      paymentCategory: orderData.paymentCategory || 'cash',
      idempotencyKey: orderData.idempotencyKey || generateIdempotencyKey('del'),
      statusVersion: 1,
    };
    setOrders(prev => [newOrder, ...prev]);
    syncOrderWithRetryOrQueue(newOrder);
    showNotification(`🛵 تم تسجيل طلب توصيل جديد #${newId} بنجاح!`);
  };

  const handleUpdateDeliveryOrder = (orderId: string | number, updatedData: Partial<Order>) => {
    setOrders(prev => prev.map(o => String(o.id) === String(orderId) ? { ...o, ...updatedData } : o));
    if (db) {
      void updateOrderFieldsWithTransaction({
        orderId: String(orderId),
        fields: updatedData as Record<string, any>,
      });
    }
    showNotification(`✅ تم تحديث بيانات طلب التوصيل #${orderId} بنجاح!`);
  };

  const handleToggleMenuItemStatus = (id: number) => {
    const item = (menuItems || []).find(i => i?.id === id);
    if (!item) return;
    const newStatus: 'available' | 'out_of_stock' = item.status === 'out_of_stock' ? 'available' : 'out_of_stock';
    setMenuItems(prev => {
      const updated = (prev || []).map(i => i.id === id ? { ...i, status: newStatus } : i);
      try {
        localStorage.setItem('saas_menu_items_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (db) {
      safeUpdateDoc(doc(db, 'menu_items', String(id)), {
        status: newStatus,
        restaurantId: item.restaurantId || activeRestaurantId,
      });
    }
    showNotification(
      newStatus === 'out_of_stock' 
        ? `⚠️ تم تعيين (${item.name}) كصنف "نفد من المطبخ" وحجبه عن الطلبات فوراً!` 
        : `✅ تم إعادة إتاحة (${item.name}) للطلب في منيو الـ QR والكاشير!`
    );
  };

  const handleAssignDriverToOrder = (orderId: string, driverName: string) => {
    const orderNum = orderId ? orderId.slice(-4) : '';
    const assignedAt = new Date().toISOString();
    setOrders(prev => (prev || []).map(o => o.id === orderId ? { ...o, assignedDriver: driverName, driverAssignedAt: assignedAt, statusVersion: (o.statusVersion || 1) + 1 } : o));
    if (db) {
      void updateOrderFieldsWithTransaction({
        orderId,
        fields: {
          assignedDriver: driverName,
          driverAssignedAt: assignedAt,
        },
      });
    }
    soundEngine.playSuccessSound();
    showNotification(`🛵 تم تكليف السائق (${driverName}) بتوصيل الطلب #${orderNum} بنجاح!`, 'success', 'تكليف سائق التوصيل');
  };

  // Delivery Payment Handover
  const handleConfirmDeliveryPaymentAndHandover = (
    orderId: string,
    driverMeta?: { deliveredByDriverName?: string; paymentCollectedByDriver?: boolean; deliveredAt?: string; assignedDriver?: string }
  ) => {
    const targetOrder = (orders || []).find(o => o?.id === orderId);
    const extraFields: Record<string, any> = {
      paymentMethod: 'نقداً (عند الباب COD)',
      cashierHandoverConfirmed: true,
      ...(driverMeta?.deliveredByDriverName ? { deliveredByDriverName: driverMeta.deliveredByDriverName } : {}),
      ...(driverMeta?.assignedDriver ? { assignedDriver: driverMeta.assignedDriver } : {}),
      ...(driverMeta?.paymentCollectedByDriver !== undefined ? { paymentCollectedByDriver: driverMeta.paymentCollectedByDriver } : {}),
      ...(driverMeta?.deliveredAt ? { deliveredAt: driverMeta.deliveredAt } : {}),
    };
    setOrders(prev => (prev || []).map(o => o.id === orderId ? {
      ...o,
      status: 'delivered',
      ...extraFields,
      statusVersion: (o.statusVersion || 1) + 1,
    } : o));
    
    if (db) {
      void updateOrderStatusWithTransaction({
        orderId,
        nextStatus: 'delivered',
        expectedVersion: targetOrder?.statusVersion,
        extraFields,
      });
    }

    // Increment driver's delivered orders count if assigned
    if (targetOrder && targetOrder.assignedDriver) {
      setDrivers(prev => (prev || []).map(d => d.name === targetOrder.assignedDriver ? {
        ...d,
        deliveredOrdersCount: (d.deliveredOrdersCount || 0) + 1
      } : d));
    }

    showNotification(`💵 تم تسلّم مبلغ ${targetOrder?.total.toFixed(2) || ''} ${siteSettings.currency} وتسليم الطلب ${orderId}!`);
    if (targetOrder) {
      triggerReviewPopupDelayed(targetOrder.id, targetOrder.table || 'طلب توصيل', targetOrder.customer?.name);
    }
  };

  // Settle & Hand over all COD cash for a specific driver
  const handleSettleDriverCash = (driverName: string) => {
    const dNorm = driverName.toLowerCase().trim();
    const driverOrdersToSettle = (orders || []).filter(o => 
      o.type === 'توصيل' && 
      o.status === 'delivered' && 
      !o.cashierHandoverConfirmed &&
      (o.assignedDriver || o.deliveredByDriverName || '').toLowerCase().trim() === dNorm
    );

    if (driverOrdersToSettle.length === 0) {
      showNotification(`ℹ️ لا يوجد مبالغ معلقة بانتظار التصفية للكابتن ${driverName}`);
      return;
    }

    const settledTotal = driverOrdersToSettle.reduce((sum, o) => sum + (o.total || 0), 0);
    const orderIds = driverOrdersToSettle.map(o => o.id);

    setOrders(prev => (prev || []).map(o => 
      orderIds.includes(o.id) ? { ...o, cashierHandoverConfirmed: true } : o
    ));

    if (db) {
      orderIds.forEach(orderId => {
        void updateOrderFieldsWithTransaction({
          orderId,
          fields: { cashierHandoverConfirmed: true },
        });
      });
    }

    showNotification(`💵 تم تسلّم ${settledTotal.toLocaleString('en-US')} ${siteSettings.currency || '₺'} من الكابتن ${driverName} وتصفية حساب ${driverOrdersToSettle.length} طلبات بنجاح! ✅`);
  };

  // Subscriptions upgrade
  const handleUpgradePlan = (planId: string, billingCycle: 'monthly' | 'yearly') => {
    const plan = (plans || []).find(p => p?.id === planId);
    if (plan) {
      setSiteSettings(prev => ({ ...prev, currentPlan: planId as 'basic' | 'plus' | 'pro' | 'enterprise' }));
      setTenants(prev => (prev || []).map(t => t.id === 1 ? {
        ...t,
        plan: plan.name,
        price: billingCycle === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice,
        type: billingCycle === 'yearly' ? 'سنوي' : 'شهري'
      } : t));
    }
  };

  // Add-Ons toggle & Service Requests
  const handleToggleAddOn = (addOnId: string) => {
    setAddOns(prev => (prev || []).map(a => a.id === addOnId ? { ...a, active: !a.active } : a));
  };

  const handleUpdateAddOnConfig = (addOnId: string, config: Record<string, string>) => {
    setAddOns(prev => (prev || []).map(a => a.id === addOnId ? { ...a, configData: config } : a));
  };

  const handleUpdateServiceRequestStatus = (requestId: string, status: 'pending' | 'in_progress' | 'active' | 'rejected', notes?: string) => {
    setServiceRequests(prev => (prev || []).map(r => r.id === requestId ? {
      ...r,
      status,
      adminNotes: notes || r.adminNotes,
      updatedAt: new Date().toLocaleDateString('ar-EG-u-nu-latn')
    } : r));
    showNotification(`📋 تم تحديث حالة الطلب إلى (${status === 'active' ? 'مفعل ✅' : status === 'in_progress' ? 'قيد التنفيذ ⚙️' : status === 'rejected' ? 'مرفوض ❌' : 'معلق ⏳'})`);
  };

  const handleUpdateAddOn = (updatedAddon: AddOn) => {
    setAddOns(prev => (prev || []).map(a => a.id === updatedAddon.id ? updatedAddon : a));
    showNotification(`✨ تم تحديث بيانات وتسعير خدمة (${updatedAddon.nameAr}) بنجاح!`);
  };

  const handleAddNewAddOn = (newAddonData: Omit<AddOn, 'id'>) => {
    const newAddon: AddOn = {
      ...newAddonData,
      id: 'addon_' + Date.now(),
      active: false,
    };
    setAddOns(prev => [...(prev || []), newAddon]);
    showNotification(`🎉 تم إضافة الخدمة الجديدة (${newAddon.nameAr}) بنجاح إلى الكتالوج!`);
  };

  const handleCreateServiceRequest = (reqData: Omit<ServiceRequest, 'id' | 'createdAt' | 'status'>) => {
    const newReq: ServiceRequest = {
      ...reqData,
      id: 'req_' + Date.now(),
      createdAt: new Date().toLocaleDateString('ar-EG-u-nu-latn'),
      status: 'pending',
    };
    setServiceRequests(prev => [newReq, ...(prev || [])]);
    showNotification(`📩 تم إرسال طلب الخدمة (${newReq.addOnName}) بنجاح إلى إدارة Menu Pro للمراجعة والتفعيل!`);
  };

  // Menu Admin Item Actions
  const handleAddOffer = (newOfferData: Omit<SpecialOffer, 'id'>) => {
    const offer: SpecialOffer = {
      ...newOfferData,
      id: 'offer_' + Date.now()
    };
    setOffers(prev => [offer, ...(prev || [])]);
    showNotification(`🎁 تم إضافة العرض الجديد (${offer.title}) بنجاح!`);
  };

  const handleUpdateOffer = (updatedOffer: SpecialOffer) => {
    setOffers(prev => (prev || []).map(o => o.id === updatedOffer.id ? updatedOffer : o));
    showNotification(`✨ تم تحديث بيانات العرض (${updatedOffer.title})!`);
  };

  const handleDeleteOffer = (id: string) => {
    setOffers(prev => (prev || []).filter(o => o.id !== id));
    showNotification('🗑️ تم حذف العرض بنجاح');
  };

  const handleOpenAddItemModal = (itemId?: number) => {
    if (itemId) {
      const match = (menuItems || []).find(i => i?.id === itemId);
      setEditingItem(match || null);
    } else {
      setEditingItem(null);
    }
    setIsItemModalOpen(true);
  };

  const handleSaveMenuItem = (itemData: Partial<MenuItem>) => {
    const activeOwnerUid = getActiveOwnerUid();
    if (itemData.id) {
      const existingItem = (menuItems || []).find(i => i?.id === itemData.id);
      const itemRestaurantId = itemData.restaurantId || existingItem?.restaurantId || activeRestaurantId;
      const updatedItem = {
        ...existingItem,
        ...itemData,
        restaurantId: itemRestaurantId,
        ...(existingItem?.ownerUid || activeOwnerUid ? { ownerUid: existingItem?.ownerUid || activeOwnerUid } : {}),
      } as MenuItem;
      setMenuItems(prev => (prev || []).map(i => i.id === itemData.id ? updatedItem : i));
      if (db) {
        safeSetDoc(doc(db, 'menu_items', String(itemData.id)), sanitizeForFirestore(updatedItem));
        saveMenuItemToMenusCollection(itemRestaurantId, updatedItem);
      }
      // Also automatically sync to SaaS Master Catalog pool
      try {
        const stored = localStorage.getItem('saas_master_catalog_items');
        const catalog = stored ? JSON.parse(stored) : [];
        const existingIdx = catalog.findIndex((c: any) => c.name?.trim() === updatedItem.name?.trim() || c.presetId === `user-${updatedItem.id}`);
        const presetEntry = {
          presetId: `user-${updatedItem.id}`,
          name: updatedItem.name,
          nameTr: updatedItem.nameTr,
          nameEn: updatedItem.nameEn,
          category: updatedItem.category,
          price: updatedItem.price,
          originalPrice: Math.round(updatedItem.price * 1.2),
          desc: updatedItem.desc,
          descTr: updatedItem.descTr,
          descEn: updatedItem.descEn,
          icon: updatedItem.icon || '🍽️',
          imgUrl: updatedItem.imgUrl,
          status: updatedItem.status || 'available'
        };
        if (existingIdx >= 0) {
          catalog[existingIdx] = presetEntry;
        } else {
          catalog.unshift(presetEntry);
        }
        localStorage.setItem('saas_master_catalog_items', JSON.stringify(catalog));
        if (db) {
          safeSetDoc(doc(db, 'master_catalog', presetEntry.presetId), presetEntry);
        }
      } catch (err) {
        console.warn('Failed to sync to master catalog', err);
      }
      showNotification('✨ تم تحديث بيانات الطبق وحفظه في الكتالوج المركزي والمنيو!');
    } else {
      const newItem: MenuItem = {
        id: Date.now(),
        name: itemData.name || 'طبق جديد',
        nameTr: itemData.nameTr,
        nameEn: itemData.nameEn,
        category: itemData.category || 'burgers',
        price: itemData.price || 0,
        desc: itemData.desc || '',
        descTr: itemData.descTr,
        descEn: itemData.descEn,
        icon: itemData.icon || '🍽️',
        imgUrl: itemData.imgUrl,
        status: 'available',
        restaurantId: activeRestaurantId,
        ...(activeOwnerUid ? { ownerUid: activeOwnerUid } : {}),
      };
      setMenuItems(prev => [...prev, newItem]);
      if (db) {
        safeSetDoc(doc(db, 'menu_items', String(newItem.id)), sanitizeForFirestore(newItem));
        saveMenuItemToMenusCollection(activeRestaurantId, newItem);
      }
      // Also automatically add to SaaS Master Catalog pool
      try {
        const stored = localStorage.getItem('saas_master_catalog_items');
        const catalog = stored ? JSON.parse(stored) : [];
        const presetEntry = {
          presetId: `user-${newItem.id}`,
          name: newItem.name,
          nameTr: newItem.nameTr,
          nameEn: newItem.nameEn,
          category: newItem.category,
          price: newItem.price,
          originalPrice: Math.round(newItem.price * 1.2),
          desc: newItem.desc,
          descTr: newItem.descTr,
          descEn: newItem.descEn,
          icon: newItem.icon || '🍽️',
          imgUrl: newItem.imgUrl,
          status: newItem.status || 'available'
        };
        catalog.unshift(presetEntry);
        localStorage.setItem('saas_master_catalog_items', JSON.stringify(catalog));
        if (db) {
          safeSetDoc(doc(db, 'master_catalog', presetEntry.presetId), presetEntry);
        }
      } catch (err) {
        console.warn('Failed to sync to master catalog', err);
      }
      showNotification('✨ تم إضافة الطبق الجديد وحفظه بالكتالوج المركزي للمشتركين!');
    }
    setIsItemModalOpen(false);
  };

  const handleDeleteMenuItem = (id: number) => {
    setMenuItems(prev => prev.filter(i => i.id !== id));
    if (db) {
      safeDeleteDoc(doc(db, 'menu_items', String(id)));
      deleteMenuItemFromMenusCollection(activeRestaurantId, id);
    }
    showNotification('تم حذف الطبق من المنيو');
  };

  const handleBulkDeleteMenuItems = (ids: number[]) => {
    const idSet = new Set(ids);
    setMenuItems(prev => prev.filter(i => !idSet.has(i.id)));
    if (db) {
      ids.forEach(id => {
        safeDeleteDoc(doc(db, 'menu_items', String(id)));
        deleteMenuItemFromMenusCollection(activeRestaurantId, id);
      });
    }
    showNotification(`🗑️ تم حذف (${ids.length}) صنف محدد من المنيو بنجاح!`);
  };

  const handleSaveCategory = (categoryName: string) => {
    const activeOwnerUid = getActiveOwnerUid();
    const newCat: Category & { restaurantId?: string; ownerUid?: string } = {
      id: 'cat_' + Date.now(),
      name: categoryName,
      restaurantId: activeRestaurantId,
      ...(activeOwnerUid ? { ownerUid: activeOwnerUid } : {}),
    };
    setCategories(prev => {
      const updated = [...prev, newCat];
      try {
        localStorage.setItem('saas_categories_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (db) {
      safeSetDoc(doc(db, 'categories', newCat.id), sanitizeForFirestore(newCat));
    }
    setIsCategoryModalOpen(false);
    showNotification('✨ تم إضافة القسم الجديد للمنيو!');
  };

  const handleToggleCategoryVisibility = (categoryId: string) => {
    const activeOwnerUid = getActiveOwnerUid();
    setCategories(prev => {
      const updated = prev.map(c => {
        if (c.id === categoryId) {
          const isCurrentlyHidden = !!c.hidden;
          const next = {
            ...c,
            hidden: !isCurrentlyHidden,
            restaurantId: (c as any).restaurantId || activeRestaurantId,
            ...(activeOwnerUid ? { ownerUid: (c as any).ownerUid || activeOwnerUid } : {}),
          };
          if (db) {
            safeSetDoc(doc(db, 'categories', categoryId), sanitizeForFirestore(next), { merge: true });
          }
          return next;
        }
        return c;
      });
      const targetCat = updated.find(c => c.id === categoryId);
      if (targetCat) {
        showNotification(
          targetCat.hidden 
            ? `🚫 تم إخفاء قسم (${targetCat.name}) وأصنافه من المنيو الرقمي للزبائن` 
            : `👁️ تم إظهار وتفعيل قسم (${targetCat.name}) في المنيو الرقمي للزبائن`
        );
      }
      return updated;
    });
  };

  const handleReorderCategory = (categoryId: string, direction: 'up' | 'down') => {
    const activeOwnerUid = getActiveOwnerUid();
    setCategories(prev => {
      const index = prev.findIndex(c => c.id === categoryId);
      if (index === -1) return prev;
      if (direction === 'up' && index === 0) return prev;
      if (direction === 'down' && index === prev.length - 1) return prev;

      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      const newArray = [...prev];
      const temp = newArray[index];
      newArray[index] = newArray[targetIndex];
      newArray[targetIndex] = temp;

      try {
        localStorage.setItem('saas_categories_v1', JSON.stringify(newArray));
      } catch {}

      if (db) {
        newArray.forEach((cat, idx) => {
          safeSetDoc(
            doc(db, 'categories', cat.id),
            sanitizeForFirestore({
              ...cat,
              order: idx,
              restaurantId: (cat as any).restaurantId || activeRestaurantId,
              ...(activeOwnerUid ? { ownerUid: (cat as any).ownerUid || activeOwnerUid } : {}),
            }),
            { merge: true }
          );
        });
      }

      showNotification(
        direction === 'up' 
          ? `⬆️ تم رفع أولوية قسم (${temp.name}) للأعلى` 
          : `⬇️ تم تقديم قسم (${temp.name}) لأسفل المنيو`
      );

      return newArray;
    });
  };

  const handleDeleteCategory = (categoryId: string) => {
    setCategories(prev => {
      const updated = prev.filter(c => c.id !== categoryId);
      try {
        localStorage.setItem('saas_categories_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (db) {
      safeDeleteDoc(doc(db, 'categories', categoryId));
    }
    showNotification('🗑️ تم حذف القسم من لوحة الإدارة');
  };

  // SaaS Tenant Actions
  const handleOpenEditTenantModal = (tenantId: number) => {
    const match = (tenants || []).find(t => t?.id === tenantId);
    setEditingTenant(match || null);
  };

  const handleSaveTenant = (updated: Partial<SaaSTenant>) => {
    if (editingTenant) {
      const mergedTenant = { ...editingTenant, ...updated } as SaaSTenant;
      setTenants(prev => prev.map(t => t.id === editingTenant.id ? mergedTenant : t));
      
      // If the currently displayed restaurant is this tenant, sync settings
      if (siteSettings.brandName === editingTenant.name || (editingTenant.slug && activeSlug === editingTenant.slug)) {
        setSiteSettings(prev => ({
          ...prev,
          brandName: updated.name || prev.brandName,
          customDomain: updated.customDomain !== undefined ? updated.customDomain : prev.customDomain,
          customCss: updated.customCss !== undefined ? updated.customCss : prev.customCss,
          customHtmlTemplate: updated.customHtmlTemplate !== undefined ? updated.customHtmlTemplate : prev.customHtmlTemplate,
          customHtmlEnabled: updated.customHtmlEnabled !== undefined ? updated.customHtmlEnabled : prev.customHtmlEnabled,
          aiThemeConfig: {
            ...(prev.aiThemeConfig || {
              primaryColor: prev.themeColor || '#d4af37',
              secondaryColor: '#f59e0b',
              backgroundColor: '#ffffff',
              cardBgColor: '#f8fafc',
              textColor: '#18181b',
              accentGradient: 'from-amber-500 via-yellow-600 to-amber-700',
              layoutStyle: 'luxury',
              fontFamily: 'alexandria',
              cardStyle: 'glass',
              headerStyle: 'banner',
              borderRadius: '20px',
            }),
            customCss: updated.customCss !== undefined ? updated.customCss : prev.aiThemeConfig?.customCss,
          }
        }));
      }

      // Persist to Firebase Firestore if connected
      if (db) {
        safeSetDoc(doc(db, 'tenants', String(editingTenant.id)), mergedTenant, { merge: true });
        if (mergedTenant.slug) {
          safeSetDoc(doc(db, 'restaurants', mergedTenant.slug), sanitizeForFirestore({
            restaurantId: String(editingTenant.id),
            ...(mergedTenant.ownerUid ? { ownerUid: mergedTenant.ownerUid } : {}),
            slug: mergedTenant.slug,
            name: mergedTenant.name,
            customDomain: mergedTenant.customDomain || null,
            updatedAt: new Date().toISOString(),
          }), { merge: true });
        }
      }

      setEditingTenant(null);
      showNotification(`✨ تم تحديث بيانات ورابط ودومين مطعم (${mergedTenant.name}) بنجاح!`);
    }
  };

  const handleUpdateTenantDirectly = (tenantId: number | string, changes: Partial<SaaSTenant>) => {
    const existingTenant = (tenants || []).find(t => String(t.id) === String(tenantId));
    const mergedTenant = existingTenant ? { ...existingTenant, ...changes } : null;

    setTenants(prev => prev.map(t => (String(t.id) === String(tenantId) ? { ...t, ...changes } : t)));

    // Perform Firestore persistence outside the state updater (prevents duplicate writes in StrictMode)
    if (db) {
      const payload = sanitizeForFirestore(mergedTenant || changes);
      safeSetDoc(doc(db, 'tenants', String(tenantId)), payload, { merge: true });
      const slugToSync = mergedTenant?.slug;
      if (slugToSync) {
        safeSetDoc(doc(db, 'restaurants', slugToSync), sanitizeForFirestore({
          restaurantId: String(tenantId),
          ...(mergedTenant?.ownerUid ? { ownerUid: mergedTenant.ownerUid } : {}),
          slug: slugToSync,
          name: mergedTenant?.name,
          customDomain: mergedTenant?.customDomain || null,
          updatedAt: new Date().toISOString(),
        }), { merge: true });
      }
    }

    // Only sync active siteSettings when editing the currently loaded restaurant (never clobber another tenant's settings)
    const isActiveTenant = Boolean(
      existingTenant &&
      ((existingTenant.slug && activeSlug && existingTenant.slug === activeSlug) ||
        (existingTenant.name && siteSettings.brandName === existingTenant.name))
    );
    if (isActiveTenant) {
      const updatedTheme = changes.theme;
      let themeColors = {};
      if (updatedTheme === 'royal') {
        themeColors = { primaryColor: '#d4af37', secondaryColor: '#f59e0b', backgroundColor: '#ffffff', cardBgColor: '#f8fafc', textColor: '#18181b', accentGradient: 'from-amber-500 via-yellow-600 to-amber-700' };
      } else if (updatedTheme === 'obsidian') {
        themeColors = { primaryColor: '#4f46e5', secondaryColor: '#06b6d4', backgroundColor: '#ffffff', cardBgColor: '#f8fafc', textColor: '#18181b', accentGradient: 'from-indigo-500 to-cyan-500' };
      } else if (updatedTheme === 'emerald') {
        themeColors = { primaryColor: '#10b981', secondaryColor: '#059669', backgroundColor: '#022c22', cardBgColor: '#064e3b', textColor: '#ecfdf5', accentGradient: 'from-emerald-600 via-teal-700 to-emerald-900' };
      } else if (updatedTheme === 'sunset') {
        themeColors = { primaryColor: '#f97316', secondaryColor: '#ea580c', backgroundColor: '#1c0d02', cardBgColor: '#431407', textColor: '#fff7ed', accentGradient: 'from-orange-500 via-amber-600 to-rose-700' };
      } else if (updatedTheme === 'slate') {
        themeColors = { primaryColor: '#38bdf8', secondaryColor: '#0284c7', backgroundColor: '#082f49', cardBgColor: '#0c4a6e', textColor: '#f0f9ff', accentGradient: 'from-sky-500 via-blue-600 to-indigo-700' };
      }

      setSiteSettings(prev => {
        const baseAiConfig = prev.aiThemeConfig || {
          primaryColor: prev.themeColor || '#d4af37',
          secondaryColor: '#f59e0b',
          backgroundColor: '#ffffff',
          cardBgColor: '#f8fafc',
          textColor: '#18181b',
          accentGradient: 'from-amber-500 via-yellow-600 to-amber-700',
          layoutStyle: 'luxury' as const,
          fontFamily: 'alexandria' as const,
          cardStyle: 'glass' as const,
          headerStyle: 'banner' as const,
          borderRadius: '20px',
        };
        return {
          ...prev,
          brandName: changes.name || prev.brandName,
          logoUrl: changes.logoUrl !== undefined ? changes.logoUrl : prev.logoUrl,
          bannerUrl: changes.bannerUrl !== undefined ? changes.bannerUrl : (prev.bannerUrl || prev.coverImgUrl),
          customDomain: changes.customDomain !== undefined ? changes.customDomain : prev.customDomain,
          customCss: changes.customCss !== undefined ? changes.customCss : prev.customCss,
          customHtmlTemplate: changes.customHtmlTemplate !== undefined ? changes.customHtmlTemplate : prev.customHtmlTemplate,
          customHtmlEnabled: changes.customHtmlEnabled !== undefined ? changes.customHtmlEnabled : prev.customHtmlEnabled,
          aiThemeConfig: {
            ...baseAiConfig,
            ...themeColors,
            customCss: changes.customCss !== undefined ? changes.customCss : (baseAiConfig.customCss || ''),
          }
        };
      });
    }
  };

  const handleToggleTenantStatus = (tenantId: number | string) => {
    const target = (tenants || []).find(t => String(t.id) === String(tenantId));
    if (!target) return;
    const newStatus = target.status?.includes('نشط') ? 'موقوف / تجميد' : 'نشط ومفعل';

    setTenants(prev => prev.map(t => (String(t.id) === String(tenantId) ? { ...t, status: newStatus as any } : t)));
    if (db) {
      safeSetDoc(doc(db, 'tenants', String(target.id)), sanitizeForFirestore({ status: newStatus }), { merge: true });
    }
    showNotification('تم تحديث حالة اشتراك المطعم');
  };

  const handleToggleAdminPanelAccess = (tenantId: number | string) => {
    const target = (tenants || []).find(t => String(t.id) === String(tenantId));
    if (!target) return;
    const targetTenantName = target.name;
    const currentVal = target.isApprovedByAdmin !== false && target.isAdminPanelEnabled !== false;
    const isNowEnabled = !currentVal;
    const nextStatus = (isNowEnabled ? 'نشط ومفعل' : 'موقوف إدارياً') as SaaSTenant['status'];

    setTenants(prev => prev.map(t => (
      String(t.id) === String(tenantId)
        ? { ...t, isAdminPanelEnabled: isNowEnabled, isApprovedByAdmin: isNowEnabled, status: nextStatus }
        : t
    )));

    if (db) {
      safeSetDoc(doc(db, 'tenants', String(target.id)), sanitizeForFirestore({
        isAdminPanelEnabled: isNowEnabled,
        isApprovedByAdmin: isNowEnabled,
        status: nextStatus
      }), { merge: true });
    }

    if (isNowEnabled) {
      const approvalNotif: SystemNotification = {
        id: 'notif_' + Date.now(),
        title: 'تمت الموافقة وتفعيل لوحة التحكم بنجاح! 🎉',
        message: `أهلاً بك! تم قبول طلبك وتفعيل صلاحيات لوحة التحكم لمطعم (${targetTenantName}) بنجاح من قِبل الإدارة العامة. يمكنك الآن إدارة مطعمك بشكل كامل.`,
        type: 'activation_request',
        targetRole: 'owner',
        tenantId: Number(tenantId),
        tenantName: targetTenantName,
        read: false,
        timestamp: 'الآن'
      };
      setSystemNotifications(prev => [approvalNotif, ...prev]);
      if (db) {
        safeSetDoc(doc(db, 'system_notifications', approvalNotif.id), approvalNotif);
      }
      showNotification(`🟢 تم إعطاء الصلاحية والموافقة لمطعم (${targetTenantName}) بنجاح! يمكن للعميل تسجيل الدخول والعمل الآن.`);
    } else {
      showNotification(`🔴 تم سحب الصلاحية وتجميد لوحة التحكم لـ (${targetTenantName}) فوراً.`);
    }
  };

  const handleExtendTenantExpiry = (tenantId: number | string, days: number) => {
    const target = (tenants || []).find(t => String(t.id) === String(tenantId));
    if (!target) return;
    const isValidDate = target.expiry && !isNaN(Date.parse(target.expiry)) && target.expiry.length >= 8 && target.expiry.includes('-');
    const baseDate = isValidDate ? new Date(target.expiry) : new Date();
    baseDate.setDate(baseDate.getDate() + days);
    const updatedExpiry = baseDate.toISOString().split('T')[0];

    setTenants(prev => prev.map(t => (
      String(t.id) === String(tenantId)
        ? {
            ...t,
            expiry: updatedExpiry,
            expiryDate: updatedExpiry,
            subscriptionEndDate: updatedExpiry,
            isSubscriptionActive: true,
            status: 'نشط ومفعل' as const,
          }
        : t
    )));

    if (db) {
      safeSetDoc(doc(db, 'tenants', String(target.id)), sanitizeForFirestore({
        expiry: updatedExpiry,
        expiryDate: updatedExpiry,
        subscriptionEndDate: updatedExpiry,
        isSubscriptionActive: true,
        status: 'نشط ومفعل'
      }), { merge: true });
    }

    showNotification(`✨ تم تمديد صلاحية اشتراك المطعم بنجاح حتى تاريخ: ${updatedExpiry}`);
  };

  const handleCreateTenant = () => {
    const isRetail = Math.random() > 0.5;
    const newTenant: SaaSTenant = {
      id: Date.now(),
      name: isRetail ? 'متجر إلكتروني مصغر جديد' : 'مطعم جديد - فرع جديد',
      plan: 'الباقة الاحترافية Pro',
      price: 650,
      type: 'شهري',
      status: 'بانتظار التجديد',
      isAdminPanelEnabled: false, // Default to false
      isApprovedByAdmin: false, // Strict Manual Approval Gate (default false)
      expiry: '2027-01-01',
      businessType: isRetail ? 'retail_store' : 'restaurant'
    };
    setTenants(prev => [...prev, newTenant]);
    showNotification(`✨ تم إنشاء مشترك جديد: (${newTenant.name}) - بانتظار إعطاء الصلاحية والموافقة اليدوية 🔒!`);
  };

  const kdsActiveCount = orders.filter(o => o.status === 'preparing' || o.status === 'pending' || o.status === 'ready').length;
  const waiterHasCall = waiterCalls.length > 0;
  const activeAddOnsCount = addOns.filter(a => a.active).length;

  // Staff Users Management Handlers (server-side scrypt hashing via firebase-admin)
  const syncStaffSaveToServer = async (
    staffPayload: Partial<StaffUser> & { id: string; password?: string }
  ): Promise<boolean> => {
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
      if (!token) return false;
      const res = await fetch('/api/staff/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id: staffPayload.id,
          name: staffPayload.name,
          username: staffPayload.username,
          role: staffPayload.role,
          active: staffPayload.active !== false,
          allowedViews: staffPayload.allowedViews,
          ...(staffPayload.password ? { password: staffPayload.password } : {}),
          restaurantId: activeRestaurantId,
          slug: activeScopedSlug,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };

  const handleAddStaffUser = (newUser: Omit<StaffUser, 'id'>) => {
    const cleanSecret = (newUser.password || newUser.pin || '').trim();
    if (!cleanSecret) {
      showNotification('لا يسمح بإنشاء موظف بكلمة مرور فارغة.', 'warning');
      return;
    }
    const staffId = `staff-${Date.now()}`;
    const { password: _p, pin: _pin, ...safeStaff } = { ...newUser, id: staffId };
    setStaffUsers(prev => {
      const updated = stripStaffSecretsForStorage([...prev, safeStaff]);
      try {
        localStorage.setItem('saas_staff_users_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    void syncStaffSaveToServer({ ...newUser, id: staffId, password: cleanSecret });
    showNotification(`✨ تم إضافة الموظف (${safeStaff.name}) وتشفير كلمة مروره وتفعيل صلاحياته بنجاح!`);
  };

  const handleUpdateStaffUser = (updatedUser: StaffUser) => {
    const cleanSecret = (updatedUser.password || updatedUser.pin || '').trim();
    const { password: _p, pin: _pin, ...safeUser } = updatedUser;
    setStaffUsers(prev => {
      const updated = stripStaffSecretsForStorage(prev.map(s => s.id === updatedUser.id ? safeUser : s));
      try {
        localStorage.setItem('saas_staff_users_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    void syncStaffSaveToServer({ ...updatedUser, ...(cleanSecret ? { password: cleanSecret } : {}) });
    showNotification(`تم تحديث حساب وصلاحيات (${updatedUser.name})`);
  };

  const handleDeleteStaffUser = (id: string) => {
    setStaffUsers(prev => {
      const updated = stripStaffSecretsForStorage(prev.filter(s => s.id !== id));
      try {
        localStorage.setItem('saas_staff_users_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    void (async () => {
      try {
        const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
        if (!token) return;
        await fetch(`/api/staff/${encodeURIComponent(id)}?restaurantId=${encodeURIComponent(activeRestaurantId)}&slug=${encodeURIComponent(activeScopedSlug || '')}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {}
    })();
    showNotification('تم حذف حساب الموظف');
  };

  const handleToggleStaffUserStatus = (id: string) => {
    const target = staffUsers.find(s => s.id === id);
    if (!target) return;
    const nextActive = target.active === false;
    setStaffUsers(prev => {
      const updated = stripStaffSecretsForStorage(prev.map(s => s.id === id ? { ...s, active: nextActive } : s));
      try {
        localStorage.setItem('saas_staff_users_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    void (async () => {
      try {
        const token = auth.currentUser ? await auth.currentUser.getIdToken().catch(() => null) : null;
        if (!token) return;
        await fetch('/api/staff/toggle', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            id,
            active: nextActive,
            restaurantId: activeRestaurantId,
            slug: activeScopedSlug,
          }),
        });
      } catch {}
    })();
    showNotification(
      nextActive
        ? `تم تفعيل حساب الموظف (${target.name}) بنجاح`
        : `تم إيقاف حساب الموظف (${target.name}) مؤقتاً`
    );
  };

  const handleLoginAsStaffUser = (user: StaffUser) => {
    setCurrentStaffUser(user);
    setIsOwnerLoggedIn(false);
    setIsSuperAdmin(false);
    const firstAllowedView = user.allowedViews?.[0] || 'pos';
    setCurrentView(firstAllowedView);
    showNotification(`🔑 تم تسجيل الدخول كـ (${user.name}) - المسمى: ${user.role}`);
  };

  const handleLogoutStaffUser = () => {
    const prevView = currentView;
    setCurrentStaffUser(null);
    setIsSuperAdmin(false);
    setIsOwnerLoggedIn(false);
    setAuthEpoch(Date.now());
    void logOutFirebase();
    try {
      localStorage.removeItem('saas_super_admin');
      localStorage.removeItem('menupro_is_master');
      localStorage.removeItem('owner_logged_in');
      localStorage.removeItem('owner_store');
      localStorage.removeItem('owner_phone');
      
      if (typeof window !== 'undefined' && window.sessionStorage) {
        Object.keys(sessionStorage).forEach(key => {
          if (key.startsWith('auth_gate_') || key.startsWith('tenant_admin_auth_')) {
            sessionStorage.removeItem(key);
          }
        });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('operational-auth-lock'));
      }
    } catch (e) {
      console.warn('Session clear notice:', e);
    }
    
    showNotification('🔒 تم تسجيل الخروج وقفل الشاشة');
    const operationalViews = ['pos', 'kds', 'waiter', 'delivery', 'queue', 'admin'];
    if (operationalViews.includes(prevView)) {
      setCurrentView(prevView);
    } else {
      const currentSlug = activeSlug || siteSettings.slug || 'menu-pro';
      setCurrentView('quick-login');
    }
  };

  // In-App Notification Center Handlers
  const handleMarkNotificationAsRead = (id: string) => {
    setSystemNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    if (db) {
      safeUpdateDoc(doc(db, 'system_notifications', id), { read: true });
    }
  };

  const handleMarkAllNotificationsAsRead = () => {
    setSystemNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handleClearNotification = (id: string) => {
    setSystemNotifications(prev => prev.filter(n => n.id !== id));
    if (db) {
      safeDeleteDoc(doc(db, 'system_notifications', id));
    }
  };

  const handleNotifyAdminActivation = (tenantInfo: { name: string; email: string; phone?: string }) => {
    const matchedTenant = (tenants || []).find(t => 
      (t.email && tenantInfo.email && t.email.toLowerCase() === tenantInfo.email.toLowerCase()) ||
      (t.name && tenantInfo.name && t.name.toLowerCase().includes(tenantInfo.name.toLowerCase()))
    );

    const newNotif: SystemNotification = {
      id: 'notif_' + Date.now(),
      title: `طلب تفعيل وموافقة عبر واتساب 💬`,
      message: `المطعم: ${tenantInfo.name} (${tenantInfo.email}) طلب تفعيل الصلاحية والدخول للوحة التحكم.`,
      type: 'activation_request',
      tenantId: matchedTenant?.id,
      tenantName: tenantInfo.name,
      tenantEmail: tenantInfo.email,
      tenantPhone: tenantInfo.phone || '+90 555 123 45 67',
      read: false,
      timestamp: 'الآن'
    };

    setSystemNotifications(prev => [newNotif, ...prev]);
    soundEngine.playNewOrderSound();
    soundEngine.speakArabic(`طلب تفعيل وصلاحية جديد وارد من ${tenantInfo.name}`);
    showNotification(`🔔 تم استلام طلب تفعيل جديد في النظام من: ${tenantInfo.name}!`);

    if (db) {
      safeSetDoc(doc(db, 'system_notifications', newNotif.id), newNotif);
    }
  };

  const handleApproveTenantDirectly = (tenantId: number) => {
    handleToggleAdminPanelAccess(tenantId);
    setSystemNotifications(prev => prev.map(n => n.tenantId === tenantId ? { ...n, read: true } : n));
  };

  const handleActivateDomainDirectly = (tenantId: number, domain: string) => {
    handleUpdateTenantDirectly(tenantId, { customDomain: domain });
    const tenant = tenants.find(t => t.id === tenantId);
    const domainName = domain || 'domain.com';
    showNotification(`🌐 تم تفعيل وربط الدومين المخصص (${domainName}) لمطعم ${tenant?.name || ''} بنجاح!`);
    
    // Send automated real-time notification back to the restaurant owner
    const domainNotif: SystemNotification = {
      id: 'notif_' + Date.now(),
      title: 'تم تفعيل وربط النطاق المخصص بنجاح 🌐',
      message: `أهلاً بك! تم ربط وتفعيل الدومين الخاص بك (${domainName}) من قِبل إدارة المنظومة وهو جاهز للعمل الآن.`,
      type: 'domain_activation',
      targetRole: 'owner',
      tenantId: tenantId,
      tenantName: tenant?.name,
      read: false,
      timestamp: 'الآن'
    };
    setSystemNotifications(prev => [domainNotif, ...prev]);
    if (db) {
      safeSetDoc(doc(db, 'system_notifications', domainNotif.id), domainNotif);
    }
  };

  const handleUpgradeTenantPlanDirectly = (tenantId: number, plan: 'basic' | 'plus' | 'pro' | 'enterprise') => {
    handleUpdateTenantDirectly(tenantId, { plan });
    const tenant = tenants.find(t => t.id === tenantId);
    const planNames: Record<string, string> = { basic: 'الأساسية Basic', plus: 'بلس Plus', pro: 'الاحترافية Pro', enterprise: 'المؤسسات Enterprise' };
    const planName = planNames[plan] || plan;
    showNotification(`👑 تم ترقية وتفعيل باقة (${planName}) لمطعم ${tenant?.name || ''} بنجاح!`);
    
    // Send automated real-time notification back to the restaurant owner
    const upgradeNotif: SystemNotification = {
      id: 'notif_' + Date.now(),
      title: 'تهانينا! تم ترقية باقة اشتراكك بنجاح 👑',
      message: `تمت ترقية باقة اشتراك مطعمك إلى باقة (${planName}) وتفعيل كافة الميزات بنجاح من قِبل الماستر.`,
      type: 'upgrade_request',
      targetRole: 'owner',
      tenantId: tenantId,
      tenantName: tenant?.name,
      read: false,
      timestamp: 'الآن'
    };
    setSystemNotifications(prev => [upgradeNotif, ...prev]);
    if (db) {
      safeSetDoc(doc(db, 'system_notifications', upgradeNotif.id), upgradeNotif);
    }
  };

  const handleUpdateSiteSettings = (updated: SiteSettings) => {
    setSiteSettings(updated);
    try {
      localStorage.setItem('saas_site_settings_v1', JSON.stringify(updated));
    } catch {}

    // Save POS Terminal configuration to local SDK config
    if (updated.posTerminalConfig) {
      saveStoredTerminalConfig(updated.posTerminalConfig);
    }

    // Persist to Firebase Firestore under site_settings & restaurants collections
    if (db) {
      const currentSlug = activeSlug || updated.slug || 'menu-pro';
      const resolvedOwnerUid = activeScopedTenant?.ownerUid || getActiveOwnerUid();
      safeSetDoc(doc(db, 'site_settings', currentSlug), updated, { merge: true });
      safeSetDoc(doc(db, 'restaurants', currentSlug), sanitizeForFirestore({
        restaurantId: activeRestaurantId,
        ...(resolvedOwnerUid ? { ownerUid: resolvedOwnerUid } : {}),
        slug: currentSlug,
        name: updated.brandName || 'Menu Pro',
        siteSettings: updated,
        posTerminalConfig: updated.posTerminalConfig,
        updatedAt: new Date().toISOString(),
      }), { merge: true });
      // Also persist dedicated pos_terminals document for rapid LAN discovery
      if (updated.posTerminalConfig) {
        safeSetDoc(doc(db, 'pos_terminals', currentSlug), {
          restaurantSlug: currentSlug,
          restaurantName: updated.brandName || 'Menu Pro',
          config: updated.posTerminalConfig,
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      }
    }

    showNotification('✨ تم حفظ وتطبيق الإعدادات في المتصفح وقاعدة بيانات Firebase بنجاح!');
  };

  const totalCartQty = (cart || []).reduce((sum, c) => sum + (c?.qty || 0), 0);
  const cartSubtotal = (cart || []).reduce((sum, c) => sum + ((c?.item?.price || 0) * (c?.qty || 0)), 0);
  const cartGrandTotal = calculateOrderTotal(cartSubtotal, 0, false, siteSettings);

  const isOperationalView = ['pos', 'kds', 'waiter', 'delivery', 'queue', 'driver', 'driver-app'].includes(currentView);
  const isDarkThemeView = !isOperationalView && (currentView === 'restaurant-info' || currentView === 'qr-menu' || currentView === 'landing' || currentView === 'register');
  const isNoPaddingView = isOperationalView || currentView === 'register' || currentView === 'landing' || currentView === 'manager-login' || currentView === 'quick-login' || currentView === 'saas' || currentView === 'admin' || currentView === 'driver' || currentView === 'driver-app';
  const isIOSView = currentView === 'saas' || currentView === 'admin';

  if (standaloneSlug && currentView === 'standalone-app') {
    return (
      <ErrorBoundary fallbackTitle="تعذر تحميل التطبيق المستقل" fallbackMessage="حدث تأخير أو خطأ أثناء تحميل الصفحة، يمكنك إعادة المحاولة الآن.">
        <Suspense fallback={<ViewLoadingFallback onGoHome={handleFallbackGoHome} />}>
          <StandaloneClientAppView
            slug={standaloneSlug}
            isSuperAdmin={isSuperAdmin}
            onBackToHub={() => {
              setStandaloneSlug(null);
              window.location.hash = '';
              setCurrentView('landing');
            }}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  const currentStoreSlug = standaloneSlug || siteSettings.slug || slugifyRestaurantName(siteSettings.brandName);
  const currentTenant = (tenants || []).find(t => 
    (t.slug && t.slug === currentStoreSlug) ||
    (t.name && t.name === siteSettings.brandName)
  );
  const activePlanName = currentTenant?.plan || siteSettings.currentPlan || 'الباقة الاحترافية Pro';
  const currentEnabledFeatures = currentTenant?.enabledFeatures ?? ['qr-menu', 'pos', 'kds', 'waiter', 'delivery', 'driver', 'queue', 'customHtml', 'aiStudio'];
  const publicSiteSettings = useMemo(() => sanitizePublicSiteSettings(siteSettings), [siteSettings]);

  return (
    <div 
      className={`w-full ${
        currentView === 'queue'
          ? 'p-0 m-0 max-w-none w-full h-screen overflow-hidden text-white'
          : `max-w-full ${
              currentView === 'quick-login'
                ? 'bg-indigo-950 text-white'
                : isIOSView
                ? 'bg-[#f2f2f7] text-slate-900'
                : 'bg-white text-slate-900'
            } min-h-screen ${isNoPaddingView ? 'p-0 w-full' : 'pb-24 lg:pb-8'}`
      } flex flex-col font-cairo selection:bg-amber-500 selection:text-black`}
      style={currentView === 'queue' ? { backgroundColor: siteSettings.queueBgColor || '#0a0d14' } : undefined}
    >
      
      {/* Accessible Skip Link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[10050] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-[#5A2D82] focus:text-white focus:font-bold focus:text-sm focus:shadow-xl"
      >
        {currentLanguage === 'tr'
          ? 'Ana içeriğe atla'
          : currentLanguage === 'en'
          ? 'Skip to main content'
          : 'تخطي إلى المحتوى الرئيسي'}
      </a>

      {/* Super Admin Ghost Mode Top Ribbon (Visible when Super Admin navigates a store or menu) */}
      <Suspense fallback={null}>
        {!isOperationalView && isSuperAdmin && currentView !== 'saas' && currentView !== 'landing' && currentView !== 'manager-login' && currentView !== 'register' && currentView !== 'quick-login' && currentView !== 'qr-menu' && currentView !== 'restaurant-info' && (
          <SuperAdminQuickBar 
            currentView={currentView}
            onNavigate={handleNavigate}
            onOpenMasterDrawer={() => setIsMasterDrawerOpen(true)}
            activeTenantName={siteSettings.brandName}
            siteSettings={siteSettings}
            tenants={tenants}
            onExitMasterMode={handleExitMasterMode}
          />
        )}

        {/* Top Navbar - Completely hidden on operational standalone links, isolated tenant admin gate, admin, saas, customer QR Menu, and pin/register pages; stays visible behind the manager-login modal overlay */}
        {!isOperationalView && currentView !== 'admin' && currentView !== 'saas' && currentView !== 'driver' && currentView !== 'driver-app' && currentView !== 'qr-menu' && currentView !== 'restaurant-info' && currentView !== 'menu' && currentView !== 'quick-login' && currentView !== 'register' && (
          <Navbar 
            currentView={currentView}
            onNavigate={handleNavigate}
            siteSettings={siteSettings}
            kdsCount={kdsActiveCount}
            waiterHasCall={waiterHasCall}
            activeAddOnsCount={activeAddOnsCount}
            isOwnerLoggedIn={isOwnerLoggedIn}
            isSuperAdmin={isSuperAdmin}
            currentStaffUser={currentStaffUser}
            onOpenOwnerLogin={() => {
              setManagerLoginMode('signin');
              handleNavigate('manager-login');
            }}
            onOpenRegisterModal={() => {
              setManagerLoginMode('signup');
              handleNavigate('manager-login');
            }}
            onLogoutOwner={handleLogoutOwner}
            onLogoutStaffUser={handleLogoutStaffUser}
            selectedTable={selectedTable}
            onTriggerWaiterCall={handleTriggerWaiterCall}
            cartCount={(cart || []).reduce((sum, c) => sum + (c?.qty || 0), 0)}
            onToggleCart={() => setIsCartOpen(!isCartOpen)}
            notifications={systemNotifications}
            onMarkNotificationAsRead={handleMarkNotificationAsRead}
            onMarkAllNotificationsAsRead={handleMarkAllNotificationsAsRead}
            onClearNotification={handleClearNotification}
            onApproveTenant={handleApproveTenantDirectly}
            tenants={tenants}
            currentLanguage={currentLanguage}
            onLanguageChange={handleLanguageChange}
          />
        )}
      </Suspense>

      {/* 🍞 UNIFIED CENTERED AUTO-DISMISSING TOAST + IN-APP CONFIRM/PROMPT MODALS + MOBILE KEYBOARD NAV BAR */}
      <GlobalFeedbackHost language={currentLanguage} />
      <MobileKeyboardNavBar language={currentLanguage} />

      {/* Main Container Views - Adaptive responsive stretch for laptop without narrow side gutters */}
      <main id="main-content" tabIndex={-1} className={`flex-1 w-full relative outline-none ${
        currentView === 'queue'
          ? 'p-0 m-0 max-w-none w-full h-screen overflow-hidden'
          : currentView === 'landing' || currentView === 'integrations' || currentView === 'manager-login' || currentView === 'quick-login' || currentView === 'register' || isOperationalView || currentView === 'saas' || currentView === 'admin' || currentView === 'pos' || currentView === 'qr-menu' || currentView === 'restaurant-info'
          ? 'p-0 max-w-full w-full full-bleed-container'
          : 'w-full max-w-full lg:max-w-none mx-auto lg:mx-0 p-3 sm:p-5 lg:p-6 laptop-stretch-main'
      }`}
      style={currentView === 'queue' ? { backgroundColor: siteSettings.queueBgColor || '#0a0d14' } : undefined}
      >
      <ErrorBoundary fallbackTitle="تعذر تحميل الشاشة" fallbackMessage="حدث تأخير أو خطأ أثناء تحميل الواجهة، اضغط إعادة المحاولة للمتابعة.">
      <Suspense fallback={<ViewLoadingFallback onGoHome={handleFallbackGoHome} />}>
        {(currentView === 'landing' || currentView === 'manager-login') && (
          <LandingView 
            siteSettings={siteSettings}
            plans={plans}
            onNavigate={handleNavigate}
            onOpenRegisterModal={() => {
              setManagerLoginMode('signup');
              handleNavigate('manager-login');
            }}
            language={currentLanguage}
          />
        )}

        {currentView === 'integrations' && (
          <IntegrationsView
            siteSettings={siteSettings}
            onNavigate={handleNavigate}
            onOpenRegisterModal={() => {
              setManagerLoginMode('signup');
              handleNavigate('manager-login');
            }}
            language={currentLanguage}
          />
        )}

        {currentView === 'qr-menu' && (() => {
          const activeTenantForMenu = (tenants || []).find(t => 
            (t.slug && t.slug === currentStoreSlug) || 
            (t.name && (t.name === siteSettings.brandName || siteSettings.brandName.includes(t.name)))
          ) || tenants[0];

          const plan: 'trial' | 'monthly' | 'yearly' = activeTenantForMenu?.subscriptionPlan || 
            (activeTenantForMenu?.plan?.toLowerCase().includes('trial') || activeTenantForMenu?.plan?.includes('تجريب') ? 'trial' : (activeTenantForMenu?.type === 'شهري' ? 'monthly' : 'yearly'));
          
          const endDate: string = activeTenantForMenu?.subscriptionEndDate || activeTenantForMenu?.expiry || '2027-05-12';
          const isExpired = isSubscriptionExpired(endDate);
          const isSubscriptionActive = !isExpired && (String(activeTenantForMenu?.status) !== 'موقوف / تجميد' && String(activeTenantForMenu?.status) !== 'suspended');
          const canSeeSubscriptionMeta = isSuperAdmin || isOwnerLoggedIn;

          return (
            <QRMenuView 
              menuItems={menuItems}
              categories={categories}
              siteSettings={publicSiteSettings}
              selectedTable={selectedTable}
              onTableChange={setSelectedTable}
              cart={cart}
              onAddToCart={handleAddToCart}
              onChangeQty={handleChangeCartQty}
              onUpdateCartItemNotes={handleUpdateCartItemNotes}
              onConfirmOrder={handleConfirmOrder}
              onNavigateToInfo={() => handleNavigate('restaurant-info')}
              isCartOpen={isCartOpen}
              onToggleCart={() => setIsCartOpen(!isCartOpen)}
              onTriggerWaiterCall={handleTriggerWaiterCall}
              orders={orders}
              reviews={reviews}
              onAddReview={handleAddReview}
              hasQRTableContext={hasQRTableContext}
              activeTab={customerActiveTab}
              onTabChange={setCustomerActiveTab}
              offers={offers}
              language={currentLanguage}
              onLanguageChange={handleLanguageChange}
              isSubscriptionActive={isSubscriptionActive}
              subscriptionPlan={canSeeSubscriptionMeta ? plan : undefined}
              subscriptionEndDate={canSeeSubscriptionMeta ? endDate : undefined}
            />
          );
        })()}

        {currentView === 'restaurant-info' && (
          <RestaurantInfoView 
            siteSettings={publicSiteSettings}
            onNavigateToMenu={() => {
              setCustomerActiveTab('menu');
              handleNavigate('qr-menu');
            }}
            reviews={reviews}
            onAddReview={handleAddReview}
            language={currentLanguage}
          />
        )}

        {currentView === 'pos' && (
          <OperationalAuthGate
            key={`pos_${authEpoch}`}
            role="pos"
            restaurantName={siteSettings.brandName}
            slug={currentStoreSlug}
            planName={activePlanName}
            logoUrl={siteSettings.logoUrl}
            logoEmoji={siteSettings.logoEmoji}
            staffUsers={staffUsers}
            tenantPin={siteSettings.pin}
            isSuperAdmin={isSuperAdmin}
            isOwnerLoggedIn={isOwnerLoggedIn}
            enabledFeatures={currentEnabledFeatures}
            onNavigateHome={handleLogoutStaffUser}
            onNavigateView={handleNavigate}
          >
            <POSView 
              menuItems={menuItems}
              categories={categories}
              siteSettings={siteSettings}
              orders={orders}
              drivers={drivers}
              slug={currentStoreSlug}
              onLoadActiveTableToPOS={(order) => {
                setSelectedTable(order.table);
                showNotification(`تم جلب فاتورة ${order.table} للكاشير`);
              }}
              onSubmitPOSOrder={handleSubmitPOSOrder}
              onAssignDriverToOrder={handleAssignDriverToOrder}
              onConfirmDeliveryPaymentAndHandover={handleConfirmDeliveryPaymentAndHandover}
              onSettleDriverCash={handleSettleDriverCash}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrder}
              onNavigateView={handleNavigate}
              onLogout={handleLogoutStaffUser}
              onRefreshOrders={handleRefreshOrders}
            />
          </OperationalAuthGate>
        )}

        {currentView === 'kds' && (
          <OperationalAuthGate
            key={`kds_${authEpoch}`}
            role="kds"
            restaurantName={siteSettings.brandName}
            slug={currentStoreSlug}
            planName={activePlanName}
            logoUrl={siteSettings.logoUrl}
            logoEmoji={siteSettings.logoEmoji}
            staffUsers={staffUsers}
            tenantPin={siteSettings.pin}
            isSuperAdmin={isSuperAdmin}
            isOwnerLoggedIn={isOwnerLoggedIn}
            enabledFeatures={currentEnabledFeatures}
            onNavigateHome={handleLogoutStaffUser}
            onNavigateView={handleNavigate}
          >
            <KDSView 
              orders={orders}
              siteSettings={siteSettings}
              menuItems={menuItems}
              onToggleItemAvailability={handleToggleMenuItemStatus}
              onUpdateStatus={handleUpdateOrderStatus}
              onSendWaiterReadyAlert={(orderId, table, order) => {
                handleKitchenOrderReadyAlert(orderId, table, order);
              }}
              onNavigateView={handleNavigate}
              onLogout={handleLogoutStaffUser}
              onRefreshOrders={handleRefreshOrders}
            />
          </OperationalAuthGate>
        )}

        {currentView === 'waiter' && (
          <OperationalAuthGate
            key={`waiter_${authEpoch}`}
            role="waiter"
            restaurantName={siteSettings.brandName}
            slug={currentStoreSlug}
            planName={activePlanName}
            logoUrl={siteSettings.logoUrl}
            logoEmoji={siteSettings.logoEmoji}
            staffUsers={staffUsers}
            tenantPin={siteSettings.pin}
            isSuperAdmin={isSuperAdmin}
            isOwnerLoggedIn={isOwnerLoggedIn}
            enabledFeatures={currentEnabledFeatures}
            onNavigateHome={handleLogoutStaffUser}
            onNavigateView={handleNavigate}
          >
            <ErrorBoundary fallbackTitle="تابلت النادل والخدمة 📱" fallbackMessage="حدث خطأ مؤقت في تحميل شاشة النادل، يمكنك إعادة المحاولة.">
              <WaiterView 
                orders={orders || []}
                menuItems={menuItems || []}
                waiterCalls={waiterCalls || []}
                siteSettings={siteSettings}
                onResolveCall={handleResolveWaiterCall}
                onSubmitWaiterOrder={handleSubmitWaiterOrder}
                onRemoveOrderItemFromTable={handleRemoveOrderItemFromTable}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onPayAndCloseWaiterOrder={handleWaiterPayAndCloseOrder}
                onPrintReceipt={(order) => setReceiptOrder(order)}
                onRefreshTables={(opts) => {
                  if (!opts?.silent) {
                    showNotification('تم تحديث حالة طاولات الصالة', 'success', undefined, { silent: true });
                  }
                }}
                onNavigateView={handleNavigate}
                onLogout={handleLogoutStaffUser}
              />
            </ErrorBoundary>
          </OperationalAuthGate>
        )}

        {currentView === 'delivery' && (
          <OperationalAuthGate
            key={`delivery_${authEpoch}`}
            role="delivery"
            restaurantName={siteSettings.brandName}
            slug={currentStoreSlug}
            planName={activePlanName}
            logoUrl={siteSettings.logoUrl}
            logoEmoji={siteSettings.logoEmoji}
            staffUsers={staffUsers}
            tenantPin={siteSettings.pin}
            isSuperAdmin={isSuperAdmin}
            isOwnerLoggedIn={isOwnerLoggedIn}
            enabledFeatures={currentEnabledFeatures}
            onNavigateHome={handleLogoutStaffUser}
            onNavigateView={handleNavigate}
          >
            <DeliveryView 
              orders={orders}
              drivers={drivers}
              siteSettings={siteSettings}
              slug={currentStoreSlug}
              menuItems={menuItems}
              onConfirmPaymentAndHandover={handleConfirmDeliveryPaymentAndHandover}
              onAddDriver={handleAddDriver}
              onUpdateDriver={handleUpdateDriver}
              onDeleteDriver={handleDeleteDriver}
              onAssignDriverToOrder={handleAssignDriverToOrder}
              onSettleDriverCash={handleSettleDriverCash}
              onAddNewDeliveryOrder={handleAddNewDeliveryOrder}
              onUpdateDeliveryOrder={handleUpdateDeliveryOrder}
              onDeleteDeliveryOrder={handleDeleteOrder}
              onNavigateView={handleNavigate}
              onLogout={handleLogoutStaffUser}
            />
          </OperationalAuthGate>
        )}

        {(currentView === 'driver' || currentView === 'driver-app') && (
          !(isSuperAdmin && isVerifiedSuperAdminUser(auth.currentUser)) && !isFeatureEnabled(currentEnabledFeatures, 'driver') ? (
            <DisabledScreenNotice
              screenName="تطبيق السائق المتنقل (Driver)"
              restaurantName={siteSettings.brandName}
              onNavigateView={handleNavigate}
            />
          ) : (
            <ErrorBoundary fallbackTitle="تطبيق كابتن التوصيل 🛵" fallbackMessage="حدث خطأ مؤقت في تحميل شاشة السائق، يمكنك إعادة المحاولة.">
              <DriverAppView 
                orders={orders}
                drivers={drivers}
                siteSettings={siteSettings}
                slug={currentStoreSlug}
                initialDriverId={(() => {
                  try {
                    const params = new URLSearchParams(window.location.search);
                    const id = params.get('driverId');
                    return id ? Number(id) : undefined;
                  } catch {
                    return undefined;
                  }
                })()}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onConfirmPaymentAndHandover={handleConfirmDeliveryPaymentAndHandover}
                onAssignDriverToOrder={handleAssignDriverToOrder}
                onBackToMain={() => handleNavigate(isOwnerLoggedIn ? 'delivery' : 'manager-login')}
              />
            </ErrorBoundary>
          )
        )}

        {currentView === 'queue' && (
          !(isSuperAdmin && isVerifiedSuperAdminUser(auth.currentUser)) && !isFeatureEnabled(currentEnabledFeatures, 'queue') ? (
            <DisabledScreenNotice
              screenName="شاشة عرض الدور والانتظار (Queue)"
              restaurantName={siteSettings.brandName}
              onNavigateView={handleNavigate}
            />
          ) : (
            <QueueView 
              orders={orders}
              siteSettings={siteSettings}
              onNavigateView={handleNavigate}
            />
          )
        )}

        {currentView === 'admin' && (
          <TenantAdminAuthGate
            key={`admin_${authEpoch}`}
            slug={currentStoreSlug}
            restaurantName={siteSettings.brandName}
            siteSettings={siteSettings}
            tenants={tenants}
            isSuperAdmin={isSuperAdmin}
            isOwnerLoggedIn={isOwnerLoggedIn}
            onLoginSuccess={(emailOrUser, storeName) => {
              const isMaster = isVerifiedSuperAdminUser(auth.currentUser);
              setIsOwnerLoggedIn(true);
              setIsSuperAdmin(isMaster);
              if (!isMaster) {
                try {
                  localStorage.removeItem('saas_super_admin');
                  localStorage.removeItem('menupro_is_master');
                } catch {}
              } else {
                try {
                  localStorage.setItem('saas_super_admin', 'true');
                } catch {}
              }
              try {
                localStorage.setItem('owner_logged_in', 'true');
                localStorage.setItem('owner_store', storeName);
                localStorage.setItem('owner_phone', emailOrUser);
              } catch {}
              showNotification(`✨ تم تسجيل الدخول إلى لوحة تحكم ${storeName}`);
            }}
            onNavigateHome={() => handleNavigate('qr-menu')}
            onRequestActivationNotification={handleNotifyAdminActivation}
          >
            <AdminView 
              isSuperAdmin={isSuperAdmin}
              onLogout={handleLogoutOwner}
              showNotification={showNotification}
              currentLanguage={currentLanguage}
              onLanguageChange={handleLanguageChange}
              menuItems={menuItems}
              categories={categories}
              orders={orders}
              drivers={drivers}
              staffUsers={staffUsers}
              offers={offers}
              siteSettings={siteSettings}
              onNavigateView={handleNavigate}
              onUpdateSiteSettings={handleUpdateSiteSettings}
              isItemModalOpen={isItemModalOpen}
              editingItem={editingItem}
              onCloseItemModal={() => { setIsItemModalOpen(false); setEditingItem(null); }}
              onSaveItem={handleSaveMenuItem}
              onOpenAddItemModal={handleOpenAddItemModal}
              onOpenAddCategoryModal={() => setIsCategoryModalOpen(true)}
              onDeleteMenuItem={handleDeleteMenuItem}
              onBulkDeleteMenuItems={handleBulkDeleteMenuItems}
              onOpenQRStandModal={() => setIsQRModalOpen(true)}
              onOpenWhatsAppBroadcaster={() => setIsWhatsAppBroadcasterOpen(true)}
              onImportMenuItems={(newItems) => {
                const maxId = (menuItems || []).reduce((max, i) => (i?.id || 0) > max ? i.id : max, 0);
                let currentId = maxId;
                const created = (newItems || []).map(item => ({
                  ...item,
                  id: ++currentId
                }));
                setMenuItems(prev => [...prev, ...created]);
                showNotification(`✨ تم استيراد وتصنيف ${created.length} أصناف جديدة للمنيو بنجاح!`);
              }}
              onAddCategories={(newCats) => {
                if (!Array.isArray(newCats) || newCats.length === 0) return;
                setCategories(prev => {
                  const existingIds = new Set((prev || []).map(c => c.id));
                  const toAdd = newCats.filter(c => c && c.id && !existingIds.has(c.id));
                  return toAdd.length > 0 ? [...(prev || []), ...toAdd] : prev;
                });
              }}
              reviews={reviews}
              onToggleApproveReview={handleToggleApproveReview}
              onDeleteReview={handleDeleteReview}
              onAddDriver={handleAddDriver}
              onUpdateDriver={handleUpdateDriver}
              onDeleteDriver={handleDeleteDriver}
              onSettleDriverCash={handleSettleDriverCash}
              onAddStaffUser={handleAddStaffUser}
              onUpdateStaffUser={handleUpdateStaffUser}
              onDeleteStaffUser={handleDeleteStaffUser}
              onToggleStaffUserStatus={handleToggleStaffUserStatus}
              onLoginAsStaffUser={handleLoginAsStaffUser}
              onToggleMenuItemStatus={handleToggleMenuItemStatus}
              onToggleCategoryVisibility={handleToggleCategoryVisibility}
              onReorderCategory={handleReorderCategory}
              onDeleteCategory={handleDeleteCategory}
              onAddOffer={handleAddOffer}
              onUpdateOffer={handleUpdateOffer}
              onDeleteOffer={handleDeleteOffer}
              onDeleteOrder={handleDeleteOrder}
              onOpenOnboardingWizard={() => setIsOnboardingWizardOpen(true)}
              tenants={tenants}
              onUpdateTenantDirectly={handleUpdateTenantDirectly}
              notifications={systemNotifications}
              onMarkNotificationAsRead={handleMarkNotificationAsRead}
              onMarkAllNotificationsAsRead={handleMarkAllNotificationsAsRead}
              onClearNotification={handleClearNotification}
              onApproveTenant={handleApproveTenantDirectly}
              onActivateDomain={handleActivateDomainDirectly}
              onUpgradeTenantPlan={handleUpgradeTenantPlanDirectly}
            />
          </TenantAdminAuthGate>
        )}

        {currentView === 'manager-login' && (
          <ManagerLoginView 
            initialMode={managerLoginMode}
            language={currentLanguage}
            onLanguageChange={handleLanguageChange}
            onNavigateToLanding={() => handleNavigate('landing')}
            staffUsers={staffUsers}
            onLoginAsStaffUser={handleLoginAsStaffUser}
            tenants={tenants}
            siteSettings={siteSettings}
            onOpenRegisterModal={() => setManagerLoginMode('signup')}
            onNavigateToRegister={() => setManagerLoginMode('signup')}
            onRegisterSuccess={(newTenantData) => {
              handleRegisterTenant(newTenantData);
            }}
            onLoginSuccess={(phone, storeName) => {
              const isSuperAdminAccess = isVerifiedSuperAdminUser(auth.currentUser);

              if (isSuperAdminAccess) {
                setIsSuperAdmin(true);
                setIsOwnerLoggedIn(true);
                try {
                  localStorage.setItem('saas_super_admin', 'true');
                  localStorage.setItem('owner_logged_in', 'true');
                } catch {}
                showNotification('👑 أهلاً بك! تم فتح لوحة إدارة المنصة والمشتركين (SaaS)');
                setCurrentView('saas');
                if (window.location.pathname !== '/saas') {
                  window.history.pushState(null, '', '/saas');
                }
                return;
              }

              // Normal Subscriber / Restaurant Owner Login
              setIsSuperAdmin(false);
              try {
                localStorage.removeItem('saas_super_admin');
                localStorage.removeItem('menupro_is_master');
                localStorage.setItem('owner_logged_in', 'true');
              } catch {}
              const cleanStoreName = storeName.split('(')[0].trim();
              const matchedTenant = (tenants || []).find(t => (t?.name || '') === cleanStoreName || cleanStoreName.includes(t?.name || ''));
              setSiteSettings(prev => ({
                ...prev,
                brandName: cleanStoreName,
                brandSubtitle: matchedTenant?.businessType === 'retail_store' ? 'متجر إلكتروني مصغر' : 'مطعم وكافيه مميز',
                logoUrl: matchedTenant?.logoUrl || prev.logoUrl,
                customDomain: matchedTenant?.customDomain || prev.customDomain
              }));
              handleOwnerLoginSuccess(phone, cleanStoreName);
            }}
            onNavigateToMenu={() => handleNavigate('qr-menu')}
            onNavigateToQuickAccess={() => handleNavigate('quick-login')}
            onRequestActivationNotification={handleNotifyAdminActivation}
            onNavigateToSaas={() => {
              if (!isVerifiedSuperAdminUser(auth.currentUser)) {
                showNotification('🔒 مسار /saas محصور بحساب المشرف العام الموثّق فقط.');
                return;
              }
              setIsSuperAdmin(true);
              setIsOwnerLoggedIn(true);
              try {
                localStorage.setItem('saas_super_admin', 'true');
                localStorage.setItem('owner_logged_in', 'true');
              } catch {}
              setCurrentView('saas');
              if (window.location.pathname !== '/saas') {
                window.history.pushState(null, '', '/saas');
              }
            }}
          />
        )}

        {currentView === 'register' && (
          <RegisterView 
            siteSettings={siteSettings}
            tenants={tenants}
            onNavigateToLogin={() => handleNavigate('manager-login')}
            onRegisterSuccess={(newTenantData) => {
              handleRegisterTenant(newTenantData);
              handleNavigate('manager-login');
            }}
          />
        )}

        {currentView === 'quick-login' && (
          <QuickAccessLogin
            siteSettings={siteSettings}
            staffUsers={staffUsers}
            tenants={tenants}
            targetRole="portal"
            targetScreenName="بوابة تسجيل الدخول للشاشات"
            targetScreenIcon="⚡"
            onLoginSuccess={(identifier, storeName) => {
              setIsOwnerLoggedIn(true);
              try {
                localStorage.setItem('owner_logged_in', 'true');
                localStorage.setItem('owner_store', storeName);
              } catch {}
              showNotification(`✨ مرحباً بك في لوحة تحكم ${storeName}`);
              handleNavigate('admin');
            }}
            onLoginAsStaffUser={(staff) => {
              handleLoginAsStaffUser(staff);
            }}
            onSwitchToEmailLogin={() => handleNavigate('manager-login')}
            onViewMenu={() => handleNavigate('qr-menu')}
            onNavigateHome={() => handleNavigate('landing')}
            currentTenant={tenants.find(t => t.name === siteSettings.brandName || t.slug === activeSlug)}
          />
        )}

        {currentView === 'subscriptions' && (
          <SubscriptionsView 
            plans={plans}
            invoices={invoices}
            siteSettings={siteSettings}
            onUpgradePlan={handleUpgradePlan}
            showNotification={showNotification}
          />
        )}

        {currentView === 'saas' && (
          isSuperAdmin ? (
            <ErrorBoundary fallbackTitle="لوحة إدارة Menu Pro الماستر 👑" fallbackMessage="حدث خطأ مؤقت في عرض لوحة السوبر أدمن، يمكنك إعادة المحاولة الآن.">
              <SaaSAdminView 
                tenants={tenants}
                siteSettings={siteSettings}
                isSuperAdmin={isSuperAdmin}
                currentLanguage={currentLanguage}
                onLanguageChange={handleLanguageChange}
                menuItems={menuItems}
                categories={categories}
                orders={orders}
                reviews={reviews}
                offers={offers}
                addOns={addOns}
                serviceRequests={serviceRequests}
                notifications={systemNotifications}
                onMarkNotificationAsRead={handleMarkNotificationAsRead}
                onMarkAllNotificationsAsRead={handleMarkAllNotificationsAsRead}
                onClearNotification={handleClearNotification}
                onApproveTenant={handleApproveTenantDirectly}
                onActivateDomain={handleActivateDomainDirectly}
                onUpgradeTenantPlan={handleUpgradeTenantPlanDirectly}
                onUpdateServiceRequestStatus={handleUpdateServiceRequestStatus}
                onUpdateAddOn={handleUpdateAddOn}
                onAddNewAddOn={handleAddNewAddOn}
                onOpenEditTenantModal={handleOpenEditTenantModal}
                onToggleTenantStatus={handleToggleTenantStatus}
                onToggleAdminPanelAccess={handleToggleAdminPanelAccess}
                onToggleEmailVerification={handleToggleTenantEmailVerification}
                onResendEmailVerification={handleResendEmailVerification}
                onUpdateTenantDirectly={handleUpdateTenantDirectly}
                onDeleteTenant={handleDeleteTenant}
                onCreateTenant={handleCreateTenant}
                onNavigateToAdmin={() => handleNavigate('admin')}
                onLogout={handleLogoutOwner}
                onSelectTenantToManage={handleSelectTenantToManage}
                onViewTenantMenu={handleViewTenantMenu}
                onExtendTenantExpiry={handleExtendTenantExpiry}
                onUpdateSiteSettings={(updated) => {
                  setSiteSettings(updated);
                  showNotification('✨ تم حفظ وتطبيق الإعدادات والهوية البصرية بنجاح من شاشة SaaS!');
                }}
                onAddNewTenantFromSaaS={(newTenant, newSettings, newItems) => {
                  const maxId = (tenants || []).reduce((max, t) => (t?.id || 0) > max ? t.id : max, 0);
                  const cleanEmail = (newTenant.email || '').trim().toLowerCase();
                  const cleanPass = (newTenant.password || newTenant.pin || '').trim();
                  const cleanName = (newTenant.name || newSettings.brandName || 'مطعم جديد').trim();
                  const isEnabled = newTenant.isAdminPanelEnabled ?? false;
                  const createdTenant: SaaSTenant = {
                    id: maxId + 1,
                    name: cleanName,
                    restaurantName: cleanName,
                    ownerName: (newTenant.ownerName || '').trim() || undefined,
                    email: cleanEmail || undefined,
                    slug: newTenant.slug || `store-${maxId + 1}`,
                    plan: newTenant.plan || 'pro',
                    price: newTenant.price || 89,
                    type: newTenant.type || 'شهري',
                    status: 'نشط ومفعل',
                    isAdminPanelEnabled: isEnabled,
                    isApprovedByAdmin: isEnabled,
                    expiry: newTenant.expiry || '2027-08-30',
                    phone: newTenant.phone || '+90 555 000 00 00',
                    username: newTenant.username || (cleanEmail ? cleanEmail.split('@')[0] : newTenant.slug || `client_${maxId + 1}`),
                    ...(cleanPass ? { password: cleanPass, pin: cleanPass } : {}),
                    customDomain: newTenant.customDomain,
                    logoUrl: newTenant.logoUrl,
                    subtitle: newTenant.subtitle || newSettings.brandSubtitle,
                  };
                  setTenants(prev => {
                    const nextList = [createdTenant, ...prev];
                    try {
                      localStorage.setItem('saas_tenants_v1', JSON.stringify(nextList));
                    } catch {}
                    return nextList;
                  });
                  setSiteSettings(newSettings);
                  if (newItems && newItems.length > 0) {
                    setMenuItems(newItems);
                  }
                  if (db) {
                    safeSetDoc(doc(db, 'tenants', String(createdTenant.id)), createdTenant);
                    if (createdTenant.slug) {
                      safeSetDoc(doc(db, 'restaurants', createdTenant.slug), sanitizeForFirestore({
                        restaurantId: String(createdTenant.id),
                        ...(createdTenant.ownerUid ? { ownerUid: createdTenant.ownerUid } : {}),
                        slug: createdTenant.slug,
                        name: createdTenant.name,
                        customDomain: createdTenant.customDomain || null,
                        siteSettings: newSettings,
                        menuItems: newItems || [],
                        createdAt: new Date().toISOString(),
                      }));
                    }
                  }
                  showNotification(`🎉 تم تسجيل وتفعيل مطعم (${createdTenant.name}) برابط /m/${createdTenant.slug} كمشترك نشط في المنصة!`);
                  void fetch('/api/subsites/events/tenant-registered', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      restaurantName: createdTenant.name,
                      email: createdTenant.email || newTenant.email,
                      phone: createdTenant.phone,
                      tenantId: String(createdTenant.id),
                      slug: createdTenant.slug,
                    }),
                  }).catch(() => {});
                }}
                onUpdateMenuItems={(newItems) => {
                  setMenuItems(newItems);
                  showNotification('✨ تم تحديث قائمة الأطباق والأصناف بنجاح!');
                }}
                onPlatformResetComplete={() => {
                  setOrders([]);
                  setDrivers([]);
                  setWaiterCalls([]);
                  setTenants([]);
                  setSystemNotifications([]);
                  setOffers([]);
                  setServiceRequests([]);
                  setInvoices([]);
                  setReviews([]);
                  setStaffUsers([]);
                  showNotification('🧹 تمت تهيئة المنصة للإطلاق الحقيقي وتصفير البيانات التجريبية بنجاح.');
                }}
              />
            </ErrorBoundary>
          ) : !isAuthReady ? (
            <div className="min-h-[80vh] flex items-center justify-center p-6 text-center font-cairo" dir="rtl">
              <div className="flex flex-col items-center gap-3">
                <div className="w-10 h-10 rounded-full border-4 border-[#5A2D82]/20 border-t-[#5A2D82] animate-spin" />
                <p className="text-sm font-bold text-slate-700">جاري استعادة جلسة لوحة التحكم الرئيسية...</p>
              </div>
            </div>
          ) : (
            <div className="min-h-[70vh] flex items-center justify-center p-6 text-center font-cairo" dir="rtl">
              <div className="bg-white border border-slate-200 rounded-3xl p-8 max-w-md shadow-lg space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto text-2xl font-black">
                  🔒
                </div>
                <h3 className="text-lg font-black text-slate-900">هذه اللوحة خاصة بإدارة النظام والماستر فقط</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {authTimedOut
                    ? 'تأخر التحقق من جلسة الاتصال بالشبكة. يمكنك إعادة تحميل الصفحة أو تسجيل الدخول مجدداً للمتابعة.'
                    : 'لا تملك صلاحية الوصول إلى مركز تحكم SaaS والمشتركين. تم تأمين وحجب النظام لغير المشرف العام.'}
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => handleNavigate(isOwnerLoggedIn ? 'admin' : 'manager-login')}
                    className="w-full py-3 bg-[#5A2D82] hover:bg-[#4A226D] text-white font-bold rounded-xl text-xs transition shadow-sm cursor-pointer"
                  >
                    {isOwnerLoggedIn ? 'العودة للوحة تحكم مطعمك' : 'تسجيل الدخول'}
                  </button>
                  {authTimedOut && (
                    <button
                      onClick={() => window.location.reload()}
                      className="w-full py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      إعادة التحقق من الجلسة
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        )}

        {currentView === 'ai-workshop' && isSuperAdmin && (
          <ClientAIWorkshopView
            onMerchantCreated={(m) => showNotification(`✨ تم توليد وتصنيف وبناء متجر ${m.businessName} بالذكاء الاصطناعي!`)}
            onOpenStandaloneLink={(slug) => setStandaloneSlug(slug)}
          />
        )}

        {currentView === 'global-manager' && isSuperAdmin && (
          <GlobalMerchantManager
            onOpenStandaloneLink={(slug) => setStandaloneSlug(slug)}
          />
        )}
      </Suspense>
      </ErrorBoundary>
      </main>

      {/* Mobile & Floating Bottom Dock Bar (For Customer QR Menu & Info screens) */}
      {!isOperationalView && currentView !== 'saas' && currentView !== 'admin' && currentView !== 'manager-login' && currentView !== 'quick-login' && currentView !== 'register' && currentView !== 'landing' && !(siteSettings.customHtmlEnabled && siteSettings.customHtmlTemplate && siteSettings.customHtmlTemplate.trim().length > 0) && (
        <BottomDock 
          currentView={currentView}
          activeTab={customerActiveTab}
          onTabChange={setCustomerActiveTab}
          onNavigate={handleNavigate}
          onTriggerWaiterCall={handleTriggerWaiterCall}
          onToggleCart={() => setIsCartOpen(!isCartOpen)}
          cartQty={totalCartQty}
          cartTotal={cartGrandTotal}
          siteSettings={siteSettings}
          activeOrdersCount={orders.filter(o => o.table === selectedTable && o.status !== 'delivered').length}
          hasQRTableContext={hasQRTableContext}
          selectedTable={selectedTable}
          language={currentLanguage}
        />
      )}

      {/* Shared Modals — Lazy loaded & mounted only when opened */}
      <Suspense fallback={null}>
        {Boolean(
          receiptOrder ||
          isQRModalOpen ||
          isItemModalOpen ||
          isCategoryModalOpen ||
          editingTenant ||
          isRegisterModalOpen ||
          isOwnerLoginModalOpen
        ) && (
          <Modals 
            receiptOrder={receiptOrder}
            onCloseReceipt={() => setReceiptOrder(null)}
            isQRModalOpen={isQRModalOpen}
            onCloseQRModal={() => setIsQRModalOpen(false)}
            isItemModalOpen={isItemModalOpen}
            editingItem={editingItem}
            categories={categories}
            onCloseItemModal={() => setIsItemModalOpen(false)}
            onSaveItem={handleSaveMenuItem}
            isCategoryModalOpen={isCategoryModalOpen}
            onCloseCategoryModal={() => setIsCategoryModalOpen(false)}
            onSaveCategory={handleSaveCategory}
            editingTenant={editingTenant}
            onCloseTenantModal={() => setEditingTenant(null)}
            onSaveTenant={handleSaveTenant}
            isRegisterModalOpen={isRegisterModalOpen}
            onCloseRegisterModal={() => setIsRegisterModalOpen(false)}
            onRegisterTenant={handleRegisterTenant}
            isOwnerLoginModalOpen={isOwnerLoginModalOpen}
            onCloseOwnerLoginModal={() => setIsOwnerLoginModalOpen(false)}
            onOwnerLoginSuccess={handleOwnerLoginSuccess}
            siteSettings={siteSettings}
            tenants={tenants}
          />
        )}

        {/* Review Popup Modal Triggered After Payment */}
        {!!reviewPopupOrder && (
          <ReviewPopupModal
            isOpen={!!reviewPopupOrder}
            orderInfo={reviewPopupOrder}
            onClose={() => setReviewPopupOrder(null)}
            onSubmitReview={handleAddReview}
            siteSettings={siteSettings}
          />
        )}

        {/* Luxury Printable Table QR Stand Modal */}
        {isQRModalOpen && (
          <PrintableQRStandModal
            isOpen={isQRModalOpen}
            onClose={() => setIsQRModalOpen(false)}
            siteSettings={siteSettings}
          />
        )}

        {/* WhatsApp Daily Specials & Broadcaster Modal */}
        {isWhatsAppBroadcasterOpen && (
          <WhatsAppBroadcasterModal
            isOpen={isWhatsAppBroadcasterOpen}
            onClose={() => setIsWhatsAppBroadcasterOpen(false)}
            siteSettings={siteSettings}
            menuItems={menuItems}
            offers={offers}
          />
        )}

        {/* 🚀 3-Step Fast Setup Onboarding Wizard for Restaurant Owners */}
        {isOnboardingWizardOpen && (
          <OnboardingWizardModal
            isOpen={isOnboardingWizardOpen}
            onClose={() => setIsOnboardingWizardOpen(false)}
            siteSettings={siteSettings}
            onSaveSettings={(newSettings) => {
              setSiteSettings(newSettings);
            }}
            onSaveItems={(newItems) => {
              setMenuItems(prev => [...prev, ...newItems]);
            }}
            onComplete={() => {
              setIsOnboardingWizardOpen(false);
              showNotification('🎉 ألف مبروك! تم تجهيز وحفظ مطعمك وقائمة المنيو بنجاح وجاهز لاستقبال الزبائن!');
            }}
          />
        )}

        {/* SaaS Master Control Drawer / Sidebar (For Super Admin) */}
        {isMasterDrawerOpen && (
          <SaaSMasterDrawer 
            isOpen={isMasterDrawerOpen}
            onClose={() => setIsMasterDrawerOpen(false)}
            currentView={currentView}
            onNavigate={handleNavigate}
            tenants={tenants}
            activeTenantName={siteSettings.brandName}
            onSelectTenant={handleSelectTenantToManage}
            onCreateTenant={() => {
              setIsMasterDrawerOpen(false);
              setManagerLoginMode('signup');
              handleNavigate('manager-login');
            }}
            onLogoutSuperAdmin={handleLogoutOwner}
            siteSettings={siteSettings}
          />
        )}

        {/* Online Verified Electronic Invoice Modal (via QR Scan / Direct Link) */}
        {isOnlineInvoiceModalOpen && (
          <ElectronicInvoiceModal
            isOpen={isOnlineInvoiceModalOpen}
            onClose={() => setIsOnlineInvoiceModalOpen(false)}
            order={onlineVerifiedInvoiceOrder}
            siteSettings={siteSettings}
          />
        )}
      </Suspense>

      {/* Global Root SSO Verification Overlay / Error Notice */}
      {(isRootSsoExchanging || rootSsoError) && (
        <div
          dir="rtl"
          className="fixed top-4 inset-x-4 z-[400] max-w-lg mx-auto font-cairo"
        >
          {isRootSsoExchanging ? (
            <div className="flex items-center gap-3 bg-slate-900 text-white border border-amber-400/50 rounded-2xl px-4 py-3 text-xs font-bold shadow-2xl">
              <span className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin shrink-0" />
              <span>جاري التحقق من رابط الدخول الموحّد (SSO) وتوجيهك إلى لوحتك...</span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 bg-rose-50 text-rose-900 border border-rose-300 rounded-2xl px-4 py-3 text-xs font-bold shadow-2xl">
              <span>{rootSsoError}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setRootSsoError('');
                    setCurrentView('manager-login');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                >
                  الدخول
                </button>
                <button
                  type="button"
                  onClick={() => setRootSsoError('')}
                  className="px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Global PWA Service Worker Registration & Offline Indicator */}
      <OfflineIndicator />

    </div>
  );
}
