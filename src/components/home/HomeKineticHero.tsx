import { useEffect, useRef } from 'react';
import type { Locale } from '../../i18n/ui';

export interface HomeKineticHeroProps {
  locale: Locale;
  intro: string;
  tibetanGreeting: string;
}

const LATIN_GLYPHS = ['Z', 'X', 'J', 'C', '.'] as const;
const CJK_GLYPHS = ['松', '鹤', '猫', '院'] as const;

interface GlyphSpring {
  sx: number;
  sy: number;
  tx: number;
  vsx: number;
  vsy: number;
  vtx: number;
}

export default function HomeKineticHero({
  locale,
  intro,
  tibetanGreeting,
}: HomeKineticHeroProps) {
  const isZh = locale === 'zh';

  const containerRef = useRef<HTMLElement | null>(null);
  const latinRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const cjkRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const springsRef = useRef<GlyphSpring[]>(
    Array.from({ length: LATIN_GLYPHS.length + CJK_GLYPHS.length }, () => ({
      sx: 1,
      sy: 1,
      tx: 0,
      vsx: 0,
      vsy: 0,
      vtx: 0,
    }))
  );
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const waveOriginRef = useRef<{ idx: number; t: number } | null>(null);

  useEffect(() => {
    const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mqReduced.matches) return;

    let rafId = 0;
    let running = false;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) * 0.001));
      lastTime = now;

      const allEls = [...latinRefs.current, ...cjkRefs.current];
      const springs = springsRef.current;
      const ptr = pointerRef.current;
      const wave = waveOriginRef.current;
      let anyMoving = false;

      if (wave) {
        wave.t += dt;
        if (wave.t > 1.1) waveOriginRef.current = null;
      }

      const stiffness = 210;
      const damping = 14.5;

      for (let i = 0; i < allEls.length; i++) {
        const el = allEls[i];
        const sp = springs[i];
        if (!el || !sp) continue;

        let targetSx = 1;
        let targetSy = 1;
        let targetTx = 0;

        // Coupled elastic proximity stretch: hovered glyph stretches tall/wide while neighbors yield horizontally
        if (ptr.active) {
          const rect = el.getBoundingClientRect();
          const cx = rect.left + rect.width * 0.5;
          const cy = rect.top + rect.height * 0.5;
          const dx = ptr.x - cx;
          const dy = ptr.y - cy;
          const dist = Math.hypot(dx, dy);
          const radius = i < LATIN_GLYPHS.length ? 260 : 190;

          if (dist < radius) {
            const falloff = Math.pow(1 - dist / radius, 1.6);
            const isLatin = i < LATIN_GLYPHS.length;
            // Elastic squash & stretch deformation driven by pointer proximity
            targetSx = 1 + falloff * (isLatin ? 0.14 : 0.09);
            targetSy = 1 - falloff * (isLatin ? 0.07 : 0.05);
            // Gentle spatial repulsion / kerning breathing between adjacent letters
            targetTx = -Math.sign(dx) * falloff * (1 - falloff) * (isLatin ? 22 : 14);
          }
        }

        // Click elastic ripple across all glyphs
        if (wave) {
          const delay = Math.abs(i - wave.idx) * 0.055;
          const localT = wave.t - delay;
          if (localT > 0 && localT < 0.65) {
            const env = Math.sin((localT / 0.65) * Math.PI) * Math.exp(-localT * 3.2);
            targetSy += env * 0.16;
            targetSx -= env * 0.08;
          }
        }

        sp.vsx = (sp.vsx + (targetSx - sp.sx) * stiffness * dt) * Math.exp(-damping * dt);
        sp.vsy = (sp.vsy + (targetSy - sp.sy) * stiffness * dt) * Math.exp(-damping * dt);
        sp.vtx = (sp.vtx + (targetTx - sp.tx) * stiffness * dt) * Math.exp(-damping * dt);

        sp.sx += sp.vsx * dt;
        sp.sy += sp.vsy * dt;
        sp.tx += sp.vtx * dt;

        const settled =
          Math.abs(sp.sx - targetSx) < 0.001 &&
          Math.abs(sp.sy - targetSy) < 0.001 &&
          Math.abs(sp.tx - targetTx) < 0.08 &&
          Math.abs(sp.vsx) < 0.002 &&
          Math.abs(sp.vsy) < 0.002 &&
          Math.abs(sp.vtx) < 0.08;

        if (!settled || ptr.active || wave) anyMoving = true;

        el.style.transform = `translateX(${sp.tx.toFixed(1)}px) scale(${sp.sx.toFixed(4)}, ${sp.sy.toFixed(4)})`;
      }

      if (anyMoving) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (!running) {
        running = true;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
      wake();
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
      wake();
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const idxAttr = target?.dataset?.glyphIdx;
      if (idxAttr !== undefined) {
        waveOriginRef.current = { idx: Number(idxAttr), t: 0 };
        wake();
      }
    };

    const el = containerRef.current;
    el?.addEventListener('pointermove', onPointerMove, { passive: true });
    el?.addEventListener('pointerleave', onPointerLeave, { passive: true });
    el?.addEventListener('pointerdown', onPointerDown, { passive: true });

    return () => {
      el?.removeEventListener('pointermove', onPointerMove);
      el?.removeEventListener('pointerleave', onPointerLeave);
      el?.removeEventListener('pointerdown', onPointerDown);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <section
      ref={containerRef}
      aria-labelledby="studio-hero-title"
      className="relative z-10 pt-7 pb-8 sm:pt-10 sm:pb-10 md:pt-12 md:pb-12 overflow-x-clip"
    >
      <div className="studio-shell">
        {/* ROW 1: Wide Sculptural Kinetic Brand Lockup (ZXJC. + 松鹤猫院) */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 lg:gap-8">
          <h1
            id="studio-hero-title"
            className="m-0 font-sans font-black uppercase leading-[0.82] tracking-[-0.065em] text-[clamp(4.6rem,17.5vw,15.5rem)] text-[var(--ink)] select-none"
          >
            <span className="inline-flex items-baseline">
              {LATIN_GLYPHS.map((ch, idx) => (
                <span
                  key={ch}
                  data-glyph-idx={idx}
                  ref={(el) => {
                    latinRefs.current[idx] = el;
                  }}
                  className={`inline-block origin-bottom cursor-default ${
                    ch === '.' ? 'text-[var(--accent-2)] ml-0.5' : 'text-[var(--ink)]'
                  }`}
                >
                  {ch}
                </span>
              ))}
            </span>
            <span className="sr-only">
              {isZh ? ' 松鹤猫院 — 扎西尖措' : ' 松鹤猫院 — Jiancuo Zhaxi'}
            </span>
          </h1>

          {/* Interlocking Bold Chinese Brand Lockup + Tibetan Greeting */}
          <div className="flex flex-row lg:flex-col items-baseline lg:items-end justify-between lg:justify-end gap-4 lg:gap-2 pb-1 lg:pb-3">
            <div className="display-serif font-bold text-[clamp(2.5rem,7.2vw,5.5rem)] leading-[0.94] tracking-[0.04em] text-[var(--ink)] select-none inline-flex">
              {CJK_GLYPHS.map((ch, idx) => (
                <span
                  key={ch}
                  data-glyph-idx={LATIN_GLYPHS.length + idx}
                  ref={(el) => {
                    cjkRefs.current[idx] = el;
                  }}
                  className="inline-block origin-bottom cursor-default"
                >
                  {ch}
                </span>
              ))}
            </div>

            <div className="flex flex-col items-end gap-0.5 text-right">
              <span className="text-base sm:text-lg font-semibold text-[var(--ink)]">
                扎西尖措 · Jiancuo Zhaxi
              </span>
              <span className="text-sm text-[var(--muted)]" lang="bo">
                {tibetanGreeting}
              </span>
            </div>
          </div>
        </div>

        {/* ROW 2: Wide, Direct Personal Introduction (Generous Measure, 19-23px Desktop / >=16px Mobile) */}
        <div className="mt-6 sm:mt-8 pt-6 border-t border-[var(--hairline-strong)]">
          <p className="max-w-4xl text-base sm:text-[1.22rem] md:text-[1.38rem] font-normal text-[var(--ink-secondary)] leading-[1.68] tracking-[-0.01em] m-0">
            {intro}
          </p>
        </div>
      </div>
    </section>
  );
}
