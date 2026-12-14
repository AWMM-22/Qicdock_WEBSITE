-- ============================================================================
-- QicDock Offer Templates Migration (Slide-Up Discount Popup Manager)
-- Additive-only, idempotent migration for Supabase PostgreSQL.
--
-- Features:
--   1. Stores reusable popup offer templates with the 3 constant fields:
--      headline, subheadline (secondary headline), and button_text.
--   2. Links each offer template to a coupon from public.coupons (coupon_id)
--      plus a normalized coupon_code fallback.
--   3. Enforces at most ONE active live offer template at a time via a
--      partial unique index on (is_active) WHERE is_active = TRUE.
--   4. Locks down direct anon/authenticated table access via RLS so all
--      mutations and reads go through our verified server API (service_role).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.offer_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  headline TEXT NOT NULL,
  subheadline TEXT NOT NULL,
  button_text TEXT NOT NULL,
  coupon_id UUID NULL REFERENCES public.coupons(id) ON DELETE SET NULL,
  coupon_code TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_offer_templates_name_nonempty CHECK (LENGTH(BTRIM(name)) BETWEEN 1 AND 80),
  CONSTRAINT chk_offer_templates_headline_nonempty CHECK (LENGTH(BTRIM(headline)) BETWEEN 1 AND 180),
  CONSTRAINT chk_offer_templates_subheadline_nonempty CHECK (LENGTH(BTRIM(subheadline)) BETWEEN 1 AND 280),
  CONSTRAINT chk_offer_templates_button_nonempty CHECK (LENGTH(BTRIM(button_text)) BETWEEN 1 AND 60),
  CONSTRAINT chk_offer_templates_coupon_code_norm CHECK (
    coupon_code IS NULL OR (coupon_code = UPPER(BTRIM(coupon_code)) AND LENGTH(BTRIM(coupon_code)) > 0)
  )
);

-- Enforce at most one active offer template at any moment
CREATE UNIQUE INDEX IF NOT EXISTS uq_offer_templates_single_active
  ON public.offer_templates (is_active)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_offer_templates_updated_at
  ON public.offer_templates (updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_offer_templates_coupon_id
  ON public.offer_templates (coupon_id);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.set_offer_templates_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_offer_templates_updated_at ON public.offer_templates;
CREATE TRIGGER trg_offer_templates_updated_at
  BEFORE UPDATE ON public.offer_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.set_offer_templates_updated_at();

-- Row Level Security: restrict direct client access; server uses service_role
ALTER TABLE public.offer_templates ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.offer_templates FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.offer_templates TO service_role;

-- Seed the default first-order offer ONLY if the table is completely empty
INSERT INTO public.offer_templates (
  name,
  headline,
  subheadline,
  button_text,
  coupon_id,
  coupon_code,
  is_active
)
SELECT
  'Default First-Order Offer',
  'Unlock 5% off + an extra 2% off your first order.',
  'Takes 5 seconds. Enter your mobile number and sign in to unlock your exclusive coupon code.',
  'Yes, Unlock 7% Off',
  (SELECT id FROM public.coupons WHERE code = 'TEST10' LIMIT 1),
  'TEST10',
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.offer_templates);
