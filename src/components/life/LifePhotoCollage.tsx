import { useEffect, useMemo, useRef, useState } from 'react';
import type { LifeCollagePhoto } from '../../data/lifeArchive';

export interface LifePhotoCollageProps {
  photos: LifeCollagePhoto[];
  locale: 'zh' | 'en';
}

const LOADING_CHARS = ['L', 'o', 'a', 'd', 'i', 'n', 'g', '.', '.', '.'] as const;

const TRACK_OFFSETS_DESKTOP = [-36, 48, -18, 64, 14] as const;
const TRACK_PARALLAX_SPEEDS = [-0.055, 0.05, -0.025, 0.065, -0.04] as const;

/** Greedy height-balanced distribution across N irregular tracks so collage ends cleanly */
function distributePhotos(photos: LifeCollagePhoto[], trackCount: number): LifeCollagePhoto[][] {
  const tracks: LifeCollagePhoto[][] = Array.from({ length: trackCount }, () => []);
  const heights = new Array<number>(trackCount).fill(0);

  for (const photo of photos) {
    let minIdx = 0;
    for (let i = 1; i < trackCount; i++) {
      if (heights[i] < heights[minIdx]) minIdx = i;
    }
    tracks[minIdx].push(photo);
    // Relative vertical footprint proportional to 1 / aspectRatio
    heights[minIdx] += 1 / Math.max(0.45, photo.ratio);
  }
  return tracks;
}

