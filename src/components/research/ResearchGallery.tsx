import { useEffect, useMemo, useRef, useState } from 'react';
import type { PublicationEntry } from '../../data/publications';
import { getOfficialPaperUrl } from '../../data/publications';
import {
  CATEGORY_META,
  DEFAULT_RESEARCH_GALLERY_TUNING,
  RESEARCH_GALLERY_PALETTE,
  RESEARCH_GALLERY_VISUALS,
  type ResearchCategory,
  type ResearchGalleryTuning,
  type ResearchGalleryVisualConfig,
} from '../../data/researchGallery';

export interface ResearchGalleryProps {
  locale: 'zh' | 'en';
  publications: PublicationEntry[];
  readingNoteCount?: number;
}

type FilterKey = 'all' | ResearchCategory;

interface CardAnimState {
  /** Independent time accumulator (sec) — pauses seamlessly on hover/focus without snapping back */
  clockSec: number;
  /** Smoothly interpolated clock speed (1 = active, 0 = paused on hover/focus) */
  clockSpeed: number;
  /** Current smoothed parallax offset (px) */
  parallaxY: number;
  /** Whether the user is hovering or keyboard-focusing this card */
  pausedByUser: boolean;
  /** Whether this card is currently intersecting the viewport */
  inViewport: boolean;
}

/**
 * Formats an accurate concise author line preserving real author order:
 * - Always keeps real first author first (never promotes self out of order)
 * - Highlights self cleanly when in the first two positions or appends role badge separately
 */
function formatConciseAuthors(pub: PublicationEntry): {
  lead: string;
  hasEtAl: boolean;
} {
  const first = pub.authors[0];
  const second = pub.authors[1];
  if (!first) return { lead: '', hasEtAl: false };

  const firstStr = `${first.name}${first.coFirst ? '†' : ''}`;
  // For co-first papers where self is 2nd co-first author (AMMR-Bench), show both co-first authors in exact order
  if (second && first.coFirst && second.coFirst) {
    const secondStr = `${second.name}${second.coFirst ? '†' : ''}`;
    return {
      lead: `${firstStr}, ${secondStr}`,
      hasEtAl: pub.authors.length > 2,
    };
  }
  return {
    lead: firstStr,
    hasEtAl: pub.authors.length > 1,
  };
}

