import { useEffect, useRef, useState } from 'react';
import { FOOTER_MOTION_CONFIG, FOOTER_PALETTE } from '../../data/brandConfig';

export interface EndlessCyclingTrackProps {
  locale: 'zh' | 'en';
  motto: string;
  active: boolean;
  reducedMotion: boolean;
}

const VIEW_W = 1320;
const VIEW_H = 128;
const BASE_ROAD_Y = 96;
const BIKE_X = 310;

/** Continuous deterministic rolling terrain function y(worldX) — smooth, endless, zero seam */
function roadHeightAt(worldX: number): number {
  const a = FOOTER_MOTION_CONFIG.cycling.terrainAmplitude;
  return (
    BASE_ROAD_Y +
    Math.sin(worldX * 0.0052) * a * 0.65 +
    Math.sin(worldX * 0.0118 + 1.4) * a * 0.35 +
    Math.cos(worldX * 0.0023) * a * 0.28
  );
}

function distantRidgeAt(worldX: number): number {
  return (
    58 +
    Math.sin(worldX * 0.0026 + 0.7) * 14 +
    Math.cos(worldX * 0.0061) * 7
  );
}

function buildCurvePath(
  scrollX: number,
  fn: (wx: number) => number,
  step = 16,
  closeBottom = false
): string {
  let d = '';
  for (let x = 0; x <= VIEW_W; x += step) {
    const y = fn(scrollX + x);
    d += x === 0 ? `M 0 ${y.toFixed(1)}` : ` L ${x} ${y.toFixed(1)}`;
  }
  if (closeBottom) {
    d += ` L ${VIEW_W} ${VIEW_H} L 0 ${VIEW_H} Z`;
  }
  return d;
}

