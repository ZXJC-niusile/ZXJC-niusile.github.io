import { useEffect, useRef, useState } from 'react';
import { FOOTER_MOTION_CONFIG, FOOTER_PALETTE } from '../../data/brandConfig';

export interface EndlessCyclingTrackProps {
  locale: 'zh' | 'en';
  motto: string;
  active: boolean;
  reducedMotion: boolean;
}

const VIEW_W = 1440;
const VIEW_H = 216;
const BASE_ROAD_Y = 168;
const BIKE_X = 660;
const WHEEL_R = 20;

/** Continuous deterministic rolling terrain function y(worldX) — smooth, endless, zero seam */
function roadHeightAt(worldX: number): number {
  const a = 15;
  return (
    BASE_ROAD_Y +
    Math.sin(worldX * 0.0044) * a * 0.65 +
    Math.sin(worldX * 0.0102 + 1.3) * a * 0.35 +
    Math.cos(worldX * 0.0019) * a * 0.3
  );
}

function midHillAt(worldX: number): number {
  return (
    126 +
    Math.sin(worldX * 0.0031 + 0.6) * 20 +
    Math.cos(worldX * 0.0074) * 9
  );
}

function farMountainAt(worldX: number): number {
  return (
    88 +
    Math.sin(worldX * 0.0018 + 2.1) * 26 +
    Math.cos(worldX * 0.0047) * 12
  );
}

function buildCurvePath(
  scrollX: number,
  fn: (wx: number) => number,
  step = 18,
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

/** 2-bone 2D IK solver for authentic articulated knee bend while pedaling */
function solveKnee(
  hipX: number,
  hipY: number,
  footX: number,
  footY: number,
  thighLen: number,
  shinLen: number
): { x: number; y: number } {
  const dx = footX - hipX;
  const dy = footY - hipY;
  const dist = Math.max(4, Math.min(thighLen + shinLen - 0.5, Math.hypot(dx, dy)));
  const a = (thighLen * thighLen - shinLen * shinLen + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, thighLen * thighLen - a * a));
  const midX = hipX + (a * dx) / dist;
  const midY = hipY + (a * dy) / dist;
  // Bend knee forward (+X direction)
  const kx1 = midX + (h * dy) / dist;
  const ky1 = midY - (h * dx) / dist;
  const kx2 = midX - (h * dy) / dist;
  const ky2 = midY + (h * dx) / dist;
  return kx1 > kx2 ? { x: kx1, y: ky1 } : { x: kx2, y: ky2 };
}

