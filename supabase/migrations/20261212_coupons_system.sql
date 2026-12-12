-- ============================================================================
-- QicDock Industry-Grade Coupon & Payment Quotes Migration (Phase 1 - Revised)
-- Additive-only migration for Supabase PostgreSQL.
--
-- Server responsibilities:
--   1. Quotes for orders WITHOUT a coupon are inserted directly by server.ts
--      into public.payment_quotes (using SUPABASE_SERVICE_ROLE_KEY).
--   2. release_coupon_redemption() must ONLY be called when gateway order
--      creation fails OR an order is cancelled BEFORE shipping — NEVER for RTO.
--   3. All coupon routes MUST use SUPABASE_SERVICE_ROLE_KEY and fail closed if
--      missing (never fall back to the anon key).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. coupons (campaign rules; extensible later via a coupon_codes child table)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed')),
  discount_value INTEGER NOT NULL,
  max_discount_paise INTEGER NULL CHECK (max_discount_paise IS NULL OR max_discount_paise > 0),
  min_order_paise INTEGER NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  applicable_product_ids TEXT[] NULL,
  max_total_uses INTEGER NULL CHECK (max_total_uses IS NULL OR max_total_uses > 0),
  max_uses_per_customer INTEGER NOT NULL DEFAULT 1 CHECK (max_uses_per_customer > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ NULL,
  expires_at TIMESTAMPTZ NULL,
  allow_cod BOOLEAN NOT NULL DEFAULT TRUE,
  stacks_with_prepaid BOOLEAN NOT NULL DEFAULT TRUE,
  requires_verified_phone BOOLEAN NOT NULL DEFAULT FALSE,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coupons_code_normalized CHECK (
    code = UPPER(BTRIM(code)) AND LENGTH(BTRIM(code)) > 0
  ),
  CONSTRAINT chk_coupons_discount_value CHECK (
    (discount_type = 'percentage' AND discount_value BETWEEN 1 AND 100)
    OR (discount_type = 'fixed' AND discount_value > 0)
  ),
  CONSTRAINT chk_coupons_date_range CHECK (
    starts_at IS NULL OR expires_at IS NULL OR expires_at > starts_at
  )
);

-- Note: UNIQUE (code) already creates a B-tree unique index on coupons(code).

-- ----------------------------------------------------------------------------
-- 2. payment_quotes (frozen price snapshot + active coupon reservation)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gateway_order_id TEXT UNIQUE NULL,
  gateway TEXT NOT NULL CHECK (gateway IN ('Razorpay', 'Cashfree', 'COD')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('prepaid', 'cod')),
  subtotal_paise INTEGER NOT NULL CHECK (subtotal_paise >= 0),
  coupon_id UUID NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  coupon_code TEXT NULL,
  coupon_discount_paise INTEGER NOT NULL DEFAULT 0 CHECK (coupon_discount_paise >= 0),
  prepaid_discount_paise INTEGER NOT NULL DEFAULT 0 CHECK (prepaid_discount_paise >= 0),
  final_amount_paise INTEGER NOT NULL CHECK (final_amount_paise >= 0),
  customer_phone_raw TEXT NULL,
  customer_phone_norm TEXT NULL,
  customer_email_raw TEXT NULL,
  customer_email_norm TEXT NULL,
  user_id TEXT NULL,
  address_fingerprint TEXT NULL,
  items_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  line_discounts JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'reserved'
    CHECK (status IN ('reserved', 'redeemed', 'released', 'expired')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '20 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_quotes_coupon_discount_requires_coupon CHECK (
    coupon_discount_paise = 0 OR coupon_id IS NOT NULL
  ),
  CONSTRAINT chk_quotes_discounts_within_subtotal CHECK (
    (coupon_discount_paise + prepaid_discount_paise) <= subtotal_paise
  ),
  CONSTRAINT chk_quotes_final_math CHECK (
    final_amount_paise = subtotal_paise - coupon_discount_paise - prepaid_discount_paise
  ),
  CONSTRAINT chk_quotes_min_payable CHECK (
    subtotal_paise = 0 OR final_amount_paise >= 100
  )
);

