import crypto from "crypto";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeCouponCode,
  normalizePhoneForMatching,
  normalizeEmailForMatching,
  computeAddressFingerprint,
} from "./normalization";
import {
  computePricing,
  CouponRecord,
  PaymentMethod,
  PREPAID_DISCOUNT_PERCENT,
  ComputePricingSuccess,
} from "./pricing";
import {
  evaluateCouponEligibility,
  GENERIC_INVALID_COUPON_MESSAGE,
} from "./eligibility";

let cachedServiceClient: SupabaseClient | null = null;
let cachedServiceKeyUsed = "";

/**
 * Feature flag: COUPONS_ENABLED (defaults to true; set COUPONS_ENABLED=false to disable immediately).
 */
export function isCouponsEnabled(): boolean {
  const raw = String(process.env.COUPONS_ENABLED ?? "true").trim().toLowerCase();
  return raw !== "false" && raw !== "0" && raw !== "off";
}

/**
 * Returns a Supabase client strictly using SUPABASE_SERVICE_ROLE_KEY.
 * Returns null (fail closed) if SUPABASE_SERVICE_ROLE_KEY is missing — NEVER falls back to anon key.
 */
export function getSupabaseServiceClient(): SupabaseClient | null {
  const url = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !serviceKey) {
    return null;
  }
  if (!cachedServiceClient || cachedServiceKeyUsed !== serviceKey) {
    cachedServiceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedServiceKeyUsed = serviceKey;
  }
  return cachedServiceClient;
}

/**
 * In-memory per-IP sliding window rate limiter for /api/coupons/validate.
 * Logs req.ip and cf-connecting-ip so operators can verify TRUST_PROXY_HOPS in production
 * before enabling hard enforcement via COUPON_RATE_LIMIT_ENABLED=true.
 */
export function createCouponRateLimiter(maxPerMinute = 10) {
  const hits = new Map<string, number[]>();
  const windowMs = 60_000;

  return function checkRateLimit(req: any): {
    allowed: boolean;
    ip: string;
    remaining: number;
    enforced: boolean;
  } {
    const ip = String(req.ip || req.socket?.remoteAddress || "unknown");
    const cfIp = String(req.headers?.["cf-connecting-ip"] || "");
    const xff = String(req.headers?.["x-forwarded-for"] || "");
    const enforced =
      String(process.env.COUPON_RATE_LIMIT_ENABLED || "false").trim().toLowerCase() === "true";

    console.log(
      `[Coupon RateLimit] req.ip=${ip} req.ips=${JSON.stringify(req.ips || [])} cf-connecting-ip=${cfIp || "none"} x-forwarded-for=${xff || "none"} enforced=${enforced}`
    );

    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((ts) => now - ts < windowMs);
    recent.push(now);
    hits.set(ip, recent);

    // Periodic light pruning so the map never grows unbounded
    if (hits.size > 5000) {
      for (const [k, list] of hits.entries()) {
        const active = list.filter((ts) => now - ts < windowMs);
        if (active.length === 0) hits.delete(k);
        else hits.set(k, active);
      }
    }

    const overLimit = recent.length > maxPerMinute;
    return {
      allowed: enforced ? !overLimit : true,
      ip,
      remaining: Math.max(0, maxPerMinute - recent.length),
      enforced,
    };
  };
}

/**
 * Constant-time string comparison (never throws on different lengths).
 */
export function safeTimingCompare(expected: string, actual: string): boolean {
  if (!expected || !actual) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(actual, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verify Razorpay webhook signature (`x-razorpay-signature` = hex HMAC-SHA256 of raw body).
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  if (!rawBody || !signatureHeader || !webhookSecret) return false;
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody, "utf8").digest("hex");
  return safeTimingCompare(expected, signatureHeader.trim());
}

/**
 * Verify Cashfree PG webhook signature (`x-webhook-signature` = base64 HMAC-SHA256 of timestamp + rawBody).
 */
export function verifyCashfreeWebhookSignature(
  rawBody: string,
  timestampHeader: string,
  signatureHeader: string,
  secretKey: string
): boolean {
  if (!rawBody || !timestampHeader || !signatureHeader || !secretKey) return false;
  const expected = crypto
    .createHmac("sha256", secretKey)
    .update(`${timestampHeader.trim()}${rawBody}`, "utf8")
    .digest("base64");
  return safeTimingCompare(expected, signatureHeader.trim());
}

/**
 * Query coupon by code directly from Supabase (no caching).
 */
async function fetchCouponByCode(
  db: SupabaseClient,
  rawCode: string
): Promise<{ coupon: CouponRecord | null; dbNow: Date }> {
  const cleanCode = normalizeCouponCode(rawCode);
  if (!cleanCode) return { coupon: null, dbNow: new Date() };

  const { data, error } = await db
    .from("coupons")
    .select("*")
    .eq("code", cleanCode)
    .maybeSingle();

  if (error) {
    console.error("[Coupons] DB lookup error:", error.message);
    return { coupon: null, dbNow: new Date() };
  }

  return { coupon: (data as CouponRecord) || null, dbNow: new Date() };
}

