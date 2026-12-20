import fs from 'fs';
import path from 'path';
import { getSupabaseServiceClient } from '../coupons/service';
import {
  BlogCheckItem,
  BlogComparisonRow,
  BlogFaqItem,
  BlogFeatureBenefit,
  BlogPostRecord,
  BlogPostStatus,
  BlogPostSummary,
  BlogSourceLink,
  formatTodayLabel,
  sanitizeHref,
  sanitizeImageSrc,
  slugifyBlogTitle,
} from './types';

const BLOGS_FALLBACK_FILE = path.join(process.cwd(), 'blog_posts_state.json');

const SEED_FALLBACK_POSTS: BlogPostRecord[] = [
  {
    id: 'seed-wireless-car-charger-guide',
    slug: 'how-to-choose-a-wireless-car-charger-india',
    status: 'published',
    title: 'How to choose a wireless car charger that stays cool and steady on Indian roads',
    author_name: 'QicDock Team',
    updated_label: '19 Dec 2026',
    main_keyword: 'wireless car charger',
    meta_title: 'How to Choose a Wireless Car Charger in India | QicDock',
    meta_description:
      'Compare air vent, suction cup, and custom console wireless car chargers. Check fit, phone cases, heat, and power before you buy in India.',
    situation:
      'If your phone slips off the AC vent mount on the first speed breaker or turns hot during afternoon traffic with Google Maps running, you already know how frustrating a generic charger can be.',
    short_answer:
      'The best wireless car charger for Indian roads sits firmly in your car without blocking airflow, matches your phone and case with strong magnetic alignment, and draws steady power from the right car adapter.',
    guide_scope:
      'This guide covers what to check before buying, how the three common mount styles compare, and how to set up a clean daily charging dock.',
    hero_image_url: '/og-image.jpg',
    hero_image_alt: 'QicDock modular 25W wireless car charger dock mounted cleanly inside a car cabin',
    checks_heading: 'What to check before you choose',
    checks_items: [
      {
        label: 'Car fit',
        text: 'Check your exact car model, year, and whether a mount blocks your AC vent, infotainment screen, or hazard button.',
      },
      {
        label: 'Phone',
        text: 'Confirm your phone supports wireless charging (MagSafe / Qi) or whether you need a magnetic ring for alignment.',
      },
      {
        label: 'Phone case',
        text: 'Thick rubber or wallet cases weaken magnetic grip and charging efficiency. Use a slim magnetic-friendly case.',
      },
      {
        label: 'Heat',
        text: 'Direct dashboard sunlight plus navigation heats phones fast. Keeping airflow clear and aligned coils reduces wasted heat.',
      },
      {
        label: 'Power',
        text: 'Weak built-in USB-A ports slow charging down. Use a proper PD / fast car charger adapter for stable output.',
      },
    ],
    comparison_image_url: '',
    comparison_image_alt: '',
    comparison_heading: 'Air vent mount vs Suction mount vs Custom console dock',
    option_a_label: 'Air vent mount',
    option_b_label: 'Dashboard suction mount',
    option_c_label: 'Custom console dock',
    comparison_rows: [
      {
        criteria: 'Best for',
        optionA: 'Quick budget setups or rental cars',
        optionB: 'Older cars without flat console trims',
        optionC: 'Daily commuters who want a factory-clean fit',
      },
      {
        criteria: 'Good points',
        optionA: 'Inexpensive and easy to clip on',
        optionB: 'Flexible angle adjustment on glass or dash',
        optionC: 'Rock-solid hold, zero vent blocking, tidy cable routing',
      },
      {
        criteria: 'Limits',
        optionA: 'Blocks AC airflow and shakes on rough patches',
        optionB: 'Adhesive/suction loosens in hot Indian summers',
        optionC: 'Made for specific car models—not universal for every dash',
      },
    ],
    comparison_sources: [],
    our_pick:
      'If you drive the same car every day and hate rattling mounts or loose cables, a vehicle-specific console dock beats clip-on vents and suction cups over the long run. For rented or shared cars, a simple vent or universal mount is more practical.',
    qicdock_heading: 'Where QicDock fits',
    qicdock_intro:
      'QicDock builds modular 25W magnetic wireless charging docks engineered for Indian cars, homes, and offices. You can move the same charging puck across your car console dock, desk stand, and wall stand—browse the range on the vehicle-specific combo page.',
    qicdock_product_link_label: 'vehicle-specific wireless charging combos',
    qicdock_product_link_url: 'https://www.qicdock.store/category/vehicle-specific',
    qicdock_features: [
      {
        feature: 'Vehicle-specific fit',
        benefit: 'Sits cleanly in supported cars without wobbling over speed breakers or blocking AC vents.',
      },
      {
        feature: 'Modular 25W magnetic puck',
        benefit: 'Detach the same charger from your car and snap it onto desk or wall stands.',
      },
      {
        feature: '6-month warranty & Mumbai support',
        benefit: 'Direct help from the team in India if you need fit guidance or replacements.',
      },
    ],
    honest_limit:
      'Our custom console docks are built for supported models (like Fronx, Baleno, Swift, Dzire, Ertiga, Mahindra XUV 3XO, Taisor, and Glanza), so if your car is not listed yet you would need to check our Universal dock instead.',
    product_image_url: '/og-image.jpg',
    product_image_alt: 'QicDock wireless charging combo showing modular car dock and charging pad',
    howto_heading: 'How to set it up',
    howto_steps: [
      'Match your exact car model and year before placing the base dock into its console position.',
      'Route the charging cable neatly along the console edge and plug it into a fast car adapter.',
      'Snap the 25W magnetic puck onto the dock and test your phone alignment with its everyday case on.',
    ],
    video_url: '',
    faq_items: [
      {
        question: 'Will a wireless car charger work with a thick phone cover?',
        answer:
          'Very thick cases or metal plates reduce charging speed and magnet hold. A slim MagSafe-compatible case gives the safest grip and cooler charging.',
      },
      {
        question: 'Does a console dock block my AC airflow?',
        answer:
          'No. A custom console dock keeps the centre vents free so cool air continues reaching you during summer drives.',
      },
      {
        question: 'Can I use the same charger inside my home or office?',
        answer:
          'Yes. With QicDock modular combos (like 3-in-1, 5-in-1, or 2-in-1), the same charging pad swaps cleanly onto table and wall stands.',
      },
    ],
    short_version:
      'Choose a mount that stays rock-steady in Indian heat and traffic without blocking your AC vents, pair it with a slim magnetic case, and check exact car compatibility before ordering.',
    cta_label: 'Find the dock for your car →',
    cta_url: 'https://www.qicdock.store/category/vehicle-specific',
    related_slugs: [],
    published_at: '2026-12-19T00:00:00.000Z',
    created_at: '2026-12-19T00:00:00.000Z',
    updated_at: '2026-12-19T00:00:00.000Z',
  },
];

