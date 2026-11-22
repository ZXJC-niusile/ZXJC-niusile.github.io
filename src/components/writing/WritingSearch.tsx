import { useEffect, useMemo, useRef, useState } from 'react';

export interface SearchablePost {
  slug: string;
  href: string;
  title: string;
  description: string;
  date: string;
  year: string;
  lang: 'zh' | 'en';
  categories: string[];
  tags: string[];
  readingMinutes: number;
  bodySnippet: string;
}

interface Props {
  posts: SearchablePost[];
  locale: 'zh' | 'en';
}

interface PagefindResult {
  url: string;
  excerpt: string;
  meta?: { title?: string };
}

export default function WritingSearch({ posts, locale }: Props) {
  const isZh = locale === 'zh';
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [activeTag, setActiveTag] = useState<string>('all');
  const [pfMatches, setPfMatches] = useState<PagefindResult[] | null>(null);
  const pfRef = useRef<{ search: (q: string) => Promise<{ results: Array<{ data: () => Promise<PagefindResult> }> }> } | null>(
    null
  );

  const categories = useMemo(
    () => Array.from(new Set(posts.flatMap((p) => p.categories))).sort(),
    [posts]
  );
  const tags = useMemo(
    () => Array.from(new Set(posts.flatMap((p) => p.tags))).sort(),
    [posts]
  );

  // Lazy-load Pagefind full-text static index when user types (works in production build; falls back smoothly in dev)
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setPfMatches(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        if (!pfRef.current) {
          const pfPath = '/pagefind/pagefind.js';
          const mod = await import(/* @vite-ignore */ pfPath);
          if (typeof mod.init === 'function') await mod.init();
          pfRef.current = mod;
        }
        const res = await pfRef.current?.search(q);
        if (!res || cancelled) return;
        const resolved = await Promise.all(res.results.slice(0, 12).map((r) => r.data()));
        if (!cancelled) {
          // Scope Pagefind matches to writing routes
          setPfMatches(resolved.filter((item) => item.url.includes('/writing/')));
        }
      } catch {
        // Dev mode fallback: client-side full-text filter below handles search seamlessly
        if (!cancelled) setPfMatches(null);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [query]);

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeCategory !== 'all' && !post.categories.includes(activeCategory)) return false;
      if (activeTag !== 'all' && !post.tags.includes(activeTag)) return false;
      if (!q) return true;

      const localMatch = `${post.title} ${post.description} ${post.categories.join(' ')} ${post.tags.join(' ')} ${post.bodySnippet}`
        .toLowerCase()
        .includes(q);
      const pagefindMatch = pfMatches
        ? pfMatches.some((m) => m.url.includes(post.slug))
        : false;
      return localMatch || pagefindMatch;
    });
  }, [posts, query, activeCategory, activeTag, pfMatches]);

  // Group filtered posts by year for clean editorial archive rhythm
  const groupedByYear = useMemo(() => {
    const map = new Map<string, SearchablePost[]>();
    for (const p of filteredPosts) {
      const list = map.get(p.year) || [];
      list.push(p);
      map.set(p.year, list);
    }
    return Array.from(map.entries()).sort((a, b) => Number(b[0]) - Number(a[0]));
  }, [filteredPosts]);

  return (
    <div className="space-y-10">
      {/* Search & Taxonomy Bar */}
      <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 md:p-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isZh
                  ? '全文搜索文章标题、正文、分类或标签（支持 Pagefind 索引）...'
                  : 'Full-text search across titles, prose, categories, or tags (Pagefind)...'
              }
              aria-label={isZh ? '全文搜索文章' : 'Search articles'}
              className="w-full px-4 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-[var(--bg)] text-sm text-[var(--ink)] placeholder:text-[var(--muted)]"
            />
          </div>
          <div className="font-mono text-xs text-[var(--muted)] shrink-0">
            {isZh ? `${filteredPosts.length} 篇文章` : `${filteredPosts.length} entries`}
          </div>
        </div>

        {(categories.length > 0 || tags.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--muted)] mr-1">
              {isZh ? '分类' : 'Categories'}:
            </span>
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`cursor-pointer font-mono text-xs px-2.5 py-1 rounded-full border transition-colors ${
                activeCategory === 'all'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                  : 'border-[var(--hairline)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              {isZh ? '全部' : 'All'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(activeCategory === cat ? 'all' : cat)}
                className={`cursor-pointer font-mono text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  activeCategory === cat
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                    : 'border-[var(--hairline)] text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                {cat}
              </button>
            ))}

            {tags.length > 0 && (
              <>
                <span className="w-px h-4 bg-[var(--hairline)] mx-1" />
                <span className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--muted)] mr-1">
                  {isZh ? '标签' : 'Tags'}:
                </span>
                {tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTag(activeTag === tag ? 'all' : tag)}
                    className={`cursor-pointer font-mono text-xs px-2.5 py-1 rounded-md border transition-colors ${
                      activeTag === tag
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-white'
                        : 'border-[var(--hairline)] text-[var(--muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Editorial Archive Listing */}
      {groupedByYear.length === 0 ? (
        <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-12 text-center text-sm text-[var(--muted)]">
          {isZh ? '没有找到匹配的文章，试试其他关键词或重置筛选。' : 'No matching articles found. Try a different keyword or reset filters.'}
        </div>
      ) : (
        <div className="space-y-12">
          {groupedByYear.map(([year, items]) => (
            <div key={year} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-2 lg:sticky lg:top-24">
                <span className="display-serif text-4xl text-[var(--ink)]">{year}</span>
              </div>
              <div className="lg:col-span-10 divide-y divide-[var(--hairline)] border-t border-b border-[var(--hairline)]">
                {items.map((post) => (
                  <article key={post.slug} className="py-7 group">
                    <a href={post.href} className="block space-y-3">
                      <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs text-[var(--muted)]">
                        <time dateTime={post.date}>{post.date}</time>
                        <span>·</span>
                        <span>
                          {post.readingMinutes} {isZh ? '分钟阅读' : 'min read'}
                        </span>
                        {locale === 'en' && post.lang === 'zh' && (
                          <span className="px-2 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)]">
                            ZH Original · No EN translation yet
                          </span>
                        )}
                      </div>

                      <h2 className="display-serif text-2xl md:text-3xl text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                        {post.title}
                      </h2>

                      <p className="text-sm md:text-[0.96rem] text-[var(--muted)] leading-relaxed max-w-3xl">
                        {post.description}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {post.categories.map((c) => (
                          <span
                            key={c}
                            className="font-mono text-[0.7rem] px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)]"
                          >
                            {c}
                          </span>
                        ))}
                        {post.tags.map((t) => (
                          <span key={t} className="font-mono text-[0.7rem] text-[var(--muted)]">
                            #{t}
                          </span>
                        ))}
                      </div>
                    </a>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