CREATE INDEX IF NOT EXISTS idx_payment_quotes_coupon_active
  ON public.payment_quotes (coupon_id, status, expires_at);
CREATE INDEX IF NOT EXISTS idx_payment_quotes_coupon_phone
  ON public.payment_quotes (coupon_id, customer_phone_norm)
  WHERE customer_phone_norm IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_quotes_coupon_email
  ON public.payment_quotes (coupon_id, customer_email_norm)
  WHERE customer_email_norm IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_payment_quotes_coupon_user
  ON public.payment_quotes (coupon_id, user_id)
  WHERE user_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. coupon_redemptions (immutable record of applied coupons)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  coupon_code TEXT NOT NULL,
  quote_id UUID NOT NULL REFERENCES public.payment_quotes(id) ON DELETE RESTRICT,
  order_id TEXT NOT NULL UNIQUE,
  payment_id TEXT UNIQUE NULL,
  customer_phone_raw TEXT NULL,
  customer_phone_norm TEXT NULL,
  customer_email_raw TEXT NULL,
  customer_email_norm TEXT NULL,
  user_id TEXT NULL,
  address_fingerprint TEXT NULL,
  discount_paise INTEGER NOT NULL CHECK (discount_paise > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('prepaid', 'cod')),
  is_single_use BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'redeemed'
    CHECK (status IN ('redeemed', 'released', 'refunded', 'over_redemption')),
  release_reason TEXT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Hard DB-level guard for single-use coupons on phone & email
CREATE UNIQUE INDEX IF NOT EXISTS uq_coupon_redemptions_single_phone
  ON public.coupon_redemptions (coupon_id, customer_phone_norm)
  WHERE is_single_use = TRUE
    AND status = 'redeemed'
    AND customer_phone_norm IS NOT NULL
    AND customer_phone_norm <> '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_coupon_redemptions_single_email
  ON public.coupon_redemptions (coupon_id, customer_email_norm)
  WHERE is_single_use = TRUE
    AND status = 'redeemed'
    AND customer_email_norm IS NOT NULL
    AND customer_email_norm <> '';