export default function ResearchGallery({
  locale,
  publications,
  readingNoteCount = 0,
}: ResearchGalleryProps) {
  const isZh = locale === 'zh';

  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [isCompact, setIsCompact] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [debugMode, setDebugMode] = useState<boolean>(false);
  const wakeRafRef = useRef<(() => void) | null>(null);
  const [tuning, setTuning] = useState<ResearchGalleryTuning>(DEFAULT_RESEARCH_GALLERY_TUNING);

  const publishedCount = useMemo(
    () => publications.filter((p) => p.publicationState === 'published').length,
    [publications]
  );
  const underReviewCount = useMemo(
    () => publications.filter((p) => p.publicationState === 'under-review').length,
    [publications]
  );

  // Combine academic data with visual gallery configs; preserve curated order
  const items = useMemo(() => {
    return publications.map((pub, idx) => {
      const visual: ResearchGalleryVisualConfig = RESEARCH_GALLERY_VISUALS[pub.id] ?? {
        id: pub.id,
        issueNo: `NO. 0${idx + 1}`,
        surfaceHex: RESEARCH_GALLERY_PALETTE.paperCard,
        inkHex: RESEARCH_GALLERY_PALETTE.ink,
        mutedInkHex: '#4E5A68',
        borderHex: RESEARCH_GALLERY_PALETTE.ink,
        layoutVariant: 'editorial-poster',
        desktopGridClass: 'lg:col-span-6',
        offsetYDesktopPx: (idx % 2) * 40,
        breathPeriodSec: 8 + idx * 1.1,
        breathPhaseSec: idx * 2.4,
        driftAmpPx: 10,
        driftPeriodSec: 9 + idx * 0.8,
        driftPhaseSec: idx * 2.1,
        scrollSpeed: idx % 2 === 0 ? 0.92 : 1.08,
        externalLabel: pub.doi ? 'DOI' : 'OpenReview',
      };
      const destinationUrl = pub.projectPageUrl ?? getOfficialPaperUrl(pub) ?? '#';
      return { pub, visual, destinationUrl };
    });
  }, [publications]);

  const filteredItems = useMemo(() => {
    if (activeFilter === 'all') return items;
    return items.filter(({ pub }) => pub.publicationState === activeFilter);
  }, [items, activeFilter]);

  // DOM refs: static slot for layout measurement + single composite-free transform target per card
  // (Merging parallax + drift into one device-pixel-snapped translateY prevents nested GPU-layer text/image blur on Windows!)
  const slotRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const slotCentersRef = useRef<Map<string, number>>(new Map());
  const kineticRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const animStatesRef = useRef<Map<string, CardAnimState>>(new Map());

  const controlsRef = useRef({
    isCompact,
    tuning,
  });
  controlsRef.current = { isCompact, tuning };

  // Sync viewport breakpoint, prefers-reduced-motion, and ?debug=1
  useEffect(() => {
    const mqCompact = window.matchMedia('(max-width: 1023px)');
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setIsCompact(mqCompact.matches);
      setReducedMotion(mqReduced.matches);
    };
    sync();
    mqCompact.addEventListener('change', sync);
    mqReduced.addEventListener('change', sync);

    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === '1') {
      setDebugMode(true);
    }

    return () => {
      mqCompact.removeEventListener('change', sync);
      mqReduced.removeEventListener('change', sync);
    };
  }, []);

  // Measure static slot centers once on mount/resize/filter change so RAF never triggers forced reflow
  useEffect(() => {
    const measureSlots = () => {
      const scrollY = window.scrollY;
      slotRefs.current.forEach((el, id) => {
        const rect = el.getBoundingClientRect();
        slotCentersRef.current.set(id, rect.top + scrollY + rect.height * 0.5);
      });
    };

    measureSlots();
    const ro = new ResizeObserver(measureSlots);
    slotRefs.current.forEach((el) => ro.observe(el));
    window.addEventListener('resize', measureSlots, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureSlots);
    };
  }, [filteredItems, isCompact]);

  // Viewport IntersectionObserver: wakes RAF when any cover enters view, stops RAF when all leave view
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        let anyVisible = false;
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.rgId;
          if (!id) continue;
          const st = animStatesRef.current.get(id);
          if (st) st.inViewport = entry.isIntersecting;
          if (entry.isIntersecting) anyVisible = true;
        }
        if (anyVisible) wakeRafRef.current?.();
      },
      { rootMargin: '120px 0px 120px 0px' }
    );

    slotRefs.current.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [filteredItems]);

  // Unified time-based RAF engine (sleeps completely when all covers are off-screen or reduced-motion is set)
  useEffect(() => {
    if (reducedMotion) return;

    let rafId = 0;
    let running = false;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        running = false;
        rafId = 0;
        return;
      }

      const anyVisible = filteredItems.some(({ pub }) => {
        const st = animStatesRef.current.get(pub.id);
        return !st || st.inViewport;
      });
      if (!anyVisible) {
        running = false;
        rafId = 0;
        return;
      }

      rafId = requestAnimationFrame(tick);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const { isCompact: compact, tuning: cfg } = controlsRef.current;

      const winH = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;
      const viewportCenterDocY = window.scrollY + winH * 0.5;
      const damp = 1 - Math.exp(-dt * 16);
      const speedDamp = 1 - Math.exp(-dt * 12);
      const mobileScale = compact ? 0.42 : 1.0;

      for (const { pub, visual } of filteredItems) {
        const id = pub.id;
        let st = animStatesRef.current.get(id);
        if (!st) {
          st = {
            clockSec: 0,
            clockSpeed: 1,
            parallaxY: 0,
            pausedByUser: false,
            inViewport: true,
          };
          animStatesRef.current.set(id, st);
        }

        const kineticEl = kineticRefs.current.get(id);
        if (!kineticEl) continue;

        if (!st.inViewport) continue;

        // 1. Differentiated Scroll Parallax (reads cached slot center — zero reflow)
        const slotCenterDocY = slotCentersRef.current.get(id) ?? viewportCenterDocY;
        const normDist = Math.max(
          -1.2,
          Math.min(1.2, (slotCenterDocY - viewportCenterDocY) / Math.max(400, winH))
        );
        const speedDelta = visual.scrollSpeed - 1.0;
        const targetParallax = Math.max(
          -30,
          Math.min(30, normDist * speedDelta * 190 * cfg.parallaxScale * mobileScale)
        );
        st.parallaxY += (targetParallax - st.parallaxY) * damp;

        // 2. Autonomous Alternating Breathing & Independent Vertical Drift
        const targetClockSpeed = st.pausedByUser ? 0 : 1;
        st.clockSpeed += (targetClockSpeed - st.clockSpeed) * speedDamp;
        st.clockSec += dt * st.clockSpeed * cfg.speedScale;

        const driftOmega = (Math.PI * 2) / visual.driftPeriodSec;
        const driftY =
          Math.sin(st.clockSec * driftOmega + visual.driftPhaseSec) *
          visual.driftAmpPx *
          cfg.driftAmplitudeScale *
          mobileScale;

        const breathOmega = (Math.PI * 2) / visual.breathPeriodSec;
        const breathWave = 0.5 + 0.5 * Math.sin(st.clockSec * breathOmega + visual.breathPhaseSec);

        // Snap combined Y offset to exact physical device pixels (avoids subpixel blur at 100%/125%/150% Windows DPI)
        const snappedY = Math.round((st.parallaxY + driftY) * dpr) / dpr;
        kineticEl.style.transform = `translateY(${snappedY}px)`;
        kineticEl.style.setProperty('--rg-breath', (breathWave * cfg.breathIntensity).toFixed(3));
      }
    };

    const wake = () => {
      if (running || document.hidden) return;
      running = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    wakeRafRef.current = wake;
    wake();

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        wake();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      wakeRafRef.current = null;
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [filteredItems, reducedMotion]);

  const setCardPaused = (id: string, paused: boolean) => {
    const st = animStatesRef.current.get(id);
    if (st) st.pausedByUser = paused;
  };

  // Build filter tabs — ONLY show categories that currently have real data (hide Reading Notes when 0)
  const filterTabs: Array<{ key: FilterKey; label: string; count: number; dotHex?: string }> = [
    { key: 'all', label: isZh ? '全部' : 'All', count: publications.length },
    {
      key: 'published',
      label: isZh ? '已发表' : 'Published',
      count: publishedCount,
      dotHex: CATEGORY_META.published.colorHex,
    },
    {
      key: 'under-review',
      label: isZh ? '在投' : 'Under Review',
      count: underReviewCount,
      dotHex: CATEGORY_META['under-review'].colorHex,
    },
  ];
  if (readingNoteCount > 0) {
    filterTabs.push({
      key: 'reading-notes',
      label: isZh ? '阅读笔记' : 'Reading Notes',
      count: readingNoteCount,
      dotHex: CATEGORY_META['reading-notes'].colorHex,
    });
  }

  return (
    <div
      className="relative w-full min-h-[calc(100vh-4rem)]"
      style={{
        color: RESEARCH_GALLERY_PALETTE.ink,
      }}
    >
      {/* ====================================================================
          CONTEMPORARY SCIENCE MAGAZINE MASTHEAD (Compact, bold, immediate entry)
          ==================================================================== */}
      <header className="border-b border-[#19222C]/20">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10 pt-8 pb-6 md:pt-10 md:pb-7">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="font-sans font-extrabold tracking-[-0.04em] leading-[0.92] text-5xl sm:text-6xl md:text-[4.5rem] text-[#19222C] uppercase">
                RESEARCH<span style={{ color: RESEARCH_GALLERY_PALETTE.vermilion }}>.</span>
              </h1>
              <span className="font-mono text-xs sm:text-[0.8rem] tracking-[0.14em] uppercase text-[#19222C]/65">
                {isZh ? '02 / 科研画廊 · 2026' : '02 / ARCHIVE · 2026'}
              </span>
            </div>

            {/* Magazine Index Filter Bar */}
            <div className="flex flex-wrap items-center justify-between md:justify-end gap-x-6 gap-y-3">
              <nav
                aria-label={isZh ? '科研画廊分类筛选' : 'Research Gallery Filter'}
                className="flex flex-wrap items-center gap-x-5 gap-y-2"
              >
                {filterTabs.map((tab) => {
                  const active = activeFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setActiveFilter(tab.key)}
                      aria-pressed={active}
                      className={`cursor-pointer group inline-flex items-center gap-2 pb-1 font-mono text-xs uppercase tracking-[0.08em] border-b-2 transition-colors duration-150 ${
                        active
                          ? 'border-[#19222C] text-[#19222C] font-semibold'
                          : 'border-transparent text-[#19222C]/60 hover:text-[#19222C]'
                      }`}
                    >
                      {tab.dotHex && (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 inline-block shrink-0"
                          style={{ backgroundColor: tab.dotHex }}
                        />
                      )}
                      <span>{tab.label}</span>
                      <span className="text-[0.7rem] opacity-60">({tab.count})</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </header>

      {/* ====================================================================
          ASYMMETRIC EDITORIAL MAGAZINE GALLERY
          ==================================================================== */}
      <section
        aria-label={isZh ? '学术论文画廊' : 'Research Publication Gallery'}
        className="mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-10 pt-9 pb-20 md:pt-12 md:pb-24"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-8 gap-y-10 lg:gap-y-14 items-start">
          {filteredItems.map(({ pub, visual, destinationUrl }) => {
            const cat = CATEGORY_META[pub.publicationState];
            const authorSummary = formatConciseAuthors(pub);
            const isHero = visual.layoutVariant === 'hero-figure-top';
            const isMonolith = visual.layoutVariant === 'editorial-monolith';
            const isDarkCover = visual.surfaceHex === RESEARCH_GALLERY_PALETTE.cobalt;

            // When filtering down to a single category, keep balanced editorial column spans
            const gridSpanClass =
              activeFilter === 'all'
                ? visual.desktopGridClass
                : filteredItems.length === 1
                  ? 'lg:col-span-9 lg:col-start-2'
                  : 'lg:col-span-6';

            const offsetY =
              !isCompact && activeFilter === 'all' ? visual.offsetYDesktopPx : 0;

            return (
              /* LAYER 1: Static Asymmetric Grid Slot */
              <div
                key={pub.id}
                data-rg-id={pub.id}
                data-rg-state={pub.publicationState}
                ref={(el) => {
                  if (el) slotRefs.current.set(pub.id, el);
                  else slotRefs.current.delete(pub.id);
                }}
                className={`${gridSpanClass} transition-opacity duration-300`}
                style={{ marginTop: offsetY ? `${offsetY}px` : undefined }}
              >
                {/* Single pixel-snapped kinetic cover anchor (no nested GPU layer blur) */}
                <a
                  href={destinationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    ref={(el) => {
                      if (el) kineticRefs.current.set(pub.id, el);
                      else kineticRefs.current.delete(pub.id);
                    }}
                    onMouseEnter={() => setCardPaused(pub.id, true)}
                    onMouseLeave={() => setCardPaused(pub.id, false)}
                    onFocus={() => setCardPaused(pub.id, true)}
                    onBlur={() => setCardPaused(pub.id, false)}
                    className="rg-cover group relative block w-full overflow-hidden border transition-shadow duration-150 hover:shadow-[0_14px_34px_rgba(25,34,44,0.14)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#19222C]"
                    style={{
                      backgroundColor: visual.surfaceHex,
                      color: visual.inkHex,
                      borderColor: visual.borderHex,
                    }}
                  >
                    {/* Semantic Category Top Edge Stripe (Fixed: Published=Cobalt, Under Review=Vermilion, Notes=Acid Lime) */}
                    <div
                      aria-hidden="true"
                      className="h-2 w-full transition-opacity duration-300"
                      style={{
                        backgroundColor: cat.colorHex,
                        opacity: 'calc(0.86 + var(--rg-breath, 0) * 0.14)',
                      }}
                    />

                    {/* Subtle Breathing Editorial Tonal Wash (never dims text contrast!) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 transition-opacity duration-500"
                      style={{
                        background: isDarkCover
                          ? 'radial-gradient(circle at 85% 18%, rgba(211, 232, 77, 0.16), transparent 62%)'
                          : 'radial-gradient(circle at 82% 14%, rgba(255, 255, 255, 0.38), transparent 60%)',
                        opacity: 'calc(0.25 + var(--rg-breath, 0) * 0.65)',
                      }}
                    />

                    {/* ========================================================
                        COVER BODY — Layout Variants
                        ======================================================== */}
                    <div className="relative z-10 p-6 sm:p-8 flex flex-col gap-6">
                      {/* Top Magazine Folio Row: Issue No. + Semantic Classification Tag + Venue Year */}
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.72rem] tracking-[0.1em] uppercase">
                        <div className="flex items-center gap-2.5">
                          <span style={{ color: visual.mutedInkHex }}>{visual.issueNo}</span>
                          <span
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 font-semibold"
                            style={{
                              backgroundColor: cat.colorHex,
                              color: cat.onColorHex,
                            }}
                          >
                            {isZh ? cat.label.zh : cat.shortTag}
                          </span>
                        </div>
                        <span
                          className="font-semibold"
                          style={{ color: visual.mutedInkHex }}
                        >
                          {pub.venueShort}
                        </span>
                      </div>

                      {/* Layout Variant 1: Hero Figure Top -> Title Bottom (AMMR-Bench) */}
                      {isHero && (
                        <>
                          {visual.figureUrl && (
                            <figure className="space-y-2">
                              <div className="bg-white border border-[#19222C]/15 p-3 sm:p-4 overflow-hidden">
                                <img
                                  src={visual.figureUrl}
                                  width={visual.figureWidth}
                                  height={visual.figureHeight}
                                  alt={visual.figureAlt ? visual.figureAlt[locale] : pub.title}
                                  loading="eager"
                                  decoding="async"
                                  fetchPriority={isHero ? 'high' : 'auto'}
                                  className="w-full h-auto block object-contain"
                                />
                              </div>
                              {visual.figureCaption && (
                                <figcaption
                                  className="font-mono text-xs tracking-[0.04em] uppercase"
                                  style={{ color: visual.mutedInkHex }}
                                >
                                  {visual.figureCaption[locale]}
                                </figcaption>
                              )}
                            </figure>
                          )}

                          <div className="space-y-4">
                            <h2 className="display-serif font-semibold leading-[1.14] tracking-[-0.015em] text-2xl sm:text-3xl md:text-[2.15rem]">
                              {pub.title}
                            </h2>
                            <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                              <div className="space-y-1">
                                <div className="text-sm font-medium leading-snug">
                                  {authorSummary.lead}
                                  {authorSummary.hasEtAl ? ' et al.' : ''}
                                  <span
                                    className="ml-2 font-mono text-xs"
                                    style={{ color: visual.mutedInkHex }}
                                  >
                                    · {pub.authorPosition[locale]}
                                  </span>
                                </div>
                                <div
                                  className="font-mono text-[0.8rem]"
                                  style={{ color: visual.mutedInkHex }}
                                >
                                  {pub.venue}
                                </div>
                              </div>
                              <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.1em] font-semibold shrink-0">
                                <span>{visual.externalLabel}</span>
                                <span
                                  aria-hidden="true"
                                  className="inline-block transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                                >
                                  ↗
                                </span>
                              </div>
                            </div>
                          </div>
                        </>
                      )}

                      {/* Layout Variant 2: Editorial Poster — Title Top -> Figure Plate Middle -> Meta Bottom (CSC 2026) */}
                      {!isHero && !isMonolith && (
                        <>
                          <h2 className="display-serif font-semibold leading-[1.14] tracking-[-0.015em] text-2xl sm:text-[1.75rem] md:text-[1.95rem]">
                            {pub.title}
                          </h2>

                          {visual.figureUrl && (
                            <figure className="space-y-2">
                              <div className="bg-white border border-[#19222C]/20 p-2.5 sm:p-3 overflow-hidden">
                                <img
                                  src={visual.figureUrl}
                                  width={visual.figureWidth}
                                  height={visual.figureHeight}
                                  alt={visual.figureAlt ? visual.figureAlt[locale] : pub.title}
                                  loading="eager"
                                  decoding="async"
                                  fetchPriority={isHero ? 'high' : 'auto'}
                                  className="w-full h-auto block object-contain"
                                />
                              </div>
                              {visual.figureCaption && (
                                <figcaption
                                  className="font-mono text-xs tracking-[0.04em] uppercase"
                                  style={{ color: visual.mutedInkHex }}
                                >
                                  {visual.figureCaption[locale]}
                                </figcaption>
                              )}
                            </figure>
                          )}

                          <div className="flex flex-wrap items-end justify-between gap-4 pt-1">
                            <div className="space-y-1">
                              <div className="text-sm font-medium leading-snug">
                                {authorSummary.lead}
                                {authorSummary.hasEtAl ? ' et al.' : ''}
                                <span
                                  className="ml-2 font-mono text-xs"
                                  style={{ color: visual.mutedInkHex }}
                                >
                                  · {pub.authorPosition[locale]}
                                </span>
                              </div>
                              <div
                                className="font-mono text-[0.74rem]"
                                style={{ color: visual.mutedInkHex }}
                              >
                                {pub.venue}
                              </div>
                            </div>
                            <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.1em] font-semibold shrink-0">
                              <span>{visual.externalLabel}</span>
                              <span
                                aria-hidden="true"
                                className="inline-block transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                              >
                                ↗
                              </span>
                            </div>
                          </div>
                        </>
                      )}

                      {/* Layout Variant 3: Asymmetric Horizontal Spread — Figure Left + Editorial Text Right (IEEE SMC 2026) */}
                      {isMonolith && (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-7 items-center">
                          {visual.figureUrl && (
                            <figure className="md:col-span-6 space-y-2">
                              <div className="bg-white border border-[#19222C]/25 p-2.5 sm:p-3 overflow-hidden">
                                <img
                                  src={visual.figureUrl}
                                  width={visual.figureWidth}
                                  height={visual.figureHeight}
                                  alt={visual.figureAlt ? visual.figureAlt[locale] : pub.title}
                                  loading="eager"
                                  decoding="async"
                                  fetchPriority={isHero ? 'high' : 'auto'}
                                  className="w-full h-auto block object-contain"
                                />
                              </div>
                              {visual.figureCaption && (
                                <figcaption
                                  className="font-mono text-xs tracking-[0.04em] uppercase"
                                  style={{ color: visual.mutedInkHex }}
                                >
                                  {visual.figureCaption[locale]}
                                </figcaption>
                              )}
                            </figure>
                          )}

                          <div
                            className={`${
                              visual.figureUrl ? 'md:col-span-6' : 'md:col-span-12'
                            } flex flex-col justify-between gap-5`}
                          >
                            <div className="space-y-3">
                              <div
                                className="font-mono text-[0.7rem] tracking-[0.12em] uppercase leading-relaxed"
                                style={{ color: RESEARCH_GALLERY_PALETTE.violet }}
                              >
                                {pub.venue}
                              </div>
                              <h2 className="display-serif text-2xl sm:text-[1.8rem] md:text-[1.95rem] font-semibold leading-[1.15] tracking-[-0.015em]">
                                {pub.title}
                              </h2>
                            </div>

                            <div className="pt-3 border-t border-[#F5F3EC]/25 flex flex-wrap items-end justify-between gap-4">
                              <div className="space-y-1 text-sm">
                                <div className="font-medium leading-snug">
                                  {authorSummary.lead}
                                  {authorSummary.hasEtAl ? ' et al.' : ''}
                                </div>
                                <div
                                  className="font-mono text-xs"
                                  style={{ color: RESEARCH_GALLERY_PALETTE.violet }}
                                >
                                  {pub.authorPosition[locale]}
                                </div>
                              </div>
                              <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-[0.1em] font-semibold">
                                <span>{visual.externalLabel}</span>
                                <span
                                  aria-hidden="true"
                                  className="inline-block transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                                >
                                  ↗
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* ====================================================================
          DEV-ONLY LIVE TUNING PANEL (visible ONLY when ?debug=1 is in URL)
          ==================================================================== */}
      {debugMode && (
        <aside className="fixed bottom-5 right-5 z-50 w-64 border border-[#19222C] bg-[#19222C] text-[#F1EEE5] p-4 shadow-2xl space-y-3 font-mono text-[0.7rem]">
          <div className="flex items-center justify-between text-[#D3E84D] font-semibold">
            <span>RESEARCH GALLERY DEBUG</span>
            <button
              type="button"
              onClick={() => setTuning(DEFAULT_RESEARCH_GALLERY_TUNING)}
              className="cursor-pointer underline text-[#F1EEE5]/75 hover:text-white"
            >
              Reset
            </button>
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Breath Intensity</span>
              <span>{tuning.breathIntensity.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={tuning.breathIntensity}
              onChange={(e) =>
                setTuning((p) => ({ ...p, breathIntensity: parseFloat(e.target.value) }))
              }
              className="w-full accent-[#D3E84D]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Drift Amplitude</span>
              <span>{tuning.driftAmplitudeScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={tuning.driftAmplitudeScale}
              onChange={(e) =>
                setTuning((p) => ({ ...p, driftAmplitudeScale: parseFloat(e.target.value) }))
              }
              className="w-full accent-[#D3E84D]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Scroll Parallax</span>
              <span>{tuning.parallaxScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0}
              max={2}
              step={0.05}
              value={tuning.parallaxScale}
              onChange={(e) =>
                setTuning((p) => ({ ...p, parallaxScale: parseFloat(e.target.value) }))
              }
              className="w-full accent-[#D3E84D]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Cycle Speed</span>
              <span>{tuning.speedScale.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={2.5}
              step={0.05}
              value={tuning.speedScale}
              onChange={(e) =>
                setTuning((p) => ({ ...p, speedScale: parseFloat(e.target.value) }))
              }
              className="w-full accent-[#D3E84D]"
            />
          </label>
        </aside>
      )}
    </div>
  );
}