/**
 * Compute active global + per-customer usage counts for preview validation (read-only).
 * Excludes the customer's own active reservation so retries after failed UPI validate cleanly.
 */
async function fetchUsageCountsForPreview(
  db: SupabaseClient,
  couponId: string,
  identity: { phoneNorm: string | null; emailNorm: string | null; userId: string | null }
): Promise<{ globalUsageCount: number; customerUsageCount: number }> {
  const nowIso = new Date().toISOString();

  const [redemptionsRes, activeQuotesRes] = await Promise.all([
    db
      .from("coupon_redemptions")
      .select("customer_phone_norm, customer_email_norm, user_id, status")
      .eq("coupon_id", couponId)
      .in("status", ["redeemed", "over_redemption"]),
    db
      .from("payment_quotes")
      .select("id, customer_phone_norm, customer_email_norm, user_id, expires_at")
      .eq("coupon_id", couponId)
      .eq("status", "reserved")
      .gt("expires_at", nowIso),
  ]);

  const redemptions = Array.isArray(redemptionsRes.data) ? redemptionsRes.data : [];
  const activeQuotes = Array.isArray(activeQuotesRes.data) ? activeQuotesRes.data : [];

  const matchesCustomer = (row: any) => {
    if (identity.phoneNorm && row.customer_phone_norm === identity.phoneNorm) return true;
    if (identity.emailNorm && row.customer_email_norm === identity.emailNorm) return true;
    if (identity.userId && identity.userId !== "guest" && row.user_id === identity.userId) return true;
    return false;
  };

  const customerRedeemedCount = redemptions.filter(matchesCustomer).length;
  // Other customers' active reservations count toward global cap, but THIS customer's own active reservation does not block their retry
  const otherCustomersActiveQuotes = activeQuotes.filter((q) => !matchesCustomer(q));

  return {
    globalUsageCount: redemptions.length + otherCustomersActiveQuotes.length,
    customerUsageCount: customerRedeemedCount,
  };
}

/**
 * Read-only validation + authoritative pricing preview for Cart & Checkout.
 * Always computes server totals even when no coupon code is entered (for the 2% prepaid discount & hint).
 */