let fallbackPostsCache: BlogPostRecord[] | null = null;

function readFallbackPosts(): BlogPostRecord[] {
  if (fallbackPostsCache) return fallbackPostsCache;
  try {
    if (fs.existsSync(BLOGS_FALLBACK_FILE)) {
      const raw = fs.readFileSync(BLOGS_FALLBACK_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        fallbackPostsCache = parsed;
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt fallback file
  }
  fallbackPostsCache = SEED_FALLBACK_POSTS.map((p) => ({ ...p }));
  return fallbackPostsCache;
}

function writeFallbackPosts(posts: BlogPostRecord[]): void {
  fallbackPostsCache = posts;
  try {
    fs.writeFileSync(BLOGS_FALLBACK_FILE, JSON.stringify(posts, null, 2), 'utf-8');
  } catch {
    // Non-fatal in read-only runtimes
  }
}

function isMissingBlogTableError(error: any): boolean {
  if (!error) return false;
  const code = String(error.code || '').toUpperCase();
  const message = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (message.includes('blog_posts') &&
      (message.includes('does not exist') || message.includes('could not find')))
  );
}

function toSummary(post: BlogPostRecord): BlogPostSummary {
  return {
    id: post.id,
    slug: post.slug,
    status: post.status,
    title: post.title,
    author_name: post.author_name,
    updated_label: post.updated_label,
    meta_title: post.meta_title,
    meta_description: post.meta_description,
    short_answer: post.short_answer,
    hero_image_url: post.hero_image_url,
    hero_image_alt: post.hero_image_alt,
    published_at: post.published_at,
    updated_at: post.updated_at,
  };
}

function normalizeCheckItems(raw: unknown): BlogCheckItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: any) => ({
      label: typeof item?.label === 'string' ? item.label.trim().slice(0, 120) : '',
      text: typeof item?.text === 'string' ? item.text.trim().slice(0, 8000) : '',
    }))
    .filter((item) => item.label || item.text)
    .slice(0, 12);
}

