# QicDock Coupon & Prepaid Discount System

Industry-grade coupon, 2% prepaid discount, and COD order system backed by Supabase PostgreSQL, Express (`server.ts`), Razorpay + Cashfree webhooks, Shiprocket fulfillment, GA4/Meta tracking, and the `/admin_qicdock` Coupons tab.

---

## 1. Pricing & Rounding Rules

All monetary math runs strictly on the backend in **integer paise** (`src/lib/coupons/pricing.ts`). The frontend never calculates final totals or discounts; it sends only `items`, `couponCode` (single string or `null`), and `paymentMethod` (`prepaid` | `cod`).

1. **Server catalog lookup**: Every cart item price is resolved against the server's authoritative catalog (`resolveServerCatalogItemPrice`). Client prices are ignored.
2. **Coupon discount** (applied first, against eligible items only if `applicable_product_ids` is set):
   - **Percentage**: `Math.floor((eligibleSubtotalPaise * pct) / 10000) * 100` (rounded **down** to whole rupees), capped at `max_discount_paise` if set.
   - **Fixed**: `discount_value` in paise.
   - **Minimum payable guard**: If discounts would reduce payable amount below **₹1.00 (100 paise)**, the coupon is **rejected** (never silently clamped).
3. **Prepaid 2% discount** (`PREPAID_DISCOUNT_PERCENT = 2`):
   - Applied **only** on online prepaid orders (`Razorpay` / `Cashfree`) — never on `COD`.
   - Calculated on the **post-coupon subtotal**: `Math.floor((postCouponSubtotalPaise * 2) / 10000) * 100` (rounded **down** to whole rupees).
   - Suppressed when a coupon has `stacks_with_prepaid = false`.
4. **Proportional line-item allocation**: Combined discounts are allocated across cart lines using BigInt largest-remainder math so `sum(line_discounts) === coupon_discount + prepaid_discount` to the exact paise.
5. **Cashfree currency boundary**: Cashfree accepts decimal rupees (not paise). All Cashfree requests and webhook verifications convert explicitly via `paiseToRupees()` and `rupeesToPaise()`.

---

## 2. Coupon & Quote Lifecycle

| Stage | Trigger | DB State (`payment_quotes` / `coupon_redemptions`) | Customer / Order Effect |
| :--- | :--- | :--- | :--- |
| **Validate** | `POST /api/coupons/validate` | Read-only (no rows written) | Returns authoritative server breakdown & prepaid savings hint |
| **Reserve** | `POST /api/create-razorpay-order` or `/api/create-cashfree-order` | `reserve_coupon` RPC inserts new `payment_quotes` row (`status = 'reserved'`, 20-min TTL); marks prior active reservation for same customer `'released'` **without overwriting** its `gateway_order_id` or amounts | Locks coupon & price; multi-tab UPI payments remain honour-able |
| **Gateway Failure** | Razorpay/Cashfree order creation or quote link fails | `release_coupon_redemption` RPC marks quote `'released'` immediately | Frees coupon slot instantly without waiting 20 min |
| **Prepaid Paid** | `POST /api/confirm-payment`, `POST /api/webhooks/razorpay`, or `POST /api/webhooks/cashfree` | Shared idempotent `finalizePaidOrder()` compares captured paise vs frozen quote (ignoring `expires_at`), calls `finalize_coupon_redemption` RPC (`status = 'redeemed'` or `'over_redemption'`) | Paid orders are **never lost**; webhook + browser race is deduplicated |
| **COD Placed** | `POST /api/create-cod-order` (max 2 open COD orders per phone) | Inserts frozen COD quote + calls `finalize_coupon_redemption` immediately | Creates Shiprocket COD order with exact net collectible `sub_total` |
| **Pre-Shipment Cancel** | `POST /api/admin/orders/:orderId/cancel` or Shiprocket webhook `Cancelled` (before pickup/dispatch, rank `< 4`) | `release_coupon_redemption` marks redemption `'released'` | Customer can reuse coupon |
| **RTO** | Shiprocket webhook `RTO Initiated / In Transit / Delivered` | **Never released** | Redemption remains consumed; counted in Admin RTO metrics |