-- Lookup & fraud-signal indexes
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon_user
  ON public.coupon_redemptions (coupon_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon_addr_fp
  ON public.coupon_redemptions (coupon_id, address_fingerprint)
  WHERE address_fingerprint IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon_status
  ON public.coupon_redemptions (coupon_id, status);

-- ----------------------------------------------------------------------------
-- 4. coupon_audit_log (every admin create/update action)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupon_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  before JSONB NULL,
  after JSONB NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupon_audit_log_coupon
  ON public.coupon_audit_log (coupon_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Additive columns on existing orders table
--    NOTE: payment_method intentionally has NO default so historical rows are
--    not mislabeled. Check existing columns first and backfill explicitly:
--      SELECT column_name, data_type FROM information_schema.columns
--      WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'payment_method';
--    Optional backfill after inspecting historical rows:
--      UPDATE public.orders SET payment_method = 'prepaid'
--      WHERE payment_method IS NULL AND payment_id IS NOT NULL;
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_method TEXT NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS subtotal_amount NUMERIC;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS coupon_code TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS coupon_discount NUMERIC DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS prepaid_discount NUMERIC DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS quote_id UUID NULL REFERENCES public.payment_quotes(id) ON DELETE SET NULL;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS line_discounts JSONB DEFAULT '[]'::jsonb;

-- ----------------------------------------------------------------------------
-- 6. Row-Level Security (FAIL CLOSED: zero anon/authenticated policies)
-- ----------------------------------------------------------------------------
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.coupons FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.payment_quotes FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.coupon_redemptions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.coupon_audit_log FROM PUBLIC, anon, authenticated;

GRANT ALL ON TABLE public.coupons TO service_role;
GRANT ALL ON TABLE public.payment_quotes TO service_role;
GRANT ALL ON TABLE public.coupon_redemptions TO service_role;
GRANT ALL ON TABLE public.coupon_audit_log TO service_role;

-- ----------------------------------------------------------------------------
-- 7. Transactional RPC Functions
--    - SECURITY INVOKER + SET search_path = public (NEVER SECURITY DEFINER)
--    - Consistent lock order everywhere: coupons -> payment_quotes -> coupon_redemptions
--    - EXECUTE revoked from PUBLIC, anon, authenticated; granted ONLY to service_role
-- ----------------------------------------------------------------------------

-- 7a. reserve_coupon:
--     - Requires normalized phone OR normalized email (prevents anonymous unlimited use)
--     - Rejects coupon_discount_paise <= 0 or discounts exceeding subtotal - 100 (₹1 min)
--     - Locks coupon first, releases any prior active reservation(s) for THIS customer
--       WITHOUT overwriting gateway_order_id/amounts (so in-flight UPI in Tab 1 still works),
--       then ALWAYS inserts a fresh payment_quotes row.
CREATE OR REPLACE FUNCTION public.reserve_coupon(
  p_coupon_code TEXT,
  p_gateway TEXT,
  p_payment_method TEXT,
  p_subtotal_paise INTEGER,
  p_coupon_discount_paise INTEGER,
  p_prepaid_discount_paise INTEGER,
  p_final_amount_paise INTEGER,
  p_phone_raw TEXT,
  p_phone_norm TEXT,
  p_email_raw TEXT,
  p_email_norm TEXT,
  p_user_id TEXT,
  p_address_fingerprint TEXT,
  p_items_snapshot JSONB,
  p_line_discounts JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_coupon public.coupons%ROWTYPE;
  v_clean_code TEXT := UPPER(BTRIM(COALESCE(p_coupon_code, '')));
  v_phone_norm TEXT := NULLIF(BTRIM(COALESCE(p_phone_norm, '')), '');
  v_email_norm TEXT := NULLIF(BTRIM(COALESCE(p_email_norm, '')), '');
  v_user_id TEXT := NULLIF(BTRIM(COALESCE(p_user_id, '')), '');
  v_redeemed_global INTEGER := 0;
  v_reserved_global INTEGER := 0;
  v_customer_redeemed INTEGER := 0;
  v_quote_id UUID;
  v_expires_at TIMESTAMPTZ := NOW() + INTERVAL '20 minutes';
BEGIN
  -- Treat literal 'guest' as no authenticated user_id
  IF v_user_id = 'guest' THEN
    v_user_id := NULL;
  END IF;

  -- Require phone or email to reserve a coupon
  IF v_phone_norm IS NULL AND v_email_norm IS NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', 'customer_identity_required',
      'message', 'Please enter your phone number or email address to apply a coupon.'
    );
  END IF;

  -- Sanity checks on amounts (integer paise, ₹1 minimum payable)
  IF p_subtotal_paise IS NULL OR p_subtotal_paise < 100 THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', 'invalid_subtotal',
      'message', 'Invalid cart subtotal.'
    );
  END IF;

  IF p_coupon_discount_paise IS NULL
     OR p_coupon_discount_paise <= 0
     OR p_coupon_discount_paise > (p_subtotal_paise - 100)
     OR COALESCE(p_prepaid_discount_paise, 0) < 0
     OR (p_coupon_discount_paise + COALESCE(p_prepaid_discount_paise, 0)) > (p_subtotal_paise - 100)
     OR p_final_amount_paise <> (p_subtotal_paise - p_coupon_discount_paise - COALESCE(p_prepaid_discount_paise, 0))
  THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', 'invalid_discount_amount',
      'message', 'This coupon discount cannot be applied to the current order amount.'
    );
  END IF;

  -- Lock order step 1: lock coupon row
  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE code = v_clean_code
  FOR UPDATE;

  IF NOT FOUND
     OR v_coupon.archived = TRUE
     OR v_coupon.is_active = FALSE
     OR (v_coupon.starts_at IS NOT NULL AND NOW() < v_coupon.starts_at)
     OR (v_coupon.expires_at IS NOT NULL AND NOW() > v_coupon.expires_at)
  THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', 'invalid_or_inactive',
      'message', 'This coupon code is invalid or no longer active.'
    );
  END IF;

  IF p_payment_method = 'cod' AND v_coupon.allow_cod = FALSE THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', 'cod_not_allowed',
      'message', 'This coupon is valid only for online (prepaid) payments.'
    );
  END IF;

  IF p_subtotal_paise < v_coupon.min_order_paise THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', 'min_order_not_met',
      'message', format('Minimum order value of ₹%s is required for this coupon.', (v_coupon.min_order_paise / 100))
    );
  END IF;

  -- Lock order step 2: release any prior active reservation(s) for THIS same customer
  -- WITHOUT touching gateway_order_id or amounts so an in-flight payment in an earlier tab
  -- can still be matched and honoured if paid.
  UPDATE public.payment_quotes
  SET status = 'released',
      updated_at = NOW()
  WHERE coupon_id = v_coupon.id
    AND status = 'reserved'
    AND expires_at > NOW()
    AND (
      (v_phone_norm IS NOT NULL AND customer_phone_norm = v_phone_norm)
      OR (v_email_norm IS NOT NULL AND customer_email_norm = v_email_norm)
      OR (v_user_id IS NOT NULL AND user_id = v_user_id)
    );

  -- Global usage limit: redeemed + other customers' active reservations
  IF v_coupon.max_total_uses IS NOT NULL THEN
    SELECT COUNT(*) INTO v_redeemed_global
    FROM public.coupon_redemptions
    WHERE coupon_id = v_coupon.id
      AND status IN ('redeemed', 'over_redemption');

    SELECT COUNT(*) INTO v_reserved_global
    FROM public.payment_quotes
    WHERE coupon_id = v_coupon.id
      AND status = 'reserved'
      AND expires_at > NOW();

    IF (v_redeemed_global + v_reserved_global) >= v_coupon.max_total_uses THEN
      RETURN jsonb_build_object(
        'ok', FALSE,
        'reason', 'global_limit_reached',
        'message', 'This coupon code is invalid or no longer active.'
      );
    END IF;
  END IF;

  -- Per-customer hard limit: phone OR email OR user_id (address_fingerprint is NEVER used to block)
  SELECT COUNT(*) INTO v_customer_redeemed
  FROM public.coupon_redemptions
  WHERE coupon_id = v_coupon.id
    AND status IN ('redeemed', 'over_redemption')
    AND (
      (v_phone_norm IS NOT NULL AND customer_phone_norm = v_phone_norm)
      OR (v_email_norm IS NOT NULL AND customer_email_norm = v_email_norm)
      OR (v_user_id IS NOT NULL AND user_id = v_user_id)
    );

  IF v_customer_redeemed >= v_coupon.max_uses_per_customer THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'reason', 'customer_limit_reached',
      'message', 'You have already used this coupon code.'
    );
  END IF;

  -- Always insert a brand-new immutable quote row
  INSERT INTO public.payment_quotes (
    gateway, payment_method, subtotal_paise,
    coupon_id, coupon_code, coupon_discount_paise,
    prepaid_discount_paise, final_amount_paise,
    customer_phone_raw, customer_phone_norm,
    customer_email_raw, customer_email_norm,
    user_id, address_fingerprint,
    items_snapshot, line_discounts,
    status, expires_at
  ) VALUES (
    p_gateway, p_payment_method, p_subtotal_paise,
    v_coupon.id, v_coupon.code, p_coupon_discount_paise,
    COALESCE(p_prepaid_discount_paise, 0), p_final_amount_paise,
    p_phone_raw, v_phone_norm,
    p_email_raw, v_email_norm,
    v_user_id, p_address_fingerprint,
    COALESCE(p_items_snapshot, '[]'::jsonb), COALESCE(p_line_discounts, '[]'::jsonb),
    'reserved', v_expires_at
  )
  RETURNING id INTO v_quote_id;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'quote_id', v_quote_id,
    'coupon_id', v_coupon.id,
    'coupon_code', v_coupon.code,
    'expires_at', v_expires_at
  );