function normalizeComparisonRows(raw: unknown): BlogComparisonRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row: any) => ({
      criteria: typeof row?.criteria === 'string' ? row.criteria.trim().slice(0, 100) : '',
      optionA: typeof row?.optionA === 'string' ? row.optionA.trim().slice(0, 400) : '',
      optionB: typeof row?.optionB === 'string' ? row.optionB.trim().slice(0, 400) : '',
      optionC: typeof row?.optionC === 'string' ? row.optionC.trim().slice(0, 400) : '',
    }))
    .filter((row) => row.criteria || row.optionA || row.optionB || row.optionC)
    .slice(0, 15);
}

function normalizeSourceLinks(raw: unknown): BlogSourceLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: any) => ({
      label: typeof item?.label === 'string' ? item.label.trim().slice(0, 120) : '',
      url: sanitizeHref(typeof item?.url === 'string' ? item.url : ''),
    }))
    .filter((item) => item.label && item.url)
    .slice(0, 10);
}

function normalizeFeatures(raw: unknown): BlogFeatureBenefit[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: any) => ({
      feature: typeof item?.feature === 'string' ? item.feature.trim().slice(0, 120) : '',
      benefit: typeof item?.benefit === 'string' ? item.benefit.trim().slice(0, 350) : '',
    }))
    .filter((item) => item.feature || item.benefit)
    .slice(0, 12);
}

function normalizeSteps(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((step: any) => (typeof step === 'string' ? step.trim().slice(0, 8000) : ''))
    .filter(Boolean)
    .slice(0, 15);
}

function normalizeFaqs(raw: unknown): BlogFaqItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item: any) => ({
      question: typeof item?.question === 'string' ? item.question.trim().slice(0, 240) : '',
      answer: typeof item?.answer === 'string' ? item.answer.trim().slice(0, 1000) : '',
    }))
    .filter((item) => item.question && item.answer)
    .slice(0, 15);
}

function normalizeRelatedSlugs(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of raw) {
    if (typeof s !== 'string') continue;
    const cleaned = slugifyBlogTitle(s);
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out.slice(0, 5);
}

