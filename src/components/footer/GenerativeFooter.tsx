import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FOOTER_PALETTE } from '../../data/brandConfig';
import {
  buildFooterStreamPlan,
  resolveTokenDisplay,
  type FooterStreamPlan,
  type StreamToken,
} from './tokenStreamEngine';
import {
  createInitialBall,
  drawEditorialFootball,
  spawnImpactBurst,
  stepFreeBall,
  type BallState,
  type ImpactParticle,
  type ShockwaveRing,
} from './footballPhysics';

export interface GenerativeFooterProps {
  locale: 'zh' | 'en';
  githubUrl: string;
  scholarUrl: string;
  academicEmail: string;
  tibetanGreeting: string;
  motto: string;
  year: number;
}

const INITIAL_SEED = 0x5a584a43;
const ROAD_W = 1200;
const ROAD_H = 44;

function roadY(worldX: number): number {
  return 31 + Math.sin(worldX * 0.0065) * 4.5 + Math.cos(worldX * 0.014) * 2.2;
}

function buildRoadPath(offset: number): string {
  let d = '';
  for (let x = 0; x <= ROAD_W; x += 24) {
    const y = roadY(offset + x);
    d += x === 0 ? `M 0 ${y.toFixed(1)}` : ` L ${x} ${y.toFixed(1)}`;
  }
  return d;
}

