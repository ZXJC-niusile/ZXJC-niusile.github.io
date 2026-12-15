import { useEffect, useRef, useState } from 'react';
import { localizePath, type Locale } from '../../i18n/ui';

export interface HomeKineticHeroProps {
  locale: Locale;
  institution: string;
  location: string;
  intro: string;
  tibetanGreeting: string;
  mergedPrs: number;
  projectCount: number;
  publicationCount: number;
}

interface AxisItem {
  id: string;
  index: string;
  label: string;
  accent: string;
  accentSoft: string;
  zhNote: string;
  enNote: string;
}

const RESEARCH_AXES: AxisItem[] = [
  {
    id: 'multimodal',
    index: '01',
    label: 'Multimodal AI',
    accent: '#4055D8',
    accentSoft: 'rgba(64, 85, 216, 0.10)',
    zhNote: '多模态长期记忆修正（AMMR-Bench）与从零构建视觉语言模型（Start-MLLM）',
    enNote: 'Evidence-grounded multimodal memory revision (AMMR-Bench) & VLM systems (Start-MLLM)',
  },
  {
    id: 'agentic',
    index: '02',
    label: 'Agentic Systems',
    accent: '#E65B46',
    accentSoft: 'rgba(230, 91, 70, 0.11)',
    zhNote: '多智能体辩论与偏好优化（CSC 2026）、确定性工程工具链（OfferGet）',
    enNote: 'Multi-agent debate & offline DPO (CSC 2026), deterministic agent toolchains (OfferGet)',
  },
  {
    id: 'efficient',
    index: '03',
    label: 'Efficient AI',
    accent: '#B5904B',
    accentSoft: 'rgba(214, 183, 122, 0.18)',
    zhNote: '离散流匹配图生成（GammaGL DeFoG）与本地推理流水线（DobStudio）',
    enNote: 'Discrete flow matching for graph generation (GammaGL DeFoG) & local inference (DobStudio)',
  },
];

const ZXJC_LETTERS = ['Z', 'X', 'J', 'C'] as const;

