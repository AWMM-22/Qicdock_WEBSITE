import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { BlogPostSummary, sanitizeImageSrc } from '../lib/blogs/types';

export default function BlogListPage() {
  const [posts, setPosts] = useState<BlogPostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/blogs', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (!cancelled) setError(data?.error || 'Could not load guides right now.');
          return;
        }
        if (!cancelled) {
          setPosts(Array.isArray(data.posts) ? data.posts : []);
        }
      } catch {
        if (!cancelled) setError('Network error while loading guides.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-[70vh] bg-[#F4F0E6] text-[#0A1E3F] py-10 sm:py-16 px-4 sm:px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        {/* Page Header */}
        <header className="mb-10 sm:mb-12 border-b border-[#D6CDB8] pb-6">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#0A1E3F]/70 mb-2">
            <BookOpen className="w-4 h-4" />
            QicDock Guides
          </div>
          <h1 className="text-3xl sm:text-5xl font-['Anton'] uppercase tracking-wide text-[#0A1E3F] leading-tight">
            Blog &amp; Buying Guides
          </h1>
          <p className="mt-3 text-sm sm:text-base text-gray-700 max-w-2xl leading-relaxed">
            Straight answers on wireless car charger fit, Indian summer heat, phone cases, and step-by-step installation guides.
          </p>
        </header>

        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-44 rounded-xl bg-[#FAF7F0] border border-[#D6CDB8] animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-5 py-4 text-sm text-red-800">
            {error}
          </div>
        )}

        {!loading && !error && posts.length === 0 && (
          <div className="rounded-xl bg-[#FAF7F0] border border-[#D6CDB8] p-10 text-center space-y-3">
            <p className="text-base font-bold text-[#0A1E3F]">New guides are on the way.</p>
            <p className="text-sm text-gray-600">
              In the meantime, explore our vehicle-specific 25W wireless charging combos.
            </p>
            <Link
              to="/category/vehicle-specific"
              className="inline-flex items-center gap-2 mt-2 px-5 py-2.5 rounded-xl bg-[#0A1E3F] text-[#F4F0E6] text-xs font-bold uppercase tracking-wider hover:bg-[#152B52] transition"
            >
              Find the dock for your car
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        {/* Rectangular Clickable Blog Title Cards */}
        {!loading && !error && posts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {posts.map((post) => {
              const img = sanitizeImageSrc(post.hero_image_url);
              return (
                <Link
                  key={post.id}
                  to={`/blog/${post.slug}`}
                  className="group flex flex-col justify-between rounded-xl bg-[#FAF7F0] border-2 border-[#D6CDB8] hover:border-[#0A1E3F] hover:shadow-[0_12px_28px_rgba(10,30,63,0.12)] overflow-hidden transition-all duration-200"
                >
                  {img && (
                    <div className="w-full h-44 bg-[#EBE5D9] overflow-hidden border-b border-[#E2DAC8]">
                      <img
                        src={img}
                        alt={post.hero_image_alt || post.title}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                  )}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2.5">
                      <div className="text-[11px] font-semibold text-gray-500">
                        By {post.author_name || 'QicDock Team'}
                        {post.updated_label ? ` · Updated ${post.updated_label}` : ''}
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-[#0A1E3F] leading-snug group-hover:text-[#152B52]">
                        {post.title}
                      </h2>
                      {(post.meta_description || post.short_answer) && (
                        <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed">
                          {post.meta_description || post.short_answer}
                        </p>
                      )}
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0A1E3F] pt-2 border-t border-[#E2DAC8]">
                      <span>Read full guide</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