export default function LifePhotoCollage({ photos, locale }: LifePhotoCollageProps) {
  const isZh = locale === 'zh';

  // Responsive track count (5 desktop, 3 tablet, 2 mobile)
  const [trackCount, setTrackCount] = useState<number>(5);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [inView, setInView] = useState<boolean>(true);

  // Kinetic Loading... state: visibleCount (0..10)
  const [visibleCount, setVisibleCount] = useState<number>(LOADING_CHARS.length);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setInView(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncLayout = () => {
      setReducedMotion(mqReduced.matches);
      const w = window.innerWidth;
      if (w >= 1180) setTrackCount(5);
      else if (w >= 768) setTrackCount(3);
      else setTrackCount(2);
    };
    syncLayout();
    mqReduced.addEventListener('change', syncLayout);
    window.addEventListener('resize', syncLayout, { passive: true });
    return () => {
      mqReduced.removeEventListener('change', syncLayout);
      window.removeEventListener('resize', syncLayout);
    };
  }, []);

  const tracks = useMemo(() => distributePhotos(photos, trackCount), [photos, trackCount]);

  // Rhythmic elastic character pop-in -> hold -> reverse delete -> rest loop (only while visible & motion allowed)
  useEffect(() => {
    if (reducedMotion) {
      setVisibleCount(LOADING_CHARS.length);
      return;
    }
    if (!inView) return;

    let phase: 'in' | 'hold' | 'out' | 'rest' = 'in';
    let count = 0;
    let timerId = 0;
    setVisibleCount(0);

    const step = () => {
      if (document.hidden) {
        timerId = window.setTimeout(step, 400);
        return;
      }
      if (phase === 'in') {
        count += 1;
        setVisibleCount(count);
        if (count >= LOADING_CHARS.length) {
          phase = 'hold';
          timerId = window.setTimeout(step, 1450);
        } else {
          const delay = count >= 7 ? 115 : 88;
          timerId = window.setTimeout(step, delay);
        }
      } else if (phase === 'hold') {
        phase = 'out';
        timerId = window.setTimeout(step, 70);
      } else if (phase === 'out') {
        count -= 1;
        setVisibleCount(count);
        if (count <= 0) {
          phase = 'rest';
          timerId = window.setTimeout(step, 420);
        } else {
          timerId = window.setTimeout(step, 64);
        }
      } else {
        phase = 'in';
        timerId = window.setTimeout(step, 80);
      }
    };

    timerId = window.setTimeout(step, 260);
    return () => window.clearTimeout(timerId);
  }, [reducedMotion, inView]);

  // Scroll-driven depth parallax across tracks: wakes on scroll, sleeps immediately upon settling (0 idle CPU)
  useEffect(() => {
    if (reducedMotion || !inView) return;

    let rafId = 0;
    let running = false;
    const currentOffsets = new Array<number>(5).fill(0);
    const lastSnapped = new Array<number>(5).fill(NaN);

    const tick = () => {
      if (document.hidden) {
        running = false;
        return;
      }
      const scrollY = window.scrollY;
      const dpr = window.devicePixelRatio || 1;
      let anyMoving = false;

      for (let i = 0; i < trackRefs.current.length; i++) {
        const el = trackRefs.current[i];
        if (!el) continue;
        const speed = TRACK_PARALLAX_SPEEDS[i % TRACK_PARALLAX_SPEEDS.length];
        const target = Math.max(-52, Math.min(52, scrollY * speed));
        const delta = target - currentOffsets[i];
        if (Math.abs(delta) > 0.15) {
          currentOffsets[i] += delta * 0.14;
          anyMoving = true;
        } else {
          currentOffsets[i] = target;
        }
        const snapped = Math.round(currentOffsets[i] * dpr) / dpr;
        if (snapped !== lastSnapped[i]) {
          lastSnapped[i] = snapped;
          el.style.transform = `translateY(${snapped}px)`;
        }
      }

      if (anyMoving) {
        rafId = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (!running && !document.hidden) {
        running = true;
        rafId = requestAnimationFrame(tick);
      }
    };

    wake();
    window.addEventListener('scroll', wake, { passive: true });
    return () => {
      window.removeEventListener('scroll', wake);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, trackCount, inView]);

  return (
    <section
      ref={containerRef}
      data-life-collage
      aria-label={isZh ? '生活影像拼贴空间' : 'Life Photographic Collage'}
      className="relative w-full -mt-[62px] lg:-mt-[70px] bg-transparent overflow-x-clip"
    >
      {/* ====================================================================
          LAYER 1: FULL-BLEED IRREGULAR 39-PHOTO ART COLLAGE WALL
          ==================================================================== */}
      <div className="relative w-full px-1.5 sm:px-3 pt-16 sm:pt-20 pb-16 sm:pb-24 overflow-hidden">
        <div
          className="grid gap-2 sm:gap-3.5 items-start"
          style={{ gridTemplateColumns: `repeat(${trackCount}, minmax(0, 1fr))` }}
        >
          {tracks.map((trackPhotos, tIdx) => {
            const topOffset =
              trackCount >= 5
                ? TRACK_OFFSETS_DESKTOP[tIdx % TRACK_OFFSETS_DESKTOP.length]
                : tIdx % 2 === 1
                  ? 32
                  : -10;

            return (
              <div
                key={`track-${trackCount}-${tIdx}`}
                ref={(el) => {
                  trackRefs.current[tIdx] = el;
                }}
                className="flex flex-col"
                style={{ marginTop: `${topOffset}px` }}
              >
                {trackPhotos.map((photo, pIdx) => {
                  const isFirstFold = pIdx === 0;
                  const mobileSrc = photo.src.replace('/images/life/', '/images/life/480/');
                  const zClass =
                    photo.depth === 2 ? 'z-20' : photo.depth === 1 ? 'z-10' : 'z-0';
                  const overlapMargin = pIdx === 0 ? 0 : photo.overlapY;

                  return (
                    <figure
                      key={photo.id}
                      data-life-photo={photo.id}
                      className={`life-photo-tile group relative ${zClass} hover:z-30 transition-[transform,filter] duration-300 ease-out`}
                      style={{
                        marginTop: `${overlapMargin}px`,
                        width: `${Math.round(photo.widthScale * 100)}%`,
                        marginLeft: `${photo.shiftX}px`,
                        transform: `rotate(${photo.rotateDeg}deg)`,
                      }}
                    >
                      <div
                        className="relative overflow-hidden bg-[#EFECE4] shadow-[0_14px_38px_rgba(32,33,30,0.28)] ring-1 ring-[#20211E]/10"
                        style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
                      >
                        <img
                          src={photo.src}
                          srcSet={`${mobileSrc} 480w, ${photo.src} ${photo.width}w`}
                          sizes="(max-width: 767px) 52vw, (max-width: 1179px) 34vw, 22vw"
                          width={photo.width}
                          height={photo.height}
                          alt={
                            isZh
                              ? `梅西与阿根廷生活影像 ${photo.id.replace('messi-', '#')}`
                              : `Messi & Argentina archive frame ${photo.id.replace('messi-', '#')}`
                          }
                          loading={isFirstFold ? 'eager' : 'lazy'}
                          decoding="async"
                          fetchPriority={pIdx === 0 && tIdx === 2 ? 'high' : 'auto'}
                          className="w-full h-full block object-cover brightness-[0.88] contrast-[1.04] saturate-[1.06] group-hover:brightness-[1.05] group-hover:saturate-[1.12] transition-[filter] duration-300"
                        />
                      </div>
                    </figure>
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Silver Editorial Atmospheric Edge Blend & Subtle Photo Contrast Veil (preserves original Messi photo colors + legible Silver top header & white Loading...) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30"
          style={{
            background:
              'radial-gradient(ellipse 68% 48% at 50% 48%, rgba(32, 33, 30, 0.22) 0%, rgba(32, 33, 30, 0.08) 72%, rgba(248, 246, 240, 0.14) 100%), linear-gradient(to bottom, rgba(248, 246, 240, 0.92) 0%, rgba(248, 246, 240, 0.55) 4.5%, rgba(248, 246, 240, 0) 11%, rgba(248, 246, 240, 0) 89%, rgba(248, 246, 240, 0.92) 100%)',
          }}
        />
      </div>

      {/* ====================================================================
          LAYER 2: OVERSIZED TRANSLUCENT BOLD WHITE "Loading..." CENTERPIECE
          (Artistic life-state expression — no spinner, no %, no cursor, no extra copy)
          ==================================================================== */}
      <div className="pointer-events-none absolute inset-0 z-40">
        <div className="sticky top-0 h-[100svh] w-full flex items-center justify-center px-4">
          <h1
            aria-label="Loading..."
            className="select-none font-sans font-black tracking-[-0.045em] leading-none text-[clamp(3.6rem,13vw,11.5rem)] text-white/[0.72] drop-shadow-[0_14px_48px_rgba(0,0,0,0.48)]"
          >
            <span className="inline-flex items-baseline" aria-hidden="true">
              {LOADING_CHARS.map((ch, idx) => {
                const isVisible = idx < visibleCount;
                return (
                  <span
                    key={`${ch}-${idx}`}
                    className={`life-loading-char inline-block ${
                      isVisible ? 'is-visible' : 'is-hidden'
                    }`}
                  >
                    {ch}
                  </span>
                );
              })}
            </span>
          </h1>
        </div>
      </div>

      <style>{`
        .life-photo-tile:hover {
          transform: rotate(0deg) scale(1.03) !important;
        }
        .life-loading-char {
          will-change: transform, opacity;
          transition:
            transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1),
            opacity 210ms ease-out;
        }
        .life-loading-char.is-visible {
          opacity: 1;
          transform: translateY(0) scale(1);
        }
        .life-loading-char.is-hidden {
          opacity: 0;
          transform: translateY(24px) scale(0.38);
          transition:
            transform 190ms cubic-bezier(0.55, 0.06, 0.68, 0.19),
            opacity 150ms ease-in;
        }
        @media (prefers-reduced-motion: reduce) {
          .life-photo-tile:hover {
            transform: none !important;
          }
          .life-loading-char {
            transition: none !important;
            opacity: 1 !important;
            transform: none !important;
          }
        }
      `}</style>
    </section>
  );
}