export async function validateCouponAndPreviewPricing(params: {
  code?: string | null;
  items: any[];
  paymentMethod: PaymentMethod;
  phone?: string | null;
  email?: string | null;
  userId?: string | null;
  shippingPaise?: number;
  codFeePaise?: number;
}) {
  const {
    code,
    items,
    paymentMethod,
    phone,
    email,
    userId,
    shippingPaise = 0,
    codFeePaise = 0,
  } = params;

  // Baseline pricing without coupon (always available as fallback if coupon is absent/invalid)
  const basePricing = computePricing({
    items,
    coupon: null,
    paymentMethod,
    shippingPaise,
    codFeePaise,
    prepaidDiscountEnabled: true,
  });

  if (basePricing.ok === false) {
    const err = basePricing as Extract<typeof basePricing, { ok: false }>;
    return {
      status: 400,
      body: {
        valid: false,
        reason: err.reason,
        message: err.message,
      },
    };
  }

  // Compute prepaid hint ("Pay online & save ₹X more") when customer is viewing COD
  const computePrepaidHint = (coupon: CouponRecord | null, activePricing: ComputePricingSuccess) => {
    const prepaidSim = computePricing({
      items,
      coupon,
      paymentMethod: "prepaid",
      shippingPaise,
      codFeePaise: 0,
      prepaidDiscountEnabled: true,
    });
    if (prepaidSim.ok) {
      if (paymentMethod === "cod") {
        return Math.max(0, activePricing.finalAmountPaise - prepaidSim.finalAmountPaise);
      }
      return prepaidSim.prepaidDiscountPaise;
    }
    return 0;
  };

  const cleanCode = normalizeCouponCode(code);
  if (!cleanCode) {
    return {
      status: 200,
      body: {
        valid: true,
        code: null,
        subtotalPaise: basePricing.subtotalPaise,
        couponDiscountPaise: 0,
        prepaidDiscountPaise: basePricing.prepaidDiscountPaise,
        totalDiscountPaise: basePricing.totalDiscountPaise,
        shippingPaise: basePricing.shippingPaise,
        codFeePaise: basePricing.codFeePaise,
        finalAmountPaise: basePricing.finalAmountPaise,
        prepaidSavingsHintPaise: computePrepaidHint(null, basePricing),
        prepaidDiscountPercent: PREPAID_DISCOUNT_PERCENT,
        lineDiscounts: basePricing.lineDiscounts,
        message: null,
      },
    };
  }

  // Coupon code provided -> require service role client (fail closed)
  const db = getSupabaseServiceClient();
  if (!db) {
    return {
      status: 503,
      body: {
        valid: false,
        reason: "service_role_missing",
        message: "Coupons are temporarily unavailable. Please proceed without a coupon.",
        subtotalPaise: basePricing.subtotalPaise,
        couponDiscountPaise: 0,
        prepaidDiscountPaise: basePricing.prepaidDiscountPaise,
        finalAmountPaise: basePricing.finalAmountPaise,
        prepaidSavingsHintPaise: computePrepaidHint(null, basePricing),
      },
    };
  }

  const { coupon, dbNow } = await fetchCouponByCode(db, cleanCode);
  const phoneNorm = normalizePhoneForMatching(phone);
  const emailNorm = normalizeEmailForMatching(email);
  const cleanUserId = userId && userId !== "guest" ? String(userId).trim() : null;
  const hasCustomerIdentity = Boolean(phoneNorm || emailNorm || cleanUserId);

  let globalUsageCount = 0;
  let customerUsageCount = 0;
  if (coupon) {
    const counts = await fetchUsageCountsForPreview(db, coupon.id, {
      phoneNorm,
      emailNorm,
      userId: cleanUserId,
    });
    globalUsageCount = counts.globalUsageCount;
    customerUsageCount = counts.customerUsageCount;
  }

  const evalResult = evaluateCouponEligibility({
    coupon,
    items,
    paymentMethod,
    now: dbNow,
    globalUsageCount,
    customerUsageCount,
    hasCustomerIdentity,
    isPhoneVerified: false,
    shippingPaise,
    codFeePaise,
    prepaidDiscountEnabled: true,
  });

  if (evalResult.eligible === false) {
    const fail = evalResult as Extract<typeof evalResult, { eligible: false }>;
    return {
      status: 200,
      body: {
        valid: false,
        code: cleanCode,
        reason: fail.reason,
        message: fail.message,
        subtotalPaise: basePricing.subtotalPaise,
        couponDiscountPaise: 0,
        prepaidDiscountPaise: basePricing.prepaidDiscountPaise,
        totalDiscountPaise: basePricing.totalDiscountPaise,
        shippingPaise: basePricing.shippingPaise,
        codFeePaise: basePricing.codFeePaise,
        finalAmountPaise: basePricing.finalAmountPaise,
        prepaidSavingsHintPaise: computePrepaidHint(null, basePricing),
        prepaidDiscountPercent: PREPAID_DISCOUNT_PERCENT,
        lineDiscounts: basePricing.lineDiscounts,
      },
    };
  }

  const { pricing, coupon: validCoupon } = evalResult;
  return {
    status: 200,
    body: {
      valid: true,
      code: validCoupon.code,
      couponId: validCoupon.id,
      description: validCoupon.description ? validCoupon.description.trim() : null,
      stacksWithPrepaid: validCoupon.stacks_with_prepaid,
      allowCod: validCoupon.allow_cod,
      subtotalPaise: pricing.subtotalPaise,
      couponDiscountPaise: pricing.couponDiscountPaise,
      prepaidDiscountPaise: pricing.prepaidDiscountPaise,
      totalDiscountPaise: pricing.totalDiscountPaise,
      shippingPaise: pricing.shippingPaise,
      codFeePaise: pricing.codFeePaise,
      finalAmountPaise: pricing.finalAmountPaise,
      prepaidSavingsHintPaise: computePrepaidHint(validCoupon, pricing),
      prepaidDiscountPercent: PREPAID_DISCOUNT_PERCENT,
      lineDiscounts: pricing.lineDiscounts,
      message: `Coupon ${validCoupon.code} applied! You save ₹${(pricing.couponDiscountPaise / 100).toLocaleString("en-IN")}.`,
    },
  };
}

/**
 * Creates a frozen payment_quotes row (via reserve_coupon RPC if a coupon is applied,
 * or directly via service_role INSERT if no coupon is applied).
 */
export async function createFrozenQuote(params: {
  items: any[];
  couponCode?: string | null;
  gateway: "Razorpay" | "Cashfree" | "COD";
  paymentMethod: PaymentMethod;
  phoneRaw?: string | null;
  emailRaw?: string | null;
  userId?: string | null;
  shippingDetails?: any;
  shippingPaise?: number;
  codFeePaise?: number;
}): Promise<
  | {
      ok: true;
      quoteId: string;
      pricing: ComputePricingSuccess;
      couponId: string | null;
      couponCode: string | null;
      phoneNorm: string | null;
      emailNorm: string | null;
      addressFingerprint: string | null;
    }
  | { ok: false; status: number; reason: string; message: string }
