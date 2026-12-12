import { useEffect, useRef } from 'react';

export const META_PIXEL_ID = '1429918735959506';
const LIVE_HOSTS = new Set(['qicdock.store', 'www.qicdock.store']);

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    _fbq?: any;
    dataLayer?: Record<string, any>[];
  }
}

export interface TrackedOrderItem {
  id: string | number;
  name?: string;
  variant?: string;
  price: number;
  originalPrice?: number;
  quantity: number;
  image?: string;
}

export interface TrackedOrderShipping {
  name?: string;
  email?: string;
  phone?: string;
  addressLine?: string;
  city?: string;
  state?: string;
  pincode?: string;
  country?: string;
  carBrand?: string;
  carModel?: string;
  modelYear?: string;
  vehicles?: any[];
}

export interface TrackedOrder {
  id: string;
  paymentId?: string;
  paymentGateway?: string;
  paymentMethod?: string;
  amount?: number;
  total?: number;
  couponCode?: string | null;
  couponDiscount?: number;
  prepaidDiscount?: number;
  email?: string;
  user_email?: string;
  date?: string;
  status?: string;
  items?: TrackedOrderItem[];
  shippingDetails?: TrackedOrderShipping | null;
  address?: {
    fullName?: string;
    email?: string;
    phone?: string;
    street?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
}

/**
 * Checks whether tracking is permitted on the current hostname.
 * Strictly allows only live hosts (`qicdock.store` and `www.qicdock.store`),
 * unless the URL query param `?debug_tracking=1` is present.
 */
export function isTrackingAllowedHost(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug_tracking') === '1') {
      return true;
    }
  } catch {
    // Ignore URL parsing errors
  }

  const host = (window.location.hostname || '').toLowerCase().trim();
  return LIVE_HOSTS.has(host);
}

/**
 * Normalizes customer fields for Meta Advanced Matching (identically to server-side CAPI).
 * Skips any empty or placeholder fields.
 */
