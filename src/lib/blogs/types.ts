export interface BlogCheckItem {
  label: string;
  text: string;
}

export interface BlogComparisonRow {
  criteria: string;
  optionA: string;
  optionB: string;
  optionC: string;
}

export interface BlogSourceLink {
  label: string;
  url: string;
}

export interface BlogFeatureBenefit {
  feature: string;
  benefit: string;
}

export interface BlogFaqItem {
  question: string;
  answer: string;
}

export type BlogPostStatus = 'draft' | 'published';

export interface BlogPostRecord {
  id: string;
  slug: string;
  status: BlogPostStatus;

  // SEO & Header
  title: string;
  author_name: string;
  updated_label: string;
  main_keyword: string;
  meta_title: string;
  meta_description: string;

  // Opening (before first H2)
  situation: string;
  short_answer: string;
  guide_scope: string;
  hero_image_url: string;
  hero_image_alt: string;

  // Section 1: What to check before you choose
  checks_heading: string;
  checks_items: BlogCheckItem[];

  // Section 2: Option A vs Option B vs Option C
  comparison_image_url: string;
  comparison_image_alt: string;
  comparison_heading: string;
  option_a_label: string;
  option_b_label: string;
  option_c_label: string;
  comparison_rows: BlogComparisonRow[];
  comparison_sources: BlogSourceLink[];
  our_pick: string;

  // Section 3: Where QicDock fits
  qicdock_heading: string;
  qicdock_intro: string;
  qicdock_product_link_label: string;
  qicdock_product_link_url: string;
  qicdock_features: BlogFeatureBenefit[];
  honest_limit: string;
  product_image_url: string;
  product_image_alt: string;

  // Section 4: How to set it up / use it
  howto_heading: string;
  howto_steps: string[];
  video_url: string;

  // Section 5: Frequently asked questions
  faq_items: BlogFaqItem[];