> {
  const db = getSupabaseServiceClient();
  if (!db) {
    return {
      ok: false,
      status: 503,
      reason: "service_role_missing",
      message: "Payment quote service is not configured (missing SUPABASE_SERVICE_ROLE_KEY).",
    };
  }

  const cleanCode = normalizeCouponCode(params.couponCode);
  const phoneNorm = normalizePhoneForMatching(params.phoneRaw);
  const emailNorm = normalizeEmailForMatching(params.emailRaw);
  const cleanUserId =
    params.userId && params.userId !== "guest" ? String(params.userId).trim() : null;
  const addressFingerprint = computeAddressFingerprint({
    street: params.shippingDetails?.street,
    addressLine: params.shippingDetails?.addressLine,
    pincode: params.shippingDetails?.pincode,
  });

  let coupon: CouponRecord | null = null;
  if (cleanCode) {
    const fetched = await fetchCouponByCode(db, cleanCode);
    coupon = fetched.coupon;
    if (!coupon) {
      return {
        ok: false,
        status: 400,
        reason: "invalid_or_inactive",
        message: GENERIC_INVALID_COUPON_MESSAGE,
      };
    }
    if (coupon.requires_verified_phone) {
      return {
        ok: false,
        status: 400,
        reason: "phone_verification_required",
        message: "This coupon requires phone OTP verification, which is not enabled yet.",
      };
    }
  }

  const pricing = computePricing({
    items: params.items,
    coupon,
    paymentMethod: params.paymentMethod,
    shippingPaise: params.shippingPaise || 0,
    codFeePaise: params.codFeePaise || 0,
    prepaidDiscountEnabled: true,
  });

  if (pricing.ok === false) {
    const fail = pricing as Extract<typeof pricing, { ok: false }>;
    return {
      ok: false,
      status: 400,
      reason: fail.reason,
      message: fail.message,
    };
  }

  // Case A: Coupon applied -> transactional reserve_coupon RPC (locks coupon, enforces limits, releases old reservation intact)
  if (coupon) {
    const { data: rpcData, error: rpcErr } = await db.rpc("reserve_coupon", {
      p_coupon_code: coupon.code,
      p_gateway: params.gateway,
      p_payment_method: params.paymentMethod,
      p_subtotal_paise: pricing.subtotalPaise,
      p_coupon_discount_paise: pricing.couponDiscountPaise,
      p_prepaid_discount_paise: pricing.prepaidDiscountPaise,
      p_final_amount_paise: pricing.finalAmountPaise,
      p_phone_raw: params.phoneRaw || null,
      p_phone_norm: phoneNorm,
      p_email_raw: params.emailRaw || null,
      p_email_norm: emailNorm,
      p_user_id: cleanUserId,
      p_address_fingerprint: addressFingerprint,
      p_items_snapshot: pricing.sanitizedItems,
      p_line_discounts: pricing.lineDiscounts,
    });

    if (rpcErr) {
      console.error("[Coupons] reserve_coupon RPC error:", rpcErr.message);
      return {
        ok: false,
        status: 500,
        reason: "reserve_rpc_error",
        message: "Could not reserve coupon. Please try again.",
      };
    }

    if (!rpcData?.ok || !rpcData?.quote_id) {
      return {
        ok: false,
        status: 400,
        reason: String(rpcData?.reason || "coupon_rejected"),
        message: String(rpcData?.message || GENERIC_INVALID_COUPON_MESSAGE),
      };
    }

    return {
      ok: true,
      quoteId: String(rpcData.quote_id),
      pricing,
      couponId: String(rpcData.coupon_id || coupon.id),
      couponCode: String(rpcData.coupon_code || coupon.code),
      phoneNorm,
      emailNorm,
      addressFingerprint,
    };
  }

  // Case B: No coupon -> insert payment_quotes row directly (locks in 2% prepaid discount & items snapshot)
  const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
  const { data: inserted, error: insertErr } = await db
    .from("payment_quotes")
    .insert([
      {
        gateway: params.gateway,
        payment_method: params.paymentMethod,
        subtotal_paise: pricing.subtotalPaise,
        coupon_id: null,
        coupon_code: null,
        coupon_discount_paise: 0,
        prepaid_discount_paise: pricing.prepaidDiscountPaise,
        final_amount_paise: pricing.finalAmountPaise,
        customer_phone_raw: params.phoneRaw || null,
        customer_phone_norm: phoneNorm,
        customer_email_raw: params.emailRaw || null,
        customer_email_norm: emailNorm,
        user_id: cleanUserId,
        address_fingerprint: addressFingerprint,
        items_snapshot: pricing.sanitizedItems,
        line_discounts: pricing.lineDiscounts,
        status: "reserved",
        expires_at: expiresAt,
      },
    ])
    .select("id")
    .single();

  if (insertErr || !inserted?.id) {
    console.error("[Coupons] Direct payment_quotes insert failed:", insertErr?.message);
    return {
      ok: false,
      status: 500,
      reason: "quote_insert_failed",
      message: "Could not initialize checkout quote. Please try again.",
    };
  }

  return {
    ok: true,
    quoteId: String(inserted.id),
    pricing,
    couponId: null,
    couponCode: null,
    phoneNorm,
    emailNorm,
    addressFingerprint,
  };
}

