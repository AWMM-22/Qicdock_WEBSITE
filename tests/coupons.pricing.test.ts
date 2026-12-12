import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCouponCode,
  normalizePhoneForMatching,
  normalizeEmailForMatching,
  computeAddressFingerprint,
  rupeesToPaise,
  paiseToRupees,
} from "../src/lib/coupons/normalization";
import {
  computePricing,
  allocateProportionally,
  CouponRecord,
  PREPAID_DISCOUNT_PERCENT,
} from "../src/lib/coupons/pricing";
import {
  evaluateCouponEligibility,
  GENERIC_INVALID_COUPON_MESSAGE,
} from "../src/lib/coupons/eligibility";

function makeCoupon(overrides: Partial<CouponRecord> = {}): CouponRecord {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    code: "TEST10",
    description: "Test Coupon",
    discount_type: "percentage",
    discount_value: 10,
    max_discount_paise: null,
    min_order_paise: 0,
    applicable_product_ids: null,
    max_total_uses: null,
    max_uses_per_customer: 1,
    is_active: true,
    starts_at: null,
    expires_at: null,
    allow_cod: true,
    stacks_with_prepaid: true,
    requires_verified_phone: false,
    archived: false,
    ...overrides,
  };
}

// ============================================================================
// 1. Normalization & Cashfree boundary conversion tests
// ============================================================================

test("normalizeCouponCode trims and uppercases", () => {
  assert.equal(normalizeCouponCode("  save200  "), "SAVE200");
  assert.equal(normalizeCouponCode(null), "");
});

test("normalizePhoneForMatching normalizes Indian phone formats to last 10 digits", () => {
  assert.equal(normalizePhoneForMatching("+91 98765-43210"), "9876543210");
  assert.equal(normalizePhoneForMatching("09876543210"), "9876543210");
  assert.equal(normalizePhoneForMatching("919876543210"), "9876543210");
  assert.equal(normalizePhoneForMatching("9876543210"), "9876543210");
  assert.equal(normalizePhoneForMatching("12345"), null);
});

test("normalizeEmailForMatching strips Gmail dots/+alias but ONLY lowercases non-Gmail", () => {
  // Gmail dots & +alias removed, googlemail.com canonicalized
  assert.equal(normalizeEmailForMatching("O.M.J+promo@Gmail.com"), "omj@gmail.com");
  assert.equal(normalizeEmailForMatching("o.m.j+test123@googlemail.com"), "omj@gmail.com");

  // Non-Gmail: ONLY lowercased (dots and +alias preserved per spec)
  assert.equal(normalizeEmailForMatching("First.Last@Outlook.com"), "first.last@outlook.com");
  assert.equal(normalizeEmailForMatching("User.Name+tag@Company.co.in"), "user.name+tag@company.co.in");

  // Invalid / empty
  assert.equal(normalizeEmailForMatching("N/A"), null);
  assert.equal(normalizeEmailForMatching("not-an-email"), null);
});

test("computeAddressFingerprint matches same street+pincode regardless of punctuation/case", () => {
  const fp1 = computeAddressFingerprint({ street: "Flat 402, Sunshine Towers!", pincode: "400001" });
  const fp2 = computeAddressFingerprint({ street: "  flat 402  sunshine   towers ", pincode: "400 001" });
  const fp3 = computeAddressFingerprint({ street: "Flat 403, Sunshine Towers", pincode: "400001" });
  assert.ok(fp1);
  assert.equal(fp1, fp2);
  assert.notEqual(fp1, fp3);
  assert.equal(computeAddressFingerprint({ street: "Flat 402", pincode: "123" }), null);
});

test("Cashfree rupee <-> paise conversions are exact without float drift", () => {
  assert.equal(rupeesToPaise(2323.58), 232358);
  assert.equal(rupeesToPaise("2323.58"), 232358);
  assert.equal(paiseToRupees(232358), 2323.58);
  assert.equal(rupeesToPaise(19.99), 1999);
  assert.equal(paiseToRupees(1999), 19.99);
  assert.equal(rupeesToPaise("2571"), 257100);
  assert.equal(paiseToRupees(257100), 2571);
});

// ============================================================================
// 2. Pricing engine tests (integer paise, stacking, rounding, scope, line split)
// ============================================================================

test("PREPAID_DISCOUNT_PERCENT constant is 2%", () => {
  assert.equal(PREPAID_DISCOUNT_PERCENT, 2);
});