  // Section 6: The short version + CTA + Related reading
  short_version: string;
  cta_label: string;
  cta_url: string;
  related_slugs: string[];

  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface BlogPostSummary {
  id: string;
  slug: string;
  status: BlogPostStatus;
  title: string;
  author_name: string;
  updated_label: string;
  meta_title: string;
  meta_description: string;
  short_answer: string;
  hero_image_url: string;
  hero_image_alt: string;
  published_at: string | null;
  updated_at: string;
}

export function slugifyBlogTitle(input: string): string {
  return String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export function formatTodayLabel(date = new Date()): string {
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function sanitizeHref(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

export function sanitizeImageSrc(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

export function extractYouTubeEmbedUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';
    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v') || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || '';
      }
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}`;
    }
    return null;
  } catch {
    return null;
  }
}

export function createEmptyBlogDraft(): Omit<BlogPostRecord, 'id' | 'created_at' | 'updated_at' | 'published_at'> {
  return {
    slug: '',
    status: 'draft',
    title: '',
    author_name: 'QicDock Team',
    updated_label: formatTodayLabel(),
    main_keyword: '',
    meta_title: '',
    meta_description: '',
    situation: '',
    short_answer: '',
    guide_scope: '',
    hero_image_url: '',
    hero_image_alt: '',
    checks_heading: 'What to check before you choose',
    checks_items: [
      { label: 'Car fit', text: '' },
      { label: 'Phone', text: '' },
      { label: 'Phone case', text: '' },
      { label: 'Heat', text: '' },
      { label: 'Power', text: '' },
    ],
    comparison_image_url: '',
    comparison_image_alt: '',
    comparison_heading: '',
    option_a_label: '',
    option_b_label: '',
    option_c_label: '',
    comparison_rows: [
      { criteria: 'Best for', optionA: '', optionB: '', optionC: '' },
      { criteria: 'Good points', optionA: '', optionB: '', optionC: '' },
      { criteria: 'Limits', optionA: '', optionB: '', optionC: '' },
    ],
    comparison_sources: [],
    our_pick: '',
    qicdock_heading: 'Where QicDock fits',
    qicdock_intro: '',
    qicdock_product_link_label: 'the product page',
    qicdock_product_link_url: 'https://www.qicdock.store/category/vehicle-specific',
    qicdock_features: [
      { feature: '', benefit: '' },
      { feature: '', benefit: '' },
      { feature: '', benefit: '' },
    ],
    honest_limit: '',
    product_image_url: '',
    product_image_alt: '',
    howto_heading: 'How to set it up',
    howto_steps: ['', '', ''],
    video_url: '',
    faq_items: [{ question: '', answer: '' }],
    short_version: '',
    cta_label: 'Find the dock for your car →',
    cta_url: 'https://www.qicdock.store/category/vehicle-specific',
    related_slugs: [],
  };
}

export interface ChecklistItemResult {
  id: string;
  group: 'reader' | 'seo';
  label: string;
  passed: boolean;
  hint?: string;
}

export function evaluateBlogChecklist(
  draft: Partial<BlogPostRecord>
): ChecklistItemResult[] {
  const title = (draft.title || '').trim();
  const slug = (draft.slug || '').trim().toLowerCase();
  const metaTitle = (draft.meta_title || '').trim();
  const metaDescription = (draft.meta_description || '').trim();
  const mainKeyword = (draft.main_keyword || '').trim().toLowerCase();
  const opening = `${draft.situation || ''} ${draft.short_answer || ''} ${draft.guide_scope || ''}`.trim();
  const qicdockBody = `${draft.qicdock_intro || ''} ${draft.honest_limit || ''}`.toLowerCase();

  const allHeadingsPresent = Boolean(
    title &&
      (draft.checks_heading || '').trim() &&
      (draft.qicdock_heading || '').trim() &&
      (draft.howto_heading || '').trim()
  );

  const keywordInPlaces = mainKeyword
    ? title.toLowerCase().includes(mainKeyword) &&
      opening.toLowerCase().includes(mainKeyword) &&
      (metaTitle || title).toLowerCase().includes(mainKeyword) &&
      slug.includes(slugifyBlogTitle(mainKeyword))
    : Boolean(title && opening);

  const hasQicdockLink =
    [draft.qicdock_product_link_url, draft.cta_url].some((u) => {
      const val = (u || '').trim().toLowerCase();
      return val.includes('qicdock.store') || val.startsWith('/category');
    }) || qicdockBody.includes('qicdock.store');

  const hasHonestLimit =
    Boolean((draft.honest_limit || '').trim()) ||
    qicdockBody.includes('may not suit') ||
    qicdockBody.includes('not supported') ||
    qicdockBody.includes('limit');

  const imagesMissingAlt: string[] = [];
  if ((draft.hero_image_url || '').trim() && !(draft.hero_image_alt || '').trim()) {
    imagesMissingAlt.push('Opening image');
  }
  if ((draft.comparison_image_url || '').trim() && !(draft.comparison_image_alt || '').trim()) {
    imagesMissingAlt.push('Comparison image');
  }
  if ((draft.product_image_url || '').trim() && !(draft.product_image_alt || '').trim()) {
    imagesMissingAlt.push('Where QicDock fits image');
  }

  return [
    // Reader checklist
    {
      id: 'short-answer',
      group: 'reader',
      label: 'The question is answered before the first H2',
      passed: opening.length >= 20,
      hint: 'Write the situation + bold short answer in the Opening box.',
    },
    {
      id: 'headings',
      group: 'reader',
      label: 'Headings make sense when read on their own',
      passed: allHeadingsPresent,
      hint: 'Fill in the title and section H2 headings.',
    },
    {
      id: 'honest-limit',
      group: 'reader',
      label: 'At least one honest limit is mentioned',
      passed: hasHonestLimit,
      hint: 'Mention "It may not suit you if..." inside Where QicDock fits.',
    },

    // SEO checklist
    {
      id: 'keyword-h1',
      group: 'seo',
      label: 'One H1 with main keyword in title, opening, meta title & slug',
      passed: keywordInPlaces,
      hint: mainKeyword
        ? `Check "${draft.main_keyword}" appears naturally in title, opening, meta title, and slug.`
        : 'Add a main keyword to verify exact placement.',
    },
    {
      id: 'meta-title',
      group: 'seo',
      label: 'Meta title is 60 characters or fewer',
      passed: metaTitle.length > 0 && metaTitle.length <= 60,
      hint: `${metaTitle.length}/60 characters`,
    },
    {
      id: 'meta-description',
      group: 'seo',
      label: 'Meta description is 155 characters or fewer',
      passed: metaDescription.length > 0 && metaDescription.length <= 155,
      hint: `${metaDescription.length}/155 characters`,
    },
    {
      id: 'qicdock-link',
      group: 'seo',
      label: 'Links to the right qicdock.store page',
      passed: hasQicdockLink,
      hint: 'Include a qicdock.store link in Where QicDock fits or the CTA URL.',
    },
    {
      id: 'image-alt',
      group: 'seo',
      label: 'Every image has descriptive alt text',
      passed: imagesMissingAlt.length === 0,
      hint:
        imagesMissingAlt.length > 0
          ? `Missing alt text: ${imagesMissingAlt.join(', ')}`
          : 'All added images include alt text.',
    },
  ];
}