function sanitizeBlogInput(
  payload: any,
  existing?: BlogPostRecord
): { ok: boolean; data?: Omit<BlogPostRecord, 'id' | 'created_at' | 'updated_at'>; error?: string } {
  const title =
    payload?.title !== undefined ? String(payload.title || '').trim() : existing?.title || '';
  if (!title) {
    return { ok: false, error: 'Title (H1) is required.' };
  }
  if (title.length > 220) {
    return { ok: false, error: 'Title must be 220 characters or fewer.' };
  }

  const rawSlug =
    payload?.slug !== undefined ? String(payload.slug || '').trim() : existing?.slug || '';
  const slug = slugifyBlogTitle(rawSlug || title);
  if (!slug) {
    return { ok: false, error: 'A valid URL slug is required.' };
  }

  const rawStatus =
    payload?.status !== undefined ? String(payload.status).trim().toLowerCase() : existing?.status || 'draft';
  const status: BlogPostStatus = rawStatus === 'published' ? 'published' : 'draft';

  const strField = (key: keyof BlogPostRecord, maxLen: number, fallback = '') => {
    const val = payload?.[key] !== undefined ? String(payload[key] ?? '').trim() : (existing?.[key] as string | undefined) ?? fallback;
    return val.slice(0, maxLen);
  };

  const publishedAt =
    status === 'published'
      ? existing?.published_at || new Date().toISOString()
      : existing?.published_at || null;

  return {
    ok: true,
    data: {
      slug,
      status,
      title,
      author_name: strField('author_name', 100, 'QicDock Team') || 'QicDock Team',
      updated_label: strField('updated_label', 60, formatTodayLabel()) || formatTodayLabel(),
      main_keyword: strField('main_keyword', 100, ''),
      meta_title: strField('meta_title', 160, ''),
      meta_description: strField('meta_description', 320, ''),
      situation: strField('situation', 6000, ''),
      short_answer: strField('short_answer', 3000, ''),
      guide_scope: strField('guide_scope', 1000, ''),
      hero_image_url: sanitizeImageSrc(strField('hero_image_url', 500, '')),
      hero_image_alt: strField('hero_image_alt', 260, ''),
      checks_heading: strField('checks_heading', 160, 'What to check before you choose') || 'What to check before you choose',
      checks_items:
        payload?.checks_items !== undefined
          ? normalizeCheckItems(payload.checks_items)
          : existing?.checks_items || [],
      comparison_image_url: sanitizeImageSrc(strField('comparison_image_url', 500, '')),
      comparison_image_alt: strField('comparison_image_alt', 260, ''),
      comparison_heading: strField('comparison_heading', 180, ''),
      option_a_label: strField('option_a_label', 80, ''),
      option_b_label: strField('option_b_label', 80, ''),
      option_c_label: strField('option_c_label', 80, ''),
      comparison_rows:
        payload?.comparison_rows !== undefined
          ? normalizeComparisonRows(payload.comparison_rows)
          : existing?.comparison_rows || [],
      comparison_sources:
        payload?.comparison_sources !== undefined
          ? normalizeSourceLinks(payload.comparison_sources)
          : existing?.comparison_sources || [],
      our_pick: strField('our_pick', 10000, ''),
      qicdock_heading: strField('qicdock_heading', 160, 'Where QicDock fits') || 'Where QicDock fits',
      qicdock_intro: strField('qicdock_intro', 8000, ''),
      qicdock_product_link_label: strField('qicdock_product_link_label', 120, 'the product page'),
      qicdock_product_link_url: sanitizeHref(strField('qicdock_product_link_url', 500, '')),
      qicdock_features:
        payload?.qicdock_features !== undefined
          ? normalizeFeatures(payload.qicdock_features)
          : existing?.qicdock_features || [],
      honest_limit: strField('honest_limit', 1200, ''),
      product_image_url: sanitizeImageSrc(strField('product_image_url', 500, '')),
      product_image_alt: strField('product_image_alt', 260, ''),
      howto_heading: strField('howto_heading', 160, 'How to set it up') || 'How to set it up',
      howto_steps:
        payload?.howto_steps !== undefined
          ? normalizeSteps(payload.howto_steps)
          : existing?.howto_steps || [],
      video_url: sanitizeHref(strField('video_url', 500, '')),
      faq_items:
        payload?.faq_items !== undefined
          ? normalizeFaqs(payload.faq_items)
          : existing?.faq_items || [],
      short_version: strField('short_version', 3000, ''),
      cta_label: strField('cta_label', 120, 'Find the dock for your car →'),
      cta_url: sanitizeHref(strField('cta_url', 500, '')),
      related_slugs:
        payload?.related_slugs !== undefined
          ? normalizeRelatedSlugs(payload.related_slugs)
          : existing?.related_slugs || [],
      published_at: publishedAt,
    },
  };
}