export default function EndlessCyclingTrack({
  locale,
  motto,
  active,
  reducedMotion,
}: EndlessCyclingTrackProps) {
  const isZh = locale === 'zh';
  const [isSprinting, setIsSprinting] = useState(false);

  const farMtnRef = useRef<SVGPathElement | null>(null);
  const midHillRef = useRef<SVGPathElement | null>(null);
  const roadFillRef = useRef<SVGPathElement | null>(null);
  const roadStrokeRef = useRef<SVGPathElement | null>(null);
  const roadDashRef = useRef<SVGPathElement | null>(null);
  const bikeGroupRef = useRef<SVGGElement | null>(null);
  const rearWheelRef = useRef<SVGGElement | null>(null);
  const frontWheelRef = useRef<SVGGElement | null>(null);
  const crankRef = useRef<SVGGElement | null>(null);
  const nearLegRef = useRef<SVGPathElement | null>(null);
  const farLegRef = useRef<SVGPathElement | null>(null);
  const nearShoeRef = useRef<SVGLineElement | null>(null);
  const farShoeRef = useRef<SVGLineElement | null>(null);
  const speedLinesRef = useRef<SVGGElement | null>(null);
  const milestonesGroupRef = useRef<SVGGElement | null>(null);

  const stateRef = useRef({
    scrollX: 0,
    speed: FOOTER_MOTION_CONFIG.cycling.baseCruiseSpeed * 1.15,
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
    const paint = () => {
      const st = stateRef.current;
      const s = st.scrollX;

      if (farMtnRef.current) {
        farMtnRef.current.setAttribute('d', buildCurvePath(s * 0.16, farMountainAt, 28, true));
      }
      if (midHillRef.current) {
        midHillRef.current.setAttribute('d', buildCurvePath(s * 0.42, midHillAt, 22, true));
      }
      if (roadFillRef.current) {
        roadFillRef.current.setAttribute('d', buildCurvePath(s, roadHeightAt, 18, true));
      }
      if (roadStrokeRef.current) {
        roadStrokeRef.current.setAttribute('d', buildCurvePath(s, roadHeightAt, 16, false));
      }
      if (roadDashRef.current) {
        // Painted Acid Lime dashed centerline embedded in the asphalt band
        roadDashRef.current.setAttribute(
          'd',
          buildCurvePath(s, (wx) => roadHeightAt(wx) + 18, 22, false)
        );
        roadDashRef.current.setAttribute('stroke-dashoffset', String((s % 64).toFixed(1)));
      }

      // Compute wheel-contact height & road slope
      const yRear = roadHeightAt(s + BIKE_X - 28);
      const yFront = roadHeightAt(s + BIKE_X + 28);
      const yMid = (yRear + yFront) * 0.5;
      const slopeDeg = (Math.atan2(yFront - yRear, 56) * 180) / Math.PI;

      if (bikeGroupRef.current) {
        bikeGroupRef.current.setAttribute(
          'transform',
          `translate(${BIKE_X}, ${yMid.toFixed(2)}) rotate(${slopeDeg.toFixed(2)})`
        );
      }

      const deg = (st.wheelAngle * 180) / Math.PI;
      if (rearWheelRef.current) rearWheelRef.current.setAttribute('transform', `rotate(${deg.toFixed(1)})`);
      if (frontWheelRef.current) frontWheelRef.current.setAttribute('transform', `rotate(${deg.toFixed(1)})`);

      // Articulated 2-leg crank & knee IK animation
      const crankAng = st.wheelAngle * 0.78;
      if (crankRef.current) {
        crankRef.current.setAttribute('transform', `rotate(${((crankAng * 180) / Math.PI).toFixed(1)})`);
      }

      const bbX = -3;
      const bbY = -20;
      const crankR = 9.5;
      const hipX = -15;
      const hipY = -51;

      // Near foot & far foot (180 deg apart)
      const nearFootX = bbX + Math.cos(crankAng) * crankR;
      const nearFootY = bbY + Math.sin(crankAng) * crankR;
      const farFootX = bbX + Math.cos(crankAng + Math.PI) * crankR;
      const farFootY = bbY + Math.sin(crankAng + Math.PI) * crankR;

      const nearKnee = solveKnee(hipX, hipY, nearFootX, nearFootY, 21, 21);
      const farKnee = solveKnee(hipX, hipY, farFootX, farFootY, 21, 21);

      if (nearLegRef.current) {
        nearLegRef.current.setAttribute(
          'd',
          `M ${hipX} ${hipY} L ${nearKnee.x.toFixed(1)} ${nearKnee.y.toFixed(1)} L ${nearFootX.toFixed(1)} ${nearFootY.toFixed(1)}`
        );
      }
      if (farLegRef.current) {
        farLegRef.current.setAttribute(
          'd',
          `M ${hipX} ${hipY} L ${farKnee.x.toFixed(1)} ${farKnee.y.toFixed(1)} L ${farFootX.toFixed(1)} ${farFootY.toFixed(1)}`
        );
      }
      if (nearShoeRef.current) {
        nearShoeRef.current.setAttribute('x1', (nearFootX - 3).toFixed(1));
        nearShoeRef.current.setAttribute('y1', nearFootY.toFixed(1));
        nearShoeRef.current.setAttribute('x2', (nearFootX + 5).toFixed(1));
        nearShoeRef.current.setAttribute('y2', nearFootY.toFixed(1));
      }
      if (farShoeRef.current) {
        farShoeRef.current.setAttribute('x1', (farFootX - 3).toFixed(1));
        farShoeRef.current.setAttribute('y1', farFootY.toFixed(1));
        farShoeRef.current.setAttribute('x2', (farFootX + 5).toFixed(1));
        farShoeRef.current.setAttribute('y2', farFootY.toFixed(1));
      }

      if (speedLinesRef.current) {
        const sprintRatio = Math.min(1, st.sprintExtra / 110);
        speedLinesRef.current.style.opacity = sprintRatio > 0.04 ? sprintRatio.toFixed(2) : '0';
      }

      // Bold graphic roadside kilometer markers (abstract ∞ & numbers, never FINISH / 100%)
      if (milestonesGroupRef.current) {
        const spacing = 300;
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

      if (st.sprintExtra > 0.4) {
        st.sprintExtra *= Math.exp(-dt * cfg.sprintDecayRate);
      } else if (st.sprintExtra !== 0) {
        st.sprintExtra = 0;
        setIsSprinting(false);
      }

      const targetBase = cfg.baseCruiseSpeed * 1.15 * (st.hovering ? cfg.hoverSpeedMultiplier : 1);
      const targetSpeed = Math.min(cfg.maxSpeed, targetBase + st.sprintExtra);
      st.speed += (targetSpeed - st.speed) * (1 - Math.exp(-dt * 8));

      st.scrollX += st.speed * dt;
      st.wheelAngle = (st.wheelAngle + (st.speed * dt) / WHEEL_R) % (Math.PI * 2);

      paint();
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [active, reducedMotion]);

  return (
    <div
      className="relative w-full border-t-2 border-[#19222C] overflow-hidden"
      style={{ backgroundColor: FOOTER_PALETTE.paper }}
    >
      {/* Editorial Motto Overlay integrated directly into the Retro Sports Illustration Sky */}
      <div className="pointer-events-none absolute top-4 sm:top-5 left-5 sm:left-8 lg:left-10 right-5 sm:right-8 lg:right-10 z-10 flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <p className="font-serif italic font-semibold text-2xl sm:text-3xl md:text-[2.15rem] leading-none tracking-[-0.015em] text-[#19222C]">
            {motto}.
          </p>
          <span className="font-mono text-[0.68rem] font-semibold uppercase tracking-[0.16em] px-2 py-0.5 bg-[#19222C] text-[#D3E84D]">
            {isSprinting
              ? isZh
                ? 'SPRINT · 冲刺中'
                : 'SPRINTING'
              : isZh
                ? 'ENDLESS · 点击加速'
                : 'CLICK TO SPRINT'}
          </span>
        </div>
        <span className="hidden md:inline-block font-mono text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#19222C]/70">
          {isZh ? '推理有结果 · 探索无终点' : 'CONVERGENCE × ENDLESS JOURNEY'}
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
            ? '点击触发复古运动插画自行车冲刺加速'
            : 'Click to trigger a cycling sprint burst'
        }
        className="group relative block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#2848D7]"
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMax slice"
          className="w-full h-[165px] sm:h-[195px] md:h-[214px] block select-none"
          role="img"
          aria-hidden="true"
        >
          {/* Retro Graphic Vermilion Sun Disc & Horizon Stripes */}
          <circle cx="1140" cy="76" r="44" fill={FOOTER_PALETTE.vermilion} opacity="0.92" />
          <line x1="1082" y1="86" x2="1198" y2="86" stroke={FOOTER_PALETTE.paper} strokeWidth="3.5" />
          <line x1="1088" y1="98" x2="1192" y2="98" stroke={FOOTER_PALETTE.paper} strokeWidth="4.5" />
          <line x1="1096" y1="110" x2="1184" y2="110" stroke={FOOTER_PALETTE.paper} strokeWidth="5.5" />

          {/* Parallax Far Mountain Silhouette (Soft Cobalt Tint) */}
          <path ref={farMtnRef} fill="rgba(40, 72, 215, 0.14)" />

          {/* Parallax Mid Rolling Hills (Warm Muted Ink) */}
          <path ref={midHillRef} fill="rgba(25, 34, 44, 0.14)" />

          {/* Roadside Abstract Kilometer Posts */}
          <g ref={milestonesGroupRef} fontFamily="var(--font-mono)" fontSize="11" fontWeight="700">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <g key={idx}>
                <line x1="0" y1="0" x2="0" y2="-22" stroke={FOOTER_PALETTE.ink} strokeWidth="2" />
                <rect x="-1" y="-34" width="26" height="14" fill={FOOTER_PALETTE.ink} />
                <text x="12" y="-23.5" textAnchor="middle" fill={FOOTER_PALETTE.acidLime}>
                  ∞
                </text>
              </g>
            ))}
          </g>

          {/* Bold Deep Ink Asphalt Roadbed */}
          <path ref={roadFillRef} fill={FOOTER_PALETTE.ink} />
          {/* Crisp Upper Road Shoulder Highlight */}
          <path ref={roadStrokeRef} fill="none" stroke={FOOTER_PALETTE.vermilion} strokeWidth="2.5" />
          {/* Racing Acid Lime Dashed Centerline */}
          <path
            ref={roadDashRef}
            fill="none"
            stroke={FOOTER_PALETTE.acidLime}
            strokeWidth="2.4"
            strokeDasharray="24 40"
            opacity="0.88"
          />

          {/* =================================================================
              RETRO SPORTS ILLUSTRATION CYCLIST & AERO GRAVEL BIKE
              ================================================================= */}
          <g ref={bikeGroupRef} transform={`translate(${BIKE_X}, ${BASE_ROAD_Y})`}>
            {/* Dramatic Sprint Speed Streaks */}
            <g ref={speedLinesRef} style={{ opacity: 0 }}>
              <line x1="-138" y1="-58" x2="-58" y2="-58" stroke={FOOTER_PALETTE.vermilion} strokeWidth="3.5" strokeLinecap="round" />
              <line x1="-166" y1="-40" x2="-74" y2="-40" stroke={FOOTER_PALETTE.cobalt} strokeWidth="3" strokeLinecap="round" />
              <line x1="-122" y1="-22" x2="-52" y2="-22" stroke={FOOTER_PALETTE.acidLime} strokeWidth="3" strokeLinecap="round" />
            </g>

            {/* Far Articulated Leg (behind frame, darker ink) */}
            <path
              ref={farLegRef}
              d="M -15 -51 L -4 -36 L -12 -20"
              fill="none"
              stroke="#3B4756"
              strokeWidth="5.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line
              ref={farShoeRef}
              x1="-15"
              y1="-20"
              x2="-7"
              y2="-20"
              stroke={FOOTER_PALETTE.ink}
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* Rear Deep-Section Wheel (radius 20, touches y=0) */}
            <g transform={`translate(-28, -${WHEEL_R})`}>
              <circle r={WHEEL_R} fill={FOOTER_PALETTE.paper} fillOpacity="0.16" stroke={FOOTER_PALETTE.ink} strokeWidth="4.2" />
              <circle r={WHEEL_R - 4} fill="none" stroke={FOOTER_PALETTE.cobalt} strokeWidth="1.6" />
              <g ref={rearWheelRef}>
                <line x1="-17" y1="0" x2="17" y2="0" stroke={FOOTER_PALETTE.ink} strokeWidth="1.2" opacity="0.65" />
                <line x1="0" y1="-17" x2="0" y2="17" stroke={FOOTER_PALETTE.ink} strokeWidth="1.2" opacity="0.65" />
                <line x1="-12" y1="-12" x2="12" y2="12" stroke={FOOTER_PALETTE.ink} strokeWidth="1.1" opacity="0.45" />
                <line x1="-12" y1="12" x2="12" y2="-12" stroke={FOOTER_PALETTE.ink} strokeWidth="1.1" opacity="0.45" />
                <circle cx="0" cy="-15" r="2.2" fill={FOOTER_PALETTE.acidLime} />
              </g>
              <circle r="3.4" fill={FOOTER_PALETTE.vermilion} stroke={FOOTER_PALETTE.ink} strokeWidth="1.4" />
            </g>

            {/* Front Deep-Section Wheel (radius 20, touches y=0) */}
            <g transform={`translate(28, -${WHEEL_R})`}>
              <circle r={WHEEL_R} fill={FOOTER_PALETTE.paper} fillOpacity="0.16" stroke={FOOTER_PALETTE.ink} strokeWidth="4.2" />
              <circle r={WHEEL_R - 4} fill="none" stroke={FOOTER_PALETTE.cobalt} strokeWidth="1.6" />
              <g ref={frontWheelRef}>
                <line x1="-17" y1="0" x2="17" y2="0" stroke={FOOTER_PALETTE.ink} strokeWidth="1.2" opacity="0.65" />
                <line x1="0" y1="-17" x2="0" y2="17" stroke={FOOTER_PALETTE.ink} strokeWidth="1.2" opacity="0.65" />
                <line x1="-12" y1="-12" x2="12" y2="12" stroke={FOOTER_PALETTE.ink} strokeWidth="1.1" opacity="0.45" />
                <line x1="-12" y1="12" x2="12" y2="-12" stroke={FOOTER_PALETTE.ink} strokeWidth="1.1" opacity="0.45" />
                <circle cx="0" cy="-15" r="2.2" fill={FOOTER_PALETTE.acidLime} />
              </g>
              <circle r="3.4" fill={FOOTER_PALETTE.cobalt} stroke={FOOTER_PALETTE.ink} strokeWidth="1.4" />
            </g>

            {/* Bold Cobalt Aero Diamond Frame */}
            <path
              d="M -28 -20 L -3 -20 L 17 -44 L -11 -44 Z M -3 -20 L -11 -44 M 28 -20 L 17 -44"
              fill="none"
              stroke={FOOTER_PALETTE.cobalt}
              strokeWidth="3.6"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {/* Frame Accent Stripe */}
            <line x1="-3" y1="-20" x2="17" y2="-44" stroke={FOOTER_PALETTE.acidLime} strokeWidth="1.4" />

            {/* Saddle & Seatpost */}
            <line x1="-11" y1="-44" x2="-15" y2="-52" stroke={FOOTER_PALETTE.ink} strokeWidth="3" strokeLinecap="round" />
            <line x1="-22" y1="-52" x2="-9" y2="-52" stroke={FOOTER_PALETTE.ink} strokeWidth="3.6" strokeLinecap="round" />

            {/* Stem & Drop Handlebars */}
            <path
              d="M 17 -44 L 21 -52 L 29 -52 C 33 -52 33 -44.5 28 -44.5"
              fill="none"
              stroke={FOOTER_PALETTE.ink}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Chainring & Rotating Crank */}
            <g transform="translate(-3, -20)">
              <circle r="5.2" fill={FOOTER_PALETTE.acidLime} stroke={FOOTER_PALETTE.ink} strokeWidth="1.8" />
              <g ref={crankRef}>
                <line x1="-9.5" y1="0" x2="9.5" y2="0" stroke={FOOTER_PALETTE.ink} strokeWidth="2.4" strokeLinecap="round" />
              </g>
            </g>

            {/* Cyclist Aero Torso in Vermilion Racing Jersey with Paper Stripe */}
            <path
              d="M -16 -52 L 7 -67 L 13 -59 L -10 -47 Z"
              fill={FOOTER_PALETTE.vermilion}
              stroke={FOOTER_PALETTE.ink}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <line x1="-7" y1="-57" x2="2" y2="-52" stroke={FOOTER_PALETTE.paper} strokeWidth="2.6" />

            {/* Rider Arm gripping Drop Bars */}
            <path
              d="M 8 -63 L 18 -54 L 27 -50"
              fill="none"
              stroke={FOOTER_PALETTE.ink}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Near Articulated Leg (full foreground contrast) */}
            <path
              ref={nearLegRef}
              d="M -15 -51 L 4 -35 L 6 -20"
              fill="none"
              stroke={FOOTER_PALETTE.ink}
              strokeWidth="5.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line
              ref={nearShoeRef}
              x1="3"
              y1="-20"
              x2="11"
              y2="-20"
              stroke={FOOTER_PALETTE.vermilion}
              strokeWidth="4.2"
              strokeLinecap="round"
            />

            {/* Aero Helmeted Head (Deep Ink + Acid Lime Shell + Racing Visor) */}
            <circle cx="15" cy="-73" r="6.8" fill={FOOTER_PALETTE.ink} />
            <path
              d="M 8 -75 C 12 -82 22 -81 24 -73 Z"
              fill={FOOTER_PALETTE.acidLime}
              stroke={FOOTER_PALETTE.ink}
              strokeWidth="1.6"
            />
            <line x1="17" y1="-72" x2="23" y2="-72" stroke={FOOTER_PALETTE.cobalt} strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </svg>
      </button>
    </div>
  );
}
