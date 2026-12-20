import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink } from 'lucide-react';
import SimpleMarkdownContent from '../components/SimpleMarkdownContent';
import {
  BlogPostRecord,
  BlogPostSummary,
  extractYouTubeEmbedUrl,
  sanitizeHref,
  sanitizeImageSrc,
} from '../lib/blogs/types';
import { SITE_ORIGIN, DEFAULT_OG_IMAGE } from '../lib/seo';

function SmartLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const safe = sanitizeHref(href);
  if (!safe) return <span className={className}>{children}</span>;
  if (safe.startsWith('/')) {
    return (
      <Link to={safe} className={className}>
        {children}
      </Link>
    );
  }
  const isSameSite = safe.toLowerCase().includes('qicdock.store');
  return (
    <a
      href={safe}
      target={isSameSite ? undefined : '_blank'}
      rel={isSameSite ? undefined : 'noopener noreferrer'}
      className={className}
    >
      {children}
    </a>
  );
}

export default function BlogPostPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPostRecord | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<BlogPostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await fetch(`/api/blogs/${encodeURIComponent(slug)}`, {
          cache: 'no-store',
        });
        if (res.status === 404) {
          if (!cancelled) {
            setPost(null);
            setNotFound(true);
          }
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.post) {
          if (!cancelled) setNotFound(true);
          return;
        }
        if (!cancelled) {
          setPost(data.post);
          setRelatedPosts(Array.isArray(data.relatedPosts) ? data.relatedPosts : []);
        }
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  // Dynamically apply article-specific SEO tags & JSON-LD (BlogPosting + FAQPage + BreadcrumbList)
  useEffect(() => {
    if (!post) return;

    const seoTitle = post.meta_title?.trim() || `${post.title} | QICDOCK`;
    const seoDesc =
      post.meta_description?.trim() ||
      (post.short_answer || post.situation || post.title).replace(/\*\*/g, '').trim().slice(0, 155);
    const canonicalUrl = `${SITE_ORIGIN}/blog/${post.slug}`;
    const heroImg = sanitizeImageSrc(post.hero_image_url);
    const ogImg = heroImg
      ? heroImg.startsWith('http')
        ? heroImg
        : `${SITE_ORIGIN}${heroImg}`
      : DEFAULT_OG_IMAGE;

    document.title = seoTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    upsertMeta('name', 'description', seoDesc);
    upsertMeta('property', 'og:type', 'article');
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:title', seoTitle);
    upsertMeta('property', 'og:description', seoDesc);
    upsertMeta('property', 'og:image', ogImg);
    upsertMeta('name', 'twitter:title', seoTitle);
    upsertMeta('name', 'twitter:description', seoDesc);
    upsertMeta('name', 'twitter:image', ogImg);

    let canonical = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    const graph: any[] = [
      {
        '@type': 'BlogPosting',
        headline: post.title,
        description: seoDesc,
        image: ogImg,
        author: {
          '@type': 'Person',
          name: post.author_name || 'QicDock Team',
        },
        publisher: {
          '@type': 'Organization',
          name: 'QICDOCK',
          url: `${SITE_ORIGIN}/`,
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonicalUrl,
        },
        datePublished: post.published_at || post.created_at,
        dateModified: post.updated_at,
        inLanguage: 'en-IN',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog` },
          { '@type': 'ListItem', position: 3, name: post.title, item: canonicalUrl },
        ],
      },
    ];

    if (post.faq_items.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: post.faq_items.map((faq) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })),
      });
    }

    const scriptId = 'qicdock-blog-jsonld';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });

    return () => {
      const el = document.getElementById(scriptId);
      if (el) el.remove();
    };
  }, [post]);

  if (loading) {
    return (
      <div className="min-h-[65vh] bg-[#F4F0E6] py-16 px-4 flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-[#0A1E3F]/20 border-t-[#0A1E3F] rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="min-h-[65vh] bg-[#F4F0E6] py-20 px-4 text-center">
        <div className="max-w-md mx-auto space-y-4">
          <h1 className="text-3xl font-['Anton'] uppercase text-[#0A1E3F]">Guide not found</h1>
          <p className="text-sm text-gray-600">
            This article may have been moved or unpublished.
          </p>
          <Link
            to="/blog"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A1E3F] text-[#F4F0E6] text-xs font-bold uppercase tracking-wider hover:bg-[#152B52]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to all guides
          </Link>
        </div>
      </div>
    );
  }

  const heroSrc = sanitizeImageSrc(post.hero_image_url);
  const compSrc = sanitizeImageSrc(post.comparison_image_url);
  const productSrc = sanitizeImageSrc(post.product_image_url);
  const embedVideoUrl = extractYouTubeEmbedUrl(post.video_url);
  const safeVideoHref = sanitizeHref(post.video_url);

  // Detect whether post uses simplified single-box checks or legacy multi-item checks
  const isSingleChecksBox =
    post.checks_items.length === 1 && !post.checks_items[0].label;

  // Detect legacy structured comparison table
  const hasLegacyComparisonTable =
    Boolean(post.option_a_label || post.option_b_label || post.option_c_label) &&
    post.comparison_rows.length > 0;

  const computedComparisonHeading =
    post.comparison_heading.trim() ||
    [post.option_a_label, post.option_b_label, post.option_c_label]
      .filter(Boolean)
      .join(' vs ');

  // Detect simplified single-box how-to vs legacy multi-step array
  const isSingleHowtoBox = post.howto_steps.length === 1;

  return (
    <div className="bg-[#F4F0E6] text-[#0A1E3F] py-8 sm:py-14 px-4 sm:px-6 lg:px-10">
      <article className="max-w-3xl mx-auto">
        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0A1E3F]/70 hover:text-[#0A1E3F] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All Guides
        </Link>

        {/* Single H1 + Byline + Opening */}
        <header className="space-y-4">
          <h1 className="text-3xl sm:text-5xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] leading-[1.12]">
            {post.title}
          </h1>

          <p className="text-xs sm:text-sm font-medium text-gray-600">
            By <span className="text-[#0A1E3F] font-semibold">{post.author_name || 'QicDock Team'}</span>
            {post.updated_label && (
              <>
                {' '}· Updated <span>{post.updated_label}</span>
              </>
            )}
          </p>

          {post.situation && <SimpleMarkdownContent text={post.situation} className="pt-2" />}

          {post.short_answer && (
            <p className="text-base sm:text-lg font-bold text-[#0A1E3F] bg-[#FAF7F0] border-l-4 border-[#0A1E3F] rounded-r-xl px-5 py-4 leading-relaxed">
              {post.short_answer}
            </p>
          )}

          {post.guide_scope && (
            <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
              {post.guide_scope}
            </p>
          )}
        </header>

        {/* Hero Image (before first H2) */}
        {heroSrc && (
          <figure className="my-8">
            <img
              src={heroSrc}
              alt={post.hero_image_alt || post.title}
              className="w-full rounded-2xl border border-[#D6CDB8] object-cover max-h-[440px] bg-[#FAF7F0]"
            />
            {post.hero_image_alt && (
              <figcaption className="mt-2 text-xs text-gray-500 text-center">
                {post.hero_image_alt}
              </figcaption>
            )}
          </figure>
        )}

        {/* What to check before you choose */}
        {post.checks_items.length > 0 && (
          <section className="mt-10 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
              {post.checks_heading || 'What to check before you choose'}
            </h2>
            {isSingleChecksBox ? (
              <SimpleMarkdownContent text={post.checks_items[0].text} />
            ) : (
              <ul className="space-y-3 bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 sm:p-6">
                {post.checks_items.map((item, idx) => (
                  <li key={idx} className="text-sm sm:text-base text-gray-800 leading-relaxed flex gap-2.5">
                    <span className="text-[#0A1E3F] font-bold shrink-0">•</span>
                    <span>
                      {item.label && <strong className="text-[#0A1E3F]">{item.label}: </strong>}
                      {item.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* Comparison (with optional image above + pasted Markdown/TSV table) */}
        {(hasLegacyComparisonTable || compSrc || post.our_pick) && (
          <section className="mt-12 space-y-5">
            {computedComparisonHeading && (
              <h2 className="text-2xl sm:text-3xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
                {computedComparisonHeading}
              </h2>
            )}

            {compSrc && (
              <figure>
                <img
                  src={compSrc}
                  alt={post.comparison_image_alt || computedComparisonHeading}
                  loading="lazy"
                  className="w-full rounded-2xl border border-[#D6CDB8] object-cover max-h-[420px] bg-[#FAF7F0]"
                />
                {post.comparison_image_alt && (
                  <figcaption className="mt-2 text-xs text-gray-500 text-center">
                    {post.comparison_image_alt}
                  </figcaption>
                )}
              </figure>
            )}

            {hasLegacyComparisonTable && (
              <div className="overflow-x-auto rounded-2xl border border-[#D6CDB8] bg-[#FAF7F0]">
                <table className="w-full text-left border-collapse min-w-[540px]">
                  <thead>
                    <tr className="bg-[#0A1E3F] text-[#F4F0E6]">
                      <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider w-[22%]" />
                      {post.option_a_label && (
                        <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider">
                          {post.option_a_label}
                        </th>
                      )}
                      {post.option_b_label && (
                        <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider">
                          {post.option_b_label}
                        </th>
                      )}
                      {post.option_c_label && (
                        <th className="py-3.5 px-4 text-xs font-bold uppercase tracking-wider">
                          {post.option_c_label}
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2DAC8]">
                    {post.comparison_rows.map((row, idx) => (
                      <tr key={idx} className="align-top">
                        <th className="py-3.5 px-4 text-sm font-bold text-[#0A1E3F] bg-[#F4F0E6]/60">
                          {row.criteria}
                        </th>
                        {post.option_a_label && (
                          <td className="py-3.5 px-4 text-sm text-gray-800 leading-relaxed">
                            {row.optionA}
                          </td>
                        )}
                        {post.option_b_label && (
                          <td className="py-3.5 px-4 text-sm text-gray-800 leading-relaxed">
                            {row.optionB}
                          </td>
                        )}
                        {post.option_c_label && (
                          <td className="py-3.5 px-4 text-sm text-gray-800 leading-relaxed">
                            {row.optionC}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {post.comparison_sources.length > 0 && (
              <p className="text-xs text-gray-500">
                Sources:{' '}
                {post.comparison_sources.map((src, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && ', '}
                    <SmartLink
                      href={src.url}
                      className="text-[#0A1E3F] underline hover:no-underline inline-flex items-center gap-0.5"
                    >
                      {src.label}
                      <ExternalLink className="w-3 h-3" />
                    </SmartLink>
                  </React.Fragment>
                ))}
              </p>
            )}

            {post.our_pick && <SimpleMarkdownContent text={post.our_pick} />}
          </section>
        )}

        {/* Where QicDock fits */}
        {(post.qicdock_intro ||
          post.qicdock_features.length > 0 ||
          post.honest_limit ||
          productSrc) && (
          <section className="mt-12 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
              {post.qicdock_heading || 'Where QicDock fits'}
            </h2>

            {post.qicdock_intro && (
              <>
                <SimpleMarkdownContent text={post.qicdock_intro} />
                {post.qicdock_product_link_url &&
                  !post.qicdock_intro.includes(post.qicdock_product_link_url) && (
                    <p className="text-sm sm:text-base">
                      <SmartLink
                        href={post.qicdock_product_link_url}
                        className="font-bold text-[#0A1E3F] underline decoration-[#0A1E3F]/50 underline-offset-2 hover:decoration-[#0A1E3F]"
                      >
                        {post.qicdock_product_link_label || 'the product page'}
                      </SmartLink>
                    </p>
                  )}
              </>
            )}

            {post.qicdock_features.length > 0 && (
              <ul className="space-y-2.5 bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 sm:p-6">
                {post.qicdock_features.map((fb, idx) => (
                  <li key={idx} className="text-sm sm:text-base text-gray-800 leading-relaxed flex gap-2.5">
                    <span className="text-[#0A1E3F] font-bold shrink-0">•</span>
                    <span>
                      <strong className="text-[#0A1E3F]">{fb.feature}</strong>
                      {fb.benefit && <> → {fb.benefit}</>}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {post.honest_limit && (
              <p className="text-sm sm:text-base text-gray-800 bg-amber-50/70 border border-amber-200 rounded-xl px-5 py-3.5 leading-relaxed">
                <strong className="text-[#0A1E3F]">It may not suit you if: </strong>
                {post.honest_limit}
              </p>
            )}

            {productSrc && (
              <figure className="pt-2">
                <img
                  src={productSrc}
                  alt={post.product_image_alt || 'QicDock product in real use'}
                  loading="lazy"
                  className="w-full rounded-2xl border border-[#D6CDB8] object-cover max-h-[440px] bg-[#FAF7F0]"
                />
                {post.product_image_alt && (
                  <figcaption className="mt-2 text-xs text-gray-500 text-center">
                    {post.product_image_alt}
                  </figcaption>
                )}
              </figure>
            )}
          </section>
        )}

        {/* How to set it up / use it */}
        {(post.howto_steps.length > 0 || embedVideoUrl || safeVideoHref) && (
          <section className="mt-12 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
              {post.howto_heading || 'How to set it up'}
            </h2>

            {post.howto_steps.length > 0 &&
              (isSingleHowtoBox ? (
                <SimpleMarkdownContent text={post.howto_steps[0]} />
              ) : (
                <ol className="space-y-3 bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 sm:p-6">
                  {post.howto_steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3 text-sm sm:text-base text-gray-800 leading-relaxed"
                    >
                      <span className="w-7 h-7 rounded-full bg-[#0A1E3F] text-[#F4F0E6] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              ))}

            {embedVideoUrl ? (
              <div className="aspect-video w-full rounded-2xl overflow-hidden border border-[#D6CDB8] bg-black">
                <iframe
                  src={embedVideoUrl}
                  title="Installation video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full"
                />
              </div>
            ) : (
              safeVideoHref && (
                <p className="text-sm">
                  <SmartLink
                    href={safeVideoHref}
                    className="inline-flex items-center gap-1.5 font-bold text-[#0A1E3F] underline"
                  >
                    Watch the installation video
                    <ExternalLink className="w-3.5 h-3.5" />
                  </SmartLink>
                </p>
              )
            )}
          </section>
        )}

        {/* Frequently asked questions (structured) */}
        {post.faq_items.length > 0 && (
          <section className="mt-12 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
              Frequently asked questions
            </h2>
            <div className="space-y-3">
              {post.faq_items.map((faq, idx) => (
                <div
                  key={idx}
                  className="bg-[#FAF7F0] border border-[#E2DAC8] rounded-2xl p-5 space-y-1.5"
                >
                  <h3 className="text-base sm:text-lg font-bold text-[#0A1E3F]">
                    {faq.question}
                  </h3>
                  <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* The short version + CTA */}
        {(post.short_version || post.cta_url) && (
          <section className="mt-12 bg-[#14223B] text-[#EAE1D0] rounded-2xl p-6 sm:p-8 space-y-4">
            <h2 className="text-2xl sm:text-3xl font-['Anton'] uppercase tracking-wide text-[#EAE1D0]">
              The short version
            </h2>
            {post.short_version && (
              <p className="text-sm sm:text-base text-[#EAE1D0]/90 leading-relaxed">
                {post.short_version}
              </p>
            )}
            {post.cta_url && (
              <div className="pt-1">
                <SmartLink
                  href={post.cta_url}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#EAE1D0] hover:bg-[#F3ECDF] text-[#14223B] font-extrabold text-sm tracking-wide transition"
                >
                  {post.cta_label || 'Find the dock for your car →'}
                  <ArrowRight className="w-4 h-4" />
                </SmartLink>
              </div>
            )}
          </section>
        )}

        {/* Related Reading */}
        {relatedPosts.length > 0 && (
          <section className="mt-12 pt-8 border-t border-[#D6CDB8] space-y-4">
            <h2 className="text-xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F]">
              Related reading
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.id}
                  to={`/blog/${rel.slug}`}
                  className="rounded-xl bg-[#FAF7F0] border border-[#D6CDB8] hover:border-[#0A1E3F] p-4 flex items-center justify-between gap-3 transition"
                >
                  <span className="text-sm font-bold text-[#0A1E3F] leading-snug">
                    {rel.title}
                  </span>
                  <ArrowRight className="w-4 h-4 text-[#0A1E3F] shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