export async function linkGatewayOrderToQuote(
  quoteId: string,
  gatewayOrderId: string
): Promise<boolean> {
  const db = getSupabaseServiceClient();
  if (!db || !quoteId || !gatewayOrderId) return false;
  const { error } = await db
    .from("payment_quotes")
    .update({ gateway_order_id: gatewayOrderId, updated_at: new Date().toISOString() })
    .eq("id", quoteId);
  if (error) {
    console.error("[Coupons] Failed to link gateway_order_id to quote:", error.message);
    return false;
  }
  return true;
}

export async function lookupQuoteByGatewayOrderId(gatewayOrderId: string): Promise<any | null> {
  const db = getSupabaseServiceClient();
  if (!db || !gatewayOrderId) return null;
  const { data, error } = await db
    .from("payment_quotes")
    .select("*")
    .eq("gateway_order_id", gatewayOrderId)
    .maybeSingle();
  if (error) {
    console.warn("[Coupons] Quote lookup warning:", error.message);
    return null;
  }
  return data || null;
}

export async function finalizeCouponForQuote(params: {
  quoteId: string;
  orderId: string;
  paymentId?: string | null;
}): Promise<{ ok: boolean; idempotent?: boolean; status?: string; overRedemption?: boolean }> {
  const db = getSupabaseServiceClient();
  if (!db || !params.quoteId) return { ok: false };

  const { data, error } = await db.rpc("finalize_coupon_redemption", {
    p_quote_id: params.quoteId,
    p_order_id: params.orderId,
    p_payment_id: params.paymentId || null,
  });

  if (error) {
    console.error("[Coupons] finalize_coupon_redemption RPC error (non-blocking):", error.message);
    return { ok: false };
  }

  return {
    ok: Boolean(data?.ok),
    idempotent: Boolean(data?.idempotent),
    status: data?.status,
    overRedemption: Boolean(data?.over_redemption),
  };
}

/**
 * Release a reservation (gateway failure) OR a redemption (pre-shipment cancellation ONLY).
 * NEVER call for RTO!
 */
export async function releaseCouponRedemption(params: {
  quoteId?: string | null;
  orderId?: string | null;
  reason: string;
}): Promise<boolean> {
  const db = getSupabaseServiceClient();
  if (!db) return false;
  try {
    const { error } = await db.rpc("release_coupon_redemption", {
      p_order_id: params.orderId || null,
      p_quote_id: params.quoteId || null,
      p_reason: params.reason || "released",
    });
    if (error) {
      console.error("[Coupons] release_coupon_redemption RPC error:", error.message);
      return false;
    }
    return true;
  } catch (err: any) {
    console.error("[Coupons] release_coupon_redemption exception:", err?.message || err);
    return false;
  }
}

// ============================================================================
// Admin CRUD & Analytics Helpers
// ============================================================================