export default function GenerativeFooter({
  locale,
  githubUrl,
  scholarUrl,
  academicEmail,
  tibetanGreeting,
  year,
}: GenerativeFooterProps) {
  const isZh = locale === 'zh';

  const [plan, setPlan] = useState<FooterStreamPlan>(() =>
    buildFooterStreamPlan(INITIAL_SEED, locale, academicEmail, tibetanGreeting, year)
  );
  // Start at settled state for SSR / zero-JS readability; IntersectionObserver kicks off live stream on first entry
  const [streamSec, setStreamSec] = useState<number>(99);
  const [shimmerTick, setShimmerTick] = useState<number>(0);
  const [periodLanded, setPeriodLanded] = useState<boolean>(true);
  const [impactRecoil, setImpactRecoil] = useState<boolean>(false);
  const [inView, setInView] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [hoveredTokenId, setHoveredTokenId] = useState<string | null>(null);

  const footerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mottoPeriodRef = useRef<HTMLSpanElement | null>(null);
  const tokenElRefs = useRef<Map<string, HTMLElement>>(new Map());
  const sparkBoxRef = useRef<HTMLDivElement | null>(null);
  const focusArcRef = useRef<SVGPathElement | null>(null);

  // Minimalist cycling progress bar refs (direct SVG mutation -> 60fps, zero React churn)
  const roadLineRef = useRef<SVGPathElement | null>(null);
  const progressLineRef = useRef<SVGPathElement | null>(null);
  const bikeGroupRef = useRef<SVGGElement | null>(null);
  const bikeWheelARef = useRef<SVGGElement | null>(null);
  const bikeWheelBRef = useRef<SVGGElement | null>(null);
  const bikeSpeedLinesRef = useRef<SVGGElement | null>(null);

  const hasAutoPlayedRef = useRef(false);
  const timelineSecRef = useRef<number>(99);
  const impactFiredRef = useRef<boolean>(true);
  const planRef = useRef<FooterStreamPlan>(plan);
  planRef.current = plan;

  const ballRef = useRef<BallState>(createInitialBall(19));
  const particlesRef = useRef<ImpactParticle[]>([]);
  const ringsRef = useRef<ShockwaveRing[]>([]);
  const dragRef = useRef({ active: false, pointerId: -1, startX: 0, startY: 0, currX: 0, currY: 0 });
  const stageSizeRef = useRef({ width: 1120, height: 320 });
  const periodPosRef = useRef<{ x: number; y: number } | null>(null);

  // Cyclist independent continuous state: rides from left -> right during streaming, then cruises forever!
  const cycleRef = useRef({
    roadScroll: 0,
    bikeScreenX: 980,
    wheelAngle: 0,
    sprintExtra: 0,
    hovering: false,
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const measureStage = useCallback(() => {
    const stageEl = stageRef.current;
    const canvas = canvasRef.current;
    if (!stageEl) return;

    const rect = stageEl.getBoundingClientRect();
    stageSizeRef.current = { width: Math.max(280, rect.width), height: Math.max(200, rect.height) };

    if (canvas) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (mottoPeriodRef.current) {
      const pRect = mottoPeriodRef.current.getBoundingClientRect();
      periodPosRef.current = {
        x: pRect.left - rect.left + pRect.width * 0.5,
        y: pRect.top - rect.top + pRect.height * 0.62,
      };
    }
  }, []);

  useEffect(() => {
    measureStage();
    const ro = new ResizeObserver(measureStage);
    if (stageRef.current) ro.observe(stageRef.current);
    window.addEventListener('resize', measureStage, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureStage);
    };
  }, [measureStage]);

  const startStream = useCallback(
    (nextPlan: FooterStreamPlan) => {
      planRef.current = nextPlan;
      timelineSecRef.current = 0;
      impactFiredRef.current = false;
      particlesRef.current = [];
      ringsRef.current = [];
      ballRef.current = createInitialBall(19);
      // Reset cyclist progress position smoothly to left edge when streaming restarts
      cycleRef.current.bikeScreenX = 48;

      setStreamSec(0);
      setPeriodLanded(false);
      setImpactRecoil(false);
      measureStage();
    },
    [measureStage]
  );

  // Trigger auto-stream on first viewport entry
  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        setInView(visible);
        if (visible && !hasAutoPlayedRef.current) {
          hasAutoPlayedRef.current = true;
          if (!reducedMotion) {
            startStream(planRef.current);
          } else {
            measureStage();
            const b = createInitialBall(19);
            b.visible = true;
            b.x = Math.min(stageSizeRef.current.width - 42, (periodPosRef.current?.x ?? 420) + 74);
            b.y = stageSizeRef.current.height - 28;
            b.mode = 'sleeping';
            ballRef.current = b;
          }
        }
      },
      { threshold: 0.15 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion, startStream, measureStage]);

  const handleReplay = useCallback(() => {
    setPaused(false);
    if (reducedMotion) return;
    startStream(planRef.current);
  }, [reducedMotion, startStream]);

  const handleResample = useCallback(() => {
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 0x1357;
    const nextPlan = buildFooterStreamPlan(nextSeed, locale, academicEmail, tibetanGreeting, year);
    setPlan(nextPlan);
    setPaused(false);
    if (reducedMotion) return;
    startStream(nextPlan);
  }, [locale, academicEmail, tibetanGreeting, year, reducedMotion, startStream]);

  const triggerCycleSprint = () => {
    cycleRef.current.sprintExtra = Math.min(220, cycleRef.current.sprintExtra + 140);
  };

  // Find current active token (or hovered token) for the ephemeral live focus arc & micro sparkbar
  const activeFocusToken: StreamToken | null = useMemo(() => {
    if (hoveredTokenId) {
      return plan.tokens.find((t) => t.id === hoveredTokenId) ?? null;
    }
    if (streamSec >= plan.settledSec) return null;
    // Pick the most recently activated uncommitted token
    for (let i = plan.tokens.length - 1; i >= 0; i--) {
      const tk = plan.tokens[i];
      if (streamSec >= tk.startSec && streamSec < tk.lockSec) return tk;
    }
    return null;
  }, [hoveredTokenId, plan, streamSec]);

  // Draw subtle live SVG focus curve linking the active token to the ephemeral micro sparkbar
  useEffect(() => {
    const pathEl = focusArcRef.current;
    const stageEl = stageRef.current;
    const sparkEl = sparkBoxRef.current;
    if (!pathEl || !stageEl || !sparkEl || !activeFocusToken) {
      if (pathEl) pathEl.setAttribute('d', '');
      return;
    }

    const tokenEl = tokenElRefs.current.get(activeFocusToken.id);
    if (!tokenEl) {
      pathEl.setAttribute('d', '');
      return;
    }

    const sRect = stageEl.getBoundingClientRect();
    const tRect = tokenEl.getBoundingClientRect();
    const bRect = sparkEl.getBoundingClientRect();

    const x1 = tRect.left - sRect.left + tRect.width * 0.5;
    const y1 = tRect.top - sRect.top + tRect.height * 0.15;
    const x2 = bRect.left - sRect.left + 8;
    const y2 = bRect.top - sRect.top + bRect.height * 0.5;
    const cx = (x1 + x2) * 0.5;
    const cy = Math.min(y1, y2) - 26;

    pathEl.setAttribute(
      'd',
      `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
    );
  }, [activeFocusToken, streamSec]);

  // Unified 60fps RAF engine: Token Stream Timeline + Cyclist Progress/Endless Road + Football Dot Impact
  useEffect(() => {
    if (!inView || paused) return;

    let rafId = 0;
    let lastTime = performance.now();
    let uiAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const curPlan = planRef.current;
      const prevT = timelineSecRef.current;
      const nextT = prevT + dt;
      timelineSecRef.current = nextT;

      // Throttle React text-shimmer updates cleanly to ~14Hz while streaming (60fps canvas/SVG stays untouched!)
      if (!reducedMotion && nextT <= curPlan.settledSec + 0.15) {
        uiAccum += dt;
        if (uiAccum >= 0.068 || prevT === 0) {
          uiAccum = 0;
          setStreamSec(nextT);
          setShimmerTick((v) => v + 1);
        }
      }

      // --- 1. Minimalist Cyclist = Living Streaming Progress Bar -> Endless Cruising Road ---
      if (!reducedMotion) {
        const cy = cycleRef.current;
        if (cy.sprintExtra > 0.5) cy.sprintExtra *= Math.exp(-dt * 0.8);
        else cy.sprintExtra = 0;

        const streamProgress = Math.min(1, nextT / curPlan.impactSec);
        const targetBikeX =
          streamProgress < 1
            ? 48 + streamProgress * (ROAD_W - 140)
            : ROAD_W - 92; // stays cruising smoothly near right-third once settled

        cy.bikeScreenX += (targetBikeX - cy.bikeScreenX) * (1 - Math.exp(-dt * 5.5));
        const cruiseSpeed = (cy.hovering ? 128 : 82) + cy.sprintExtra;
        // During streaming, road scrolls gently while bike advances; after impact, road scrolls endlessly!
        const roadSpeed = streamProgress < 1 ? cruiseSpeed * 0.55 : cruiseSpeed;
        cy.roadScroll += roadSpeed * dt;
        cy.wheelAngle = (cy.wheelAngle + ((roadSpeed + (streamProgress < 1 ? 70 : 0)) * dt) / 8) % (Math.PI * 2);

        if (roadLineRef.current) {
          roadLineRef.current.setAttribute('d', buildRoadPath(cy.roadScroll));
        }
        if (progressLineRef.current) {
          // Bold Cobalt/Vermilion rolled-out trail behind the cyclist
          let pd = '';
          const maxX = Math.max(12, Math.min(ROAD_W, cy.bikeScreenX));
          for (let x = 0; x <= maxX; x += 20) {
            const y = roadY(cy.roadScroll + x);
            pd += x === 0 ? `M 0 ${y.toFixed(1)}` : ` L ${x} ${y.toFixed(1)}`;
          }
          progressLineRef.current.setAttribute('d', pd);
        }

        const bx = cy.bikeScreenX;
        const yL = roadY(cy.roadScroll + bx - 12);
        const yR = roadY(cy.roadScroll + bx + 12);
        const by = (yL + yR) * 0.5;
        const degSlope = (Math.atan2(yR - yL, 24) * 180) / Math.PI;
        if (bikeGroupRef.current) {
          bikeGroupRef.current.setAttribute(
            'transform',
            `translate(${bx.toFixed(1)}, ${by.toFixed(1)}) rotate(${degSlope.toFixed(1)})`
          );
        }
        const wDeg = ((cy.wheelAngle * 180) / Math.PI).toFixed(1);
        if (bikeWheelARef.current) bikeWheelARef.current.setAttribute('transform', `rotate(${wDeg})`);
        if (bikeWheelBRef.current) bikeWheelBRef.current.setAttribute('transform', `rotate(${wDeg})`);
        if (bikeSpeedLinesRef.current) {
          const sp = Math.min(1, cy.sprintExtra / 110);
          bikeSpeedLinesRef.current.style.opacity = sp > 0.05 ? sp.toFixed(2) : '0';
        }
      }

      // --- 2. Football High-Speed Shot -> Stamps Final Period "." of "I've got a long way to go." ---
      const ball = ballRef.current;
      const bounds = stageSizeRef.current;
      const target = periodPosRef.current ?? { x: bounds.width * 0.56, y: bounds.height * 0.68 };

      if (!reducedMotion && nextT >= curPlan.preImpactSec && !impactFiredRef.current) {
        const u = Math.min(1, (nextT - curPlan.preImpactSec) / (curPlan.impactSec - curPlan.preImpactSec));
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const startX = bounds.width + 36;
        const startY = Math.max(16, target.y - 165);
        const ctrlX = (startX + target.x) * 0.54;
        const ctrlY = Math.min(startY, target.y) - 90;
        const inv = 1 - ease;
        const bx = inv * inv * startX + 2 * inv * ease * ctrlX + ease * ease * target.x;
        const by = inv * inv * startY + 2 * inv * ease * ctrlY + ease * ease * target.y;

        ball.visible = true;
        ball.mode = 'incoming';
        ball.x = bx;
        ball.y = by;
        ball.angle -= dt * 26;
        ball.scaleX = 1.12;
        ball.scaleY = 0.88;
        ball.trail.push({ x: bx, y: by, alpha: 0.58 });
        if (ball.trail.length > 10) ball.trail.shift();

        if (u >= 1) {
          impactFiredRef.current = true;
          setPeriodLanded(true);
          setImpactRecoil(true);
          window.setTimeout(() => setImpactRecoil(false), 360);

          spawnImpactBurst(target.x, target.y, particlesRef.current, ringsRef.current, 0.95);

          ball.x = target.x + 12;
          ball.y = target.y - 6;
          ball.vx = 230;
          ball.vy = -290;
          ball.omega = 15;
          ball.scaleX = 0.72;
          ball.scaleY = 1.3;
          ball.mode = 'free';
        }
      }

      if (ball.mode === 'free') {
        stepFreeBall(ball, dt, bounds, periodPosRef.current, () => {
          const p = periodPosRef.current;
          if (p) {
            spawnImpactBurst(p.x, p.y, particlesRef.current, ringsRef.current, 0.72);
            setImpactRecoil(true);
            window.setTimeout(() => setImpactRecoil(false), 260);
          }
        });
      }

      // Particles & shockwaves
      const parts = particlesRef.current;
      for (let i = parts.length - 1; i >= 0; i--) {
        const pt = parts[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          parts.splice(i, 1);
          continue;
        }
        pt.vy += 680 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.vRot * dt;
        pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      }
      const rings = ringsRef.current;
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.radius += (rg.maxRadius - rg.radius) * (1 - Math.exp(-dt * 11));
        rg.alpha -= dt * 2.0;
        if (rg.alpha <= 0.01) rings.splice(i, 1);
      }

      // Paint Canvas 2D
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, bounds.width, bounds.height);

        for (const rg of rings) {
          ctx.save();
          ctx.globalAlpha = rg.alpha;
          ctx.strokeStyle = rg.color;
          ctx.lineWidth = rg.lineWidth;
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, rg.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        for (const pt of parts) {
          ctx.save();
          ctx.globalAlpha = pt.alpha;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rotation);
          ctx.fillStyle = pt.color;
          if (pt.shape === 'dot') {
            ctx.beginPath();
            ctx.arc(0, 0, pt.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (pt.shape === 'streak') {
            ctx.fillRect(-pt.size * 1.3, -1.4, pt.size * 2.6, 2.8);
          } else {
            ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
          }
          ctx.restore();
        }

        const drag = dragRef.current;
        if (drag.active && ball.visible) {
          const dx = drag.startX - drag.currX;
          const dy = drag.startY - drag.currY;
          const mag = Math.min(180, Math.hypot(dx, dy));
          if (mag > 6) {
            const ang = Math.atan2(dy, dx);
            const tipX = ball.x + Math.cos(ang) * mag * 0.85;
            const tipY = ball.y + Math.sin(ang) * mag * 0.85;
            ctx.save();
            ctx.strokeStyle = FOOTER_PALETTE.vermilion;
            ctx.lineWidth = 2.2;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(ball.x, ball.y);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = FOOTER_PALETTE.vermilion;
            ctx.beginPath();
            ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        drawEditorialFootball(ctx, ball);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, paused, reducedMotion]);

  // Drag-to-kick football handlers
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ball = ballRef.current;
    if (!ball.visible || ball.mode === 'incoming') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (Math.hypot(px - ball.x, py - ball.y) <= ball.radius + 20) {
      e.currentTarget.setPointerCapture(e.pointerId);
      ball.mode = 'dragging';
      ball.vx = 0;
      ball.vy = 0;
      dragRef.current = { active: true, pointerId: e.pointerId, startX: px, startY: py, currX: px, currY: py };
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const ball = ballRef.current;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (!drag.active) {
      if (ball.visible && ball.mode !== 'incoming') {
        e.currentTarget.style.cursor = Math.hypot(px - ball.x, py - ball.y) <= ball.radius + 18 ? 'grab' : 'default';
      }
      return;
    }
    drag.currX = px;
    drag.currY = py;
    e.currentTarget.style.cursor = 'grabbing';
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    e.currentTarget.style.cursor = 'default';
    const ball = ballRef.current;
    const dx = drag.startX - drag.currX;
    const dy = drag.startY - drag.currY;
    const mag = Math.hypot(dx, dy);
    if (mag < 6) {
      ball.vx = (Math.random() > 0.5 ? 1 : -1) * 260;
      ball.vy = -420;
    } else {
      const power = Math.min(880, mag * 6.2);
      const ang = Math.atan2(dy, dx);
      ball.vx = Math.cos(ang) * power;
      ball.vy = Math.sin(ang) * power;
    }
    ball.omega = ball.vx / ball.radius;
    ball.mode = 'free';
  };

  // Partition tokens by zone for unified editorial layout
  const brandEnTokens = plan.tokens.filter((t) => t.zone === 'brand-en');
  const brandZhTokens = plan.tokens.filter((t) => t.zone === 'brand-zh');
  const tibetanTokens = plan.tokens.filter((t) => t.zone === 'tibetan');
  const mottoTokens = plan.tokens.filter((t) => t.zone === 'motto');
  const utilityById = useMemo(() => {
    const m = new Map<string, StreamToken>();
    for (const t of plan.tokens) if (t.zone === 'utility') m.set(t.id, t);
    return m;
  }, [plan.tokens]);

  const bindTokenRef = (id: string) => (el: HTMLElement | null) => {
    if (el) tokenElRefs.current.set(id, el);
    else tokenElRefs.current.delete(id);
  };

  const renderUtilityText = (id: string) => {
    const tk = utilityById.get(id);
    if (!tk) return null;
    const res = resolveTokenDisplay(tk, streamSec, shimmerTick);
    return (
      <span
        ref={bindTokenRef(tk.id)}
        onMouseEnter={() => setHoveredTokenId(tk.id)}
        onMouseLeave={() => setHoveredTokenId(null)}
        className={`inline-block transition-colors duration-150 ${
          res.state === 'active'
            ? 'bg-[#D3E84D] text-[#19222C] px-1'
            : res.state === 'uncommitted'
              ? 'opacity-30'
              : 'opacity-100'
        }`}
      >
        {res.text}
      </span>
    );
  };

  return (
    <footer
      ref={footerRef}
      data-site-footer
      data-footer-settled={periodLanded ? 'true' : 'false'}
      className="relative w-full border-t-2 border-[#19222C] overflow-hidden"
      style={{
        backgroundColor: FOOTER_PALETTE.paper,
        color: FOOTER_PALETTE.ink,
      }}
    >
      {/* Top 3px Cobalt-to-Vermilion Editorial Accent Rule */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full"
        style={{
          background: `linear-gradient(90deg, ${FOOTER_PALETTE.cobalt} 0%, ${FOOTER_PALETTE.cobalt} 64%, ${FOOTER_PALETTE.vermilion} 64%, ${FOOTER_PALETTE.vermilion} 88%, ${FOOTER_PALETTE.acidLime} 88%, ${FOOTER_PALETTE.acidLime} 100%)`,
        }}
      />

      <div ref={stageRef} className="studio-shell relative py-8 sm:py-10 md:py-11">
        {/* Live Hairline SVG Focus Arc connecting active sampling token -> ephemeral micro sparkbar */}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 w-full h-full overflow-visible hidden md:block"
        >
          <path
            ref={focusArcRef}
            fill="none"
            stroke={FOOTER_PALETTE.vermilion}
            strokeWidth="1.25"
            strokeDasharray="3 3"
            opacity={activeFocusToken ? 0.65 : 0}
          />
        </svg>

        {/* Canvas 2D Overlay for Football Dot Impact & Free Interactive Physics */}
        <canvas
          ref={canvasRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-hidden="true"
          className="absolute inset-0 z-20 w-full h-full touch-none"
          style={{ pointerEvents: periodLanded ? 'auto' : 'none' }}
        />

        {/* ====================================================================
            ROW 1: UNIFIED BRAND LOCKUP (ZXJC. + 松鹤猫院 + Tibetan) + EPHEMERAL SPARKBAR
            ==================================================================== */}
        <div className="relative z-30 flex flex-col md:flex-row md:items-end justify-between gap-5 pointer-events-none">
          <div className="flex flex-wrap items-end gap-x-5 sm:gap-x-7 gap-y-2 pointer-events-auto">
            {/* Oversized Editorial ZXJC. */}
            <div className="inline-flex items-baseline select-none leading-none">
              {brandEnTokens.map((tk) => {
                const res = resolveTokenDisplay(tk, streamSec, shimmerTick);
                const isActive = res.state === 'active' || hoveredTokenId === tk.id;
                return (
                  <span
                    key={tk.id}
                    ref={bindTokenRef(tk.id)}
                    onMouseEnter={() => setHoveredTokenId(tk.id)}
                    onMouseLeave={() => setHoveredTokenId(null)}
                    className="inline-block font-sans font-black tracking-[-0.055em] leading-[0.84] text-[clamp(3.6rem,8.5vw,7.2rem)] px-[1px] transition-colors duration-100"
                    style={{
                      backgroundColor: isActive ? FOOTER_PALETTE.cobalt : 'transparent',
                      color: isActive ? FOOTER_PALETTE.paper : FOOTER_PALETTE.ink,
                      opacity: res.state === 'uncommitted' ? 0.24 : 1,
                    }}
                  >
                    {res.text}
                  </span>
                );
              })}
              {/* Echo period on ZXJC. — lights up in Vermilion when football lands */}
              <span
                aria-hidden="true"
                className="font-sans font-black leading-[0.84] text-[clamp(3.6rem,8.5vw,7.2rem)] transition-all duration-200"
                style={{
                  color: FOOTER_PALETTE.vermilion,
                  opacity: periodLanded ? 1 : 0.12,
                  transform: periodLanded ? 'scale(1)' : 'scale(0.5)',
                }}
              >
                .
              </span>
            </div>

            {/* Unified Chinese Rollout Brand Lockup: 松鹤猫院 + Tibetan */}
            <div className="flex flex-col gap-1 pb-1">
              <div className="inline-flex items-baseline gap-0.5 select-none">
                {brandZhTokens.map((tk) => {
                  const res = resolveTokenDisplay(tk, streamSec, shimmerTick);
                  const isActive = res.state === 'active' || hoveredTokenId === tk.id;
                  return (
                    <span
                      key={tk.id}
                      ref={bindTokenRef(tk.id)}
                      onMouseEnter={() => setHoveredTokenId(tk.id)}
                      onMouseLeave={() => setHoveredTokenId(null)}
                      className="inline-block font-serif font-bold text-3xl sm:text-4xl md:text-[2.65rem] leading-none px-0.5 transition-colors duration-100"
                      style={{
                        backgroundColor: isActive ? FOOTER_PALETTE.acidLime : 'transparent',
                        color: FOOTER_PALETTE.ink,
                        opacity: res.state === 'uncommitted' ? 0.24 : 1,
                      }}
                    >
                      {res.text}
                    </span>
                  );
                })}
              </div>

              {/* Tibetan Colophon (streamed too!) */}
              <div className="inline-flex items-center gap-0.5 text-sm tracking-[0.04em]" lang="bo">
                {tibetanTokens.map((tk) => {
                  const res = resolveTokenDisplay(tk, streamSec, shimmerTick);
                  const isActive = res.state === 'active' || hoveredTokenId === tk.id;
                  return (
                    <span
                      key={tk.id}
                      ref={bindTokenRef(tk.id)}
                      onMouseEnter={() => setHoveredTokenId(tk.id)}
                      onMouseLeave={() => setHoveredTokenId(null)}
                      className="transition-colors duration-100"
                      style={{
                        backgroundColor: isActive ? FOOTER_PALETTE.acidLime : 'transparent',
                        color: FOOTER_PALETTE.inkMuted,
                        opacity: res.state === 'uncommitted' ? 0.25 : 0.9,
                      }}
                    >
                      {res.text}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Ephemeral Micro Logprobs Sparkbar (visible ONLY while streaming or hovering a token) + Whisper Controls */}
          <div className="flex flex-col items-start md:items-end gap-2.5 pointer-events-auto shrink-0">
            <div
              ref={sparkBoxRef}
              className="h-[46px] flex items-end gap-2 transition-opacity duration-300"
              style={{ opacity: activeFocusToken ? 1 : 0 }}
              aria-hidden="true"
            >
              {(activeFocusToken?.distribution ?? []).map((bar, idx) => (
                <div key={`${bar.label}-${idx}`} className="flex flex-col items-center gap-0.5 w-10">
                  <div className="h-[26px] w-full flex items-end">
                    <div
                      className="w-full transition-all duration-100"
                      style={{
                        height: `${Math.max(4, Math.round(bar.prob * 26))}px`,
                        backgroundColor: bar.isWinner
                          ? FOOTER_PALETTE.cobalt
                          : idx === 1
                            ? FOOTER_PALETTE.vermilion
                            : 'rgba(25, 34, 44, 0.2)',
                      }}
                    />
                  </div>
                  <span className="font-mono text-[0.58rem] truncate max-w-full text-[#4A5563]">
                    {bar.label.slice(0, 4)}
                  </span>
                </div>
              ))}
            </div>

            {/* Whisper-light integrated controls (zero debug toolbar look!) */}
            <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] text-[#4A5563]">
              <button
                type="button"
                onClick={handleReplay}
                aria-label={isZh ? '重播流式生成' : 'Replay token stream'}
                title="Replay"
                className="cursor-pointer px-1.5 py-0.5 hover:text-[#2848D7] transition-colors"
              >
                ↻ {isZh ? 'Replay' : 'Replay'}
              </button>
              <span className="opacity-30" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleResample}
                aria-label={isZh ? '重新采样生成' : 'Resample token stream'}
                title="Resample"
                className="cursor-pointer px-1.5 py-0.5 hover:text-[#F45B34] transition-colors"
              >
                ✦ Resample
              </button>
              {!reducedMotion && (
                <>
                  <span className="opacity-30" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setPaused((v) => !v)}
                    aria-pressed={paused}
                    aria-label={paused ? (isZh ? '继续' : 'Resume') : isZh ? '暂停' : 'Pause'}
                    className="cursor-pointer px-1.5 py-0.5 hover:text-[#19222C] transition-colors"
                  >
                    {paused ? '▶' : '❚❚'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ====================================================================
            ROW 2: HERO MOTTO — "I've got a long way to go." (Final "." stamped by Football!)
            ==================================================================== */}
        <div
          className={`relative z-30 mt-5 sm:mt-6 pointer-events-none ${
            impactRecoil ? 'footer-dot-recoil' : ''
          }`}
        >
          <p className="inline-flex flex-wrap items-baseline gap-x-[0.26em] font-serif italic font-semibold text-[clamp(1.75rem,3.9vw,3.35rem)] leading-[1.08] tracking-[-0.015em] pointer-events-auto">
            {mottoTokens.map((tk) => {
              const res = resolveTokenDisplay(tk, streamSec, shimmerTick);
              const isActive = res.state === 'active' || hoveredTokenId === tk.id;
              return (
                <span
                  key={tk.id}
                  ref={bindTokenRef(tk.id)}
                  onMouseEnter={() => setHoveredTokenId(tk.id)}
                  onMouseLeave={() => setHoveredTokenId(null)}
                  className="inline-block px-0.5 transition-colors duration-100"
                  style={{
                    backgroundColor: isActive ? FOOTER_PALETTE.vermilion : 'transparent',
                    color: isActive ? FOOTER_PALETTE.paperSoft : FOOTER_PALETTE.ink,
                    opacity: res.state === 'uncommitted' ? 0.24 : 1,
                  }}
                >
                  {res.text}
                </span>
              );
            })}
            {/* THE CLIMAX PERIOD "." — Empty until Football slams in! */}
            <span
              ref={mottoPeriodRef}
              className="inline-block -ml-[0.22em] font-sans font-black not-italic transition-all duration-150"
              style={{
                color: FOOTER_PALETTE.vermilion,
                opacity: periodLanded ? 1 : 0.08,
                transform: periodLanded ? 'scale(1)' : 'scale(0.3)',
              }}
            >
              .
            </span>
          </p>
        </div>

        {/* ====================================================================
            ROW 3: MINIMALIST CYCLIST = LIVE STREAMING PROGRESS BAR & ENDLESS ROAD
            ==================================================================== */}
        <div className="relative z-30 mt-5 sm:mt-6">
          <button
            type="button"
            onClick={triggerCycleSprint}
            onMouseEnter={() => {
              cycleRef.current.hovering = true;
            }}
            onMouseLeave={() => {
              cycleRef.current.hovering = false;
            }}
            aria-label={isZh ? '点击加速骑行' : 'Click to sprint cyclist'}
            className="block w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2848D7]"
          >
            <svg
              viewBox={`0 0 ${ROAD_W} ${ROAD_H}`}
              preserveAspectRatio="xMaxYMid slice"
              className="w-full h-[38px] sm:h-[44px] block overflow-visible select-none"
              role="img"
              aria-hidden="true"
            >
              {/* Full faint endless road line */}
              <path
                ref={roadLineRef}
                d={buildRoadPath(0)}
                fill="none"
                stroke="rgba(25, 34, 44, 0.18)"
                strokeWidth="1.5"
              />
              {/* Rolled-out streaming progress trail behind the cyclist */}
              <path
                ref={progressLineRef}
                d={buildRoadPath(0)}
                fill="none"
                stroke={FOOTER_PALETTE.cobalt}
                strokeWidth="2.4"
              />
              {/* Minimalist Geometric Cyclist Silhouette (keeps 1:1 proportions cleanly) */}
              <g ref={bikeGroupRef} transform="translate(980, 31)">
                <g ref={bikeSpeedLinesRef} style={{ opacity: 0 }}>
                  <line x1="-42" y1="-15" x2="-22" y2="-15" stroke={FOOTER_PALETTE.vermilion} strokeWidth="2" strokeLinecap="round" />
                  <line x1="-50" y1="-9" x2="-26" y2="-9" stroke={FOOTER_PALETTE.cobalt} strokeWidth="1.5" strokeLinecap="round" />
                </g>
                {/* Rear & front wheels */}
                <g transform="translate(-11, -8)">
                  <circle r="7.5" fill="none" stroke={FOOTER_PALETTE.ink} strokeWidth="1.8" />
                  <g ref={bikeWheelARef}>
                    <line x1="-6" y1="0" x2="6" y2="0" stroke={FOOTER_PALETTE.ink} strokeWidth="0.9" opacity="0.5" />
                    <line x1="0" y1="-6" x2="0" y2="6" stroke={FOOTER_PALETTE.ink} strokeWidth="0.9" opacity="0.5" />
                  </g>
                </g>
                <g transform="translate(11, -8)">
                  <circle r="7.5" fill="none" stroke={FOOTER_PALETTE.ink} strokeWidth="1.8" />
                  <g ref={bikeWheelBRef}>
                    <line x1="-6" y1="0" x2="6" y2="0" stroke={FOOTER_PALETTE.ink} strokeWidth="0.9" opacity="0.5" />
                    <line x1="0" y1="-6" x2="0" y2="6" stroke={FOOTER_PALETTE.ink} strokeWidth="0.9" opacity="0.5" />
                  </g>
                </g>
                {/* Minimalist road frame + rider silhouette */}
                <path
                  d="M -11 -8 L -1 -8 L 7 -18 L -5 -18 Z M -1 -8 L -5 -18 M 11 -8 L 7 -18 L 11 -21"
                  fill="none"
                  stroke={FOOTER_PALETTE.cobalt}
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M -6 -21 L 3 -27 L 9 -21"
                  fill="none"
                  stroke={FOOTER_PALETTE.ink}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="6.5" cy="-29.5" r="2.8" fill={FOOTER_PALETTE.vermilion} />
              </g>
            </svg>
          </button>
        </div>

        {/* ====================================================================
            ROW 4: STREAMED UTILITY LINKS (Small text streams just like big text!)
            ==================================================================== */}
        <div className="relative z-30 mt-4 pt-3 border-t border-[#19222C]/14 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs pointer-events-auto">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#19222C] hover:text-[#2848D7] transition-colors"
            >
              {renderUtilityText('u-github')}
            </a>
            <a
              href={scholarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#19222C] hover:text-[#2848D7] transition-colors"
            >
              {renderUtilityText('u-scholar')}
            </a>
            <a
              href={`mailto:${academicEmail}`}
              className="text-[#4A5563] hover:text-[#2848D7] transition-colors"
            >
              {renderUtilityText('u-email')}
            </a>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-5 text-[#4A5563]">
            <span>{renderUtilityText('u-copy')}</span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
              className="cursor-pointer text-[#19222C] hover:text-[#2848D7] transition-colors"
            >
              {renderUtilityText('u-top')}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes footerDotRecoil {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          55% { transform: translateX(3px); }
        }
        .footer-dot-recoil {
          animation: footerDotRecoil 320ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .footer-dot-recoil {
            animation: none !important;
          }
        }
      `}</style>
    </footer>
  );
}