export function buildMetaAdvancedMatching(order: TrackedOrder, orderId: string): Record<string, string> {
  const matching: Record<string, string> = {};
  const shipping = order.shippingDetails || {};
  const address = order.address || {};

  // em: lowercase trimmed email
  const rawEmail = String(
    shipping.email || order.email || order.user_email || address.email || ''
  )
    .trim()
    .toLowerCase();
  if (rawEmail && rawEmail !== 'n/a' && rawEmail.includes('@')) {
    matching.em = rawEmail;
  }

  // ph: digits only, with '91' prefix for 10-digit Indian numbers
  const rawPhone = String(shipping.phone || address.phone || '').replace(/\D/g, '');
  const cleanedPhone = rawPhone.replace(/^0+/, '');
  if (cleanedPhone) {
    if (cleanedPhone.length === 10) {
      matching.ph = `91${cleanedPhone}`;
    } else if (cleanedPhone.length > 10) {
      matching.ph = cleanedPhone;
    }
  }

  // fn, ln: lowercase name parts
  const rawName = String(shipping.name || address.fullName || '')
    .trim()
    .toLowerCase();
  if (rawName) {
    const parts = rawName.split(/\s+/).filter(Boolean);
    if (parts.length > 0) {
      const fn = parts[0].replace(/[^a-z]/g, '');
      if (fn) matching.fn = fn;
    }
    if (parts.length > 1) {
      const ln = parts.slice(1).join('').replace(/[^a-z]/g, '');
      if (ln) matching.ln = ln;
    }
  }

  // ct: lowercase, no spaces
  const rawCity = String(shipping.city || address.city || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (rawCity) {
    matching.ct = rawCity;
  }

  // st: lowercase, no spaces
  const rawState = String(shipping.state || address.state || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (rawState) {
    matching.st = rawState;
  }

  // zp: pincode digits/trimmed
  const rawZip = String(shipping.pincode || address.pincode || '').trim().replace(/\s+/g, '');
  if (rawZip) {
    matching.zp = rawZip;
  }

  // country: 'in'
  matching.country = 'in';

  // external_id: orderId
  if (orderId) {
    matching.external_id = orderId;
  }

  return matching;
}

/**
 * Ensures Meta Pixel (`window.fbq`) is available.
 * GTM (GTM-T5JQHTBB) already loads the Pixel with fbq('init','1429918735959506') and PageView.
 * This 1.5s fallback ONLY loads fbevents.js if window.fbq is still missing, never fires PageView,
 * and never calls init without Advanced Matching data.
 */
let fbqBootstrapped = false;

function bootstrapMetaPixelIfNeeded(): void {
  if (typeof window === 'undefined' || fbqBootstrapped) return;
  if (typeof window.fbq === 'function') {
    fbqBootstrapped = true;
    return;
  }

  fbqBootstrapped = true;
  (function (f: any, b: Document, e: string, v: string, n?: any, t?: HTMLScriptElement, s?: Element | null) {
    if (f.fbq) return;
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    t = b.createElement(e) as HTMLScriptElement;
    t.async = true;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    if (s && s.parentNode) {
      s.parentNode.insertBefore(t, s);
    } else {
      b.head.appendChild(t);
    }
  })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
}

export function waitForFbq(timeoutMs = 8000): Promise<((...args: any[]) => void) | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (typeof window.fbq === 'function') return Promise.resolve(window.fbq);

  return new Promise(resolve => {
    const start = Date.now();
    let bootstrapTriggered = false;

    const timer = window.setInterval(() => {
      if (typeof window.fbq === 'function') {
        window.clearInterval(timer);
        resolve(window.fbq);
        return;
      }

      const elapsed = Date.now() - start;
      // If GTM hasn't injected fbq after 1500ms, load fbevents.js directly so Purchase is never lost
      if (!bootstrapTriggered && elapsed >= 1500) {
        bootstrapTriggered = true;
        bootstrapMetaPixelIfNeeded();
        if (typeof window.fbq === 'function') {
          window.clearInterval(timer);
          resolve(window.fbq);
          return;
        }
      }

      if (elapsed >= timeoutMs) {
        window.clearInterval(timer);
        resolve(typeof window.fbq === 'function' ? window.fbq : null);
      }
    }, 150);
  });
}

/**
 * Resolves the placed order by matching `?orderId=` from the URL against:
 * 1. Passed-in candidate order (if its id matches `urlOrderId` or no `urlOrderId` is in URL)
 * 2. `sessionStorage["qicdock_last_placed_order"]`
 * 3. `localStorage["qicdock_last_placed_order"]`
 * 4. `localStorage["quickdoc_orders"]` (matched by `urlOrderId`, or index `[0]` if no `urlOrderId`)
 */
export function resolveOrderForTracking(
  urlOrderId?: string,
  candidateOrder?: TrackedOrder | null
): TrackedOrder | null {
  if (typeof window === 'undefined') return null;

  const cleanUrlId = (urlOrderId || '').trim();

  const isValidOrder = (o: any): o is TrackedOrder => {
    if (!o || typeof o !== 'object') return false;
    const id = String(o.id || '').trim();
    if (!id || id === 'PREVIEW_CART') return false;
    if (String(o.status || '').trim().toLowerCase() === 'payment_review') return false;
    const val = Number(o.total ?? o.amount) || 0;
    return val > 0 && Array.isArray(o.items) && o.items.length > 0;
  };

  // 1. Check sessionStorage "qicdock_last_placed_order"
  try {
    const rawSession = window.sessionStorage.getItem('qicdock_last_placed_order');
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      if (isValidOrder(parsed) && (!cleanUrlId || String(parsed.id) === cleanUrlId)) {
        return parsed;
      }
    }
  } catch {}

  // 2. Check localStorage "qicdock_last_placed_order"
  try {
    const rawLocalLast = window.localStorage.getItem('qicdock_last_placed_order');
    if (rawLocalLast) {
      const parsed = JSON.parse(rawLocalLast);
      if (isValidOrder(parsed) && (!cleanUrlId || String(parsed.id) === cleanUrlId)) {
        return parsed;
      }
    }
  } catch {}

  // 3. Check localStorage "quickdoc_orders"
  try {
    const rawOrders = window.localStorage.getItem('quickdoc_orders');
    if (rawOrders) {
      const parsedList = JSON.parse(rawOrders);
      if (Array.isArray(parsedList) && parsedList.length > 0) {
        if (cleanUrlId) {
          const matched = parsedList.find(
            (o: any) => isValidOrder(o) && String(o.id) === cleanUrlId
          );
          if (matched) return matched;
        } else if (isValidOrder(parsedList[0])) {
          return parsedList[0];
        }
      }
    }
  } catch {}

  // 4. Fallback to candidateOrder from React Router state or API fetch
  if (isValidOrder(candidateOrder)) {
    if (!cleanUrlId || String(candidateOrder.id) === cleanUrlId) {
      return candidateOrder;
    }
  }

  return null;
}

/**
 * React hook called from `ThankYouPage.tsx` to fire deduplicated Meta Pixel `Purchase`
 * and GA4 `purchase` events once per order on live hosts only.
 */