function hydrateRow(row: any): BlogPostRecord {
  return {
    id: String(row.id),
    slug: String(row.slug || ''),
    status: row.status === 'published' ? 'published' : 'draft',
    title: String(row.title || ''),
    author_name: String(row.author_name || 'QicDock Team'),
    updated_label: String(row.updated_label || ''),
    main_keyword: String(row.main_keyword || ''),
    meta_title: String(row.meta_title || ''),
    meta_description: String(row.meta_description || ''),
    situation: String(row.situation || ''),
    short_answer: String(row.short_answer || ''),
    guide_scope: String(row.guide_scope || ''),
    hero_image_url: String(row.hero_image_url || ''),
    hero_image_alt: String(row.hero_image_alt || ''),
    checks_heading: String(row.checks_heading || 'What to check before you choose'),
    checks_items: normalizeCheckItems(row.checks_items),
    comparison_image_url: String(row.comparison_image_url || ''),
    comparison_image_alt: String(row.comparison_image_alt || ''),
    comparison_heading: String(row.comparison_heading || ''),
    option_a_label: String(row.option_a_label || ''),
    option_b_label: String(row.option_b_label || ''),
    option_c_label: String(row.option_c_label || ''),
    comparison_rows: normalizeComparisonRows(row.comparison_rows),
    comparison_sources: normalizeSourceLinks(row.comparison_sources),
    our_pick: String(row.our_pick || ''),
    qicdock_heading: String(row.qicdock_heading || 'Where QicDock fits'),
    qicdock_intro: String(row.qicdock_intro || ''),
    qicdock_product_link_label: String(row.qicdock_product_link_label || 'the product page'),
    qicdock_product_link_url: String(row.qicdock_product_link_url || ''),
    qicdock_features: normalizeFeatures(row.qicdock_features),
    honest_limit: String(row.honest_limit || ''),
    product_image_url: String(row.product_image_url || ''),
    product_image_alt: String(row.product_image_alt || ''),
    howto_heading: String(row.howto_heading || 'How to set it up'),
    howto_steps: normalizeSteps(row.howto_steps),
    video_url: String(row.video_url || ''),
    faq_items: normalizeFaqs(row.faq_items),
    short_version: String(row.short_version || ''),
    cta_label: String(row.cta_label || 'Find the dock for your car →'),
    cta_url: String(row.cta_url || ''),
    related_slugs: normalizeRelatedSlugs(row.related_slugs),
    published_at: row.published_at || null,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: String(row.updated_at || new Date().toISOString()),
  };
}

export async function listPublicBlogPosts(): Promise<{
  status: number;
  body: { posts: BlogPostSummary[]; source: 'database' | 'fallback' };
}> {
  const db = getSupabaseServiceClient();
  if (db) {
    const { data, error } = await db
      .from('blog_posts')
      .select(
        'id, slug, status, title, author_name, updated_label, meta_title, meta_description, short_answer, hero_image_url, hero_image_alt, published_at, updated_at'
      )
      .eq('status', 'published')
      .order('updated_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return {
        status: 200,
        body: {
          posts: data.map((row: any) => toSummary(hydrateRow(row))),
          source: 'database',
        },
      };
    }
    if (error && !isMissingBlogTableError(error)) {
      console.error('[Blogs] Failed to list public blog posts:', error.message);
    }
  }

  const fallback = readFallbackPosts()
    .filter((p) => p.status === 'published')
    .sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || ''))
    .map(toSummary);

  return { status: 200, body: { posts: fallback, source: 'fallback' } };
}

