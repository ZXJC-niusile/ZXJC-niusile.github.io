import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FOOTER_MOTION_CONFIG, FOOTER_PALETTE } from '../../data/brandConfig';
import {
  buildFooterSimulation,
  buildTokenSlot,
  createRng,
  formatSeedHex,
  type FooterSimulationData,
  type TokenCandidate,
} from './simulationEngine';
import {
  createInitialBall,
  drawEditorialFootball,
  spawnImpactBurst,
  stepFreeBall,
  type BallState,
  type ImpactParticle,
  type ShockwaveRing,
} from './footballPhysics';
import EndlessCyclingTrack from './EndlessCyclingTrack';

export interface GenerativeFooterProps {
  locale: 'zh' | 'en';
  githubUrl: string;
  scholarUrl: string;
  academicEmail: string;
  tibetanGreeting: string;
  motto: string;
  year: number;
}

type PerfPhase =
  | 'Idle'
  | 'Reveal'
  | 'Sampling'
  | 'Rollout'
  | 'FootballIncoming'
  | 'Impact'
  | 'Persistent'
  | 'Paused';

const INITIAL_SEED = 0x5a584a43;

/** Staggered diagonal editorial coordinates for 松 鹤 猫 院 inside the Acid Lime Rollout poster */
const ROLLOUT_STAGGER_PX = [8, 56, 20, 68] as const;