export function useTrackPurchase(
  candidateOrder?: TrackedOrder | null,
  urlOrderId?: string
): void {
  const inFlightOrdersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isTrackingAllowedHost()) {
      return;
    }

    const order = resolveOrderForTracking(urlOrderId, candidateOrder);
    if (!order) {
      return;
    }

    const orderId = String(order.id || '').trim();
    if (!orderId || orderId === 'PREVIEW_CART') {
      return;
    }

    const value = Number(order.total ?? order.amount) || 0;
    if (value <= 0) {
      return;
    }

    const dedupStorageKey = `qicdock_purchase_tracked_${orderId}`;
    try {
      if (window.localStorage.getItem(dedupStorageKey)) {
        return;
      }
    } catch {
      if (inFlightOrdersRef.current.has(orderId)) return;
    }

    if (inFlightOrdersRef.current.has(orderId)) {
      return;
    }
    inFlightOrdersRef.current.add(orderId);

    // Mark order as tracked in localStorage immediately so reloads never double-count
    try {
      window.localStorage.setItem(dedupStorageKey, new Date().toISOString());
    } catch {}

    const items = Array.isArray(order.items) ? order.items : [];
    const contentIds = items.map(item => String(item.id || ''));
    const contents = items.map(item => ({
      id: String(item.id || ''),
      quantity: Number(item.quantity) || 1,
      item_price: Number(item.price) || 0,
    }));
    const numItems = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
    const eventId = `purchase_${orderId}`;

    // 1. Fire GA4 ecommerce `purchase` via window.dataLayer (net final value + coupon code)
    try {
      const couponCode =
        typeof order.couponCode === 'string' && order.couponCode.trim()
          ? order.couponCode.trim().toUpperCase()
          : undefined;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ ecommerce: null });
      window.dataLayer.push({
        event: 'purchase',
        ecommerce: {
          transaction_id: orderId,
          value,
          currency: 'INR',
          ...(couponCode ? { coupon: couponCode } : {}),
          items: items.map(item => ({
            item_id: String(item.id || ''),
            item_name: String(item.name || ''),
            item_variant: String(item.variant || ''),
            price: Number(item.price) || 0,
            quantity: Number(item.quantity) || 1,
          })),
        },
      });
    } catch (err) {
      console.error('[Tracking] Failed to push GA4 purchase to dataLayer:', err);
    }

    // 2. Wait for Meta Pixel (`fbq`), apply Advanced Matching, and fire `Purchase` with eventID
    const advancedMatching = buildMetaAdvancedMatching(order, orderId);

    waitForFbq().then(fbq => {
      if (!fbq) return;
      try {
        fbq('init', META_PIXEL_ID, advancedMatching);
        fbq(
          'track',
          'Purchase',
          {
            value,
            currency: 'INR',
            content_type: 'product',
            content_ids: contentIds,
            contents,
            num_items: numItems,
            order_id: orderId,
          },
          { eventID: eventId }
        );
      } catch (err) {
        console.error('[Tracking] Failed to fire Meta Pixel Purchase:', err);
      }
    });
  }, [candidateOrder, urlOrderId]);
}

/**
 * Step 4 — Funnel Event: Meta Pixel `AddToCart` (live hosts only)
 */
export function trackMetaAddToCart(item: {
  id: string | number;
  name?: string;
  price: number;
  quantity?: number;
}): void {
  if (!isTrackingAllowedHost()) return;

  const quantity = Number(item.quantity) || 1;
  const itemPrice = Number(item.price) || 0;
  const value = itemPrice * quantity;
  const itemId = String(item.id || '');

  waitForFbq().then(fbq => {
    if (!fbq) return;
    try {
      fbq('track', 'AddToCart', {
        value,
        currency: 'INR',
        content_type: 'product',
        content_ids: [itemId],
        contents: [
          {
            id: itemId,
            quantity,
            item_price: itemPrice,
          },
        ],
      });
    } catch (err) {
      console.error('[Tracking] Failed to fire Meta Pixel AddToCart:', err);
    }
  });
}

/**
 * Step 4 — Funnel Event: Meta Pixel `InitiateCheckout` (live hosts only)
 */
export function trackMetaInitiateCheckout(
  items: Array<{ id: string | number; price: number; quantity: number }>
): void {
  if (!isTrackingAllowedHost()) return;
  if (!Array.isArray(items) || items.length === 0) return;

  const value = items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const contentIds = items.map(item => String(item.id || ''));
  const numItems = items.reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);

  waitForFbq().then(fbq => {
    if (!fbq) return;
    try {
      fbq('track', 'InitiateCheckout', {
        value,
        currency: 'INR',
        content_ids: contentIds,
        num_items: numItems,
      });
    } catch (err) {
      console.error('[Tracking] Failed to fire Meta Pixel InitiateCheckout:', err);
    }
  });
}