export async function getPublicBlogPostBySlug(rawSlug: string): Promise<{
  status: number;
  body: {
    post: BlogPostRecord | null;
    relatedPosts: BlogPostSummary[];
    source: 'database' | 'fallback';
    error?: string;
  };
}> {
  const slug = slugifyBlogTitle(rawSlug);
  if (!slug) {
    return {
      status: 400,
      body: { post: null, relatedPosts: [], source: 'fallback', error: 'Invalid post slug.' },
    };
  }

  const db = getSupabaseServiceClient();
  if (db) {
    const { data, error } = await db
      .from('blog_posts')
      .select('*')
      .eq('status', 'published')
      .ilike('slug', slug)
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      const post = hydrateRow(data);
      let relatedPosts: BlogPostSummary[] = [];
      if (post.related_slugs.length > 0) {
        const { data: relRows } = await db
          .from('blog_posts')
          .select(
            'id, slug, status, title, author_name, updated_label, meta_title, meta_description, short_answer, hero_image_url, hero_image_alt, published_at, updated_at'
          )
          .eq('status', 'published')
          .in('slug', post.related_slugs);
        if (Array.isArray(relRows)) {
          relatedPosts = relRows.map((r: any) => toSummary(hydrateRow(r)));
        }
      }
      return { status: 200, body: { post, relatedPosts, source: 'database' } };
    }

    if (!error && !data) {
      return {
        status: 404,
        body: { post: null, relatedPosts: [], source: 'database', error: 'Post not found.' },
      };
    }

    if (error && !isMissingBlogTableError(error)) {
      console.error('[Blogs] Failed to fetch blog post:', error.message);
    }
  }

  const allFallback = readFallbackPosts().filter((p) => p.status === 'published');
  const post = allFallback.find((p) => p.slug.toLowerCase() === slug.toLowerCase()) || null;
  if (!post) {
    return {
      status: 404,
      body: { post: null, relatedPosts: [], source: 'fallback', error: 'Post not found.' },
    };
  }
  const relatedPosts = allFallback
    .filter((p) => post.related_slugs.includes(p.slug) && p.slug !== post.slug)
    .map(toSummary);

  return { status: 200, body: { post, relatedPosts, source: 'fallback' } };
}

export async function listAdminBlogPosts(): Promise<{
  status: number;
  body: { posts: BlogPostRecord[]; source: 'database' | 'fallback'; migrationRequired?: boolean };
}> {
  const db = getSupabaseServiceClient();
  if (db) {
    const { data, error } = await db
      .from('blog_posts')
      .select('*')
      .order('updated_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      return {
        status: 200,
        body: { posts: data.map(hydrateRow), source: 'database' },
      };
    }

    if (error && isMissingBlogTableError(error)) {
      return {
        status: 200,
        body: {
          posts: readFallbackPosts(),
          source: 'fallback',
          migrationRequired: true,
        },
      };
    }

    if (error) {
      return {
        status: 500,
        body: { posts: [], source: 'database', migrationRequired: false },
      };
    }
  }

  return {
    status: 200,
    body: { posts: readFallbackPosts(), source: 'fallback', migrationRequired: true },
  };
}