END;
$$;

-- 7b. finalize_coupon_redemption:
--     - Lock order: coupons FIRST (via non-locking lookup of quote.coupon_id), then payment_quotes
--     - Duplicate check runs AFTER locks (handles webhook + confirm-payment racing cleanly)
--     - Honours reserved, released (e.g. Tab 1 paid after Tab 2 retry), and expired quotes
--     - Never blocks a paid order; records over_redemption when limits are exceeded
CREATE OR REPLACE FUNCTION public.finalize_coupon_redemption(
  p_quote_id UUID,
  p_order_id TEXT,
  p_payment_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_coupon_id UUID;
  v_coupon public.coupons%ROWTYPE;
  v_quote public.payment_quotes%ROWTYPE;
  v_existing public.coupon_redemptions%ROWTYPE;
  v_payment_id TEXT := NULLIF(BTRIM(COALESCE(p_payment_id, '')), '');
  v_redeemed_global INTEGER := 0;
  v_customer_redeemed INTEGER := 0;
  v_is_single_use BOOLEAN := TRUE;
  v_target_status TEXT := 'redeemed';
  v_redemption_id UUID;
  v_constraint TEXT;
BEGIN
  -- Non-locking peek to determine coupon_id so we ALWAYS lock coupons before payment_quotes
  SELECT coupon_id INTO v_coupon_id
  FROM public.payment_quotes
  WHERE id = p_quote_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'reason', 'quote_not_found');
  END IF;

  -- Lock order step 1: lock coupon row first (if quote uses a coupon)
  IF v_coupon_id IS NOT NULL THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE id = v_coupon_id
    FOR UPDATE;
  END IF;

  -- Lock order step 2: lock payment_quotes row
  SELECT * INTO v_quote
  FROM public.payment_quotes
  WHERE id = p_quote_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'reason', 'quote_not_found');
  END IF;

  -- Post-lock idempotency check (handles webhook + confirm-payment arriving simultaneously)
  SELECT * INTO v_existing
  FROM public.coupon_redemptions
  WHERE order_id = p_order_id
     OR (v_payment_id IS NOT NULL AND payment_id = v_payment_id)
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', TRUE,
      'idempotent', TRUE,
      'redemption_id', v_existing.id,
      'status', v_existing.status,
      'over_redemption', (v_existing.status = 'over_redemption')
    );
  END IF;

  -- Mark quote redeemed (works whether quote was reserved, released by a retry, or expired)
  UPDATE public.payment_quotes
  SET status = 'redeemed',
      updated_at = NOW()
  WHERE id = v_quote.id;

  IF v_quote.coupon_id IS NULL THEN
    RETURN jsonb_build_object('ok', TRUE, 'has_coupon', FALSE);
  END IF;

  v_is_single_use := (v_coupon.max_uses_per_customer = 1);

  -- Check global limit
  IF v_coupon.max_total_uses IS NOT NULL THEN
    SELECT COUNT(*) INTO v_redeemed_global
    FROM public.coupon_redemptions
    WHERE coupon_id = v_coupon.id
      AND status IN ('redeemed', 'over_redemption');

    IF v_redeemed_global >= v_coupon.max_total_uses THEN
      v_target_status := 'over_redemption';
    END IF;
  END IF;

  -- Check per-customer limit
  IF v_target_status = 'redeemed' THEN
    SELECT COUNT(*) INTO v_customer_redeemed
    FROM public.coupon_redemptions
    WHERE coupon_id = v_coupon.id
      AND status IN ('redeemed', 'over_redemption')
      AND (
        (NULLIF(v_quote.customer_phone_norm, '') IS NOT NULL AND customer_phone_norm = v_quote.customer_phone_norm)
        OR (NULLIF(v_quote.customer_email_norm, '') IS NOT NULL AND customer_email_norm = v_quote.customer_email_norm)
        OR (NULLIF(v_quote.user_id, '') IS NOT NULL AND v_quote.user_id <> 'guest' AND user_id = v_quote.user_id)
      );

    IF v_customer_redeemed >= v_coupon.max_uses_per_customer THEN
      v_target_status := 'over_redemption';
    END IF;
  END IF;

  BEGIN
    INSERT INTO public.coupon_redemptions (
      coupon_id, coupon_code, quote_id, order_id, payment_id,
      customer_phone_raw, customer_phone_norm,
      customer_email_raw, customer_email_norm,
      user_id, address_fingerprint,
      discount_paise, payment_method, is_single_use, status
    ) VALUES (
      v_coupon.id, v_coupon.code, v_quote.id, p_order_id, v_payment_id,
      v_quote.customer_phone_raw, v_quote.customer_phone_norm,
      v_quote.customer_email_raw, v_quote.customer_email_norm,
      v_quote.user_id, v_quote.address_fingerprint,
      v_quote.coupon_discount_paise, v_quote.payment_method, v_is_single_use, v_target_status
    )
    RETURNING id INTO v_redemption_id;
  EXCEPTION
    WHEN unique_violation THEN
      GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;

      -- If another concurrent call already inserted this order_id / payment_id, return idempotently
      IF v_constraint IN ('coupon_redemptions_order_id_key', 'coupon_redemptions_payment_id_key') THEN
        SELECT * INTO v_existing
        FROM public.coupon_redemptions
        WHERE order_id = p_order_id
           OR (v_payment_id IS NOT NULL AND payment_id = v_payment_id)
        LIMIT 1;
        IF FOUND THEN
          RETURN jsonb_build_object(
            'ok', TRUE,
            'idempotent', TRUE,
            'redemption_id', v_existing.id,
            'status', v_existing.status,
            'over_redemption', (v_existing.status = 'over_redemption')
          );
        END IF;
      END IF;

      -- Otherwise a single-use phone/email partial unique index fired: record as over_redemption
      v_target_status := 'over_redemption';
      INSERT INTO public.coupon_redemptions (
        coupon_id, coupon_code, quote_id, order_id, payment_id,
        customer_phone_raw, customer_phone_norm,
        customer_email_raw, customer_email_norm,
        user_id, address_fingerprint,
        discount_paise, payment_method, is_single_use, status
      ) VALUES (
        v_coupon.id, v_coupon.code, v_quote.id, p_order_id, v_payment_id,
        v_quote.customer_phone_raw, v_quote.customer_phone_norm,
        v_quote.customer_email_raw, v_quote.customer_email_norm,
        v_quote.user_id, v_quote.address_fingerprint,
        v_quote.coupon_discount_paise, v_quote.payment_method, v_is_single_use, 'over_redemption'
      )
      RETURNING id INTO v_redemption_id;
  END;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'idempotent', FALSE,
    'redemption_id', v_redemption_id,
    'status', v_target_status,
    'over_redemption', (v_target_status = 'over_redemption')
  );