export default function HomeKineticHero({
  locale,
  institution,
  location,
  intro,
  tibetanGreeting,
  mergedPrs,
  projectCount,
  publicationCount,
}: HomeKineticHeroProps) {
  const isZh = locale === 'zh';
  const [activeAxisIdx, setActiveAxisIdx] = useState<number>(0);
  const [hoveredLetter, setHoveredLetter] = useState<number | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const ghostLayerRef = useRef<HTMLDivElement | null>(null);
  const brandLayerRef = useRef<HTMLDivElement | null>(null);
  const coordsLayerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mqReduced.matches) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = 0;
    let running = false;

    const tick = () => {
      const dx = targetX - currentX;
      const dy = targetY - currentY;
      currentX += dx * 0.1;
      currentY += dy * 0.1;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const snap = (v: number) => Math.round(v * dpr) / dpr;

      if (ghostLayerRef.current) {
        ghostLayerRef.current.style.transform = `translate(${snap(currentX * 16)}px, ${snap(currentY * 11)}px)`;
      }
      if (brandLayerRef.current) {
        brandLayerRef.current.style.transform = `translate(${snap(-currentX * 10)}px, ${snap(-currentY * 7)}px)`;
      }
      if (coordsLayerRef.current) {
        coordsLayerRef.current.style.transform = `translate(${snap(currentX * 6)}px, ${snap(currentY * 5)}px)`;
      }

      if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const kick = () => {
      if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      targetX = Math.max(-1, Math.min(1, nx));
      targetY = Math.max(-1, Math.min(1, ny));
      kick();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      kick();
    };

    const el = sectionRef.current;
    el?.addEventListener('pointermove', onPointerMove, { passive: true });
    el?.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      el?.removeEventListener('pointermove', onPointerMove);
      el?.removeEventListener('pointerleave', onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const activeAxis = RESEARCH_AXES[activeAxisIdx];

  return (
    <section
      ref={sectionRef}
      aria-labelledby="studio-hero-title"
      className="relative z-10 min-h-[78vh] md:min-h-[84vh] flex flex-col justify-between pt-14 pb-10 md:pt-20 md:pb-14 overflow-x-clip"
    >
      {/* Subtle architectural editorial grid hairlines (transparent, no box) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="hidden lg:block absolute top-0 bottom-0 left-[62%] w-px"
          style={{ background: 'linear-gradient(180deg, rgba(23,25,31,0) 0%, rgba(23,25,31,0.09) 22%, rgba(23,25,31,0.09) 82%, rgba(23,25,31,0) 100%)' }}
        />
        <div
          className="absolute left-0 right-0 top-[26%] h-px"
          style={{ background: 'linear-gradient(90deg, rgba(23,25,31,0) 0%, rgba(23,25,31,0.07) 18%, rgba(23,25,31,0.07) 82%, rgba(23,25,31,0) 100%)' }}
        />
      </div>

      <div className="studio-shell relative flex-1 flex flex-col justify-between gap-10 md:gap-12">
        {/* Top Masthead Strip */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-[var(--hairline)] pb-4 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--muted)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[var(--ink)] font-semibold">
              {isZh ? '扎西尖措 · JIANCUO ZHAXI' : 'JIANCUO ZHAXI · 扎西尖措'}
            </span>
            <span aria-hidden="true" className="text-[var(--hairline-strong)]">/</span>
            <span>{institution}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-[var(--muted)]/85 normal-case tracking-normal text-xs">
              {tibetanGreeting}
            </span>
            <span>{location}</span>
          </div>
        </div>

        {/* Center Monumental Kinetic Typography Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-end py-2 md:py-4">
          {/* Primary Kinetic Letterform Sculpture (Left / Dominant 8 cols) */}
          <div className="lg:col-span-8 relative">
            {/* Ghost wireframe echo layer driven by pointer parallax */}
            <div
              ref={ghostLayerRef}
              aria-hidden="true"
              className="pointer-events-none select-none absolute -top-3 left-2 sm:left-4 md:-top-5 md:left-6 font-sans font-extrabold uppercase leading-[0.82] tracking-[-0.065em] text-[clamp(4.6rem,15.5vw,11.6rem)]"
              style={{
                color: 'transparent',
                WebkitTextStroke: '1.25px rgba(64, 85, 216, 0.24)',
              }}
            >
              ZXJC
            </div>

            {/* Primary Accessible H1 (#studio-hero-title) */}
            <h1
              id="studio-hero-title"
              className="relative m-0 font-sans font-extrabold uppercase leading-[0.82] tracking-[-0.065em] text-[clamp(4.6rem,15.5vw,11.6rem)] text-[var(--ink)] select-none"
            >
              <span className="inline-flex items-baseline">
                {ZXJC_LETTERS.map((char, idx) => {
                  const isActive = hoveredLetter === idx;
                  return (
                    <span
                      key={char}
                      onMouseEnter={() => setHoveredLetter(idx)}
                      onMouseLeave={() => setHoveredLetter(null)}
                      className="inline-block transition-transform duration-300 ease-out cursor-default"
                      style={{
                        transform: isActive ? 'translateY(-8px)' : 'translateY(0px)',
                        color: isActive ? activeAxis.accent : 'var(--ink)',
                      }}
                    >
                      {char}
                    </span>
                  );
                })}
                <span
                  aria-hidden="true"
                  className="inline-block ml-0.5 transition-colors duration-300"
                  style={{ color: '#E65B46' }}
                >
                  .
                </span>
              </span>
              <span className="sr-only">
                {isZh ? ' 松鹤猫院 — 扎西尖措的个人数字空间' : ' 松鹤猫院 — Jiancuo Zhaxi Personal Digital Space'}
              </span>
            </h1>

            {/* Interlocking Brand Calligraphy Layer (Counter-parallax) */}
            <div
              ref={brandLayerRef}
              className="mt-3 md:mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-2 pl-0.5 md:pl-1"
            >
              <span className="display-serif text-[clamp(2.2rem,5.2vw,4.25rem)] leading-none tracking-[0.06em] text-[var(--ink)]">
                松鹤猫院
              </span>
              <span className="h-px w-10 sm:w-16 bg-[var(--hairline-strong)] self-center" aria-hidden="true" />
              <span className="font-mono text-xs sm:text-[13px] tracking-[0.14em] uppercase text-[var(--muted)]">
                {isZh ? '个人数字空间 · LIVING EDITORIAL' : 'PERSONAL DIGITAL SPACE · LIVING EDITORIAL'}
              </span>
            </div>
          </div>

          {/* Right Spatial Column — Editorial Colophon & Future 3D Doll Volume Slot */}
          <div ref={coordsLayerRef} className="lg:col-span-4 lg:pl-6 flex flex-col justify-between gap-6">
            {/* Architectural index strip */}
            <div className="flex items-center justify-between border-t border-[var(--hairline-strong)] pt-3.5 font-mono text-[11px] uppercase tracking-[0.15em] text-[var(--muted)]">
              <span>{isZh ? '数字志 · VOL. 01' : 'EDITION · VOL. 01'}</span>
              <span className="text-[var(--accent)]">
                {publicationCount} {isZh ? '篇论文' : 'PAPERS'} · {mergedPrs} PRs
              </span>
            </div>

            <p className="text-sm sm:text-[15px] text-[var(--ink-secondary)] leading-[1.75] m-0">
              {intro}
            </p>

            {/* Interactive 3-Axis Research Focus Switcher */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {RESEARCH_AXES.map((axis, idx) => {
                  const selected = idx === activeAxisIdx;
                  return (
                    <button
                      key={axis.id}
                      type="button"
                      onMouseEnter={() => setActiveAxisIdx(idx)}
                      onFocus={() => setActiveAxisIdx(idx)}
                      onClick={() => setActiveAxisIdx(idx)}
                      className="group relative pb-1 font-mono text-xs tracking-[0.06em] transition-colors cursor-pointer bg-transparent border-0 p-0"
                      style={{
                        color: selected ? axis.accent : 'var(--muted)',
                        fontWeight: selected ? 600 : 400,
                      }}
                    >
                      <span className="opacity-60 mr-1">{axis.index}</span>
                      <span>{axis.label}</span>
                      <span
                        aria-hidden="true"
                        className="absolute left-0 right-0 bottom-0 h-[1.5px] transition-opacity duration-200"
                        style={{
                          backgroundColor: axis.accent,
                          opacity: selected ? 1 : 0,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
              <p
                className="min-h-[2.6em] text-xs leading-relaxed text-[var(--muted)] border-l-2 pl-3 transition-colors duration-200 m-0"
                style={{ borderColor: activeAxis.accent }}
              >
                {isZh ? activeAxis.zhNote : activeAxis.enNote}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Editorial Chapter Index Ribbon (No pills, pure editorial links) */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--hairline-strong)] pt-4">
          <nav
            aria-label={isZh ? '首页快速索引' : 'Home section index'}
            className="flex flex-wrap items-center gap-x-7 gap-y-2 font-mono text-xs tracking-[0.1em] uppercase"
          >
            <a
              href={localizePath('/projects/', locale)}
              className="group inline-flex items-baseline gap-2 text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
            >
              <span className="text-[10px] text-[var(--muted)]">01</span>
              <span className="font-semibold">{isZh ? `项目与开源 (${projectCount})` : `Projects (${projectCount})`}</span>
              <span aria-hidden="true" className="text-[var(--muted)] group-hover:translate-x-0.5 transition-transform">→</span>
            </a>
            <a
              href={localizePath('/research/', locale)}
              className="group inline-flex items-baseline gap-2 text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
            >
              <span className="text-[10px] text-[var(--muted)]">02</span>
              <span>{isZh ? '科研画廊' : 'Research'}</span>
              <span aria-hidden="true" className="text-[var(--muted)] group-hover:translate-x-0.5 transition-transform">→</span>
            </a>
            <a
              href={localizePath('/life/', locale)}
              className="group inline-flex items-baseline gap-2 text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
            >
              <span className="text-[10px] text-[var(--muted)]">03</span>
              <span>{isZh ? '个人生活' : 'Life'}</span>
              <span aria-hidden="true" className="text-[var(--muted)] group-hover:translate-x-0.5 transition-transform">→</span>
            </a>
            <a
              href="/en/cv/"
              data-cv-link="true"
              className="group inline-flex items-baseline gap-2 text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
            >
              <span className="text-[10px] text-[var(--muted)]">04</span>
              <span>{isZh ? '个人简历 CV' : 'Curriculum Vitae'}</span>
              <span aria-hidden="true" className="text-[var(--muted)] group-hover:translate-x-0.5 transition-transform">→</span>
            </a>
          </nav>

          <a
            href="#site-panorama"
            className="hidden sm:inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--muted)] hover:text-[var(--ink)] transition-colors"
          >
            <span>{isZh ? '向下翻阅' : 'SCROLL EDITION'}</span>
            <span aria-hidden="true">↓</span>
          </a>
        </div>
      </div>
    </section>
  );
}