export async function createAdminBlogPost(payload: any): Promise<{
  status: number;
  body: { post?: BlogPostRecord; error?: string; source?: 'database' | 'fallback' };
}> {
  const parsed = sanitizeBlogInput(payload);
  if (!parsed.ok || !parsed.data) {
    return { status: 400, body: { error: parsed.error || 'Invalid blog post data.' } };
  }

  const db = getSupabaseServiceClient();
  if (db) {
    const { data, error } = await db
      .from('blog_posts')
      .insert(parsed.data)
      .select('*')
      .single();

    if (!error && data) {
      return { status: 201, body: { post: hydrateRow(data), source: 'database' } };
    }
    if (error && !isMissingBlogTableError(error)) {
      if (String(error.code) === '23505') {
        return { status: 409, body: { error: 'A blog post with this slug already exists.' } };
      }
      return { status: 500, body: { error: `Failed to save blog post: ${error.message}` } };
    }
  }

  const list = readFallbackPosts();
  if (list.some((p) => p.slug.toLowerCase() === parsed.data!.slug.toLowerCase())) {
    return { status: 409, body: { error: 'A blog post with this slug already exists.' } };
  }
  const now = new Date().toISOString();
  const created: BlogPostRecord = {
    id: `blog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ...parsed.data,
    created_at: now,
    updated_at: now,
  };
  writeFallbackPosts([created, ...list]);
  return { status: 201, body: { post: created, source: 'fallback' } };
}

export async function updateAdminBlogPost(
  id: string,
  payload: any
): Promise<{
  status: number;
  body: { post?: BlogPostRecord; error?: string; source?: 'database' | 'fallback' };
}> {
  const trimmedId = String(id || '').trim();
  if (!trimmedId) {
    return { status: 400, body: { error: 'Blog post ID is required.' } };
  }

  const db = getSupabaseServiceClient();
  if (db) {
    const { data: existingRow, error: fetchErr } = await db
      .from('blog_posts')
      .select('*')
      .eq('id', trimmedId)
      .maybeSingle();

    if (!fetchErr) {
      if (!existingRow) {
        return { status: 404, body: { error: 'Blog post not found.' } };
      }
      const parsed = sanitizeBlogInput(payload, hydrateRow(existingRow));
      if (!parsed.ok || !parsed.data) {
        return { status: 400, body: { error: parsed.error || 'Invalid blog post data.' } };
      }
      const { data, error } = await db
        .from('blog_posts')
        .update(parsed.data)
        .eq('id', trimmedId)
        .select('*')
        .single();

      if (error) {
        if (String(error.code) === '23505') {
          return { status: 409, body: { error: 'Another blog post already uses this slug.' } };
        }
        return { status: 500, body: { error: `Failed to update blog post: ${error.message}` } };
      }
      return { status: 200, body: { post: hydrateRow(data), source: 'database' } };
    }

    if (!isMissingBlogTableError(fetchErr)) {
      return { status: 500, body: { error: `Failed to load blog post: ${fetchErr.message}` } };
    }
  }

  const list = readFallbackPosts();
  const idx = list.findIndex((p) => p.id === trimmedId);
  if (idx === -1) {
    return { status: 404, body: { error: 'Blog post not found.' } };
  }
  const parsed = sanitizeBlogInput(payload, list[idx]);
  if (!parsed.ok || !parsed.data) {
    return { status: 400, body: { error: parsed.error || 'Invalid blog post data.' } };
  }
  if (
    list.some(
      (p, i) => i !== idx && p.slug.toLowerCase() === parsed.data!.slug.toLowerCase()
    )
  ) {
    return { status: 409, body: { error: 'Another blog post already uses this slug.' } };
  }
  const updated: BlogPostRecord = {
    ...list[idx],
    ...parsed.data,
    updated_at: new Date().toISOString(),
  };
  list[idx] = updated;
  writeFallbackPosts(list);
  return { status: 200, body: { post: updated, source: 'fallback' } };
}

export async function deleteAdminBlogPost(id: string): Promise<{
  status: number;
  body: { success?: boolean; error?: string };
}> {
  const trimmedId = String(id || '').trim();
  if (!trimmedId) {
    return { status: 400, body: { error: 'Blog post ID is required.' } };
  }

  const db = getSupabaseServiceClient();
  if (db) {
    const { error } = await db.from('blog_posts').delete().eq('id', trimmedId);
    if (!error) {
      return { status: 200, body: { success: true } };
    }
    if (!isMissingBlogTableError(error)) {
      return { status: 500, body: { error: `Failed to delete blog post: ${error.message}` } };
    }
  }

  const list = readFallbackPosts();
  const next = list.filter((p) => p.id !== trimmedId);
  if (next.length === list.length) {
    return { status: 404, body: { error: 'Blog post not found.' } };
  }
  writeFallbackPosts(next);
  return { status: 200, body: { success: true } };
}

export async function getPublishedBlogSitemapEntries(): Promise<
  Array<{ path: string; lastmod?: string; changefreq: string; priority: string }>
> {
  const res = await listPublicBlogPosts();
  return res.body.posts.map((p) => ({
    path: `/blog/${p.slug}`,
    lastmod: p.updated_at ? p.updated_at.slice(0, 10) : undefined,
    changefreq: 'monthly',
    priority: '0.7',
  }));
}