END;
$$;

-- 7c. release_coupon_redemption:
--     Call ONLY when gateway order creation fails OR an order is cancelled BEFORE shipping.
--     NEVER call for RTO. Follows the same coupons -> payment_quotes -> coupon_redemptions lock order.
CREATE OR REPLACE FUNCTION public.release_coupon_redemption(
  p_order_id TEXT DEFAULT NULL,
  p_quote_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT 'released'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_coupon_id UUID;
  v_target_quote_id UUID := p_quote_id;
  v_clean_order_id TEXT := NULLIF(BTRIM(COALESCE(p_order_id, '')), '');
  v_released_quotes INTEGER := 0;
  v_released_redemptions INTEGER := 0;
BEGIN
  -- Non-locking peek to find quote_id & coupon_id so lock order is ALWAYS coupons -> quotes -> redemptions
  IF v_target_quote_id IS NULL AND v_clean_order_id IS NOT NULL THEN
    SELECT quote_id, coupon_id INTO v_target_quote_id, v_coupon_id
    FROM public.coupon_redemptions
    WHERE order_id = v_clean_order_id
    LIMIT 1;
  ELSIF v_target_quote_id IS NOT NULL THEN
    SELECT coupon_id INTO v_coupon_id
    FROM public.payment_quotes
    WHERE id = v_target_quote_id;
  END IF;

  -- Lock order step 1: lock coupon first if applicable
  IF v_coupon_id IS NOT NULL THEN
    PERFORM 1 FROM public.coupons WHERE id = v_coupon_id FOR UPDATE;
  END IF;

  -- Lock order step 2: release payment_quote
  IF v_target_quote_id IS NOT NULL THEN
    UPDATE public.payment_quotes
    SET status = 'released',
        updated_at = NOW()
    WHERE id = v_target_quote_id
      AND (
        status = 'reserved'
        OR (v_clean_order_id IS NOT NULL AND status = 'redeemed')
      );
    GET DIAGNOSTICS v_released_quotes = ROW_COUNT;
  END IF;

  -- Lock order step 3: release redemption (only for pre-shipment cancellation by order_id)
  IF v_clean_order_id IS NOT NULL THEN
    UPDATE public.coupon_redemptions
    SET status = 'released',
        release_reason = COALESCE(NULLIF(BTRIM(p_reason), ''), 'released'),
        updated_at = NOW()
    WHERE order_id = v_clean_order_id
      AND status IN ('redeemed', 'over_redemption');
    GET DIAGNOSTICS v_released_redemptions = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'ok', TRUE,
    'released_quotes', v_released_quotes,
    'released_redemptions', v_released_redemptions
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. Revoke EXECUTE from PUBLIC, anon, authenticated; grant ONLY to service_role
-- ----------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.reserve_coupon(
  TEXT, TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_coupon(
  TEXT, TEXT, TEXT, INTEGER, INTEGER, INTEGER, INTEGER,
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB
) TO service_role;

REVOKE EXECUTE ON FUNCTION public.finalize_coupon_redemption(
  UUID, TEXT, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.finalize_coupon_redemption(
  UUID, TEXT, TEXT
) TO service_role;

REVOKE EXECUTE ON FUNCTION public.release_coupon_redemption(
  TEXT, UUID, TEXT
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.release_coupon_redemption(
  TEXT, UUID, TEXT
) TO service_role;

-- ============================================================================
-- POST-MIGRATION SECURITY VERIFICATION (run manually in SQL Editor to confirm
-- anon cannot read/write tables or execute RPC functions — each MUST error!)
-- ============================================================================
-- BEGIN;
-- SET LOCAL ROLE anon;
-- SELECT * FROM public.coupons LIMIT 1;             -- EXPECT: permission denied
-- SELECT * FROM public.payment_quotes LIMIT 1;      -- EXPECT: permission denied
-- SELECT * FROM public.coupon_redemptions LIMIT 1;  -- EXPECT: permission denied
-- SELECT * FROM public.coupon_audit_log LIMIT 1;    -- EXPECT: permission denied
-- SELECT public.finalize_coupon_redemption(gen_random_uuid(), 'test', NULL); -- EXPECT: permission denied
-- SELECT public.release_coupon_redemption('test', NULL, 'test');             -- EXPECT: permission denied
-- ROLLBACK;
