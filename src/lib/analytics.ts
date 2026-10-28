// Client-side analytics tracking utility for Qicdock

const SESSION_KEY = 'qicdock_session_id';

export function getSessionId(): string {
  try {
    let sid = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = 'sess_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now().toString(36);
    }
    sessionStorage.setItem(SESSION_KEY, sid);
    localStorage.setItem(SESSION_KEY, sid);
    return sid;
  } catch {
    return 'sess_anon_' + Date.now();
  }
}

function formatSlugToTitle(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

export function getCategoryFromPath(rawPath?: string, explicitCategory?: string): { category: string; path: string } {
  const path = (rawPath || (typeof window !== 'undefined' ? window.location.pathname : '/')).split('?')[0];
  const decoded = decodeURIComponent(path).toLowerCase();

  if (decoded === '/' || decoded === '') {
    return { category: 'Home / Landing Page', path: '/' };
  }
  if (decoded === '/category' || decoded === '/categories') {
    return { category: 'All Categories Hub', path: '/category' };
  }
  if (decoded.includes('3-in-1') || decoded.includes('car-combo') || decoded.includes('three-charger') || decoded.includes('four-charger') || decoded.includes('car-wireless-car-charger-combo')) {
    return { category: '3-in-1 Car Combo', path: '/category/3-in-1-car-combo-25W-wireless-charger' };
  }
  if (decoded.includes('5-in-1') || decoded.includes('all-in-one')) {
    return { category: '5-in-1 Car + Home & Office Combo', path: '/category/5-in-1-car-combo-25-world-wireless-car-charging-pad-plus-four-stands' };
  }
  if (decoded.includes('home-and-office') || decoded.includes('home-office')) {
    return { category: '2-in-1 Home & Office Combo', path: '/category/home-and-office-combo-25W-wireless-charger' };
  }
  if (decoded.includes('vehicle-specific')) {
    return { category: 'Vehicle Specific (XUV 3XO / Custom Dock)', path: '/category/vehicle-specific' };
  }
  if (decoded.includes('stand-alone')) {
    return { category: 'Stand-Alone Mounts', path: '/category/stand-alone' };
  }
  if (decoded.includes('individual')) {
    return { category: 'Individual Chargers', path: '/category/individual' };
  }
  // Automatically support any future /category/<new-slug> added to the website without losing old data
  if (decoded.startsWith('/category/')) {
    const slug = path.replace(/^\/category\//i, '').split('/')[0];
    if (explicitCategory && explicitCategory !== 'Other Page') {
      return { category: explicitCategory, path };
    }
    return {
      category: slug ? formatSlugToTitle(decodeURIComponent(slug)) : 'Custom Category',
      path
    };
  }
  if (decoded.startsWith('/product/') || decoded.startsWith('/car-product/')) {
    const slug = path.replace(/^\/(car-)?product\//i, '').split('/')[0];
    return {
      category: explicitCategory || (slug ? `Vehicle Product: ${formatSlugToTitle(decodeURIComponent(slug))}` : 'Vehicle Product Detail'),
      path
    };
  }
  if (decoded === '/cart') {
    return { category: 'Cart & Checkout', path: '/cart' };
  }
  if (decoded === '/thank-you') {
    return { category: 'Order Confirmed / Thank You', path: '/thank-you' };
  }
  if (decoded === '/orders') {
    return { category: 'Orders & Live Tracking', path: '/orders' };
  }
  if (decoded === '/support') {
    return { category: 'Customer Support', path: '/support' };
  }
  if (decoded === '/about') {
    return { category: 'About QicDock', path: '/about' };
  }
  if (decoded === '/login') {
    return { category: 'Customer Login', path: '/login' };
  }
  if (explicitCategory && explicitCategory !== 'Other Page') {
    return { category: explicitCategory, path };
  }
  return { category: 'Other Page', path };
}

export interface AnalyticsEventPayload {
  eventType:
    | 'page_view'
    | 'heartbeat'
    | 'assistant_open'
    | 'assistant_answer'
    | 'assistant_combo_click'
    | 'car_dock_select'
    | 'add_to_cart'
    | 'combo_upgrade_click'
    | 'checkout_started'
    | 'order_completed';
  page?: string;
  category?: string;
  brand?: string;
  model?: string;
  question?: string;
  answer?: string;
  productId?: string;
  productName?: string;
  price?: number;
  amount?: number;
  durationSeconds?: number;
  source?: string;
  metadata?: Record<string, any>;
}

export function isLiveStoreDomain(): boolean {
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').toLowerCase();
  // Only track real customer visits & clicks on qicdock.store
  return host === 'qicdock.store' || host === 'www.qicdock.store' || host.endsWith('.qicdock.store');
}

export async function trackEvent(payload: AnalyticsEventPayload): Promise<void> {
  try {
    // Strictly track only from qicdock.store (ignore Google AI Studio preview, run.app, and localhost)
    if (!isLiveStoreDomain()) {
      return;
    }

    const currentPath = payload.page || (typeof window !== 'undefined' ? window.location.pathname : '/');
    // Do not track admin portal visits as customer traffic
    if (currentPath.includes('admin_qicdock') || currentPath.includes('admin_quickdoc')) {
      return;
    }

    const { category, path } = getCategoryFromPath(currentPath);
    const hostname = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : 'qicdock.store';

    const eventData = {
      sessionId: getSessionId(),
      timestamp: new Date().toISOString(),
      url: path,
      category: payload.category || category,
      durationSeconds: payload.durationSeconds || 0,
      referrer: typeof document !== 'undefined' ? document.referrer || null : null,
      ...payload,
      metadata: {
        category: payload.category || category,
        durationSeconds: payload.durationSeconds || 0,
        hostname,
        rawUrl: typeof window !== 'undefined' ? window.location.pathname + window.location.search : path,
        ...(payload.metadata || {})
      }
    };

    fetch('/api/analytics/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(eventData),
      keepalive: true
    }).catch(() => {});
  } catch (err) {
    // Ignore analytics network errors in client
  }
}

// Convenient helper functions
export const trackPageView = (pagePath?: string) => {
  const target = pagePath || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const { category, path } = getCategoryFromPath(target);
  trackEvent({
    eventType: 'page_view',
    page: path,
    category,
    productName: category
  });
};

export const trackHeartbeat = (pagePath?: string, durationSeconds: number = 15) => {
  const target = pagePath || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const { category, path } = getCategoryFromPath(target);
  trackEvent({
    eventType: 'heartbeat',
    page: path,
    category,
    productName: category,
    durationSeconds
  });
};

export const trackAssistantOpen = () => {
  trackEvent({ eventType: 'assistant_open' });
};

export const trackAssistantAnswer = (step: string, question: string, answer: string, brand?: string, model?: string) => {
  trackEvent({
    eventType: 'assistant_answer',
    question,
    answer,
    brand,
    model,
    metadata: { step }
  });
};

export const trackCarDockSelect = (carName: string, brandName: string) => {
  trackEvent({
    eventType: 'car_dock_select',
    brand: brandName,
    model: carName,
    answer: `${brandName} ${carName}`
  });
};

export const trackAddToCart = (
  productId: string,
  productName: string,
  price: number,
  source: string = 'direct',
  extra?: { variant?: string; brand?: string; model?: string }
) => {
  trackEvent({
    eventType: 'add_to_cart',
    productId,
    productName,
    price,
    source,
    brand: extra?.brand,
    model: extra?.model,
    metadata: {
      variant: extra?.variant || ''
    }
  });
};

export const trackComboUpgrade = (fromProduct: string, toProduct: string, savings: number) => {
  trackEvent({
    eventType: 'combo_upgrade_click',
    productId: toProduct,
    productName: toProduct,
    price: savings,
    metadata: { fromProduct, savings }
  });
};

