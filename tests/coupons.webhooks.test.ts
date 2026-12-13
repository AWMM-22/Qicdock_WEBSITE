import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  safeTimingCompare,
  verifyRazorpayWebhookSignature,
  verifyCashfreeWebhookSignature,
  createCouponRateLimiter,
  isCouponsEnabled,
} from "../src/lib/coupons/service";

test("safeTimingCompare returns false on mismatched lengths without throwing", () => {
  assert.equal(safeTimingCompare("abcdef", "abc"), false);
  assert.equal(safeTimingCompare("", "abc"), false);
  assert.equal(safeTimingCompare("abc", ""), false);
  assert.equal(safeTimingCompare("secret123", "secret123"), true);
  assert.equal(safeTimingCompare("secret123", "secret124"), false);
});

test("verifyRazorpayWebhookSignature validates HMAC-SHA256 hex signature accurately", () => {
  const secret = "whsec_test_razorpay_12345";
  const rawBody = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { id: "pay_123", amount: 176200, status: "captured" } } },
  });
  const validSig = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

  assert.equal(verifyRazorpayWebhookSignature(rawBody, validSig, secret), true);
  assert.equal(verifyRazorpayWebhookSignature(rawBody, "short", secret), false);
  assert.equal(verifyRazorpayWebhookSignature(rawBody + " ", validSig, secret), false);
  assert.equal(verifyRazorpayWebhookSignature(rawBody, validSig, "wrong_secret"), false);
});

test("verifyCashfreeWebhookSignature validates base64 HMAC-SHA256(timestamp + rawBody)", () => {
  const secret = "cf_secret_test_999";
  const timestamp = "1734000000";
  const rawBody = JSON.stringify({
    type: "PAYMENT_SUCCESS_WEBHOOK",
    data: { order: { order_id: "order_123", order_amount: 1762.0 }, payment: { payment_status: "SUCCESS" } },
  });
  const validSig = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}${rawBody}`, "utf8")
    .digest("base64");

  assert.equal(verifyCashfreeWebhookSignature(rawBody, timestamp, validSig, secret), true);
  assert.equal(verifyCashfreeWebhookSignature(rawBody, "1734000001", validSig, secret), false);
  assert.equal(verifyCashfreeWebhookSignature(rawBody, timestamp, "bad", secret), false);
  assert.equal(verifyCashfreeWebhookSignature(rawBody, "", validSig, secret), false);
});

test("isCouponsEnabled defaults to true when unset and respects COUPONS_ENABLED=false kill switch", () => {
  const prev = process.env.COUPONS_ENABLED;
  delete process.env.COUPONS_ENABLED;
  assert.equal(isCouponsEnabled(), true);
  process.env.COUPONS_ENABLED = "true";
  assert.equal(isCouponsEnabled(), true);
  process.env.COUPONS_ENABLED = "false";
  assert.equal(isCouponsEnabled(), false);
  if (prev === undefined) delete process.env.COUPONS_ENABLED;
  else process.env.COUPONS_ENABLED = prev;
});

test("createCouponRateLimiter logs only when COUPON_RATE_LIMIT_ENABLED=false and blocks after limit when true", () => {
  const prev = process.env.COUPON_RATE_LIMIT_ENABLED;
  const fakeReq = { ip: "203.0.113.10", ips: ["203.0.113.10"], headers: {} };

  process.env.COUPON_RATE_LIMIT_ENABLED = "false";
  const logOnlyLimiter = createCouponRateLimiter(2);
  assert.equal(logOnlyLimiter(fakeReq).allowed, true);
  assert.equal(logOnlyLimiter(fakeReq).allowed, true);
  assert.equal(logOnlyLimiter(fakeReq).allowed, true); // 3rd still allowed in log-only mode

  process.env.COUPON_RATE_LIMIT_ENABLED = "true";
  const enforcedLimiter = createCouponRateLimiter(2);
  assert.equal(enforcedLimiter(fakeReq).allowed, true);
  assert.equal(enforcedLimiter(fakeReq).allowed, true);
  assert.equal(enforcedLimiter(fakeReq).allowed, false); // 3rd blocked!

  if (prev === undefined) delete process.env.COUPON_RATE_LIMIT_ENABLED;
  else process.env.COUPON_RATE_LIMIT_ENABLED = prev;
});
