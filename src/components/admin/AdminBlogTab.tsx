import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FileText,
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  ImagePlus,
  Save,
  Send,
  EyeOff,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  BlogFaqItem,
  BlogPostRecord,
  evaluateBlogChecklist,
  formatTodayLabel,
  slugifyBlogTitle,
} from '../../lib/blogs/types';

export const BLOG_POSTS_SQL = `-- Run this in Supabase SQL Editor to enable Admin Blog Templates & /blog pages
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  title TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'QicDock Team',
  updated_label TEXT NOT NULL DEFAULT '',
  main_keyword TEXT NOT NULL DEFAULT '',
  meta_title TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  situation TEXT NOT NULL DEFAULT '',
  short_answer TEXT NOT NULL DEFAULT '',
  guide_scope TEXT NOT NULL DEFAULT '',
  hero_image_url TEXT NOT NULL DEFAULT '',
  hero_image_alt TEXT NOT NULL DEFAULT '',
  checks_heading TEXT NOT NULL DEFAULT 'What to check before you choose',
  checks_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  comparison_image_url TEXT NOT NULL DEFAULT '',
  comparison_image_alt TEXT NOT NULL DEFAULT '',
  comparison_heading TEXT NOT NULL DEFAULT '',
  option_a_label TEXT NOT NULL DEFAULT '',
  option_b_label TEXT NOT NULL DEFAULT '',
  option_c_label TEXT NOT NULL DEFAULT '',
  comparison_rows JSONB NOT NULL DEFAULT '[]'::jsonb,
  comparison_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  our_pick TEXT NOT NULL DEFAULT '',
  qicdock_heading TEXT NOT NULL DEFAULT 'Where QicDock fits',
  qicdock_intro TEXT NOT NULL DEFAULT '',
  qicdock_product_link_label TEXT NOT NULL DEFAULT 'the product page',
  qicdock_product_link_url TEXT NOT NULL DEFAULT '',
  qicdock_features JSONB NOT NULL DEFAULT '[]'::jsonb,
  honest_limit TEXT NOT NULL DEFAULT '',
  product_image_url TEXT NOT NULL DEFAULT '',
  product_image_alt TEXT NOT NULL DEFAULT '',
  howto_heading TEXT NOT NULL DEFAULT 'How to set it up',
  howto_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT NOT NULL DEFAULT '',
  faq_items JSONB NOT NULL DEFAULT '[]'::jsonb,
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

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.blog_posts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.blog_posts TO service_role;`;

interface AdminBlogTabProps {
  getBearerHeaders: (extra?: Record<string, string>) => Promise<Record<string, string>>;
}

interface SimpleEditorDraft {
  slug: string;
  status: 'draft' | 'published';
  title: string;
  author_name: string;
  updated_label: string;
  main_keyword: string;
  meta_title: string;
  meta_description: string;

  // Box 1: Opening before first H2 + optional Hero image
  opening_content: string;
  hero_image_url: string;
  hero_image_alt: string;

  // Box 2: What to check before you choose
  checks_heading: string;
  checks_content: string;

  // Box 3: Comparison (Option A vs B vs C) + optional image at top
  comparison_heading: string;
  comparison_image_url: string;
  comparison_image_alt: string;
  comparison_content: string;

  // Box 4: Where QicDock fits + optional image
  qicdock_heading: string;
  qicdock_content: string;
  product_image_url: string;
  product_image_alt: string;

  // Box 5: How to set it up / use it + optional video URL
  howto_heading: string;
  howto_content: string;
  video_url: string;

  // Box 6: Frequently asked questions (kept structured as requested)
  faq_items: BlogFaqItem[];

  // Box 7: The short version + CTA + related reading
  short_version: string;
  cta_label: string;
  cta_url: string;
  related_slugs: string[];
}

function createEmptySimpleDraft(): SimpleEditorDraft {
  return {
    slug: '',
    status: 'draft',
    title: '',
    author_name: 'QicDock Team',
    updated_label: formatTodayLabel(),
    main_keyword: '',
    meta_title: '',
    meta_description: '',
    opening_content: '',
    hero_image_url: '',
    hero_image_alt: '',
    checks_heading: 'What to check before you choose',
    checks_content: '',
    comparison_heading: 'Option A vs Option B vs Option C',
    comparison_image_url: '',
    comparison_image_alt: '',
    comparison_content: '',
    qicdock_heading: 'Where QicDock fits',
    qicdock_content: '',
    product_image_url: '',
    product_image_alt: '',
    howto_heading: 'How to set it up',
    howto_content: '',
    video_url: '',
    faq_items: [{ question: '', answer: '' }],
    short_version: '',
    cta_label: 'Find the dock for your car →',
    cta_url: 'https://www.qicdock.store/category/vehicle-specific',
    related_slugs: [],
  };
}