export async function listAdminCouponsWithStats(filter: string = "all") {
  const db = getSupabaseServiceClient();
  if (!db) {
    return { status: 503, body: { error: "SUPABASE_SERVICE_ROLE_KEY is required for coupon admin." } };
  }

  const nowIso = new Date().toISOString();
  const [couponsRes, redemptionsRes, quotesRes, ordersRes] = await Promise.all([
    db.from("coupons").select("*").order("created_at", { ascending: false }),
    db.from("coupon_redemptions").select("*").order("redeemed_at", { ascending: false }),
    db
      .from("payment_quotes")
      .select("id, coupon_id, status, expires_at")
      .eq("status", "reserved")
      .gt("expires_at", nowIso),
    db
      .from("orders")
      .select("id, amount, status, coupon_code, payment_method")
      .not("coupon_code", "is", null),
  ]);

  if (couponsRes.error) {
    return { status: 500, body: { error: couponsRes.error.message } };
  }

  const allCoupons = (couponsRes.data || []) as any[];
  const allRedemptions = (redemptionsRes.data || []) as any[];
  const activeReservations = (quotesRes.data || []) as any[];
  const couponOrders = (ordersRes.data || []) as any[];

  const orderById = new Map<string, any>();
  for (const ord of couponOrders) {
    if (ord?.id) orderById.set(String(ord.id), ord);
  }

  const nowMs = Date.now();
  const enriched = allCoupons.map((c) => {
    const redemptions = allRedemptions.filter((r) => r.coupon_id === c.id);
    const countedRedemptions = redemptions.filter(
      (r) => r.status === "redeemed" || r.status === "over_redemption"
    );
    const overRedemptions = redemptions.filter((r) => r.status === "over_redemption");
    const activeResCount = activeReservations.filter((q) => q.coupon_id === c.id).length;

    let totalDiscountPaise = 0;
    let totalRevenueInr = 0;
    let prepaidCount = 0;
    let codCount = 0;
    let rtoCount = 0;

    // Group redemptions by address_fingerprint to detect "possible repeat customer" fraud signals
    const byAddrFp = new Map<string, any[]>();

    for (const r of countedRedemptions) {
      totalDiscountPaise += Number(r.discount_paise) || 0;
      if (r.payment_method === "cod") codCount += 1;
      else prepaidCount += 1;

      const linkedOrder = orderById.get(String(r.order_id));
      if (linkedOrder) {
        totalRevenueInr += Number(linkedOrder.amount) || 0;
        const st = String(linkedOrder.status || "").toLowerCase();
        if (st.includes("rto")) rtoCount += 1;
      }

      if (r.address_fingerprint) {
        const list = byAddrFp.get(r.address_fingerprint) || [];
        list.push(r);
        byAddrFp.set(r.address_fingerprint, list);
      }
    }

    const repeatAddressFlags: any[] = [];
    for (const [fp, list] of byAddrFp.entries()) {
      if (list.length > 1) {
        for (const r of list) {
          repeatAddressFlags.push({
            orderId: r.order_id,
            customerPhone: r.customer_phone_raw || r.customer_phone_norm,
            customerEmail: r.customer_email_raw || r.customer_email_norm,
            addressFingerprint: fp.slice(0, 12),
            redeemedAt: r.redeemed_at,
            matchCount: list.length,
          });
        }
      }
    }

    const isExpired = Boolean(c.expires_at && new Date(c.expires_at).getTime() < nowMs);
    const derivedState = c.archived
      ? "archived"
      : isExpired
      ? "expired"
      : c.is_active
      ? "active"
      : "paused";

    return {
      ...c,
      derivedState,
      stats: {
        totalUses: countedRedemptions.length,
        hasAnyRedemption: redemptions.length > 0,
        activeReservations: activeResCount,
        totalDiscountPaise,
        totalDiscountInr: Number((totalDiscountPaise / 100).toFixed(2)),
        totalRevenueInr: Number(totalRevenueInr.toFixed(2)),
        prepaidCount,
        codCount,
        overRedemptionCount: overRedemptions.length,
        rtoCount,
        repeatAddressFlagCount: repeatAddressFlags.length,
      },
      overRedemptions: overRedemptions.map((r) => ({
        orderId: r.order_id,
        paymentId: r.payment_id,
        customerPhone: r.customer_phone_raw || r.customer_phone_norm,
        customerEmail: r.customer_email_raw || r.customer_email_norm,
        discountInr: Number(((Number(r.discount_paise) || 0) / 100).toFixed(2)),
        redeemedAt: r.redeemed_at,
      })),
      repeatAddressFlags,
    };
  });

  const normFilter = String(filter || "all").toLowerCase();
  const filtered =
    normFilter === "all"
      ? enriched
      : enriched.filter((c) => c.derivedState === normFilter);

  return { status: 200, body: { coupons: filtered, totalCount: enriched.length } };
}