### Abuse & Identity Rules
- **Hard per-customer enforcement**: Normalized Indian phone (last 10 digits), normalized email (lowercased; Gmail/googlemail also strips `+alias` and dots), and authenticated `user_id`.
- **Delivery address fingerprint (`address_fingerprint`)**: **Fraud signal only** displayed in `/admin_qicdock` ("Possible repeat customer"). Never hard-blocks checkout (offices, hostels, and apartments share addresses).
- **Generic error messages**: Missing, paused, archived, expired, or not-yet-started coupons all return one generic message to prevent code enumeration.

---

## 3. Required Environment Variables

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `COUPONS_ENABLED` | `false` | Master feature flag. Keep `false` until migration + webhooks are verified; checkout behaves 100% identically when `false`. |
| `SUPABASE_SERVICE_ROLE_KEY` | *(required)* | Strictly required by all coupon routes & RPCs (fails closed if missing; never falls back to anon key). |
| `ADMIN_EMAILS` | *(required)* | Comma-separated allow-list of Supabase Auth emails permitted to access `/admin_qicdock` and `/api/admin/*`. |
| `TRUST_PROXY_HOPS` | `2` | Express `trust proxy` hop count (`2` for Cloudflare → Render). |
| `COUPON_RATE_LIMIT_ENABLED` | `false` | Set `true` after verifying `req.ip` logs in production match real visitor IPs (10 requests/min/IP on `/api/coupons/validate`). |
| `RAZORPAY_WEBHOOK_SECRET` | *(required)* | Secret configured in Razorpay Dashboard for `POST /api/webhooks/razorpay` HMAC verification. |
| `CASHFREE_SECRET_KEY` | *(existing)* | Used to verify `x-webhook-signature` (`timestamp + rawBody`) on `POST /api/webhooks/cashfree`. |

---

## 4. Webhook URLs to Configure

- **Razorpay**: `https://qicdock.store/api/webhooks/razorpay`
  - Events: `payment.captured`, `order.paid`
- **Cashfree**: `https://qicdock.store/api/webhooks/cashfree`
  - Events: `PAYMENT_SUCCESS_WEBHOOK`
- **Shiprocket**: `https://qicdock.store/api/webhooks/shiprocket` (existing — now releases coupons on pre-shipment cancellations only, never RTO)

---

## 5. Safe Production Rollout Checklist

1. **Apply DB Migration**: Run `supabase/migrations/20261212_coupons_system.sql` in Supabase SQL Editor.
2. **Verify Anon-Key Isolation**: Run the verification block at the bottom of `20261212_coupons_system.sql` (or run `npx tsx --test tests/coupons.integrations.test.ts` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` set) to confirm `anon` gets `permission denied` on all 4 tables and all 3 `SECURITY INVOKER` RPCs.
3. **Configure Webhooks & Secrets on Render**: Add `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_WEBHOOK_SECRET`, `TRUST_PROXY_HOPS=2`, and keep `COUPONS_ENABLED=false` initially.
4. **Test in Staging / Test Mode**:
   - Flip `COUPONS_ENABLED=true`.
   - Create a test coupon in `/admin_qicdock` → **Coupons** tab.
   - Verify Cart & Checkout coupon apply/remove, Prepaid 2% stacking, COD placement (and COD rejection when `allow_cod=false`), Razorpay/Cashfree webhook + confirm-payment race idempotency, and Shiprocket payload `sub_total === gross - total_discount`.
   - Check Render logs for `[Coupon RateLimit] req.ip=...` to confirm `TRUST_PROXY_HOPS` matches `cf-connecting-ip`, then set `COUPON_RATE_LIMIT_ENABLED=true`.
5. **Run Automated Test Suite**:
   ```bash
   npx tsx --test tests/coupons.pricing.test.ts tests/coupons.webhooks.test.ts tests/coupons.integrations.test.ts
   ```