/**
 * Converts a stored BlogPostRecord (whether single-box or legacy structured fields)
 * into clean text boxes without losing any existing content.
 */
function recordToSimpleDraft(post: BlogPostRecord): SimpleEditorDraft {
  const openingParts = [
    post.situation,
    post.short_answer ? (post.short_answer.includes('**') ? post.short_answer : `**${post.short_answer}**`) : '',
    post.guide_scope,
  ]
    .map((s) => (s || '').trim())
    .filter(Boolean);

  const checksContent = post.checks_items
    .map((item) => {
      if (item.label && item.text) return `- **${item.label}:** ${item.text}`;
      return item.text || item.label;
    })
    .filter(Boolean)
    .join('\n');

  const compParts: string[] = [];
  const labels = [post.option_a_label, post.option_b_label, post.option_c_label].filter(Boolean);
  if (labels.length > 0 && post.comparison_rows.length > 0) {
    const header = `| | ${post.option_a_label} | ${post.option_b_label} | ${post.option_c_label} |`;
    const sep = `| --- | --- | --- | --- |`;
    const rows = post.comparison_rows.map(
      (r) => `| ${r.criteria} | ${r.optionA} | ${r.optionB} | ${r.optionC} |`
    );
    compParts.push([header, sep, ...rows].join('\n'));
  }
  if (post.comparison_sources.length > 0) {
    compParts.push(
      'Sources: ' + post.comparison_sources.map((s) => `[${s.label}](${s.url})`).join(', ')
    );
  }
  if (post.our_pick) {
    compParts.push(post.our_pick);
  }

  const qicdockParts: string[] = [];
  if (post.qicdock_intro) {
    if (
      post.qicdock_product_link_url &&
      !post.qicdock_intro.includes(post.qicdock_product_link_url)
    ) {
      qicdockParts.push(
        `${post.qicdock_intro} [${post.qicdock_product_link_label || 'the product page'}](${post.qicdock_product_link_url})`
      );
    } else {
      qicdockParts.push(post.qicdock_intro);
    }
  }
  if (post.qicdock_features.length > 0) {
    qicdockParts.push(
      post.qicdock_features
        .map((fb) => (fb.benefit ? `- **${fb.feature}** → ${fb.benefit}` : `- ${fb.feature}`))
        .join('\n')
    );
  }
  if (post.honest_limit) {
    qicdockParts.push(`**It may not suit you if:** ${post.honest_limit}`);
  }

  const howtoContent =
    post.howto_steps.length === 1
      ? post.howto_steps[0]
      : post.howto_steps.map((s, i) => `${i + 1}. ${s}`).join('\n');

  const computedCompHeading =
    post.comparison_heading.trim() ||
    (labels.length > 0 ? labels.join(' vs ') : 'Option A vs Option B vs Option C');

  return {
    slug: post.slug,
    status: post.status,
    title: post.title,
    author_name: post.author_name || 'QicDock Team',
    updated_label: post.updated_label || formatTodayLabel(),
    main_keyword: post.main_keyword || '',
    meta_title: post.meta_title || '',
    meta_description: post.meta_description || '',
    opening_content: openingParts.join('\n\n'),
    hero_image_url: post.hero_image_url || '',
    hero_image_alt: post.hero_image_alt || '',
    checks_heading: post.checks_heading || 'What to check before you choose',
    checks_content: checksContent,
    comparison_heading: computedCompHeading,
    comparison_image_url: post.comparison_image_url || '',
    comparison_image_alt: post.comparison_image_alt || '',
    comparison_content: compParts.join('\n\n'),
    qicdock_heading: post.qicdock_heading || 'Where QicDock fits',
    qicdock_content: qicdockParts.join('\n\n'),
    product_image_url: post.product_image_url || '',
    product_image_alt: post.product_image_alt || '',
    howto_heading: post.howto_heading || 'How to set it up',
    howto_content: howtoContent,
    video_url: post.video_url || '',
    faq_items: post.faq_items.length > 0 ? post.faq_items : [{ question: '', answer: '' }],
    short_version: post.short_version || '',
    cta_label: post.cta_label || 'Find the dock for your car →',
    cta_url: post.cta_url || 'https://www.qicdock.store/category/vehicle-specific',
    related_slugs: post.related_slugs || [],
  };
}