export async function createAdminCoupon(payload: any, adminEmail: string) {
  const db = getSupabaseServiceClient();
  if (!db) {
    return { status: 503, body: { error: "SUPABASE_SERVICE_ROLE_KEY is required for coupon admin." } };
  }

  const code = normalizeCouponCode(payload?.code);
  if (!code || !/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return {
      status: 400,
      body: { error: "Code must be 3–32 characters using only letters, numbers, hyphens, or underscores." },
    };
  }

  const discountType = payload?.discount_type === "fixed" ? "fixed" : "percentage";
  const discountValue = Math.trunc(Number(payload?.discount_value) || 0);
  if (discountType === "percentage" && (discountValue < 1 || discountValue > 100)) {
    return { status: 400, body: { error: "Percentage discount must be between 1 and 100." } };
  }
  if (discountType === "fixed" && discountValue <= 0) {
    return { status: 400, body: { error: "Fixed discount value (in paise) must be greater than 0." } };
  }

  const maxDiscountPaise =
    payload?.max_discount_paise !== undefined &&
    payload?.max_discount_paise !== null &&
    payload?.max_discount_paise !== ""
      ? Math.trunc(Number(payload.max_discount_paise))
      : null;
  if (maxDiscountPaise !== null && maxDiscountPaise <= 0) {
    return { status: 400, body: { error: "max_discount_paise must be positive or null." } };
  }

  const minOrderPaise = Math.max(0, Math.trunc(Number(payload?.min_order_paise) || 0));
  const maxTotalUses =
    payload?.max_total_uses !== undefined &&
    payload?.max_total_uses !== null &&
    payload?.max_total_uses !== ""
      ? Math.trunc(Number(payload.max_total_uses))
      : null;
  if (maxTotalUses !== null && maxTotalUses <= 0) {
    return { status: 400, body: { error: "max_total_uses must be positive or null." } };
  }

  const maxUsesPerCustomer = Math.max(1, Math.trunc(Number(payload?.max_uses_per_customer) || 1));
  const applicableProductIds =
    Array.isArray(payload?.applicable_product_ids) && payload.applicable_product_ids.length > 0
      ? payload.applicable_product_ids.map((s: any) => String(s).trim()).filter(Boolean)
      : null;

  const startsAt = payload?.starts_at ? new Date(payload.starts_at).toISOString() : null;
  const expiresAt = payload?.expires_at ? new Date(payload.expires_at).toISOString() : null;
  if (startsAt && expiresAt && new Date(expiresAt).getTime() <= new Date(startsAt).getTime()) {
    return { status: 400, body: { error: "expires_at must be after starts_at." } };
  }

  const cleanDescription = payload?.description ? String(payload.description).trim() : null;
  if (cleanDescription && cleanDescription.length > 1000) {
    return { status: 400, body: { error: "Description / T&C must be 1000 characters or fewer." } };
  }

  const record = {
    code,
    description: cleanDescription,
    discount_type: discountType,
    discount_value: discountValue,
    max_discount_paise: discountType === "percentage" ? maxDiscountPaise : null,
    min_order_paise: minOrderPaise,
    applicable_product_ids: applicableProductIds,
    max_total_uses: maxTotalUses,
    max_uses_per_customer: maxUsesPerCustomer,
    is_active: payload?.is_active !== false,
    starts_at: startsAt,
    expires_at: expiresAt,
    allow_cod: payload?.allow_cod !== false,
    stacks_with_prepaid: payload?.stacks_with_prepaid !== false,
    requires_verified_phone: Boolean(payload?.requires_verified_phone),
    archived: false,
  };

  const { data: created, error } = await db.from("coupons").insert([record]).select("*").single();
  if (error) {
    const isDup = error.code === "23505" || /duplicate key/i.test(error.message);
    return {
      status: isDup ? 409 : 400,
      body: { error: isDup ? `Coupon code "${code}" already exists.` : error.message },
    };
  }

  await db.from("coupon_audit_log").insert([
    {
      coupon_id: created.id,
      admin_email: adminEmail,
      action: "create",
      before: null,
      after: created,
    },
  ]);

  return { status: 201, body: { coupon: created } };
}

