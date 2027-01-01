/**
 * Google Analytics 4 (GA4) Integration & Event Tracking System
 * 
 * Provides unified, privacy-compliant tracking for:
 * 1. Digital QR Menus (Customer engagement, categories, add-to-cart, table orders, waiter calls)
 * 2. Administrative Dashboards (POS, KDS, SaaS Hub, Merchant Manager)
 * 3. Marketing Landing Pages & Conversion tracking
 */

declare global {
  interface Window {
    dataLayer: any[];
    gtag?: (...args: any[]) => void;
  }
}

// Default GA4 Measurement ID fallback or from environment
export const DEFAULT_GA_MEASUREMENT_ID = (((import.meta as any).env?.VITE_GA_MEASUREMENT_ID) || '').trim();

let isGAInitialized = false;
let currentTrackingId = '';

/**
 * Initialize Google Analytics (GA4) with a given Measurement ID
 */
export function initGoogleAnalytics(customMeasurementId?: string): boolean {
  if (typeof window === 'undefined') return false;

  const measurementId = (customMeasurementId || DEFAULT_GA_MEASUREMENT_ID || '').trim();

  // If already initialized with this exact ID, return true
  if (isGAInitialized && currentTrackingId === measurementId && window.gtag) {
    return true;
  }

  // If no measurement ID is configured, setup mock dataLayer to prevent errors
  if (!measurementId) {
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) {
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
    }
    return false;
  }

  try {
    // 1. Initialize dataLayer and gtag function
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) {
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
    }

    // 2. Defer Google Analytics gtag.js script injection until after page load / idle
    const scriptId = 'google-analytics-gtag';
    const injectGtagScript = () => {
      if (document.getElementById(scriptId)) return;
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.defer = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
      document.head.appendChild(script);
    };

    const scheduleIdleInjection = () => {
      if (typeof (window as any).requestIdleCallback === 'function') {
        (window as any).requestIdleCallback(injectGtagScript, { timeout: 3000 });
      } else {
        window.setTimeout(injectGtagScript, 1500);
      }
    };

    if (document.readyState === 'complete') {
      scheduleIdleInjection();
    } else {
      window.addEventListener('load', scheduleIdleInjection, { once: true });
    }

    // 3. Configure gtag
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      send_page_view: false, // We handle page views manually for SPA routing
      anonymize_ip: true,
      cookie_flags: 'SameSite=None;Secure'
    });

    isGAInitialized = true;
    currentTrackingId = measurementId;
    console.log(`[Google Analytics] Initialized successfully with ID: ${measurementId}`);
    return true;
  } catch (err) {
    console.warn('[Google Analytics] Initialization error:', err);
    return false;
  }
}

/**
 * Track Page Views across Single Page Application routes & views (SPA Route Tracking)
 */
export function trackPageView(
  pagePath?: string, 
  pageTitle?: string, 
  customParams: Record<string, any> = {}
) {
  if (typeof window === 'undefined') return;

  const currentPathname = window.location.pathname || '/';
  const rawPath = pagePath || currentPathname;
  const path = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const title = pageTitle || document.title || 'Menu Pro';

  // Ensure gtag exists and send standard page_view event
  if (window.gtag) {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title,
      page_location: window.location.href,
      ...customParams
    });
  }

  // Also log to console in development
  if ((import.meta as any).env?.DEV) {
    console.log(`📊 [GA4 PageView] ${path} (${title})`, customParams);
  }
}

/**
 * Generic Custom Event Tracker
 */
export function trackCustomEvent(eventName: string, eventParams: Record<string, any> = {}) {
  if (typeof window === 'undefined') return;

  if (window.gtag) {
    window.gtag('event', eventName, {
      timestamp: new Date().toISOString(),
      ...eventParams
    });
  }

  if ((import.meta as any).env?.DEV) {
    console.log(`🎯 [GA4 Event: ${eventName}]`, eventParams);
  }
}

// =========================================================================
// Specialized Pre-Configured High-Value GA4 Tracking Events
// =========================================================================

/**
 * Track Customer Menu Category Navigation
 */
export function trackCategoryView(categoryName: string, storeName: string) {
  trackCustomEvent('view_item_list', {
    item_list_name: categoryName,
    store_name: storeName
  });
}

/**
 * Track Customer Adding an Item to Cart
 */
export function trackAddToCart(item: { name: string; price: number; category?: string; qty?: number }, table?: string) {
  trackCustomEvent('add_to_cart', {
    currency: 'TRY',
    value: (item.price || 0) * (item.qty || 1),
    items: [
      {
        item_name: item.name,
        price: item.price,
        item_category: item.category || 'عام',
        quantity: item.qty || 1
      }
    ],
    table_number: table || 'غير محدد'
  });
}

/**
 * Track Customer Order Confirmation / Placement
 */
export function trackOrderCompleted(order: {
  id: string | number;
  total: number;
  itemsCount: number;
  orderType?: string;
  table?: string;
  paymentMethod?: string;
}) {
  trackCustomEvent('purchase', {
    transaction_id: String(order.id),
    value: order.total,
    currency: 'TRY',
    items_count: order.itemsCount,
    order_type: order.orderType || 'dine_in',
    table_number: order.table || 'طاولة عامة',
    payment_method: order.paymentMethod || 'cash'
  });
}

/**
 * Track Calling Waiter from Table QR Menu
 */
export function trackCallWaiter(table: string, storeName: string) {
  trackCustomEvent('call_waiter', {
    table_number: table,
    store_name: storeName,
    action: 'summon_staff'
  });
}

/**
 * Track Authentication & Login Success
 */
export function trackUserLogin(method: 'email' | 'google' | 'pin', role: string, storeName?: string) {
  trackCustomEvent('login', {
    method,
    user_role: role,
    store_name: storeName || 'SaaS'
  });
}

/**
 * Track Password Reset Request
 */
export function trackPasswordResetRequested(email: string) {
  trackCustomEvent('password_reset_request', {
    email_domain: email.split('@')[1] || 'unknown'
  });
}

/**
 * Track Operational Screen Navigation (Admin, POS, KDS, Waiter, SaaS)
 */
export function trackDashboardNavigation(viewName: string, role: string) {
  trackCustomEvent('dashboard_navigation', {
    screen_name: viewName,
    role: role
  });
}