export default function EndlessCyclingTrack({
  locale,
  motto,
  active,
  reducedMotion,
}: EndlessCyclingTrackProps) {
  const isZh = locale === 'zh';
  const [isSprinting, setIsSprinting] = useState(false);

  const roadPathRef = useRef<SVGPathElement | null>(null);
  const roadFillRef = useRef<SVGPathElement | null>(null);
  const ridgePathRef = useRef<SVGPathElement | null>(null);
  const bikeGroupRef = useRef<SVGGElement | null>(null);
  const rearWheelRef = useRef<SVGGElement | null>(null);
  const frontWheelRef = useRef<SVGGElement | null>(null);
  const crankRef = useRef<SVGGElement | null>(null);
  const speedLinesRef = useRef<SVGGElement | null>(null);
  const milestonesGroupRef = useRef<SVGGElement | null>(null);

  const stateRef = useRef({
    scrollX: 0,
    speed: FOOTER_MOTION_CONFIG.cycling.baseCruiseSpeed,
    sprintExtra: 0,
    hovering: false,
    wheelAngle: 0,
  });

  const triggerSprint = () => {
    const cfg = FOOTER_MOTION_CONFIG.cycling;
    const st = stateRef.current;
    st.sprintExtra = Math.min(cfg.maxSpeed - cfg.baseCruiseSpeed, st.sprintExtra + cfg.sprintBoost);
    setIsSprinting(true);
  };

  useEffect(() => {
    // Paint static initial pose immediately (also serves reduced-motion cleanly)
    const paint = () => {
      const st = stateRef.current;
      const s = st.scrollX;

      if (roadPathRef.current) {
        roadPathRef.current.setAttribute('d', buildCurvePath(s, roadHeightAt, 16, false));
      }
      if (roadFillRef.current) {
        roadFillRef.current.setAttribute('d', buildCurvePath(s, roadHeightAt, 20, true));
      }
      if (ridgePathRef.current) {
        ridgePathRef.current.setAttribute('d', buildCurvePath(s * 0.34, distantRidgeAt, 24, false));
      }

      // Compute exact wheel-contact road height & slope so bike never floats or clips terrain
      const yRear = roadHeightAt(s + BIKE_X - 18);
      const yFront = roadHeightAt(s + BIKE_X + 18);
      const yMid = (yRear + yFront) * 0.5;
      const slopeDeg = (Math.atan2(yFront - yRear, 36) * 180) / Math.PI;

      if (bikeGroupRef.current) {
        bikeGroupRef.current.setAttribute(
          'transform',
          `translate(${BIKE_X}, ${yMid.toFixed(2)}) rotate(${slopeDeg.toFixed(2)})`
        );
      }

      const deg = (st.wheelAngle * 180) / Math.PI;
      if (rearWheelRef.current) {
        rearWheelRef.current.setAttribute('transform', `rotate(${deg.toFixed(1)})`);
      }
      if (frontWheelRef.current) {
        frontWheelRef.current.setAttribute('transform', `rotate(${deg.toFixed(1)})`);
      }
      if (crankRef.current) {
        crankRef.current.setAttribute('transform', `rotate(${(deg * 0.85).toFixed(1)})`);
      }

      // Speed lines visibility proportional to sprint boost
      if (speedLinesRef.current) {
        const sprintRatio = Math.min(1, st.sprintExtra / 120);
        speedLinesRef.current.style.opacity = sprintRatio > 0.04 ? sprintRatio.toFixed(2) : '0';
      }

      // Abstract scrolling milestones (every 260 world units, strictly abstract ∞ ticks)
      if (milestonesGroupRef.current) {
        const spacing = 260;
        const firstIdx = Math.floor(s / spacing);
        const children = milestonesGroupRef.current.children;
        for (let i = 0; i < children.length; i++) {
          const idx = firstIdx + i;
          const worldPos = idx * spacing;
          const screenX = worldPos - s;
          const groundY = roadHeightAt(worldPos);
          const g = children[i] as SVGGElement;
          g.setAttribute('transform', `translate(${screenX.toFixed(1)}, ${groundY.toFixed(1)})`);
          const label = g.querySelector('text');
          if (label) {
            label.textContent = idx % 3 === 0 ? '∞' : `${String((idx % 99) + 1).padStart(2, '0')}`;
          }
        }
      }
    };

    paint();
    if (!active || reducedMotion) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const cfg = FOOTER_MOTION_CONFIG.cycling;
      const st = stateRef.current;

      // Smoothly decay sprint boost back to cruise
      if (st.sprintExtra > 0.4) {
        st.sprintExtra *= Math.exp(-dt * cfg.sprintDecayRate);
      } else if (st.sprintExtra !== 0) {
        st.sprintExtra = 0;
        setIsSprinting(false);
      }

      const targetBase = cfg.baseCruiseSpeed * (st.hovering ? cfg.hoverSpeedMultiplier : 1);
      const targetSpeed = Math.min(cfg.maxSpeed, targetBase + st.sprintExtra);
      st.speed += (targetSpeed - st.speed) * (1 - Math.exp(-dt * 8));

      st.scrollX += st.speed * dt;
      // Wheel radius = 12.5px -> angular advance = dx / r
      st.wheelAngle = (st.wheelAngle + (st.speed * dt) / 12.5) % (Math.PI * 2);

      paint();
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, reducedMotion]);

  return (
    <div className="relative border-t border-[#19222C]/15 pt-5 pb-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-serif italic text-xl sm:text-2xl tracking-[-0.01em] text-[#19222C]">
            {motto}.
          </p>
          <span className="font-mono text-[0.68rem] uppercase tracking-[0.14em] text-[#4A5563]">
            {isZh ? '无尽骑行 · 点击加速冲刺' : 'ENDLESS CADENCE · CLICK TO SPRINT'}
          </span>
        </div>
        <span
          className="font-mono text-[0.68rem] uppercase tracking-[0.14em] transition-colors duration-200"
          style={{ color: isSprinting ? FOOTER_PALETTE.vermilion : FOOTER_PALETTE.inkMuted }}
        >
          {isSprinting
            ? isZh
              ? '冲刺中 · SPRINT'
              : 'SPRINTING'
            : isZh
              ? '持续巡航 · ∞'
              : 'CRUISING · ∞'}
        </span>
      </div>

      <button
        type="button"
        onClick={triggerSprint}
        onMouseEnter={() => {
          stateRef.current.hovering = true;
        }}
        onMouseLeave={() => {
          stateRef.current.hovering = false;
        }}
        aria-label={
          isZh
            ? '点击触发自行车短暂冲刺加速'
            : 'Click to trigger a brief cycling sprint burst'
        }
        className="group relative block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2848D7]"
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full h-[88px] sm:h-[108px] md:h-[118px] block overflow-visible select-none"
          role="img"
          aria-hidden="true"
        >
          {/* Distant subtle parallax ridge */}
          <path
            ref={ridgePathRef}
            fill="none"
            stroke="rgba(25, 34, 44, 0.14)"
            strokeWidth="1.2"
            strokeDasharray="4 6"
          />

          {/* Subtle paper-tint fill under rolling road */}
          <path ref={roadFillRef} fill="rgba(25, 34, 44, 0.045)" />

          {/* Abstract endless milestone markers */}
          <g ref={milestonesGroupRef} fontFamily="var(--font-mono)" fontSize="9.5" fill="#4A5563">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <g key={idx}>
                <line x1="0" y1="0" x2="0" y2="-11" stroke="rgba(25,34,44,0.32)" strokeWidth="1" />
                <text x="4" y="-4" letterSpacing="0.08em">
                  01
                </text>
              </g>
            ))}
          </g>

          {/* Crisp main continuous terrain road line */}
          <path
            ref={roadPathRef}
            fill="none"
            stroke={FOOTER_PALETTE.ink}
            strokeWidth="1.8"
          />

          {/* Modern 2D Road / Gravel Bike + Rider (anchored at wheel-contact midpoint) */}
          <g ref={bikeGroupRef} transform={`translate(${BIKE_X}, ${BASE_ROAD_Y})`}>
            {/* Editorial sprint speed lines (visible during click sprint burst) */}
            <g ref={speedLinesRef} style={{ opacity: 0 }}>
              <line x1="-78" y1="-26" x2="-44" y2="-26" stroke={FOOTER_PALETTE.vermilion} strokeWidth="2" strokeLinecap="round" />
              <line x1="-92" y1="-16" x2="-50" y2="-16" stroke={FOOTER_PALETTE.cobalt} strokeWidth="1.6" strokeLinecap="round" />
              <line x1="-68" y1="-7" x2="-38" y2="-7" stroke={FOOTER_PALETTE.vermilion} strokeWidth="1.4" strokeLinecap="round" />
            </g>

            {/* Rear wheel (center at -18, -12.5, radius 12.5 -> touches y=0) */}
            <g transform="translate(-18, -12.5)">
              <circle r="12.5" fill="none" stroke={FOOTER_PALETTE.ink} strokeWidth="2.1" />
              <g ref={rearWheelRef}>
                <line x1="-11" y1="0" x2="11" y2="0" stroke="rgba(25,34,44,0.45)" strokeWidth="1" />
                <line x1="0" y1="-11" x2="0" y2="11" stroke="rgba(25,34,44,0.45)" strokeWidth="1" />
                <line x1="-8" y1="-8" x2="8" y2="8" stroke="rgba(25,34,44,0.3)" strokeWidth="0.9" />
                <line x1="-8" y1="8" x2="8" y2="-8" stroke="rgba(25,34,44,0.3)" strokeWidth="0.9" />
              </g>
              <circle r="2.2" fill={FOOTER_PALETTE.vermilion} />
            </g>

            {/* Front wheel (center at +18, -12.5, radius 12.5 -> touches y=0) */}
            <g transform="translate(18, -12.5)">
              <circle r="12.5" fill="none" stroke={FOOTER_PALETTE.ink} strokeWidth="2.1" />
              <g ref={frontWheelRef}>
                <line x1="-11" y1="0" x2="11" y2="0" stroke="rgba(25,34,44,0.45)" strokeWidth="1" />
                <line x1="0" y1="-11" x2="0" y2="11" stroke="rgba(25,34,44,0.45)" strokeWidth="1" />
                <line x1="-8" y1="-8" x2="8" y2="8" stroke="rgba(25,34,44,0.3)" strokeWidth="0.9" />
                <line x1="-8" y1="8" x2="8" y2="-8" stroke="rgba(25,34,44,0.3)" strokeWidth="0.9" />
              </g>
              <circle r="2.2" fill={FOOTER_PALETTE.cobalt} />
            </g>

            {/* Diamond Road/Gravel Frame (Cobalt Blue) */}
            <path
              d="M -18 -12.5 L -2 -12.5 L 11 -27 L -7 -27 Z M -2 -12.5 L -7 -27 M 18 -12.5 L 11 -27"
              fill="none"
              stroke={FOOTER_PALETTE.cobalt}
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Saddle & Seatpost */}
            <line x1="-7" y1="-27" x2="-9.5" y2="-33" stroke={FOOTER_PALETTE.ink} strokeWidth="2" strokeLinecap="round" />
            <line x1="-13.5" y1="-33" x2="-6" y2="-33" stroke={FOOTER_PALETTE.ink} strokeWidth="2.4" strokeLinecap="round" />

            {/* Stem & Drop Handlebars */}
            <path
              d="M 11 -27 L 13.5 -32 L 18.5 -32 C 21 -32 21 -27.5 18 -27.5"
              fill="none"
              stroke={FOOTER_PALETTE.ink}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Spinning Crankset & Pedals */}
            <g transform="translate(-2, -12.5)">
              <circle r="3.2" fill={FOOTER_PALETTE.acidLime} stroke={FOOTER_PALETTE.ink} strokeWidth="1.2" />
              <g ref={crankRef}>
                <line x1="0" y1="-6.5" x2="0" y2="6.5" stroke={FOOTER_PALETTE.ink} strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="0" cy="-6.5" r="1.4" fill={FOOTER_PALETTE.vermilion} />
                <circle cx="0" cy="6.5" r="1.4" fill={FOOTER_PALETTE.ink} />
              </g>
            </g>

            {/* Minimalist Editorial Cyclist Silhouette (Aero Gravel Posture) */}
            <g stroke={FOOTER_PALETTE.ink} strokeLinecap="round" strokeLinejoin="round" fill="none">
              {/* Torso leaning forward */}
              <path d="M -9 -34 L 5 -43" strokeWidth="3.2" />
              {/* Arm reaching drop bars */}
              <path d="M 4 -42 L 11 -35 L 17 -31.5" strokeWidth="2.2" />
              {/* Articulated rider leg toward crank */}
              <path d="M -9 -34 L -1 -24 L -2 -14" strokeWidth="2.4" />
              {/* Helmeted head with Acid Lime aero accent */}
              <circle cx="9.5" cy="-47" r="4.2" fill={FOOTER_PALETTE.ink} stroke="none" />
              <path d="M 6.5 -49.5 C 9 -52 13 -51 14.5 -48" stroke={FOOTER_PALETTE.acidLime} strokeWidth="2.2" />
            </g>
          </g>
        </svg>
      </button>
    </div>
  );
}