test("Prepaid without coupon applies 2% rounded down to whole rupees", () => {
  // 3-in-1 specific car = ₹2,571 = 257100 paise
  // 2% of 257100 = 5142 paise -> floor to whole rupees = 5100 paise (₹51)
  const res = computePricing({
    items: [{ id: "car-combo-3in1-fronx", name: "3-in-1 Car Combo", variant: "Fronx", price: 1, quantity: 1 }],
    coupon: null,
    paymentMethod: "prepaid",
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.subtotalPaise, 257100); // client price=1 ignored, server catalog 2571 used!
  assert.equal(res.couponDiscountPaise, 0);
  assert.equal(res.prepaidDiscountPaise, 5100);
  assert.equal(res.finalAmountPaise, 252000);
});

test("COD without coupon applies NO prepaid discount", () => {
  const res = computePricing({
    items: [{ id: "car-combo-3in1-fronx", name: "3-in-1 Car Combo", variant: "Fronx", price: 2571, quantity: 1 }],
    coupon: null,
    paymentMethod: "cod",
    codFeePaise: 9900,
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.subtotalPaise, 257100);
  assert.equal(res.prepaidDiscountPaise, 0);
  assert.equal(res.codFeePaise, 9900);
  assert.equal(res.finalAmountPaise, 267000);
});

test("Percentage coupon with max cap + prepaid stacking (2% on post-coupon subtotal)", () => {
  // 5-in-1 Fronx = ₹3,699 = 369900 paise
  // 15% of 369900 = 55485 paise, capped at 30000 paise (₹300)
  // Post-coupon = 339900 paise
  // 2% prepaid of 339900 = 6798 -> floor to whole rupees = 6700 paise (₹67)
  // Final = 369900 - 30000 - 6700 = 333200 paise (₹3,332)
  const res = computePricing({
    items: [{ id: "car-combo-5in1-fronx", name: "5-in-1 Car Combo", variant: "Fronx", price: 3699, quantity: 1 }],
    coupon: makeCoupon({
      discount_type: "percentage",
      discount_value: 15,
      max_discount_paise: 30000,
      stacks_with_prepaid: true,
    }),
    paymentMethod: "prepaid",
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.subtotalPaise, 369900);
  assert.equal(res.couponDiscountPaise, 30000);
  assert.equal(res.prepaidDiscountPaise, 6700);
  assert.equal(res.finalAmountPaise, 333200);
});

test("Coupon with stacks_with_prepaid=false suppresses 2% prepaid discount", () => {
  const res = computePricing({
    items: [{ id: "car-combo-3in1-fronx", name: "3-in-1 Car Combo", variant: "Fronx", price: 2571, quantity: 1 }],
    coupon: makeCoupon({
      discount_type: "fixed",
      discount_value: 20000, // ₹200
      stacks_with_prepaid: false,
    }),
    paymentMethod: "prepaid",
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.couponDiscountPaise, 20000);
  assert.equal(res.prepaidDiscountPaise, 0);
  assert.equal(res.finalAmountPaise, 237100);
});

test("Percentage coupon rounds DOWN to whole rupees", () => {
  // ₹2,571 * 10% = ₹257.10 = 25710 paise -> floor to whole rupees = 25700 paise (₹257)
  const res = computePricing({
    items: [{ id: "car-combo-3in1-fronx", name: "3-in-1 Car Combo", variant: "Fronx", price: 2571, quantity: 1 }],
    coupon: makeCoupon({ discount_type: "percentage", discount_value: 10, stacks_with_prepaid: false }),
    paymentMethod: "cod",
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.couponDiscountPaise, 25700);
  assert.equal(res.finalAmountPaise, 231400);
});

test("Product scope applies coupon ONLY to matching lines and allocates line discounts exactly", () => {
  // Item 1: car-combo-5in1-fronx = ₹3,699 (369900) -> ELIGIBLE
  // Item 2: vent-base = ₹299 (29900) -> NOT eligible
  // Subtotal = 399800; Eligible = 369900
  // Coupon 10% of 369900 = 36990 -> 36900 paise (₹369) allocated 100% to Item 1!
  // Post-coupon = 399800 - 36900 = 362900
  // Prepaid 2% of 362900 = 7258 -> 7200 paise allocated proportionally across Item 1 (333000) and Item 2 (29900)
  const res = computePricing({
    items: [
      { id: "car-combo-5in1-fronx", name: "5-in-1 Car Combo", variant: "Fronx", price: 3699, quantity: 1 },
      { id: "vent-base", name: "Air Vent Base", price: 299, quantity: 1 },
    ],
    coupon: makeCoupon({
      discount_type: "percentage",
      discount_value: 10,
      applicable_product_ids: ["car-combo-5in1"],
      stacks_with_prepaid: true,
    }),
    paymentMethod: "prepaid",
  });

  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.subtotalPaise, 399800);
  assert.equal(res.eligibleSubtotalPaise, 369900);
  assert.equal(res.couponDiscountPaise, 36900);
  assert.equal(res.prepaidDiscountPaise, 7200);
  assert.equal(res.finalAmountPaise, 355700);

  // Line allocation invariants
  assert.equal(res.lineDiscounts[0].couponDiscountPaise, 36900);
  assert.equal(res.lineDiscounts[1].couponDiscountPaise, 0);
  const sumCoupon = res.lineDiscounts.reduce((s, l) => s + l.couponDiscountPaise, 0);
  const sumPrepaid = res.lineDiscounts.reduce((s, l) => s + l.prepaidDiscountPaise, 0);
  const sumNet = res.lineDiscounts.reduce((s, l) => s + l.netLineTotalPaise, 0);
  assert.equal(sumCoupon, res.couponDiscountPaise);
  assert.equal(sumPrepaid, res.prepaidDiscountPaise);
  assert.equal(sumNet, res.finalAmountPaise);
});

test("Largest-remainder allocation sums exactly across 3 equal lines with indivisible total", () => {
  const split = allocateProportionally([10000, 10000, 10000], 100);
  assert.deepEqual(split, [34, 33, 33]);
  assert.equal(split.reduce((a, b) => a + b, 0), 100);
});

test("Fixed coupon exceeding subtotal - ₹1 is REJECTED instead of silently clamped", () => {
  // vent-base = ₹299 (29900 paise); max allowed discount = 29800 paise
  const res = computePricing({
    items: [{ id: "vent-base", name: "Air Vent Base", price: 299, quantity: 1 }],
    coupon: makeCoupon({ discount_type: "fixed", discount_value: 30000 }), // ₹300 > ₹298
    paymentMethod: "prepaid",
  });
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.equal(res.reason, "discount_exceeds_limit");
});

test("Min order value is enforced against subtotal (excluding shipping)", () => {
  const res = computePricing({
    items: [{ id: "car-combo-3in1-universal", name: "3-in-1 Car Combo", price: 2335, quantity: 1 }],
    coupon: makeCoupon({ min_order_paise: 250000 }), // ₹2,500
    paymentMethod: "prepaid",
    shippingPaise: 20000, // Shipping must NOT help meet min order
  });
  assert.equal(res.ok, false);
  if (res.ok) return;
  assert.equal(res.reason, "min_order_not_met");
});

// ============================================================================
// 3. Eligibility rules & generic-vs-specific messaging tests
// ============================================================================

test("Missing, inactive, archived, expired, and not-yet-started coupons return ONE generic message", () => {
  const items = [{ id: "car-combo-3in1-fronx", name: "3-in-1 Car Combo", variant: "Fronx", price: 2571, quantity: 1 }];
  const now = new Date("2026-12-12T10:00:00Z");

  const cases = [
    null,
    makeCoupon({ is_active: false }),
    makeCoupon({ archived: true }),
    makeCoupon({ starts_at: "2026-12-13T00:00:00Z" }),
    makeCoupon({ expires_at: "2026-12-11T23:59:59Z" }),
  ];

  for (const coupon of cases) {
    const r = evaluateCouponEligibility({
      coupon,
      items,
      paymentMethod: "prepaid",
      now,
      globalUsageCount: 0,
      customerUsageCount: 0,
      hasCustomerIdentity: true,
    });
    assert.equal(r.eligible, false);
    if (!r.eligible) {
      assert.equal(r.message, GENERIC_INVALID_COUPON_MESSAGE);
    }
  }
});

test("Specific messages returned for COD disallowed, global limit, and per-customer limit", () => {
  const items = [{ id: "car-combo-3in1-fronx", name: "3-in-1 Car Combo", variant: "Fronx", price: 2571, quantity: 1 }];
  const now = new Date("2026-12-12T10:00:00Z");

  // COD disallowed
  const codRes = evaluateCouponEligibility({
    coupon: makeCoupon({ allow_cod: false }),
    items,
    paymentMethod: "cod",
    now,
    globalUsageCount: 0,
    customerUsageCount: 0,
    hasCustomerIdentity: true,
  });
  assert.equal(codRes.eligible, false);
  if (!codRes.eligible) assert.equal(codRes.reason, "cod_not_allowed");

  // Global limit reached (generic message)
  const globalRes = evaluateCouponEligibility({
    coupon: makeCoupon({ max_total_uses: 50 }),
    items,
    paymentMethod: "prepaid",
    now,
    globalUsageCount: 50,
    customerUsageCount: 0,
    hasCustomerIdentity: true,
  });
  assert.equal(globalRes.eligible, false);
  if (!globalRes.eligible) {
    assert.equal(globalRes.reason, "global_limit_reached");
    assert.equal(globalRes.message, GENERIC_INVALID_COUPON_MESSAGE);
  }

  // Per-customer limit reached (specific message)
  const custRes = evaluateCouponEligibility({
    coupon: makeCoupon({ max_uses_per_customer: 1 }),
    items,
    paymentMethod: "prepaid",
    now,
    globalUsageCount: 1,
    customerUsageCount: 1,
    hasCustomerIdentity: true,
  });
  assert.equal(custRes.eligible, false);
  if (!custRes.eligible) {
    assert.equal(custRes.reason, "customer_limit_reached");
    assert.match(custRes.message, /already used/i);
  }

  // Preview without customer identity (e.g. CartPage) skips per-customer check
  const previewRes = evaluateCouponEligibility({
    coupon: makeCoupon({ max_uses_per_customer: 1 }),
    items,
    paymentMethod: "prepaid",
    now,
    globalUsageCount: 1,
    customerUsageCount: 1,
    hasCustomerIdentity: false,
  });
  assert.equal(previewRes.eligible, true);
});