export default function GenerativeFooter({
  locale,
  githubUrl,
  scholarUrl,
  academicEmail,
  tibetanGreeting,
  motto,
  year,
}: GenerativeFooterProps) {
  const isZh = locale === 'zh';

  // SSR & zero-JS default: full readable poster immediately
  const [sim, setSim] = useState<FooterSimulationData>(() => buildFooterSimulation(INITIAL_SEED));
  const [phase, setPhase] = useState<PerfPhase>('Persistent');
  const [inView, setInView] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Discrete generative milestone states
  const [revealedTokens, setRevealedTokens] = useState<number>(4);
  const [activeTokenSlot, setActiveTokenSlot] = useState<number>(-1);
  const [activeTokenJumpFrame, setActiveTokenJumpFrame] = useState<number>(0);
  const [revealedRollout, setRevealedRollout] = useState<number>(4);
  const [activeRolloutStage, setActiveRolloutStage] = useState<number>(-1);
  const [periodLanded, setPeriodLanded] = useState<boolean>(true);
  const [impactShake, setImpactShake] = useState<boolean>(false);

  // Interactive exploration states
  const [hoveredTokenIdx, setHoveredTokenIdx] = useState<number | null>(null);
  const [hoveredRolloutIdx, setHoveredRolloutIdx] = useState<number | null>(null);
  const [localResampleSlot, setLocalResampleSlot] = useState<{
    idx: number;
    frame: number;
    frames: TokenCandidate[][];
  } | null>(null);

  // DOM & physics refs
  const footerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const periodAnchorRef = useRef<HTMLSpanElement | null>(null);

  const hasAutoPlayedRef = useRef(false);
  const timelineSecRef = useRef<number>(99);
  const impactFiredRef = useRef<boolean>(true);
  const simRef = useRef<FooterSimulationData>(sim);
  simRef.current = sim;

  const ballRef = useRef<BallState>(createInitialBall(25));
  const particlesRef = useRef<ImpactParticle[]>([]);
  const ringsRef = useRef<ShockwaveRing[]>([]);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  }>({ active: false, pointerId: -1, startX: 0, startY: 0, currX: 0, currY: 0 });
  const stageSizeRef = useRef({ width: 1200, height: 480 });
  const periodLocalPosRef = useRef<{ x: number; y: number } | null>(null);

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
    stageSizeRef.current = { width: Math.max(300, rect.width), height: Math.max(280, rect.height) };

    if (canvas) {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    if (periodAnchorRef.current) {
      const pRect = periodAnchorRef.current.getBoundingClientRect();
      periodLocalPosRef.current = {
        x: pRect.left - rect.left + pRect.width * 0.5,
        y: pRect.top - rect.top + pRect.height * 0.55,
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

  const startPerformance = useCallback(
    (nextSim: FooterSimulationData) => {
      simRef.current = nextSim;
      timelineSecRef.current = 0;
      impactFiredRef.current = false;
      particlesRef.current = [];
      ringsRef.current = [];
      ballRef.current = createInitialBall(25);

      setLocalResampleSlot(null);
      setRevealedTokens(0);
      setActiveTokenSlot(0);
      setActiveTokenJumpFrame(0);
      setRevealedRollout(0);
      setActiveRolloutStage(-1);
      setPeriodLanded(false);
      setImpactShake(false);
      setPhase('Reveal');
      measureStage();
    },
    [measureStage]
  );

  const triggerBallKick = useCallback(() => {
    measureStage();
    const { width, height } = stageSizeRef.current;
    const ball = ballRef.current;
    if (!ball.visible) {
      ball.visible = true;
      ball.x = Math.min(width - 54, (periodLocalPosRef.current?.x ?? width * 0.48) + 90);
      ball.y = height - ball.radius - 14;
    }
    const target = periodLocalPosRef.current;
    if (target) {
      const dx = target.x - ball.x;
      const dy = target.y - ball.y - 180;
      ball.vx = Math.max(-760, Math.min(760, dx * 2.2));
      ball.vy = Math.max(-780, Math.min(-360, dy * 2.0));
    } else {
      ball.vx = (Math.random() > 0.5 ? 1 : -1) * 480;
      ball.vy = -560;
    }
    ball.omega = ball.vx / ball.radius;
    ball.mode = 'free';
  }, [measureStage]);

  useEffect(() => {
    const el = footerRef.current;
    if (!el) return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting;
        setInView(visible);

        if (visible && !hasAutoPlayedRef.current) {
          hasAutoPlayedRef.current = true;
          if (!reducedMotion) {
            startPerformance(simRef.current);
          } else {
            measureStage();
            const b = createInitialBall(25);
            b.visible = true;
            b.x = Math.min(stageSizeRef.current.width - 54, (periodLocalPosRef.current?.x ?? 420) + 95);
            b.y = stageSizeRef.current.height - b.radius - 12;
            b.mode = 'sleeping';
            ballRef.current = b;
            setPhase('Persistent');
          }
        }
      },
      { threshold: 0.14 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion, startPerformance, measureStage]);

  const handleReplay = useCallback(() => {
    setUserPaused(false);
    if (reducedMotion) {
      setPeriodLanded(true);
      setRevealedTokens(4);
      setRevealedRollout(4);
      setPhase('Persistent');
      return;
    }
    startPerformance(simRef.current);
  }, [reducedMotion, startPerformance]);

  const handleResample = useCallback(() => {
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 0x2468;
    const nextSim = buildFooterSimulation(nextSeed);
    setSim(nextSim);
    setUserPaused(false);
    if (reducedMotion) {
      setRevealedTokens(4);
      setRevealedRollout(4);
      setPeriodLanded(true);
      setPhase('Persistent');
      return;
    }
    startPerformance(nextSim);
  }, [reducedMotion, startPerformance]);

  const handleTokenClick = useCallback(
    (slotIdx: number) => {
      if (reducedMotion) return;
      const target = FOOTER_MOTION_CONFIG.tokens.target[slotIdx];
      const freshRng = createRng((Date.now() + slotIdx * 997) >>> 0);
      const freshSlot = buildTokenSlot(slotIdx, target, freshRng);

      setSim((prev) => {
        const nextSlots = [...prev.tokenSlots];
        nextSlots[slotIdx] = freshSlot;
        return { ...prev, tokenSlots: nextSlots };
      });
      setLocalResampleSlot({ idx: slotIdx, frame: 0, frames: freshSlot.jumpFrames });
    },
    [reducedMotion]
  );

  useEffect(() => {
    if (!localResampleSlot) return;
    const timer = window.setTimeout(() => {
      if (localResampleSlot.frame + 1 < localResampleSlot.frames.length) {
        setLocalResampleSlot((prev) => (prev ? { ...prev, frame: prev.frame + 1 } : null));
      } else {
        setLocalResampleSlot(null);
      }
    }, 110);
    return () => window.clearTimeout(timer);
  }, [localResampleSlot]);

  // Unified delta-time RAF loop: Timeline + Heavyweight Football Physics + Canvas 2D Burst
  useEffect(() => {
    if (!inView || userPaused) {
      if (userPaused && phase !== 'Paused') setPhase('Paused');
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const tl = FOOTER_MOTION_CONFIG.timeline;
    const jumpSteps = FOOTER_MOTION_CONFIG.tokens.jumpStepsPerSlot;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const t = timelineSecRef.current;
      const nextT = t + dt;
      timelineSecRef.current = nextT;

      if (!reducedMotion && nextT < tl.persistentStart + 0.6) {
        if (nextT >= tl.tokenStart) {
          const elapsed = nextT - tl.tokenStart;
          const completed = Math.min(4, Math.floor(elapsed / tl.tokenStepSec));
          const active = completed < 4 ? completed : -1;
          const localProgress = active >= 0 ? (elapsed % tl.tokenStepSec) / tl.tokenStepSec : 1;
          const jumpIdx = Math.min(jumpSteps - 1, Math.floor(localProgress * jumpSteps));

          setRevealedTokens((prev) => (prev !== completed ? completed : prev));
          setActiveTokenSlot((prev) => (prev !== active ? active : prev));
          setActiveTokenJumpFrame((prev) => (prev !== jumpIdx ? jumpIdx : prev));
        }

        if (nextT >= tl.rolloutStart) {
          const elapsedR = nextT - tl.rolloutStart;
          const completedR = Math.min(4, Math.floor(elapsedR / tl.rolloutStepSec));
          const activeR = completedR < 4 ? completedR : -1;
          setRevealedRollout((prev) => (prev !== completedR ? completedR : prev));
          setActiveRolloutStage((prev) => (prev !== activeR ? activeR : prev));
        }

        if (nextT < tl.activationEnd) setPhase((p) => (p !== 'Reveal' ? 'Reveal' : p));
        else if (nextT < tl.rolloutStart) setPhase((p) => (p !== 'Sampling' ? 'Sampling' : p));
        else if (nextT < tl.footballStart) setPhase((p) => (p !== 'Rollout' ? 'Rollout' : p));
        else if (nextT < tl.footballImpact) setPhase((p) => (p !== 'FootballIncoming' ? 'FootballIncoming' : p));
        else if (nextT < tl.persistentStart) setPhase((p) => (p !== 'Impact' ? 'Impact' : p));
        else setPhase((p) => (p !== 'Persistent' ? 'Persistent' : p));

        // High-velocity curved rocket shot into the monumental period "."
        const ball = ballRef.current;
        const { width, height } = stageSizeRef.current;
        const target = periodLocalPosRef.current ?? { x: width * 0.5, y: height * 0.72 };

        if (nextT >= tl.footballStart && !impactFiredRef.current) {
          const u = Math.min(1, (nextT - tl.footballStart) / (tl.footballImpact - tl.footballStart));
          const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          const startX = width + 48;
          const startY = Math.max(24, target.y - 230 + simRef.current.footballArcBias);
          const ctrlX = (startX + target.x) * 0.52;
          const ctrlY = Math.min(startY, target.y) - 135;

          const inv = 1 - ease;
          const bx = inv * inv * startX + 2 * inv * ease * ctrlX + ease * ease * target.x;
          const by = inv * inv * startY + 2 * inv * ease * ctrlY + ease * ease * target.y;

          ball.visible = true;
          ball.mode = 'incoming';
          ball.x = bx;
          ball.y = by;
          ball.angle -= dt * 26;
          ball.scaleX = 1.14;
          ball.scaleY = 0.88;
          ball.trail.push({ x: bx, y: by, alpha: 0.62 });
          if (ball.trail.length > 12) ball.trail.shift();

          if (u >= 1) {
            impactFiredRef.current = true;
            setPeriodLanded(true);
            setImpactShake(true);
            window.setTimeout(() => setImpactShake(false), 420);

            spawnImpactBurst(target.x, target.y, particlesRef.current, ringsRef.current, 1.18);

            ball.x = target.x + 14;
            ball.y = target.y - 8;
            ball.vx = 290 + simRef.current.footballArcBias * 2.6;
            ball.vy = -370;
            ball.omega = 16;
            ball.scaleX = 0.68;
            ball.scaleY = 1.36;
            ball.mode = 'free';
          }
        }
      }

      const ball = ballRef.current;
      const bounds = stageSizeRef.current;
      if (ball.mode === 'free') {
        stepFreeBall(ball, dt, bounds, periodLocalPosRef.current, () => {
          const p = periodLocalPosRef.current;
          if (p) {
            spawnImpactBurst(p.x, p.y, particlesRef.current, ringsRef.current, 0.85);
            setImpactShake(true);
            window.setTimeout(() => setImpactShake(false), 280);
          }
        });
      }

      const parts = particlesRef.current;
      for (let i = parts.length - 1; i >= 0; i--) {
        const pt = parts[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          parts.splice(i, 1);
          continue;
        }
        pt.vy += 720 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rotation += pt.vRot * dt;
        pt.alpha = Math.max(0, 1 - pt.life / pt.maxLife);
      }

      const rings = ringsRef.current;
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.radius += (rg.maxRadius - rg.radius) * (1 - Math.exp(-dt * 10));
        rg.alpha -= dt * 1.9;
        if (rg.alpha <= 0.01) rings.splice(i, 1);
      }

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
            ctx.arc(0, 0, pt.size * 0.55, 0, Math.PI * 2);
            ctx.fill();
          } else if (pt.shape === 'streak') {
            ctx.fillRect(-pt.size * 1.4, -1.6, pt.size * 2.8, 3.2);
          } else if (pt.shape === 'shard') {
            ctx.beginPath();
            ctx.moveTo(0, -pt.size);
            ctx.lineTo(pt.size * 0.72, pt.size * 0.65);
            ctx.lineTo(-pt.size * 0.72, pt.size * 0.65);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(-pt.size * 0.55, -pt.size * 0.55, pt.size * 1.1, pt.size * 1.1);
          }
          ctx.restore();
        }

        // Bold sports-poster slingshot aim vector + power ring while dragging
        const drag = dragRef.current;
        if (drag.active && ball.visible) {
          const dx = drag.startX - drag.currX;
          const dy = drag.startY - drag.currY;
          const mag = Math.min(200, Math.hypot(dx, dy));
          if (mag > 6) {
            const ang = Math.atan2(dy, dx);
            const tipX = ball.x + Math.cos(ang) * mag * 0.9;
            const tipY = ball.y + Math.sin(ang) * mag * 0.9;
            ctx.save();
            ctx.strokeStyle = FOOTER_PALETTE.acidLime;
            ctx.lineWidth = 3;
            ctx.setLineDash([7, 5]);
            ctx.beginPath();
            ctx.moveTo(ball.x, ball.y);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = FOOTER_PALETTE.vermilion;
            ctx.strokeStyle = FOOTER_PALETTE.ink;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(tipX, tipY, 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
        }

        drawEditorialFootball(ctx, ball);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, userPaused, reducedMotion, phase]);

  const onStagePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ball = ballRef.current;
    if (!ball.visible || ball.mode === 'incoming') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    if (Math.hypot(px - ball.x, py - ball.y) <= ball.radius + 24) {
      e.currentTarget.setPointerCapture(e.pointerId);
      ball.mode = 'dragging';
      ball.vx = 0;
      ball.vy = 0;
      dragRef.current = { active: true, pointerId: e.pointerId, startX: px, startY: py, currX: px, currY: py };
    }
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    const ball = ballRef.current;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (!drag.active) {
      if (ball.visible && ball.mode !== 'incoming') {
        e.currentTarget.style.cursor = Math.hypot(px - ball.x, py - ball.y) <= ball.radius + 20 ? 'grab' : 'default';
      }
      return;
    }
    drag.currX = px;
    drag.currY = py;
    e.currentTarget.style.cursor = 'grabbing';
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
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
      ball.vx = (Math.random() > 0.5 ? 1 : -1) * 320;
      ball.vy = -510;
    } else {
      const power = Math.min(980, mag * 6.5);
      const ang = Math.atan2(dy, dx);
      ball.vx = Math.cos(ang) * power;
      ball.vy = Math.sin(ang) * power;
    }
    ball.omega = ball.vx / ball.radius;
    ball.mode = 'free';
  };

  const seedHex = useMemo(() => formatSeedHex(sim.seed), [sim.seed]);

  return (
    <footer
      ref={footerRef}
      data-site-footer
      data-footer-phase={phase}
      className="relative w-full border-t-2 border-[#19222C] overflow-hidden"
      style={{
        backgroundColor: FOOTER_PALETTE.paper,
        color: FOOTER_PALETTE.ink,
      }}
    >
      {/* ======================================================================
          FULL-BLEED RADICAL SPORTS POSTER STAGE (Cobalt ZXJC. × Acid Lime 松鹤猫院)
          ====================================================================== */}
      <div
        ref={stageRef}
        className="relative grid grid-cols-1 lg:grid-cols-12 w-full min-h-[470px] lg:min-h-[540px]"
      >
        {/* Canvas 2D Physics Overlay spanning the entire poster */}
        <canvas
          ref={canvasRef}
          onPointerDown={onStagePointerDown}
          onPointerMove={onStagePointerMove}
          onPointerUp={onStagePointerUp}
          onPointerCancel={onStagePointerUp}
          aria-hidden="true"
          className="absolute inset-0 z-20 w-full h-full touch-none"
          style={{
            pointerEvents:
              phase === 'Persistent' || phase === 'Impact' || phase === 'FootballIncoming'
                ? 'auto'
                : 'none',
          }}
        />

        {/* --------------------------------------------------------------------
            LEFT POSTER FIELD (7 cols): MONUMENTAL COBALT BLUE — ZXJC. + INTEGRATED LOGPROBS
            -------------------------------------------------------------------- */}
        <div
          className="lg:col-span-7 relative flex flex-col justify-between px-5 sm:px-8 lg:px-10 pt-6 pb-8 lg:py-9 border-b-2 lg:border-b-0 lg:border-r-2 border-[#19222C] overflow-hidden"
          style={{
            backgroundColor: FOOTER_PALETTE.cobalt,
            color: FOOTER_PALETTE.paper,
            backgroundImage:
              'linear-gradient(to right, rgba(241,238,229,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(241,238,229,0.08) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        >
          {/* Poster Top Folio Stamp & Integrated Action Stamps (Zero Debug Panel Vibe!) */}
          <div className="relative z-30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[0.7rem] tracking-[0.14em] uppercase">
              <span className="px-2 py-0.5 bg-[#19222C] text-[#D3E84D] font-bold">
                SEED #{seedHex}
              </span>
              <span className="text-[#F1EEE5]/85">
                {isZh ? '模拟 NEXT-TOKEN 采样' : 'SIMULATED LOGPROBS'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[0.7rem] uppercase tracking-[0.1em]">
              <button
                type="button"
                onClick={handleReplay}
                className="cursor-pointer px-2.5 py-1 border border-[#F1EEE5]/50 text-[#F1EEE5] hover:bg-[#F1EEE5] hover:text-[#19222C] transition-colors duration-150"
              >
                ↻ Replay
              </button>
              <button
                type="button"
                onClick={handleResample}
                className="cursor-pointer px-2.5 py-1 bg-[#D3E84D] text-[#19222C] font-bold border border-[#19222C] hover:bg-[#F45B34] hover:text-[#FAF8F2] transition-colors duration-150"
              >
                ✦ Resample
              </button>
              <button
                type="button"
                onClick={triggerBallKick}
                className="cursor-pointer px-2.5 py-1 bg-[#F45B34] text-[#FAF8F2] font-bold border border-[#19222C] hover:bg-[#19222C] transition-colors duration-150"
                title={isZh ? '踢出足球' : 'Kick football'}
              >
                {isZh ? '踢球' : 'Kick'}
              </button>
              {!reducedMotion && (
                <button
                  type="button"
                  onClick={() => setUserPaused((v) => !v)}
                  aria-pressed={userPaused}
                  aria-label={userPaused ? (isZh ? '恢复动效' : 'Resume motion') : isZh ? '暂停动效' : 'Pause motion'}
                  className="cursor-pointer px-2 py-1 border border-[#F1EEE5]/40 text-[#F1EEE5]/85 hover:border-[#D3E84D] hover:text-[#D3E84D] transition-colors duration-150"
                >
                  {userPaused ? '▶' : '❚❚'}
                </button>
              )}
            </div>
          </div>

          {/* MONUMENTAL ZXJC. WITH DIRECTLY INTEGRATED STEPPED LOGPROB COLUMNS */}
          <div className="relative z-30 mt-8 lg:mt-10 pointer-events-none">
            <div
              className={`flex items-end gap-1.5 sm:gap-2.5 max-w-[690px] select-none pointer-events-auto ${
                impactShake ? 'footer-impact-shake' : ''
              }`}
            >
              {sim.tokenSlots.map((slot, idx) => {
                const isLocked = idx < revealedTokens;
                const isSamplingNow = idx === activeTokenSlot && !isLocked;
                const isLocalResampling = localResampleSlot?.idx === idx;
                const activeFrame = isLocalResampling
                  ? localResampleSlot.frames[localResampleSlot.frame]
                  : isSamplingNow
                    ? slot.jumpFrames[activeTokenJumpFrame]
                    : slot.finalCandidates;

                const displayChar =
                  isLocked && !isLocalResampling
                    ? slot.target
                    : isSamplingNow || isLocalResampling
                      ? activeFrame?.[0]?.token ?? slot.target
                      : slot.target;

                const jumpOffsetY = isSamplingNow
                  ? -(FOOTER_MOTION_CONFIG.tokens.jumpStepsPerSlot - 1 - activeTokenJumpFrame) * 11
                  : isLocalResampling
                    ? -(3 - localResampleSlot.frame) * 9
                    : 0;

                const isHovered = hoveredTokenIdx === idx;
                const isActiveColumn = isHovered || isSamplingNow || isLocalResampling;
                const topFour = (activeFrame ?? slot.finalCandidates).slice(0, 4);

                return (
                  <button
                    key={slot.target}
                    type="button"
                    onMouseEnter={() => setHoveredTokenIdx(idx)}
                    onMouseLeave={() => setHoveredTokenIdx(null)}
                    onFocus={() => setHoveredTokenIdx(idx)}
                    onBlur={() => setHoveredTokenIdx(null)}
                    onClick={() => handleTokenClick(idx)}
                    aria-label={`${slot.target} — p=${topFour[0]?.prob.toFixed(2)}, ln(p)=${topFour[0]?.logprob.toFixed(2)}`}
                    className={`group relative cursor-pointer flex-1 min-w-0 flex flex-col items-stretch text-left focus-visible:outline-2 focus-visible:outline-[#D3E84D] ${
                      phase === 'Persistent' && !reducedMotion && !userPaused
                        ? 'footer-breath-latin'
                        : ''
                    }`}
                    style={{ animationDelay: `${idx * 0.9}s` }}
                  >
                    {/* In-Place Stepped Candidate Ladder directly driving each letter */}
                    <div
                      className="mb-3 sm:mb-4 border-l-2 pl-2 flex flex-col gap-1 transition-colors duration-150"
                      style={{
                        borderColor: isActiveColumn ? FOOTER_PALETTE.acidLime : 'rgba(241,238,229,0.28)',
                      }}
                    >
                      {topFour.map((cand, cIdx) => {
                        const widthPct = Math.max(18, Math.round(cand.prob * 100));
                        const showDetail = isActiveColumn || cIdx < 2;
                        return (
                          <div
                            key={`${cand.token}-${cIdx}`}
                            className="flex items-center gap-1.5 font-mono text-[0.62rem] sm:text-[0.68rem] leading-none transition-opacity duration-150"
                            style={{ opacity: showDetail ? (cIdx === 0 ? 1 : 0.78) : 0.28 }}
                          >
                            <span
                              className="w-3 font-bold shrink-0"
                              style={{
                                color:
                                  cIdx === 0
                                    ? FOOTER_PALETTE.acidLime
                                    : cIdx === 1
                                      ? '#FFB09B'
                                      : 'rgba(241,238,229,0.65)',
                              }}
                            >
                              {cand.token}
                            </span>
                            <div className="flex-1 h-[6px] bg-[#19222C]/35 overflow-hidden">
                              <div
                                className="h-full transition-all duration-150"
                                style={{
                                  width: `${widthPct}%`,
                                  backgroundColor:
                                    cIdx === 0
                                      ? FOOTER_PALETTE.acidLime
                                      : cIdx === 1
                                        ? FOOTER_PALETTE.vermilion
                                        : 'rgba(241,238,229,0.45)',
                                }}
                              />
                            </div>
                            <span className="hidden sm:inline text-[0.58rem] text-[#F1EEE5]/75 tabular-nums w-9 text-right">
                              {cand.logprob.toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Monumental Display Glyph */}
                    <span
                      className="block font-sans font-black leading-[0.8] tracking-[-0.06em] text-[clamp(4.4rem,11.8vw,10.8rem)] transition-colors duration-150"
                      style={{
                        color: isActiveColumn ? FOOTER_PALETTE.acidLime : FOOTER_PALETTE.paper,
                        opacity: isLocked || isSamplingNow || isLocalResampling ? 1 : 0.22,
                        transform: `translateY(${jumpOffsetY}px)`,
                        transition: 'transform 110ms steps(2, end), color 140ms ease, opacity 140ms ease',
                      }}
                    >
                      {displayChar}
                    </span>
                  </button>
                );
              })}

              {/* MONUMENTAL VERMILION PERIOD "." — Smashed into existence by the Football */}
              <span
                ref={periodAnchorRef}
                aria-hidden="true"
                className="shrink-0 inline-block w-[clamp(1.25rem,3vw,2.65rem)] h-[clamp(1.25rem,3vw,2.65rem)] mb-[0.35rem] sm:mb-[0.6rem] ml-1 border-2 border-[#19222C] transition-all duration-150"
                style={{
                  backgroundColor: FOOTER_PALETTE.vermilion,
                  opacity: periodLanded ? 1 : 0.14,
                  transform: periodLanded ? 'scale(1)' : 'scale(0.35)',
                }}
              />
            </div>

            {/* Subtle editorial micro-hint anchored at bottom of Cobalt field */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 font-mono text-[0.66rem] uppercase tracking-[0.14em] text-[#F1EEE5]/70">
              <span>
                {isZh
                  ? '点击单字局部重采样 · 拖拽足球撞击句点'
                  : 'CLICK LETTER TO RESAMPLE · DRAG BALL TO STRIKE PERIOD'}
              </span>
              <span className="text-[#D3E84D] font-semibold">
                {isZh ? 'ZXJC. 2026' : 'ZXJC. 2026'}
              </span>
            </div>
          </div>
        </div>

        {/* --------------------------------------------------------------------
            RIGHT POSTER FIELD (5 cols): ACID LIME — STAGGERED 松鹤猫院 + AGENTIC RL ROLLOUT
            -------------------------------------------------------------------- */}
        <div
          className="lg:col-span-5 relative flex flex-col justify-between px-5 sm:px-8 pt-6 pb-8 lg:py-9 overflow-hidden pointer-events-none"
          style={{
            backgroundColor: FOOTER_PALETTE.acidLime,
            color: FOOTER_PALETTE.ink,
          }}
        >
          {/* Top Editorial Stamp */}
          <div className="relative z-30 flex items-center justify-between font-mono text-[0.7rem] font-bold uppercase tracking-[0.14em]">
            <span className="px-2 py-0.5 bg-[#19222C] text-[#F1EEE5]">
              AGENTIC RL ROLLOUT
            </span>
            <span className="text-[#19222C]/75">
              {isZh ? '悬停汉字探索分支' : 'HOVER TO EXPLORE'}
            </span>
          </div>

          {/* Sweeping Stepped Rollout Vector Canvas + Staggered Diagonal 松 鹤 猫 院 */}
          <div className="relative z-30 my-4 sm:my-6">
            {/* Full-Width Branching Rollout SVG directly threading into the staggered glyphs */}
            <svg
              viewBox="0 0 440 148"
              className="w-full h-[116px] sm:h-[132px] block overflow-visible select-none pointer-events-auto"
              role="img"
              aria-label={isZh ? '松鹤猫院 Agentic RL Rollout 阶梯分支路径' : 'Agentic RL Rollout stepped branching paths'}
            >
              {/* Subtle poster registration grid */}
              <line x1="0" y1="74" x2="440" y2="74" stroke="rgba(25,34,44,0.12)" strokeWidth="1" strokeDasharray="4 4" />

              {sim.rolloutStages.map((stage, sIdx) => {
                const x = 52 + sIdx * 112;
                const prevX = sIdx === 0 ? 8 : 52 + (sIdx - 1) * 112;
                const prevWinner =
                  sIdx === 0
                    ? { lane: 0 }
                    : sim.rolloutStages[sIdx - 1].nodes.find((n) => n.status === 'chosen') ?? { lane: 0 };
                const prevY = 74 + prevWinner.lane * 38;
                const stageVisible = sIdx < revealedRollout || sIdx === activeRolloutStage;
                const isSpotlit = hoveredRolloutIdx === null || hoveredRolloutIdx === sIdx;

                return (
                  <g
                    key={stage.stageIndex}
                    style={{
                      opacity: stageVisible ? (isSpotlit ? 1 : 0.22) : 0.1,
                      transition: 'opacity 180ms ease',
                    }}
                  >
                    {stage.nodes.map((node) => {
                      const ny = 74 + node.lane * 38;
                      const midX = prevX + (x - prevX) * 0.54;
                      const isChosen = node.status === 'chosen';
                      const isBacktrack = node.status === 'backtrack';
                      const pathD = `M ${prevX} ${prevY} L ${midX} ${prevY} L ${midX} ${ny} L ${x} ${ny}`;

                      return (
                        <g key={node.id}>
                          <path
                            d={pathD}
                            fill="none"
                            stroke={
                              isChosen
                                ? FOOTER_PALETTE.cobalt
                                : isBacktrack
                                  ? FOOTER_PALETTE.vermilion
                                  : 'rgba(25, 34, 44, 0.36)'
                            }
                            strokeWidth={isChosen ? 3.2 : 1.5}
                            strokeDasharray={isChosen ? undefined : '4 3'}
                          />
                          <circle
                            cx={x}
                            cy={ny}
                            r={isChosen ? 6.5 : 3.8}
                            fill={
                              isChosen
                                ? FOOTER_PALETTE.ink
                                : isBacktrack
                                  ? FOOTER_PALETTE.vermilion
                                  : FOOTER_PALETTE.paper
                            }
                            stroke={FOOTER_PALETTE.ink}
                            strokeWidth={isChosen ? 2 : 1.3}
                          />
                          {!isChosen && (
                            <text
                              x={x + 10}
                              y={ny + 4}
                              fontSize="12"
                              fontWeight="600"
                              fill={isBacktrack ? FOOTER_PALETTE.vermilion : '#19222C'}
                              fontFamily="var(--font-sans)"
                              opacity={hoveredRolloutIdx === sIdx ? 1 : 0.62}
                            >
                              {node.char}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Bold vertical drop stem connecting chosen rollout node down into its staggered Chinese character */}
                    {(() => {
                      const winner = stage.nodes.find((n) => n.status === 'chosen');
                      const wy = 74 + (winner?.lane ?? 0) * 38;
                      return (
                        <line
                          x1={x}
                          y1={wy + 6.5}
                          x2={x}
                          y2={146}
                          stroke={FOOTER_PALETTE.cobalt}
                          strokeWidth="2"
                          strokeDasharray="3 3"
                          opacity={sIdx < revealedRollout ? 0.9 : 0.3}
                        />
                      );
                    })()}
                  </g>
                );
              })}
            </svg>

            {/* Staggered Diagonal Sculptural Chinese Typography: 松 鹤 猫 院 */}
            <div className="grid grid-cols-4 gap-2 sm:gap-3 pt-1 min-h-[152px] items-start pointer-events-auto">
              {sim.rolloutStages.map((stage, idx) => {
                const locked = idx < revealedRollout;
                const exploring = idx === activeRolloutStage && !locked;
                const isHovered = hoveredRolloutIdx === idx;
                const winnerNode = stage.nodes.find((n) => n.status === 'chosen');
                const staggerY = ROLLOUT_STAGGER_PX[idx] ?? 0;

                return (
                  <button
                    key={stage.targetChar}
                    type="button"
                    onMouseEnter={() => setHoveredRolloutIdx(idx)}
                    onMouseLeave={() => setHoveredRolloutIdx(null)}
                    onFocus={() => setHoveredRolloutIdx(idx)}
                    onBlur={() => setHoveredRolloutIdx(null)}
                    className={`cursor-pointer relative flex flex-col items-center py-2 px-1 border-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#19222C] ${
                      isHovered
                        ? 'bg-[#19222C] text-[#D3E84D] border-[#19222C]'
                        : exploring
                          ? 'bg-[#F45B34] text-[#FAF8F2] border-[#19222C]'
                          : 'bg-[#FAF8F2] text-[#19222C] border-[#19222C] hover:bg-[#2848D7] hover:text-[#F1EEE5]'
                    } ${
                      phase === 'Persistent' && !reducedMotion && !userPaused
                        ? 'footer-breath-cjk'
                        : ''
                    }`}
                    style={{
                      marginTop: `${staggerY}px`,
                      animationDelay: `${idx * 1.1}s`,
                      opacity: locked || exploring ? 1 : 0.2,
                      boxShadow: isHovered ? 'none' : '4px 4px 0px #19222C',
                    }}
                  >
                    <span className="font-serif font-black text-3xl sm:text-4xl xl:text-[2.95rem] leading-none">
                      {stage.targetChar}
                    </span>
                    <span className="mt-1.5 font-mono text-[0.62rem] font-bold tracking-[0.06em] opacity-80">
                      {winnerNode ? `+${winnerNode.score.toFixed(2)}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tibetan Cultural Colophon Seal */}
          <div className="relative z-30 pt-3 border-t-2 border-[#19222C] flex items-center justify-between gap-2">
            <span className="text-base sm:text-lg font-medium tracking-[0.04em] text-[#19222C]" lang="bo">
              {tibetanGreeting}
            </span>
            <span className="font-mono text-[0.68rem] font-bold uppercase tracking-[0.14em] px-2 py-0.5 bg-[#19222C] text-[#F1EEE5]">
              {isZh ? '松鹤猫院' : 'SONGHE MAOYUAN'}
            </span>
          </div>
        </div>
      </div>

      {/* ======================================================================
          FULL-BLEED RETRO SPORTS CYCLING ILLUSTRATION BAND
          ====================================================================== */}
      <EndlessCyclingTrack
        locale={locale}
        motto={motto}
        active={inView && !userPaused}
        reducedMotion={reducedMotion}
      />

      {/* ======================================================================
          DEEP INK EDITORIAL COLOPHON BAR (Verified links only — zero bloat)
          ====================================================================== */}
      <div
        className="w-full border-t-2 border-[#19222C]"
        style={{ backgroundColor: FOOTER_PALETTE.ink, color: FOOTER_PALETTE.paper }}
      >
        <div className="studio-shell py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#F1EEE5] hover:text-[#D3E84D] transition-colors"
            >
              GitHub ↗
            </a>
            <a
              href={scholarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#F1EEE5] hover:text-[#D3E84D] transition-colors"
            >
              Google Scholar ↗
            </a>
            <a
              href={`mailto:${academicEmail}`}
              className="text-[#F1EEE5]/85 hover:text-[#D3E84D] transition-colors"
            >
              {academicEmail}
            </a>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-6 text-[#F1EEE5]/70">
            <span>© {year} 松鹤猫院 · ZXJC</span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
              className="cursor-pointer text-[#D3E84D] hover:text-[#F45B34] transition-colors font-semibold uppercase tracking-[0.12em]"
            >
              {isZh ? '返回顶部 ↑' : 'Top ↑'}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes footerImpactShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-7px); }
          45% { transform: translateX(5px); }
          70% { transform: translateX(-3px); }
        }
        .footer-impact-shake {
          animation: footerImpactShake 340ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes footerBreathLatin {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.88; }
        }
        .footer-breath-latin {
          animation: footerBreathLatin 7.2s ease-in-out infinite;
        }
        @keyframes footerBreathCjk {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.9; }
        }
        .footer-breath-cjk {
          animation: footerBreathCjk 8.8s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .footer-impact-shake,
          .footer-breath-latin,
          .footer-breath-cjk {
            animation: none !important;
          }
        }
      `}</style>
    </footer>
  );
}