/**
 * Maps simplified single-box draft directly to the existing Supabase blog_posts columns
 * (zero database migration changes required).
 */
function simpleDraftToPayload(draft: SimpleEditorDraft, status: 'draft' | 'published', slug: string) {
  return {
    slug,
    status,
    title: draft.title.trim(),
    author_name: draft.author_name.trim() || 'QicDock Team',
    updated_label: draft.updated_label.trim() || formatTodayLabel(),
    main_keyword: draft.main_keyword.trim(),
    meta_title: draft.meta_title.trim(),
    meta_description: draft.meta_description.trim(),

    // Store single Opening box in situation; clear legacy duplicates
    situation: draft.opening_content.trim(),
    short_answer: '',
    guide_scope: '',
    hero_image_url: draft.hero_image_url.trim(),
    hero_image_alt: draft.hero_image_alt.trim(),

    // Store single Checks box in checks_items[0].text
    checks_heading: draft.checks_heading.trim() || 'What to check before you choose',
    checks_items: draft.checks_content.trim()
      ? [{ label: '', text: draft.checks_content.trim() }]
      : [],

    // Store single Comparison box (table + notes + pick) in our_pick; clear legacy table columns
    comparison_heading: draft.comparison_heading.trim(),
    comparison_image_url: draft.comparison_image_url.trim(),
    comparison_image_alt: draft.comparison_image_alt.trim(),
    option_a_label: '',
    option_b_label: '',
    option_c_label: '',
    comparison_rows: [],
    comparison_sources: [],
    our_pick: draft.comparison_content.trim(),

    // Store single Where QicDock fits box in qicdock_intro
    qicdock_heading: draft.qicdock_heading.trim() || 'Where QicDock fits',
    qicdock_intro: draft.qicdock_content.trim(),
    qicdock_product_link_label: '',
    qicdock_product_link_url: '',
    qicdock_features: [],
    honest_limit: '',
    product_image_url: draft.product_image_url.trim(),
    product_image_alt: draft.product_image_alt.trim(),

    // Store single How-to box in howto_steps[0]
    howto_heading: draft.howto_heading.trim() || 'How to set it up',
    howto_steps: draft.howto_content.trim() ? [draft.howto_content.trim()] : [],
    video_url: draft.video_url.trim(),

    // Keep FAQ structured exactly as requested
    faq_items: draft.faq_items.filter((f) => f.question.trim() && f.answer.trim()),

    short_version: draft.short_version.trim(),
    cta_label: draft.cta_label.trim() || 'Find the dock for your car →',
    cta_url: draft.cta_url.trim(),
    related_slugs: draft.related_slugs,
  };
}

function ImageSlot({
  isOpen,
  onToggleOpen,
  imageUrl,
  altText,
  onUrlChange,
  onAltChange,
  onClear,
  addLabel = 'Add image',
}: {
  isOpen: boolean;
  onToggleOpen: () => void;
  imageUrl: string;
  altText: string;
  onUrlChange: (val: string) => void;
  onAltChange: (val: string) => void;
  onClear: () => void;
  addLabel?: string;
}) {
  if (!isOpen && !imageUrl) {
    return (
      <button
        type="button"
        onClick={onToggleOpen}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-dashed border-[#0A1E3F]/40 bg-white hover:bg-[#F4F0E6] text-[#0A1E3F] text-xs font-bold cursor-pointer transition"
      >
        <ImagePlus className="w-3.5 h-3.5" />
        {addLabel}
      </button>
    );
  }

  return (
    <div className="bg-white border border-[#D6CDB8] rounded-xl p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#0A1E3F] inline-flex items-center gap-1.5">
          <ImagePlus className="w-3.5 h-3.5" />
          Image Slot
        </span>
        <button
          type="button"
          onClick={onClear}
          className="text-[11px] font-semibold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" /> Remove
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <input
          type="text"
          value={imageUrl}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder="Paste image URL (https://... or /og-image.jpg)"
          className="w-full bg-[#FAF7F0] border border-[#D6CDB8] rounded-lg px-3 py-2 text-xs text-[#0A1E3F] placeholder:text-gray-400 focus:outline-none focus:border-[#0A1E3F]"
        />
        <input
          type="text"
          value={altText}
          onChange={(e) => onAltChange(e.target.value)}
          placeholder="Alt text: describe what the photo shows"
          className="w-full bg-[#FAF7F0] border border-[#D6CDB8] rounded-lg px-3 py-2 text-xs text-[#0A1E3F] placeholder:text-gray-400 focus:outline-none focus:border-[#0A1E3F]"
        />
      </div>
      {imageUrl.trim() && (
        <img
          src={imageUrl.trim()}
          alt={altText || 'Preview'}
          className="max-h-36 rounded-lg border border-[#E2DAC8] object-cover bg-[#F4F0E6]"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = 'none';
          }}
        />
      )}
    </div>
  );
}

