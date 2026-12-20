-- ============================================================================
-- QicDock Blog Posts Migration (Structured SEO Article Template)
-- Additive-only, idempotent migration for Supabase PostgreSQL.
--
-- Features:
--   1. Stores structured SEO-ready blog posts matching the QicDock guide
--      template (opening, checklist points, comparison table, Where QicDock
--      fits, how-to steps, FAQ items, short version, CTA, related posts).
--   2. Supports 3 image slots with mandatory descriptive alt text guidance:
--        - hero_image_url / hero_image_alt (above first H2)
--        - comparison_image_url / comparison_image_alt (above comparison table)
--        - product_image_url / product_image_alt (after Where QicDock fits)
--   3. Enforces unique URL slugs and status ('draft' | 'published').
--   4. Locks down direct anon/authenticated access via RLS so all writes and
--      reads go through the verified server API (service_role).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),

  -- SEO & Header
  title TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'QicDock Team',
  updated_label TEXT NOT NULL DEFAULT '',
  main_keyword TEXT NOT NULL DEFAULT '',
  meta_title TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',

  -- Opening (above first H2)
  situation TEXT NOT NULL DEFAULT '',
  short_answer TEXT NOT NULL DEFAULT '',
  guide_scope TEXT NOT NULL DEFAULT '',
  hero_image_url TEXT NOT NULL DEFAULT '',
  hero_image_alt TEXT NOT NULL DEFAULT '',

  -- Section 1: What to check before you choose
  checks_heading TEXT NOT NULL DEFAULT 'What to check before you choose',
  checks_items JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Section 2: Comparison (Option A vs Option B vs Option C)
  comparison_image_url TEXT NOT NULL DEFAULT '',
  comparison_image_alt TEXT NOT NULL DEFAULT '',
  comparison_heading TEXT NOT NULL DEFAULT '',
  option_a_label TEXT NOT NULL DEFAULT '',
  option_b_label TEXT NOT NULL DEFAULT '',
  option_c_label TEXT NOT NULL DEFAULT '',
  comparison_rows JSONB NOT NULL DEFAULT '[]'::jsonb,
  comparison_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  our_pick TEXT NOT NULL DEFAULT '',

  -- Section 3: Where QicDock fits
  qicdock_heading TEXT NOT NULL DEFAULT 'Where QicDock fits',
  qicdock_intro TEXT NOT NULL DEFAULT '',
  qicdock_product_link_label TEXT NOT NULL DEFAULT 'the product page',
  qicdock_product_link_url TEXT NOT NULL DEFAULT '',
  qicdock_features JSONB NOT NULL DEFAULT '[]'::jsonb,
  honest_limit TEXT NOT NULL DEFAULT '',
  product_image_url TEXT NOT NULL DEFAULT '',
  product_image_alt TEXT NOT NULL DEFAULT '',

  -- Section 4: How to set it up / use it
  howto_heading TEXT NOT NULL DEFAULT 'How to set it up',
  howto_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT NOT NULL DEFAULT '',

  -- Section 5: Frequently asked questions
  faq_items JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Section 6: The short version + CTA + Related reading
  short_version TEXT NOT NULL DEFAULT '',
  cta_label TEXT NOT NULL DEFAULT 'Find the dock for your car →',
  cta_url TEXT NOT NULL DEFAULT 'https://www.qicdock.store/category/vehicle-specific',
  related_slugs JSONB NOT NULL DEFAULT '[]'::jsonb,

  published_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_blog_posts_slug_nonempty CHECK (LENGTH(BTRIM(slug)) BETWEEN 1 AND 140),
  CONSTRAINT chk_blog_posts_title_nonempty CHECK (LENGTH(BTRIM(title)) BETWEEN 1 AND 220)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_blog_posts_slug_lower
  ON public.blog_posts (LOWER(slug));

CREATE INDEX IF NOT EXISTS idx_blog_posts_status_updated
  ON public.blog_posts (status, updated_at DESC);

-- Auto-update updated_at trigger
CREATE OR REPLACE FUNCTION public.set_blog_posts_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_blog_posts_updated_at ON public.blog_posts;
CREATE TRIGGER trg_blog_posts_updated_at
  BEFORE UPDATE ON public.blog_posts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_blog_posts_updated_at();

-- Row Level Security: restrict direct client access; server uses service_role
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.blog_posts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.blog_posts TO service_role;
