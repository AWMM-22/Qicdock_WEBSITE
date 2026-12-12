import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { ShiprocketService } from "../src/services/shiprocketService";
import { computePricing, CouponRecord } from "../src/lib/coupons/pricing";
import { paiseToRupees } from "../src/lib/coupons/normalization";

function makeCoupon(overrides: Partial<CouponRecord> = {}): CouponRecord {
  return {
    id: "00000000-0000-0000-0000-000000000099",
    code: "SAVE10",
    discount_type: "percentage",
    discount_value: 10,
    max_discount_paise: 30000,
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

test("Shiprocket Prepaid payload satisfies sum(selling_price * units) - total_discount === net amount and keeps raw phone/email", () => {
  const items = [
    { id: "car-combo-3in1", name: "3-in-1 Car Combo", price: 1999, quantity: 1 },
    { id: "home-office-combo", name: "2-in-1 Home Combo", price: 1299, quantity: 1 },
  ];
  const pricing = computePricing({
    items,
    coupon: makeCoupon(),
    paymentMethod: "prepaid",
    prepaidDiscountEnabled: true,
  });
  assert.equal(pricing.ok, true);
  if (!pricing.ok) return;

  const netInr = paiseToRupees(pricing.finalAmountPaise);
  const totalDiscountInr = paiseToRupees(pricing.totalDiscountPaise);

  const payload = ShiprocketService.buildOrderPayload(
    {
      orderId: "ord_test_prepaid_1",
      amount: netInr,
      email: "User.Name+promo@gmail.com",
      paymentMethod: "Prepaid",
      totalDiscount: totalDiscountInr,
      lineDiscounts: pricing.lineDiscounts,
      shippingDetails: {
        name: "Aarav Sharma",
        phone: "+91 98765-43210",
        addressLine: "12 MG Road, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560038",
      },
      items: pricing.sanitizedItems,
    },
    "Primary",
    new Date("2026-12-12T10:00:00Z")
  );

  const gross = payload.order_items.reduce((s, it) => s + it.selling_price * it.units, 0);
  assert.equal(payload.payment_method, "Prepaid");
  assert.equal(payload.billing_email, "User.Name+promo@gmail.com"); // raw email preserved!
  assert.equal(payload.billing_phone, "9876543210");
  assert.equal(payload.total_discount, totalDiscountInr);
  assert.equal(Number((gross - (payload.total_discount || 0)).toFixed(2)), netInr);
  assert.equal(payload.sub_total, netInr);
});

test("Shiprocket COD payload omits prepaid discount, overrides tampered client price, and sets COD collectible sub_total === gross - coupon_discount", () => {
  // Intentionally pass a tampered lower client price (2499); server catalog price for car-combo-5in1 is ₹2,634.
  const items = [{ id: "car-combo-5in1", name: "5-in-1 Car Combo", price: 2499, quantity: 1 }];
  const pricing = computePricing({
    items,
    coupon: makeCoupon({ discount_type: "fixed", discount_value: 20000, max_discount_paise: null }),
    paymentMethod: "cod",
    prepaidDiscountEnabled: true,
  });
  assert.equal(pricing.ok, true);
  if (!pricing.ok) return;

  assert.equal(pricing.subtotalPaise, 263400);
  assert.equal(pricing.prepaidDiscountPaise, 0);
  assert.equal(pricing.couponDiscountPaise, 20000);
  assert.equal(pricing.finalAmountPaise, 243400);

  const payload = ShiprocketService.buildOrderPayload(
    {
      orderId: "ord_test_cod_1",
      amount: paiseToRupees(pricing.finalAmountPaise),
      email: "buyer@example.com",
      paymentMethod: "COD",
      totalDiscount: paiseToRupees(pricing.totalDiscountPaise),
      lineDiscounts: pricing.lineDiscounts,
      shippingDetails: {
        name: "Priya Verma",
        phone: "9988776655",
        addressLine: "44 Park Street",
        city: "Kolkata",
        state: "West Bengal",
        pincode: "700016",
      },
      items: pricing.sanitizedItems,
    },
    "Primary"
  );

  assert.equal(payload.payment_method, "COD");
  assert.equal(payload.total_discount, 200);
  assert.equal(payload.sub_total, 2434);
  assert.equal(payload.order_items[0].selling_price, 2634);
  assert.equal(payload.order_items[0].discount, 200);
});

test("Supabase anon key cannot read coupon tables or call any coupon RPC (runs when VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY are configured)", async (t) => {
  const url = (process.env.VITE_SUPABASE_URL || "").trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || "").trim();

  if (!url || !anonKey) {
    t.skip("VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not set in local test environment");
    return;
  }

  const anon = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Direct table SELECT must be denied (permission denied / empty due to REVOKE + RLS)
  for (const table of ["coupons", "payment_quotes", "coupon_redemptions", "coupon_audit_log"]) {
    const { data, error } = await anon.from(table).select("*").limit(1);
    assert.ok(
      error || !data || data.length === 0,
      `Anon key must not read data from ${table}`
    );
  }

  // 2. Direct RPC calls to all 3 coupon functions must fail with permission denied
  const reserveCheck = await anon.rpc("reserve_coupon", {
    p_coupon_id: "00000000-0000-0000-0000-000000000000",
    p_coupon_code: "TEST",
    p_gateway: "Razorpay",
    p_payment_method: "prepaid",
    p_subtotal_paise: 100000,
    p_coupon_discount_paise: 10000,
    p_prepaid_discount_paise: 1800,
    p_final_amount_paise: 88200,
    p_phone_raw: "9876543210",
    p_phone_norm: "+919876543210",
    p_email_raw: "anon@example.com",
    p_email_norm: "anon@example.com",
    p_user_id: null,
    p_address_fp: null,
    p_items_snapshot: [],
    p_line_discounts: [],
    p_ttl_minutes: 20,
  });
  assert.ok(reserveCheck.error, "Anon key MUST be denied EXECUTE on reserve_coupon");

  const finalizeCheck = await anon.rpc("finalize_coupon_redemption", {
    p_quote_id: "00000000-0000-0000-0000-000000000000",
    p_order_id: "ord_fake",
    p_gateway_payment_id: "pay_fake",
  });
  assert.ok(finalizeCheck.error, "Anon key MUST be denied EXECUTE on finalize_coupon_redemption");

  const releaseCheck = await anon.rpc("release_coupon_redemption", {
    p_order_id: "ord_fake",
    p_quote_id: null,
    p_reason: "anon_probe",
  });
  assert.ok(releaseCheck.error, "Anon key MUST be denied EXECUTE on release_coupon_redemption");
});