const inputClass =
  'w-full bg-white border border-[#D6CDB8] rounded-xl px-3.5 py-2.5 text-sm text-[#0A1E3F] placeholder:text-gray-400 focus:outline-none focus:border-[#0A1E3F] transition';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-[#0A1E3F] mb-1.5';
const cardClass = 'bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 space-y-3.5';

export default function AdminBlogTab({ getBearerHeaders }: AdminBlogTabProps) {
  const [posts, setPosts] = useState<BlogPostRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const [mode, setMode] = useState<'list' | 'editor'>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugLocked, setSlugLocked] = useState(false);
  const [draft, setDraft] = useState<SimpleEditorDraft>(createEmptySimpleDraft);
  const [showHeroImgSlot, setShowHeroImgSlot] = useState(false);
  const [showCompImgSlot, setShowCompImgSlot] = useState(false);
  const [showProductImgSlot, setShowProductImgSlot] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const headers = await getBearerHeaders();
      const res = await fetch('/api/admin/blogs', { headers, cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Failed to load blog posts.');
        return;
      }
      setPosts(Array.isArray(data.posts) ? data.posts : []);
      setMigrationRequired(Boolean(data.migrationRequired));
    } catch {
      setError('Network error while loading blog posts.');
    } finally {
      setLoading(false);
    }
  }, [getBearerHeaders]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  const checklist = useMemo(
    () =>
      evaluateBlogChecklist({
        title: draft.title,
        slug: draft.slug,
        main_keyword: draft.main_keyword,
        meta_title: draft.meta_title,
        meta_description: draft.meta_description,
        situation: draft.opening_content,
        checks_heading: draft.checks_heading,
        qicdock_heading: draft.qicdock_heading,
        howto_heading: draft.howto_heading,
        qicdock_intro: draft.qicdock_content,
        cta_url: draft.cta_url,
        hero_image_url: draft.hero_image_url,
        hero_image_alt: draft.hero_image_alt,
        comparison_image_url: draft.comparison_image_url,
        comparison_image_alt: draft.comparison_image_alt,
        product_image_url: draft.product_image_url,
        product_image_alt: draft.product_image_alt,
      }),
    [draft]
  );

  const readerChecks = checklist.filter((c) => c.group === 'reader');
  const seoChecks = checklist.filter((c) => c.group === 'seo');
  const passedCount = checklist.filter((c) => c.passed).length;

  const updateField = <K extends keyof SimpleEditorDraft>(
    key: K,
    value: SimpleEditorDraft[K]
  ) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'title' && !slugLocked) {
        next.slug = slugifyBlogTitle(String(value));
      }
      return next;
    });
  };

  const handleOpenNew = () => {
    setEditingId(null);
    setSlugLocked(false);
    setDraft(createEmptySimpleDraft());
    setShowHeroImgSlot(false);
    setShowCompImgSlot(false);
    setShowProductImgSlot(false);
    setError(null);
    setNotice(null);
    setMode('editor');
  };

  const handleOpenEdit = (post: BlogPostRecord) => {
    const mapped = recordToSimpleDraft(post);
    setEditingId(post.id);
    setSlugLocked(true);
    setDraft(mapped);
    setShowHeroImgSlot(Boolean(mapped.hero_image_url));
    setShowCompImgSlot(Boolean(mapped.comparison_image_url));
    setShowProductImgSlot(Boolean(mapped.product_image_url));
    setError(null);
    setNotice(null);
    setMode('editor');
  };

  const handleSave = async (targetStatus?: 'draft' | 'published') => {
    const statusToSave = targetStatus || draft.status;
    if (!draft.title.trim()) {
      setError('Please add a Title (H1) before saving.');
      return;
    }
    const finalSlug = slugifyBlogTitle(draft.slug || draft.title);
    if (!finalSlug) {
      setError('Please enter a valid URL slug.');
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const payload = simpleDraftToPayload(draft, statusToSave, finalSlug);
      const url = editingId ? `/api/admin/blogs/${encodeURIComponent(editingId)}` : '/api/admin/blogs';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Failed to save blog post.');
        return;
      }
      setDraft((prev) => ({ ...prev, slug: finalSlug, status: statusToSave }));
      if (!editingId && data?.post?.id) {
        setEditingId(data.post.id);
        setSlugLocked(true);
      }
      setNotice(
        statusToSave === 'published'
          ? `Published live at /blog/${finalSlug}`
          : 'Draft saved successfully.'
      );
      await loadPosts();
    } catch {
      setError('Network error while saving blog post.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (post: BlogPostRecord) => {
    const nextStatus = post.status === 'published' ? 'draft' : 'published';
    try {
      const headers = await getBearerHeaders({ 'Content-Type': 'application/json' });
      const res = await fetch(`/api/admin/blogs/${encodeURIComponent(post.id)}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || 'Failed to update status.');
        return;
      }
      setNotice(
        nextStatus === 'published'
          ? `"${post.title}" is now live on /blog.`
          : `"${post.title}" moved back to Draft.`
      );
      await loadPosts();
    } catch {
      setError('Network error updating post status.');
    }
  };

  const handleDelete = async (post: BlogPostRecord) => {
    if (deletingId !== post.id) {
      setDeletingId(post.id);
      return;
    }
    try {
      const headers = await getBearerHeaders();
      const res = await fetch(`/api/admin/blogs/${encodeURIComponent(post.id)}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.error || 'Failed to delete blog post.');
        return;
      }
      setDeletingId(null);
      setNotice(`Deleted "${post.title}".`);
      await loadPosts();
    } catch {
      setError('Network error deleting post.');
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(BLOG_POSTS_SQL);
    } catch {
      // Ignore clipboard failure
    }
    setCopiedSql(true);
    window.setTimeout(() => setCopiedSql(false), 2000);
  };

  const otherPosts = posts.filter((p) => p.id !== editingId);

  if (mode === 'editor') {
    return (
      <div className="space-y-5 animate-in fade-in duration-300">
        {/* Top Editor Action Bar */}
        <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sticky top-4 z-20 shadow-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="px-3 py-2 rounded-xl border border-[#D6CDB8] bg-white hover:bg-[#F4F0E6] text-[#0A1E3F] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Posts
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                  draft.status === 'published'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {draft.status === 'published' ? 'Published' : 'Draft'}
              </span>
              <span className="text-[11px] font-medium text-gray-500 truncate">
                /blog/{draft.slug || 'your-slug'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {editingId && draft.status === 'published' && draft.slug && (
              <a
                href={`/blog/${draft.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl border border-[#D6CDB8] bg-white hover:bg-[#F4F0E6] text-[#0A1E3F] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View Live
              </a>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('draft')}
              className="px-4 py-2 rounded-xl border border-[#0A1E3F] bg-white hover:bg-[#0A1E3F]/5 text-[#0A1E3F] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave('published')}
              className="px-4 py-2 rounded-xl bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {saving ? 'Publishing...' : 'Publish to /blog'}
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6 items-start">
          {/* Left: Simple Paste-Friendly Boxes */}
          <div className="space-y-5">
            {/* Title & SEO */}
            <section className={cardClass}>
              <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F] border-b border-[#E2DAC8] pb-2">
                Title &amp; SEO Settings
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Title (H1) *</label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    placeholder="e.g. How to choose a wireless car charger in India"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>URL Slug *</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={draft.slug}
                      onChange={(e) => {
                        setSlugLocked(true);
                        updateField('slug', e.target.value);
                      }}
                      placeholder="wireless-car-charger-guide"
                      className={`${inputClass} font-mono text-xs`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSlugLocked(false);
                        setDraft((prev) => ({ ...prev, slug: slugifyBlogTitle(prev.title) }));
                      }}
                      className="px-3 rounded-xl border border-[#D6CDB8] bg-white hover:bg-[#F4F0E6] text-[10px] font-bold uppercase text-[#0A1E3F] cursor-pointer shrink-0"
                    >
                      Auto
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Main Keyword</label>
                  <input
                    type="text"
                    value={draft.main_keyword}
                    onChange={(e) => updateField('main_keyword', e.target.value)}
                    placeholder="e.g. wireless car charger"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>By (Author)</label>
                  <input
                    type="text"
                    value={draft.author_name}
                    onChange={(e) => updateField('author_name', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Updated Date</label>
                  <input
                    type="text"
                    value={draft.updated_label}
                    onChange={(e) => updateField('updated_label', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#0A1E3F]">
                      Meta Title (≤ 60 chars)
                    </label>
                    <span
                      className={`text-[11px] font-mono font-bold ${
                        draft.meta_title.length > 60 ? 'text-red-600' : 'text-gray-500'
                      }`}
                    >
                      {draft.meta_title.length}/60
                    </span>
                  </div>
                  <input
                    type="text"
                    value={draft.meta_title}
                    onChange={(e) => updateField('meta_title', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-[#0A1E3F]">
                      Meta Description (≤ 155 chars)
                    </label>
                    <span
                      className={`text-[11px] font-mono font-bold ${
                        draft.meta_description.length > 155 ? 'text-red-600' : 'text-gray-500'
                      }`}
                    >
                      {draft.meta_description.length}/155
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    value={draft.meta_description}
                    onChange={(e) => updateField('meta_description', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Box 1: Opening before H2 + optional image */}
            <section className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DAC8] pb-2">
                <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F]">
                  Opening (Before First H2)
                </h3>
                <ImageSlot
                  isOpen={showHeroImgSlot}
                  onToggleOpen={() => setShowHeroImgSlot(true)}
                  imageUrl={draft.hero_image_url}
                  altText={draft.hero_image_alt}
                  onUrlChange={(val) => updateField('hero_image_url', val)}
                  onAltChange={(val) => updateField('hero_image_alt', val)}
                  onClear={() => {
                    updateField('hero_image_url', '');
                    updateField('hero_image_alt', '');
                    setShowHeroImgSlot(false);
                  }}
                  addLabel="Add image"
                />
              </div>
              <textarea
                rows={6}
                value={draft.opening_content}
                onChange={(e) => updateField('opening_content', e.target.value)}
                placeholder={'Paste your situation, **bold short answer**, and one-line guide scope here...'}
                className={`${inputClass} leading-relaxed`}
              />
            </section>

            {/* Box 2: What to check before you choose */}
            <section className={cardClass}>
              <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F] border-b border-[#E2DAC8] pb-2">
                What to Check Before You Choose
              </h3>
              <input
                type="text"
                value={draft.checks_heading}
                onChange={(e) => updateField('checks_heading', e.target.value)}
                placeholder="Section heading (H2)"
                className={`${inputClass} font-bold`}
              />
              <textarea
                rows={6}
                value={draft.checks_content}
                onChange={(e) => updateField('checks_content', e.target.value)}
                placeholder={'Paste your bullet points manually:\n- **Car fit:** ...\n- **Phone:** ...'}
                className={`${inputClass} leading-relaxed`}
              />
            </section>

            {/* Box 3: Option A vs Option B vs Option C (Image + Single Paste Box) */}
            <section className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DAC8] pb-2">
                <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F]">
                  Comparison (Option A vs Option B vs Option C)
                </h3>
                <ImageSlot
                  isOpen={showCompImgSlot}
                  onToggleOpen={() => setShowCompImgSlot(true)}
                  imageUrl={draft.comparison_image_url}
                  altText={draft.comparison_image_alt}
                  onUrlChange={(val) => updateField('comparison_image_url', val)}
                  onAltChange={(val) => updateField('comparison_image_alt', val)}
                  onClear={() => {
                    updateField('comparison_image_url', '');
                    updateField('comparison_image_alt', '');
                    setShowCompImgSlot(false);
                  }}
                  addLabel="Add image"
                />
              </div>
              <input
                type="text"
                value={draft.comparison_heading}
                onChange={(e) => updateField('comparison_heading', e.target.value)}
                placeholder="Option A vs Option B vs Option C"
                className={`${inputClass} font-bold`}
              />
              <textarea
                rows={8}
                value={draft.comparison_content}
                onChange={(e) => updateField('comparison_content', e.target.value)}
                placeholder={
                  'Paste your table (Markdown or copied straight from Google Docs/Excel) and your **Our pick:** note below it:\n\n| | Option A | Option B | Option C |\n| --- | --- | --- | --- |\n| Best for | ... | ... | ... |'
                }
                className={`${inputClass} font-mono text-xs leading-relaxed`}
              />
            </section>

            {/* Box 4: Where QicDock fits */}
            <section className={cardClass}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DAC8] pb-2">
                <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F]">
                  Where QicDock Fits
                </h3>
                <ImageSlot
                  isOpen={showProductImgSlot}
                  onToggleOpen={() => setShowProductImgSlot(true)}
                  imageUrl={draft.product_image_url}
                  altText={draft.product_image_alt}
                  onUrlChange={(val) => updateField('product_image_url', val)}
                  onAltChange={(val) => updateField('product_image_alt', val)}
                  onClear={() => {
                    updateField('product_image_url', '');
                    updateField('product_image_alt', '');
                    setShowProductImgSlot(false);
                  }}
                  addLabel="Add image"
                />
              </div>
              <input
                type="text"
                value={draft.qicdock_heading}
                onChange={(e) => updateField('qicdock_heading', e.target.value)}
                placeholder="Where QicDock fits"
                className={`${inputClass} font-bold`}
              />
              <textarea
                rows={7}
                value={draft.qicdock_content}
                onChange={(e) => updateField('qicdock_content', e.target.value)}
                placeholder={
                  'Paste your text, [product link](https://www.qicdock.store/...), bullets, and **It may not suit you if:** line here...'
                }
                className={`${inputClass} leading-relaxed`}
              />
            </section>

            {/* Box 5: How to set it up */}
            <section className={cardClass}>
              <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F] border-b border-[#E2DAC8] pb-2">
                How to Set It Up / Use It
              </h3>
              <input
                type="text"
                value={draft.howto_heading}
                onChange={(e) => updateField('howto_heading', e.target.value)}
                placeholder="How to set it up"
                className={`${inputClass} font-bold`}
              />
              <textarea
                rows={6}
                value={draft.howto_content}
                onChange={(e) => updateField('howto_content', e.target.value)}
                placeholder={'Paste your steps:\n1. First step\n2. Second step\n3. Third step'}
                className={`${inputClass} leading-relaxed`}
              />
              <div>
                <label className={labelClass}>Installation Video URL (optional)</label>
                <input
                  type="text"
                  value={draft.video_url}
                  onChange={(e) => updateField('video_url', e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                  className={inputClass}
                />
              </div>
            </section>

            {/* Box 6: Frequently Asked Questions (kept structured) */}
            <section className={cardClass}>
              <div className="flex items-center justify-between border-b border-[#E2DAC8] pb-2">
                <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F]">
                  Frequently Asked Questions
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    updateField('faq_items', [...draft.faq_items, { question: '', answer: '' }])
                  }
                  className="text-xs font-bold text-[#0A1E3F] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add FAQ
                </button>
              </div>
              <div className="space-y-3">
                {draft.faq_items.map((faq, idx) => (
                  <div key={idx} className="bg-white border border-[#E2DAC8] rounded-xl p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={faq.question}
                        onChange={(e) => {
                          const next = [...draft.faq_items];
                          next[idx] = { ...next[idx], question: e.target.value };
                          updateField('faq_items', next);
                        }}
                        placeholder="Customer question?"
                        className={`${inputClass} font-semibold`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateField(
                            'faq_items',
                            draft.faq_items.filter((_, i) => i !== idx)
                          )
                        }
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                        aria-label="Remove FAQ"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => {
                        const next = [...draft.faq_items];
                        next[idx] = { ...next[idx], answer: e.target.value };
                        updateField('faq_items', next);
                      }}
                      placeholder="Answer in 1–3 sentences."
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Box 7: The short version + CTA + Related reading */}
            <section className={cardClass}>
              <h3 className="text-lg font-['Anton'] uppercase text-[#0A1E3F] border-b border-[#E2DAC8] pb-2">
                The Short Version &amp; Call to Action
              </h3>
              <textarea
                rows={3}
                value={draft.short_version}
                onChange={(e) => updateField('short_version', e.target.value)}
                placeholder="1–2 sentences: the answer again, in plain words."
                className={inputClass}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className={labelClass}>CTA Button Text</label>
                  <input
                    type="text"
                    value={draft.cta_label}
                    onChange={(e) => updateField('cta_label', e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>CTA URL</label>
                  <input
                    type="text"
                    value={draft.cta_url}
                    onChange={(e) => updateField('cta_url', e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              {otherPosts.length > 0 && (
                <div>
                  <label className={labelClass}>Related Reading (optional, up to 3)</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {otherPosts.map((p) => {
                      const checked = draft.related_slugs.includes(p.slug);
                      return (
                        <label
                          key={p.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition ${
                            checked
                              ? 'bg-[#0A1E3F]/5 border-[#0A1E3F]'
                              : 'bg-white border-[#E2DAC8] hover:border-[#0A1E3F]/40'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? draft.related_slugs.filter((s) => s !== p.slug)
                                : [...draft.related_slugs, p.slug].slice(0, 3);
                              updateField('related_slugs', next);
                            }}
                            className="mt-0.5 accent-[#0A1E3F]"
                          />
                          <span className="font-medium text-[#0A1E3F] leading-snug">{p.title}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right: Live Reader & SEO Checklist */}
          <aside className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 space-y-5 lg:sticky lg:top-24 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#E2DAC8] pb-3">
              <div>
                <h3 className="text-base font-['Anton'] uppercase text-[#0A1E3F]">
                  Checklist Before Approval
                </h3>
                <p className="text-[11px] text-gray-500">Auto-updates as you paste</p>
              </div>
              <span
                className={`text-xs font-extrabold px-2.5 py-1 rounded-full ${
                  passedCount === checklist.length
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {passedCount}/{checklist.length}
              </span>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-widest text-gray-500">
                Reader
              </p>
              {readerChecks.map((item) => (
                <div key={item.id} className="flex items-start gap-2.5 text-xs">
                  {item.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className={`font-semibold leading-snug ${item.passed ? 'text-[#0A1E3F]' : 'text-gray-700'}`}>
                      {item.label}
                    </p>
                    {!item.passed && item.hint && (
                      <p className="text-[11px] text-gray-500 mt-0.5">{item.hint}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#E2DAC8]">
              <p className="text-[11px] font-bold uppercase tracking-widest text-gray-500">
                SEO
              </p>
              {seoChecks.map((item) => (
                <div key={item.id} className="flex items-start gap-2.5 text-xs">
                  {item.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className={`font-semibold leading-snug ${item.passed ? 'text-[#0A1E3F]' : 'text-gray-700'}`}>
                      {item.label}
                    </p>
                    {item.hint && (
                      <p className="text-[11px] text-gray-500 mt-0.5">{item.hint}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-3xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E2DAC8]">
          <div>
            <h2 className="text-2xl font-bold font-['Anton'] uppercase text-[#0A1E3F]">
              Blog Posts &amp; SEO Guides (/blog)
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Simple paste-ready boxes with optional images and structured FAQs. Published posts appear as clickable cards on <span className="font-mono text-[#0A1E3F]">/blog</span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/blog"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl border border-[#D6CDB8] bg-white hover:bg-[#F4F0E6] text-[#0A1E3F] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open /blog
            </a>
            <button
              type="button"
              onClick={loadPosts}
              className="px-3.5 py-2.5 rounded-xl border border-[#D6CDB8] bg-white hover:bg-[#F4F0E6] text-[#0A1E3F] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleOpenNew}
              className="px-4 py-2.5 rounded-xl bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              New Blog Post
            </button>
          </div>
        </div>

        {migrationRequired && (
          <div className="mt-5 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900">
                <p className="font-bold">Run the Blog SQL once in Supabase to persist posts permanently.</p>
                <p className="text-amber-800/90 mt-0.5">
                  Until <code className="font-mono">public.blog_posts</code> is created in Supabase, posts use local fallback storage.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopySql}
              className="px-3.5 py-2 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedSql ? 'Copied SQL!' : 'Copy Blog SQL'}
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-xs font-medium">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-xs font-medium">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-gray-500">Loading blog posts...</div>
        ) : posts.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <FileText className="w-10 h-10 text-gray-300 mx-auto" />
            <p className="text-sm text-gray-600 font-medium">No blog posts yet.</p>
            <button
              type="button"
              onClick={handleOpenNew}
              className="px-5 py-2.5 rounded-xl bg-[#0A1E3F] text-[#F4F0E6] text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Create your first guide
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3">
            {posts.map((post) => (
              <div
                key={post.id}
                className="bg-white border border-[#E2DAC8] rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        post.status === 'published'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {post.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    <span className="text-[11px] font-mono text-gray-500 truncate">
                      /blog/{post.slug}
                    </span>
                    {post.updated_label && (
                      <span className="text-[11px] text-gray-400">• Updated {post.updated_label}</span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#0A1E3F] leading-snug">
                    {post.title}
                  </h3>
                  {(post.meta_description || post.short_answer || post.situation) && (
                    <p className="text-xs text-gray-500 line-clamp-1">
                      {post.meta_description || post.short_answer || post.situation}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {post.status === 'published' && (
                    <a
                      href={`/blog/${post.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 rounded-xl border border-[#D6CDB8] hover:bg-[#F4F0E6] text-[#0A1E3F] text-xs font-bold flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(post)}
                    className="px-3 py-2 rounded-xl border border-[#D6CDB8] hover:bg-[#F4F0E6] text-[#0A1E3F] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {post.status === 'published' ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Unpublish
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" /> Publish
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(post)}
                    className="px-3 py-2 rounded-xl bg-[#0A1E3F] hover:bg-[#152B52] text-[#F4F0E6] text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(post)}
                    onBlur={() => {
                      if (deletingId === post.id) setDeletingId(null);
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                      deletingId === post.id
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deletingId === post.id ? 'Confirm?' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
