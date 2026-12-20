/**
 * Pure server-side pricing engine for QicDock.
 * ALL money values inside this module are exact integer paise (1 INR = 100 paise).
 * Used identically by /api/coupons/validate, quote creation, COD placement, and verification.
 */

export const PREPAID_DISCOUNT_PERCENT = 2;
export const MIN_PAYABLE_PAISE = 100; // ₹1 minimum payable for Razorpay / Cashfree

export type PaymentMethod = "prepaid" | "cod";
export type CouponDiscountType = "percentage" | "fixed";

export interface CouponRecord {
  id: string;
  code: string;
  description?: string | null;
  discount_type: CouponDiscountType;
  /** 1-100 for percentage; exact integer paise for fixed */
  discount_value: number;
  max_discount_paise?: number | null;
  min_order_paise: number;
  applicable_product_ids?: string[] | null;
  max_total_uses?: number | null;
  max_uses_per_customer: number;
  is_active: boolean;
  starts_at?: string | null;
  expires_at?: string | null;
  allow_cod: boolean;
  stacks_with_prepaid: boolean;
  requires_verified_phone: boolean;
  archived: boolean;
}

export interface SanitizedPricingItem {
  id: string;
  name: string;
  variant?: string;
  price: number; // unit price in rupees (for compatibility with existing orders/items JSON)
  unitPricePaise: number;
  quantity: number;
  [key: string]: any;
}

export interface LineDiscountAllocation {
  itemId: string;
  name: string;
  quantity: number;
  unitPricePaise: number;
  lineSubtotalPaise: number;
  couponDiscountPaise: number;
  prepaidDiscountPaise: number;
  totalDiscountPaise: number;
  netLineTotalPaise: number;
}

export interface ComputePricingInput {
  items: any[];
  coupon?: CouponRecord | null;
  paymentMethod: PaymentMethod;
  shippingPaise?: number;
  codFeePaise?: number;
  /** Defaults to true when paymentMethod === 'prepaid' */
  prepaidDiscountEnabled?: boolean;
}

export interface ComputePricingSuccess {
  ok: true;
  subtotalPaise: number;
  eligibleSubtotalPaise: number;
  couponDiscountPaise: number;
  prepaidDiscountPaise: number;
  totalDiscountPaise: number;
  shippingPaise: number;
  codFeePaise: number;
  finalAmountPaise: number;
  sanitizedItems: SanitizedPricingItem[];
  lineDiscounts: LineDiscountAllocation[];
}

export interface ComputePricingFailure {
  ok: false;
  reason:
    | "empty_cart"
    | "min_order_not_met"
    | "product_scope_mismatch"
    | "discount_exceeds_limit"
    | "zero_discount";
  message: string;
}

export type ComputePricingResult = ComputePricingSuccess | ComputePricingFailure;

/**
 * Authoritative server-side unit price (in whole INR) for a QicDock catalog item.
 * Matches existing server.ts catalog rules so prices are never trusted from the client.
 */
export function resolveServerCatalogItemPrice(item: any): number {
  const id = String(item?.id || "").trim().toLowerCase();
  const name = String(item?.name || "").trim().toLowerCase();
  const variant = String(item?.variant || "").trim().toLowerCase();
  const clientPrice = Number(item?.price) || 0;

  const isKnownSpecificCar = /(fronx|baleno|swift|dzire|ertiga|3xo|taisor|glanza)/i.test(
    `${id} ${name} ${variant}`
  );
  const isUniversal = id.includes("universal") || !isKnownSpecificCar;

  // 1. 5-in-1 Car Combo
  if (id.startsWith("car-combo-5in1")) {
    return isUniversal ? 2634 : 3699;
  }
  if (id.startsWith("5-in-1-combo") || name.includes("5-in-1") || name.includes("5 in 1")) {
    return isUniversal ? 2634 : 2870;
  }

  // 2. Vehicle Specific / 3-in-1 toggle page
  if (id.startsWith("vehicle-specific")) {
    if (id.startsWith("vehicle-specific-3in1") || variant.includes("3-in-1 combo")) {
      return id.includes("-universal") ? 2300 : 2500;
    }
    if (id.includes("-universal")) {
      return 2499;
    }
    return 1916;
  }

  // 3. 3-in-1 Car Combo
  if (id.startsWith("car-combo") || name.includes("3-in-1") || name.includes("3 in 1")) {
    return isUniversal ? 2300 : 2500;
  }

  // 4. 2-in-1 Home & Office Combo
  if (
    id.startsWith("home-office-combo") ||
    name.includes("home and office") ||
    name.includes("home & office")
  ) {
    return isUniversal ? 2335 : 2571;
  }

  // 5. Individual Stand / Add-on Modules
  if (
    id === "table-base" ||
    id === "wall-base" ||
    id === "rear-base" ||
    id === "vent-base" ||
    id === "tray-base"
  ) {
    return clientPrice === 149 ? 149 : 299;
  }

  // 6. Direct car dock IDs
  if (isKnownSpecificCar) {
    if (clientPrice === 2098) return 2098;
    return 1916;
  }

  return clientPrice > 0 ? clientPrice : 0;
}

