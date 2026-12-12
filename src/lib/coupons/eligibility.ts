import {
  CouponRecord,
  PaymentMethod,
  computePricing,
  ComputePricingSuccess,
} from "./pricing";

export const GENERIC_INVALID_COUPON_MESSAGE =
  "This coupon code is invalid or no longer active.";

export interface EvaluateEligibilityInput {
  coupon: CouponRecord | null;
  items: any[];
  paymentMethod: PaymentMethod;
  /** Database `now()` (or injected Date for deterministic tests) */
  now: Date;
  /** Redeemed + active non-expired reservations (excluding this customer's own active reservation) */
  globalUsageCount: number;
  /** Redeemed + other active reservations matching normalized phone / email / user_id */
  customerUsageCount: number;
  /** True when at least normalized phone, email, or authenticated user_id was supplied */
  hasCustomerIdentity: boolean;
  /** Whether customer phone has been verified via SMS OTP (false until OTP provider is configured) */
  isPhoneVerified?: boolean;
  shippingPaise?: number;
  codFeePaise?: number;
  prepaidDiscountEnabled?: boolean;
}

export type EvaluateEligibilityResult =
  | {
      eligible: true;
      coupon: CouponRecord;
      pricing: ComputePricingSuccess;
    }
  | {
      eligible: false;
      reason:
        | "invalid_or_inactive"
        | "min_order_not_met"
        | "product_scope_mismatch"
        | "cod_not_allowed"
        | "phone_verification_required"
        | "discount_exceeds_limit"
        | "zero_discount"
        | "empty_cart"
        | "global_limit_reached"
        | "customer_limit_reached";
      message: string;
    };

/**
 * Evaluates coupon eligibility strictly in Section 3's required order:
 * 1. Code exists (caller looked up via upper(trim(code)))
 * 2. Not archived, is_active, and now falls within [starts_at, expires_at] -> generic message
 * 3. Pricing checks: subtotal >= min_order_paise, product scope, discount bounds
 * 4. COD check: paymentMethod === 'cod' requires allow_cod
 * 5. Optional verified-phone check (fails closed if required and not verified)
 * 6. Global limit: redeemed + active reservations < max_total_uses -> generic message
 * 7. Per-customer hard limit (phone / email / user_id; NEVER address_fingerprint)
 */
export function evaluateCouponEligibility(
  input: EvaluateEligibilityInput
): EvaluateEligibilityResult {
  const {
    coupon,
    items,
    paymentMethod,
    now,
    globalUsageCount,
    customerUsageCount,
    hasCustomerIdentity,
    isPhoneVerified = false,
    shippingPaise = 0,
    codFeePaise = 0,
    prepaidDiscountEnabled = true,
  } = input;

  // 1 & 2. Existence, active flag, archived flag, date window (all return ONE generic message)
  if (!coupon || coupon.archived || !coupon.is_active) {
    return {
      eligible: false,
      reason: "invalid_or_inactive",
      message: GENERIC_INVALID_COUPON_MESSAGE,
    };
  }

  const nowMs = now.getTime();
  if (coupon.starts_at) {
    const startMs = new Date(coupon.starts_at).getTime();
    if (!Number.isNaN(startMs) && nowMs < startMs) {
      return {
        eligible: false,
        reason: "invalid_or_inactive",
        message: GENERIC_INVALID_COUPON_MESSAGE,
      };
    }
  }
  if (coupon.expires_at) {
    const endMs = new Date(coupon.expires_at).getTime();
    if (!Number.isNaN(endMs) && nowMs > endMs) {
      return {
        eligible: false,
        reason: "invalid_or_inactive",
        message: GENERIC_INVALID_COUPON_MESSAGE,
      };
    }
  }

  // 3. Pricing checks (min order, product scope, discount limits)
  const pricing = computePricing({
    items,
    coupon,
    paymentMethod,
    shippingPaise,
    codFeePaise,
    prepaidDiscountEnabled,
  });

  if (pricing.ok === false) {
    const failure = pricing as Extract<typeof pricing, { ok: false }>;
    return {
      eligible: false,
      reason: failure.reason,
      message: failure.message,
    };
  }

  // 4. COD check
  if (paymentMethod === "cod" && !coupon.allow_cod) {
    return {
      eligible: false,
      reason: "cod_not_allowed",
      message: "This coupon is valid only for online (prepaid) payments.",
    };
  }

  // 5. Verified phone check (no SMS OTP provider configured yet -> fail closed when required)
  if (coupon.requires_verified_phone && !isPhoneVerified) {
    return {
      eligible: false,
      reason: "phone_verification_required",
      message: "This coupon requires phone OTP verification, which is not enabled yet.",
    };
  }

  // 6. Global usage limit (generic message so secret caps aren't leaked)
  if (
    coupon.max_total_uses !== null &&
    coupon.max_total_uses !== undefined &&
    globalUsageCount >= coupon.max_total_uses
  ) {
    return {
      eligible: false,
      reason: "global_limit_reached",
      message: GENERIC_INVALID_COUPON_MESSAGE,
    };
  }

  // 7. Per-customer hard limit (only evaluated once phone/email/user_id is available)
  if (hasCustomerIdentity && customerUsageCount >= coupon.max_uses_per_customer) {
    return {
      eligible: false,
      reason: "customer_limit_reached",
      message: "You have already used this coupon code.",
    };
  }

  return {
    eligible: true,
    coupon,
    pricing,
  };
}
