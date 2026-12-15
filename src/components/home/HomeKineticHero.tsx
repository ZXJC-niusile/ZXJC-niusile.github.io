import { useEffect, useRef, useState } from 'react';
import type { Locale } from '../../i18n/ui';

export interface HomeKineticHeroProps {
  locale: Locale;
  institution: string;
  location: string;
  intro: string;
  tibetanGreeting: string;
}

interface AxisItem {
  id: string;
  label: string;
  accent: string;
  zhNote: string;
  enNote: string;
}

const RESEARCH_AXES: AxisItem[] = [
  {
    id: 'multimodal',
    label: 'Multimodal AI',
    accent: '#4055D8',
    zhNote: '多模态长期记忆修正（AMMR-Bench）与视觉语言模型系统（Start-MLLM）',
    enNote: 'Multimodal long-term memory revision (AMMR-Bench) & VLM systems (Start-MLLM)',
  },
  {
    id: 'agentic',
    label: 'Agentic Systems',
    accent: '#E65B46',
    zhNote: '多智能体辩论与离线偏好优化（CSC 2026）、确定性工程工具链（OfferGet）',
    enNote: 'Multi-agent debate & offline DPO (CSC 2026), deterministic agent tools (OfferGet)',
  },
  {
    id: 'efficient',
    label: 'Efficient AI',
    accent: '#9E7835',
    zhNote: '离散流匹配图生成（GammaGL DeFoG）与本地音视频推理流水线（DobStudio）',
    enNote: 'Discrete flow matching for graphs (GammaGL DeFoG) & local inference (DobStudio)',
  },
];

const ZXJC_LETTERS = ['Z', 'X', 'J', 'C'] as const;

export default function HomeKineticHero({
  locale,
  institution,
  location,
  intro,
  tibetanGreeting,
}: HomeKineticHeroProps) {
  const isZh = locale === 'zh';
  const [activeAxisIdx, setActiveAxisIdx] = useState<number>(0);
  const [hoveredLetter, setHoveredLetter] = useState<number | null>(null);

  const sectionRef = useRef<HTMLElement | null>(null);
  const ghostLayerRef = useRef<HTMLDivElement | null>(null);
  const brandLayerRef = useRef<HTMLDivElement | null>(null);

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
        ghostLayerRef.current.style.transform = `translate(${snap(currentX * 16)}px, ${snap(currentY * 10)}px)`;
      }
      if (brandLayerRef.current) {
        brandLayerRef.current.style.transform = `translate(${snap(-currentX * 9)}px, ${snap(-currentY * 6)}px)`;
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
      targetX = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width - 0.5) * 2));
      targetY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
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
      className="relative z-10 pt-8 pb-10 sm:pt-12 sm:pb-14 md:pt-14 md:pb-16 overflow-x-clip"
    >
      <div className="studio-shell">
        {/* ROW 1: Full-Width Monumental Swiss Type Lockup (ZXJC. + 松鹤猫院) */}
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 md:gap-8">
          <div className="relative">
            {/* Pointer-reactive wireframe echo layer */}
            <div
              ref={ghostLayerRef}
              aria-hidden="true"
              className="pointer-events-none select-none absolute -top-2 left-2 sm:-top-3 sm:left-4 md:-top-4 md:left-5 font-sans font-black uppercase leading-[0.8] tracking-[-0.07em] text-[clamp(4.8rem,17vw,13.2rem)]"
              style={{
                color: 'transparent',
                WebkitTextStroke: '1.35px rgba(64, 85, 216, 0.28)',
              }}
            >
              ZXJC
            </div>

            <h1
              id="studio-hero-title"
              className="relative m-0 font-sans font-black uppercase leading-[0.8] tracking-[-0.07em] text-[clamp(4.8rem,17vw,13.2rem)] text-[var(--ink)] select-none"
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
                        transform: isActive ? 'translateY(-10px)' : 'translateY(0px)',
                        color: isActive ? activeAxis.accent : 'var(--ink)',
                      }}
                    >
                      {char}
                    </span>
                  );
                })}
                <span aria-hidden="true" className="inline-block ml-0.5 text-[#E65B46]">
                  .
                </span>
              </span>
              <span className="sr-only">
                {isZh ? ' 松鹤猫院 — 扎西尖措' : ' 松鹤猫院 — Jiancuo Zhaxi'}
              </span>
            </h1>
          </div>

          {/* Right-Anchored Oversized Chinese Calligraphy + Identity */}
          <div
            ref={brandLayerRef}
            className="flex flex-row md:flex-col items-baseline md:items-end justify-between md:justify-end gap-3 md:gap-2 pb-1 md:pb-2"
          >
            <div className="display-serif text-[clamp(2.5rem,7vw,5.4rem)] leading-[0.92] tracking-[0.04em] text-[var(--ink)]">
              松鹤猫院
            </div>
            <div className="flex flex-col items-end gap-0.5 text-right">
              <span className="text-sm sm:text-base font-semibold text-[var(--ink)]">
                {isZh ? '扎西尖措 · Jiancuo Zhaxi' : 'Jiancuo Zhaxi · 扎西尖措'}
              </span>
              <span className="text-xs sm:text-sm text-[var(--muted)]" lang="bo">
                {tibetanGreeting}
              </span>
            </div>
          </div>
        </div>

        {/* ROW 2: Wide Editorial Statement + Interactive Research Focus (Full Horizontal Utilization) */}
        <div className="mt-7 sm:mt-9 md:mt-11 pt-6 sm:pt-7 border-t-2 border-[var(--ink)] grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          {/* Dominant Wide Statement (7 cols — large, effortless reading) */}
          <div className="lg:col-span-7 space-y-3">
            <p className="text-lg sm:text-xl md:text-[1.42rem] font-normal text-[var(--ink)] leading-[1.62] tracking-[-0.01em] m-0">
              {intro}
            </p>
            <p className="text-sm sm:text-[15px] text-[var(--muted)] m-0">
              {institution} · {location}
            </p>
          </div>

          {/* Interactive Research Focus Switcher (5 cols — bold editorial scale, zero tiny mono) */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
              {RESEARCH_AXES.map((axis, idx) => {
                const selected = idx === activeAxisIdx;
                return (
                  <button
                    key={axis.id}
                    type="button"
                    onMouseEnter={() => setActiveAxisIdx(idx)}
                    onFocus={() => setActiveAxisIdx(idx)}
                    onClick={() => setActiveAxisIdx(idx)}
                    className="relative pb-1.5 text-lg sm:text-xl font-bold tracking-[-0.02em] transition-colors cursor-pointer bg-transparent border-0 p-0"
                    style={{
                      color: selected ? axis.accent : 'rgba(23, 25, 31, 0.36)',
                    }}
                  >
                    {axis.label}
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 bottom-0 h-[2.5px] transition-opacity duration-200"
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
              className="text-[15px] sm:text-base leading-[1.65] text-[var(--ink-secondary)] border-l-[3px] pl-4 transition-colors duration-200 m-0"
              style={{ borderColor: activeAxis.accent }}
            >
              {isZh ? activeAxis.zhNote : activeAxis.enNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