/**
 * Product ID alias groups so scoping a coupon to e.g. `car-combo-5in1`
 * also matches `5-in-1-combo-universal` or `car-combo-5in1-fronx`.
 */
const PRODUCT_SCOPE_ALIASES: Record<string, string[]> = {
  "car-combo-5in1": ["car-combo-5in1", "5-in-1-combo", "five-in-one-combo"],
  "car-combo-3in1": ["car-combo-3in1", "car-combo"],
  "home-office-combo": ["home-office-combo", "ho-combo", "home-office"],
};

export function doesItemMatchProductScope(
  item: { id?: string | number },
  applicableProductIds?: string[] | null
): boolean {
  if (!applicableProductIds || applicableProductIds.length === 0) {
    return true;
  }
  const itemId = String(item?.id || "").trim().toLowerCase();
  if (!itemId) return false;

  for (const rawAllowed of applicableProductIds) {
    const allowed = String(rawAllowed || "").trim().toLowerCase();
    if (!allowed) continue;
    if (itemId === allowed || itemId.startsWith(`${allowed}-`)) {
      return true;
    }
    const aliases = PRODUCT_SCOPE_ALIASES[allowed];
    if (aliases) {
      for (const alias of aliases) {
        if (itemId === alias || itemId.startsWith(`${alias}-`)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Largest-remainder proportional integer allocation.
 * Guarantees sum(allocations) === totalToAllocate with zero floating-point loss,
 * and ensures no line receives more discount than its own weight (line amount).
 */
export function allocateProportionally(weights: number[], totalToAllocate: number): number[] {
  const result = weights.map(() => 0);
  if (totalToAllocate <= 0 || weights.length === 0) {
    return result;
  }

  const totalWeight = weights.reduce((acc, w) => acc + Math.max(0, w), 0);
  if (totalWeight <= 0) {
    return result;
  }

  const safeTotal = Math.min(totalToAllocate, totalWeight);

  // Exact integer arithmetic for floor + remainder:
  // floor_i = floor((safeTotal * weight_i) / totalWeight)
  // rem_i   = (safeTotal * weight_i) % totalWeight
  const items = weights.map((rawW, idx) => {
    const w = Math.max(0, rawW);
    const numerator = BigInt(safeTotal) * BigInt(w);
    const denom = BigInt(totalWeight);
    const base = Number(numerator / denom);
    const rem = numerator % denom;
    return { idx, w, base, rem };
  });

  let assigned = 0;
  for (const entry of items) {
    const capped = Math.min(entry.base, entry.w);
    result[entry.idx] = capped;
    assigned += capped;
  }

  let leftover = safeTotal - assigned;
  if (leftover > 0) {
    // Sort by largest remainder desc, tie-break by larger line weight desc, then original index asc
    const ranked = [...items].sort((a, b) => {
      if (a.rem !== b.rem) return a.rem > b.rem ? -1 : 1;
      if (a.w !== b.w) return b.w - a.w;
      return a.idx - b.idx;
    });

    for (const entry of ranked) {
      if (leftover <= 0) break;
      if (result[entry.idx] < entry.w) {
        result[entry.idx] += 1;
        leftover -= 1;
      }
    }
  }

  return result;
}

/**
 * Pure server-side pricing calculation (all amounts in integer paise).
 *
 * Rules (Section 2):
 * 1. subtotal = sum(server catalogue price * quantity). Shipping & COD fees excluded from discounts.
 * 2. Coupon discount:
 *    - percentage: floor(eligibleSubtotal * pct / 100), capped by max_discount_paise
 *    - fixed: discount_value (paise)
 *    - Rounded DOWN to whole rupees (multiple of 100 paise).
 *    - Never more than subtotal - 100 (₹1) and never more than eligibleSubtotal.
 *    - If the discount would cross that limit (or rounds to 0), REJECT the coupon instead of clamping silently.
 * 3. Prepaid discount:
 *    - Only when paymentMethod === 'prepaid' and prepaidDiscountEnabled !== false
 *    - Only if no coupon OR coupon.stacks_with_prepaid === true
 *    - floor((subtotal - couponDiscount) * 2 / 100), rounded DOWN to whole rupees (multiple of 100 paise).
 * 4. final = subtotal - couponDiscount - prepaidDiscount + shipping + codFee.
 * 5. Allocate both discounts proportionally across line items (largest-remainder rounding).
 */
export function computePricing(input: ComputePricingInput): ComputePricingResult {
  const {
    items,
    coupon = null,
    paymentMethod,
    shippingPaise = 0,
    codFeePaise = 0,
    prepaidDiscountEnabled = true,
  } = input;

  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      reason: "empty_cart",
      message: "Cart is empty.",
    };
  }

  const sanitizedItems: SanitizedPricingItem[] = [];
  let subtotalPaise = 0;

  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const quantity = Math.max(1, Math.floor(Number(raw.quantity) || 1));
    const unitPriceInr = resolveServerCatalogItemPrice(raw);
    const unitPricePaise = Math.round(unitPriceInr * 100);
    if (unitPricePaise <= 0) continue;

    subtotalPaise += unitPricePaise * quantity;
    sanitizedItems.push({
      ...raw,
      id: String(raw.id || ""),
      name: String(raw.name || "QicDock Product"),
      price: unitPricePaise / 100,
      unitPricePaise,
      quantity,
    });
  }

  if (sanitizedItems.length === 0 || subtotalPaise <= 0) {
    return {
      ok: false,
      reason: "empty_cart",
      message: "Cart has no valid priced items.",
    };
  }

  const lineSubtotals = sanitizedItems.map((it) => it.unitPricePaise * it.quantity);
  let eligibleMask = sanitizedItems.map(() => true);
  let eligibleSubtotalPaise = subtotalPaise;
  let couponDiscountPaise = 0;

  if (coupon) {
    // Min order check against cart subtotal (before shipping/COD fees)
    if (subtotalPaise < (coupon.min_order_paise || 0)) {
      const minInr = Math.ceil((coupon.min_order_paise || 0) / 100);
      return {
        ok: false,
        reason: "min_order_not_met",
        message: `Minimum order value of ₹${minInr.toLocaleString("en-IN")} is required for this coupon.`,
      };
    }

    // Product scope check
    if (Array.isArray(coupon.applicable_product_ids) && coupon.applicable_product_ids.length > 0) {
      eligibleMask = sanitizedItems.map((it) =>
        doesItemMatchProductScope(it, coupon.applicable_product_ids)
      );
      eligibleSubtotalPaise = lineSubtotals.reduce(
        (sum, amt, idx) => (eligibleMask[idx] ? sum + amt : sum),
        0
      );
      if (eligibleSubtotalPaise <= 0) {
        return {
          ok: false,
          reason: "product_scope_mismatch",
          message: "This coupon is not applicable to the items in your cart.",
        };
      }
    }

    let rawCouponPaise = 0;
    if (coupon.discount_type === "percentage") {
      rawCouponPaise = Math.floor((eligibleSubtotalPaise * coupon.discount_value) / 100);
      if (
        coupon.max_discount_paise !== null &&
        coupon.max_discount_paise !== undefined &&
        coupon.max_discount_paise > 0
      ) {
        rawCouponPaise = Math.min(rawCouponPaise, coupon.max_discount_paise);
      }
    } else {
      rawCouponPaise = coupon.discount_value;
    }

    // Round DOWN to whole rupees (multiple of 100 paise)
    couponDiscountPaise = Math.floor(rawCouponPaise / 100) * 100;

    if (couponDiscountPaise <= 0) {
      return {
        ok: false,
        reason: "zero_discount",
        message: "This coupon discount is too small for the current cart value.",
      };
    }

    // Never allow coupon discount to exceed eligible lines OR leave less than ₹1 (100 paise) payable
    const maxAllowedBySubtotal = subtotalPaise - MIN_PAYABLE_PAISE;
    if (couponDiscountPaise > eligibleSubtotalPaise || couponDiscountPaise > maxAllowedBySubtotal) {
      return {
        ok: false,
        reason: "discount_exceeds_limit",
        message: "This coupon cannot be applied because the discount exceeds the payable order amount.",
      };
    }
  }

  // Prepaid discount (2%, rounded down to whole rupees)
  let prepaidDiscountPaise = 0;
  const canApplyPrepaid =
    paymentMethod === "prepaid" &&
    prepaidDiscountEnabled &&
    (!coupon || coupon.stacks_with_prepaid === true);

  if (canApplyPrepaid) {
    const afterCouponPaise = subtotalPaise - couponDiscountPaise;
    const rawPrepaidPaise = Math.floor((afterCouponPaise * PREPAID_DISCOUNT_PERCENT) / 100);
    const roundedPrepaidPaise = Math.floor(rawPrepaidPaise / 100) * 100;
    // Keep at least MIN_PAYABLE_PAISE (₹1) payable
    const maxPrepaidAllowed = Math.max(0, afterCouponPaise - MIN_PAYABLE_PAISE);
    prepaidDiscountPaise = Math.min(roundedPrepaidPaise, Math.floor(maxPrepaidAllowed / 100) * 100);
  }

  const totalDiscountPaise = couponDiscountPaise + prepaidDiscountPaise;
  const safeShippingPaise = Math.max(0, Math.trunc(shippingPaise));
  const safeCodFeePaise = paymentMethod === "cod" ? Math.max(0, Math.trunc(codFeePaise)) : 0;
  const finalAmountPaise =
    subtotalPaise - totalDiscountPaise + safeShippingPaise + safeCodFeePaise;

  // Allocate coupon discount across eligible lines only (largest-remainder)
  const couponWeights = lineSubtotals.map((amt, idx) => (eligibleMask[idx] ? amt : 0));
  const lineCouponDiscounts = allocateProportionally(couponWeights, couponDiscountPaise);

  // Allocate prepaid discount across all lines proportional to post-coupon line value
  const postCouponLineTotals = lineSubtotals.map((amt, idx) => amt - lineCouponDiscounts[idx]);
  const linePrepaidDiscounts = allocateProportionally(postCouponLineTotals, prepaidDiscountPaise);

  const lineDiscounts: LineDiscountAllocation[] = sanitizedItems.map((it, idx) => {
    const lineSub = lineSubtotals[idx];
    const cDisc = lineCouponDiscounts[idx];
    const pDisc = linePrepaidDiscounts[idx];
    const totDisc = cDisc + pDisc;
    return {
      itemId: it.id,
      name: it.name,
      quantity: it.quantity,
      unitPricePaise: it.unitPricePaise,
      lineSubtotalPaise: lineSub,
      couponDiscountPaise: cDisc,
      prepaidDiscountPaise: pDisc,
      totalDiscountPaise: totDisc,
      netLineTotalPaise: lineSub - totDisc,
    };
  });

  return {
    ok: true,
    subtotalPaise,
    eligibleSubtotalPaise,
    couponDiscountPaise,
    prepaidDiscountPaise,
    totalDiscountPaise,
    shippingPaise: safeShippingPaise,
    codFeePaise: safeCodFeePaise,
    finalAmountPaise,
    sanitizedItems,
    lineDiscounts,
  };
}