export async function updateAdminCoupon(couponId: string, payload: any, adminEmail: string) {
  const db = getSupabaseServiceClient();
  if (!db) {
    return { status: 503, body: { error: "SUPABASE_SERVICE_ROLE_KEY is required for coupon admin." } };
  }

  const { data: existing, error: fetchErr } = await db
    .from("coupons")
    .select("*")
    .eq("id", couponId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return { status: 404, body: { error: "Coupon not found." } };
  }

  const { count: redemptionCount } = await db
    .from("coupon_redemptions")
    .select("id", { count: "exact", head: true })
    .eq("coupon_id", couponId);

  const hasRedemptions = (redemptionCount || 0) > 0;

  // Lock discount fields once ANY redemption exists -> return 409
  const lockedFields = ["code", "discount_type", "discount_value", "max_discount_paise"] as const;
  if (hasRedemptions) {
    for (const field of lockedFields) {
      if (payload[field] !== undefined) {
        let incomingVal: any = payload[field];
        if (field === "code") {
          incomingVal = normalizeCouponCode(payload[field]);
        } else if (field === "discount_value") {
          incomingVal = Math.trunc(Number(payload[field]));
        } else if (field === "max_discount_paise") {
          incomingVal =
            payload[field] === null || payload[field] === ""
              ? null
              : Math.trunc(Number(payload[field]));
        }
        const currentVal = existing[field];
        if (incomingVal !== currentVal) {
          return {
            status: 409,
            body: {
              error: `Cannot modify "${field}" after the coupon has been redeemed. Pause this coupon and create a new code instead.`,
            },
          };
        }
      }
    }
  }

  const updates: Record<string, any> = { updated_at: new Date().toISOString() };

  if (payload.is_active !== undefined) updates.is_active = Boolean(payload.is_active);
  if (payload.archived !== undefined) {
    updates.archived = Boolean(payload.archived);
    if (updates.archived) updates.is_active = false;
  }
  if (payload.expires_at !== undefined) {
    if (payload.expires_at) {
      const parsed = new Date(payload.expires_at);
      if (Number.isNaN(parsed.getTime())) {
        return { status: 400, body: { error: "Invalid expires_at timestamp." } };
      }
      updates.expires_at = parsed.toISOString();
    } else {
      updates.expires_at = null;
    }
  }
  if (payload.starts_at !== undefined) {
    if (payload.starts_at) {
      const parsed = new Date(payload.starts_at);
      if (Number.isNaN(parsed.getTime())) {
        return { status: 400, body: { error: "Invalid starts_at timestamp." } };
      }
      updates.starts_at = parsed.toISOString();
    } else {
      updates.starts_at = null;
    }
  }

  const effectiveStartsAt = updates.starts_at !== undefined ? updates.starts_at : existing.starts_at;
  const effectiveExpiresAt = updates.expires_at !== undefined ? updates.expires_at : existing.expires_at;
  if (
    effectiveStartsAt &&
    effectiveExpiresAt &&
    new Date(effectiveExpiresAt).getTime() <= new Date(effectiveStartsAt).getTime()
  ) {
    return { status: 400, body: { error: "expires_at must be after starts_at." } };
  }

  if (payload.max_total_uses !== undefined) {
    const nextCap =
      payload.max_total_uses === null || payload.max_total_uses === ""
        ? null
        : Math.trunc(Number(payload.max_total_uses));
    if (nextCap !== null && (!Number.isFinite(nextCap) || nextCap <= 0)) {
      return { status: 400, body: { error: "max_total_uses must be positive or null." } };
    }
    if (
      hasRedemptions &&
      existing.max_total_uses !== null &&
      nextCap !== null &&
      nextCap < existing.max_total_uses
    ) {
      return {
        status: 400,
        body: { error: "max_total_uses can only be raised (or set to unlimited) after redemptions exist." },
      };
    }
    updates.max_total_uses = nextCap;
  }
  if (payload.description !== undefined) {
    const cleanDescription = payload.description ? String(payload.description).trim() : null;
    if (cleanDescription && cleanDescription.length > 1000) {
      return { status: 400, body: { error: "Description / T&C must be 1000 characters or fewer." } };
    }
    updates.description = cleanDescription;
  }
  if (payload.allow_cod !== undefined) updates.allow_cod = Boolean(payload.allow_cod);
  if (payload.stacks_with_prepaid !== undefined) {
    updates.stacks_with_prepaid = Boolean(payload.stacks_with_prepaid);
  }
  if (payload.min_order_paise !== undefined) {
    updates.min_order_paise = Math.max(0, Math.trunc(Number(payload.min_order_paise) || 0));
  }
  if (payload.max_uses_per_customer !== undefined) {
    updates.max_uses_per_customer = Math.max(
      1,
      Math.trunc(Number(payload.max_uses_per_customer) || 1)
    );
  }
  if (payload.applicable_product_ids !== undefined) {
    updates.applicable_product_ids =
      Array.isArray(payload.applicable_product_ids) && payload.applicable_product_ids.length > 0
        ? payload.applicable_product_ids.map((s: any) => String(s).trim()).filter(Boolean)
        : null;
  }

  // Only allow modifying discount fields when unused
  if (!hasRedemptions) {
    if (payload.code !== undefined) {
      const nextCode = normalizeCouponCode(payload.code);
      if (!nextCode || !/^[A-Z0-9_-]{3,32}$/.test(nextCode)) {
        return {
          status: 400,
          body: { error: "Code must be 3–32 characters using only letters, numbers, hyphens, or underscores." },
        };
      }
      updates.code = nextCode;
    }
    const nextType =
      payload.discount_type !== undefined
        ? payload.discount_type === "fixed"
          ? "fixed"
          : "percentage"
        : existing.discount_type;
    if (payload.discount_type !== undefined) updates.discount_type = nextType;

    const nextValue =
      payload.discount_value !== undefined
        ? Math.trunc(Number(payload.discount_value))
        : existing.discount_value;
    if (nextType === "percentage" && (!Number.isFinite(nextValue) || nextValue < 1 || nextValue > 100)) {
      return { status: 400, body: { error: "Percentage discount must be between 1 and 100." } };
    }
    if (nextType === "fixed" && (!Number.isFinite(nextValue) || nextValue <= 0)) {
      return { status: 400, body: { error: "Fixed discount value (in paise) must be greater than 0." } };
    }
    if (payload.discount_value !== undefined) {
      updates.discount_value = nextValue;
    }

    if (payload.max_discount_paise !== undefined || nextType === "fixed") {
      const nextCap =
        nextType === "fixed" ||
        payload.max_discount_paise === null ||
        payload.max_discount_paise === ""
          ? null
          : Math.trunc(Number(payload.max_discount_paise));
      if (nextCap !== null && (!Number.isFinite(nextCap) || nextCap <= 0)) {
        return { status: 400, body: { error: "max_discount_paise must be positive or null." } };
      }
      updates.max_discount_paise = nextCap;
    }
  }

  const { data: updated, error: updateErr } = await db
    .from("coupons")
    .update(updates)
    .eq("id", couponId)
    .select("*")
    .single();

  if (updateErr) {
    return { status: 400, body: { error: updateErr.message } };
  }

  await db.from("coupon_audit_log").insert([
    {
      coupon_id: couponId,
      admin_email: adminEmail,
      action: updates.archived ? "archive" : "update",
      before: existing,
      after: updated,
    },
  ]);

  return { status: 200, body: { coupon: updated } };
}
