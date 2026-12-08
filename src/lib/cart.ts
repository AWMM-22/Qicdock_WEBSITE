import { trackAddToCart } from './analytics';
import { trackMetaAddToCart } from '../tracking/qicdockPurchase';

export interface CartItem {
  id: number | string;
  name: string;
  variant: string;
  price: number;
  originalPrice: number;
  quantity: number;
  image: string;
}

const CART_STORAGE_KEY = 'quickdoc_cart_items';

export function getCartItems(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed: CartItem[] = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (e) {
    console.error('Failed to parse cart items:', e);
    return [];
  }
}

export function saveCartItems(items: CartItem[]): void {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('cartUpdated', { detail: items }));
    });
  } catch (e) {
    console.error('Failed to save cart items:', e);
  }
}

export function addToCart(item: Omit<CartItem, 'quantity'> & { quantity?: number }): void {
  const current = getCartItems();
  const existingIdx = current.findIndex(i => String(i.id) === String(item.id) || (i.name === item.name && i.variant === item.variant));

  if (existingIdx >= 0) {
    current[existingIdx].quantity += item.quantity || 1;
  } else {
    current.push({
      ...item,
      quantity: item.quantity || 1
    });
  }

  saveCartItems(current);

  // Extract car model & brand from variant (e.g. "Fronx (Maruti Suzuki) with ...") if present
  try {
    let extractedModel: string | undefined;
    let extractedBrand: string | undefined;
    const variantStr = item.variant || '';
    const match = variantStr.match(/^([^(]+)\s*\(([^)]+)\)/);
    if (match) {
      extractedModel = match[1].trim();
      extractedBrand = match[2].trim();
    }
    trackAddToCart(
      String(item.id),
      item.name,
      Number(item.price) || 0,
      'storefront',
      {
        variant: variantStr,
        brand: extractedBrand,
        model: extractedModel
      }
    );
    trackMetaAddToCart({
      id: item.id,
      name: item.name,
      price: Number(item.price) || 0,
      quantity: item.quantity || 1,
    });
  } catch {}
}

export function getCartCount(): number {
  const items = getCartItems();
  return items.reduce((acc, i) => acc + (i.quantity || 1), 0);
}

const COUPON_STORAGE_KEY = 'quickdoc_applied_coupon';

export function getAppliedCoupon(): string {
  try {
    return localStorage.getItem(COUPON_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setAppliedCoupon(code: string): void {
  try {
    if (code) {
      localStorage.setItem(COUPON_STORAGE_KEY, code.toUpperCase());
    } else {
      localStorage.removeItem(COUPON_STORAGE_KEY);
    }
  } catch (e) {
    console.error('Failed to save applied coupon:', e);
  }
}

export function clearAppliedCoupon(): void {
  try {
    localStorage.removeItem(COUPON_STORAGE_KEY);
  } catch {}
}
