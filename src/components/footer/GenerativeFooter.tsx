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

const INITIAL_SEED = 0x5a584a43; // "ZXJC" deterministic default seed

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

  // SSR & zero-JS default: everything readable and complete!
  const [sim, setSim] = useState<FooterSimulationData>(() => buildFooterSimulation(INITIAL_SEED));
  const [phase, setPhase] = useState<PerfPhase>('Persistent');
  const [inView, setInView] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Discrete generative visual states (updated only on discrete milestone steps — NOT 60fps React re-renders!)
  const [revealedTokens, setRevealedTokens] = useState<number>(4); // 0..4 locked letters
  const [activeTokenSlot, setActiveTokenSlot] = useState<number>(-1);
  const [activeTokenJumpFrame, setActiveTokenJumpFrame] = useState<number>(0);
  const [revealedRollout, setRevealedRollout] = useState<number>(4); // 0..4 locked Chinese glyphs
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

  // Refs for DOM & unified RAF physics/timeline
  const footerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const periodAnchorRef = useRef<HTMLSpanElement | null>(null);

  const hasAutoPlayedRef = useRef(false);
  const timelineSecRef = useRef<number>(99); // > persistentStart initially (SSR)
  const impactFiredRef = useRef<boolean>(true);
  const simRef = useRef<FooterSimulationData>(sim);
  simRef.current = sim;

  const ballRef = useRef<BallState>(createInitialBall());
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
  const stageSizeRef = useRef({ width: 960, height: 420 });
  const periodLocalPosRef = useRef<{ x: number; y: number } | null>(null);

  // Detect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Measure stage & period anchor position (cached, updated on resize/layout)
  const measureStage = useCallback(() => {
    const stageEl = stageRef.current;
    const canvas = canvasRef.current;
    if (!stageEl) return;

    const rect = stageEl.getBoundingClientRect();
    stageSizeRef.current = { width: Math.max(280, rect.width), height: Math.max(240, rect.height) };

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
        y: pRect.top - rect.top + pRect.height * 0.66,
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

  // Start or restart the typography + rollout + football performance (leaves cyclist independent!)
  const startPerformance = useCallback(
    (nextSim: FooterSimulationData) => {
      simRef.current = nextSim;
      timelineSecRef.current = 0;
      impactFiredRef.current = false;
      particlesRef.current = [];
      ringsRef.current = [];
      const b = createInitialBall();
      ballRef.current = b;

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

  // Trigger a manual football kick (for keyboard accessibility or fun replay)
  const triggerBallKick = useCallback(() => {
    measureStage();
    const { width, height } = stageSizeRef.current;
    const ball = ballRef.current;
    if (!ball.visible) {
      ball.visible = true;
      ball.x = Math.min(width - 44, (periodLocalPosRef.current?.x ?? width * 0.42) + 80);
      ball.y = height - ball.radius - 12;
    }
    const target = periodLocalPosRef.current;
    if (target) {
      const dx = target.x - ball.x;
      const dy = target.y - ball.y - 160;
      ball.vx = Math.max(-680, Math.min(680, dx * 2.1));
      ball.vy = Math.max(-720, Math.min(-320, dy * 1.9));
    } else {
      ball.vx = (Math.random() > 0.5 ? 1 : -1) * 420;
      ball.vy = -520;
    }
    ball.omega = ball.vx / ball.radius;
    ball.mode = 'free';
  }, [measureStage]);

  // IntersectionObserver: auto-start performance on first valid viewport entry; pause off-screen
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
            // Reduced motion: keep full text visible and place resting football cleanly
            measureStage();
            const b = createInitialBall();
            b.visible = true;
            b.x = Math.min(stageSizeRef.current.width - 48, (periodLocalPosRef.current?.x ?? 320) + 90);
            b.y = stageSizeRef.current.height - b.radius - 10;
            b.mode = 'sleeping';
            ballRef.current = b;
            setPhase('Persistent');
          }
        }
      },
      { threshold: 0.16 }
    );

    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion, startPerformance, measureStage]);

  // Replay (same seed) & Resample (fresh seed)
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
    const nextSeed = ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 0x1357;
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

  // Local per-letter resample on click (doesn't replay entire footer!)
  const handleTokenClick = useCallback(
    (slotIdx: number) => {
      if (reducedMotion) return;
      const target = FOOTER_MOTION_CONFIG.tokens.target[slotIdx];
      const freshRng = createRng((Date.now() + slotIdx * 997) >>> 0);
      const freshSlot = buildTokenSlot(slotIdx, target, freshRng);

      // Update stored simulation for this slot so hover reflects new distribution
      setSim((prev) => {
        const nextSlots = [...prev.tokenSlots];
        nextSlots[slotIdx] = freshSlot;
        return { ...prev, tokenSlots: nextSlots };
      });

      setLocalResampleSlot({ idx: slotIdx, frame: 0, frames: freshSlot.jumpFrames });
    },
    [reducedMotion]
  );

  // Step local per-letter resample smoothly via concise interval
  useEffect(() => {
    if (!localResampleSlot) return;
    const timer = window.setTimeout(() => {
      if (localResampleSlot.frame + 1 < localResampleSlot.frames.length) {
        setLocalResampleSlot((prev) => (prev ? { ...prev, frame: prev.frame + 1 } : null));
      } else {
        setLocalResampleSlot(null);
      }
    }, 115);
    return () => window.clearTimeout(timer);
  }, [localResampleSlot]);

  // Unified delta-time RAF loop: coordinates timeline milestones + football physics + Canvas 2D burst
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

      // --- 1. Advance Generative Timeline Milestones ---
      if (!reducedMotion && nextT < tl.persistentStart + 0.6) {
        // Token Sampling (0.65s -> 3.13s)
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

        // Agentic RL Rollout (1.25s -> 4.53s, overlapping with English sampling!)
        if (nextT >= tl.rolloutStart) {
          const elapsedR = nextT - tl.rolloutStart;
          const completedR = Math.min(4, Math.floor(elapsedR / tl.rolloutStepSec));
          const activeR = completedR < 4 ? completedR : -1;
          setRevealedRollout((prev) => (prev !== completedR ? completedR : prev));
          setActiveRolloutStage((prev) => (prev !== activeR ? activeR : prev));
        }

        // Phase label updates
        if (nextT < tl.activationEnd) {
          setPhase((p) => (p !== 'Reveal' ? 'Reveal' : p));
        } else if (nextT < tl.rolloutStart) {
          setPhase((p) => (p !== 'Sampling' ? 'Sampling' : p));
        } else if (nextT < tl.footballStart) {
          setPhase((p) => (p !== 'Rollout' ? 'Rollout' : p));
        } else if (nextT < tl.footballImpact) {
          setPhase((p) => (p !== 'FootballIncoming' ? 'FootballIncoming' : p));
        } else if (nextT < tl.persistentStart) {
          setPhase((p) => (p !== 'Impact' ? 'Impact' : p));
        } else {
          setPhase((p) => (p !== 'Persistent' ? 'Persistent' : p));
        }

        // --- 2. Football High-Speed Curved Incoming Shot (4.45s -> 5.18s) ---
        const ball = ballRef.current;
        const { width, height } = stageSizeRef.current;
        const target = periodLocalPosRef.current ?? { x: width * 0.42, y: height * 0.56 };

        if (nextT >= tl.footballStart && !impactFiredRef.current) {
          const u = Math.min(1, (nextT - tl.footballStart) / (tl.footballImpact - tl.footballStart));
          // Ease-in-out power curve with high terminal impact velocity
          const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          const startX = width + 36;
          const startY = Math.max(24, target.y - 175 + simRef.current.footballArcBias);
          const ctrlX = (startX + target.x) * 0.52;
          const ctrlY = Math.min(startY, target.y) - 115;

          // Quadratic Bezier arc
          const inv = 1 - ease;
          const bx = inv * inv * startX + 2 * inv * ease * ctrlX + ease * ease * target.x;
          const by = inv * inv * startY + 2 * inv * ease * ctrlY + ease * ease * target.y;

          ball.visible = true;
          ball.mode = 'incoming';
          ball.x = bx;
          ball.y = by;
          ball.angle -= dt * 22; // fast top-spin rotation
          ball.scaleX = 1.08;
          ball.scaleY = 0.92;
          ball.trail.push({ x: bx, y: by, alpha: 0.48 });
          if (ball.trail.length > 10) ball.trail.shift();

          // IMPACT MOMENT!
          if (u >= 1) {
            impactFiredRef.current = true;
            setPeriodLanded(true);
            setImpactShake(true);
            window.setTimeout(() => setImpactShake(false), 420);

            spawnImpactBurst(target.x, target.y, particlesRef.current, ringsRef.current, 1.05);

            // Rebound off the period into the interactive stage floor
            ball.x = target.x + 12;
            ball.y = target.y - 4;
            ball.vx = 250 + (simRef.current.footballArcBias * 2.5);
            ball.vy = -310;
            ball.omega = 14;
            ball.scaleX = 0.72;
            ball.scaleY = 1.32;
            ball.mode = 'free';
          }
        }
      }

      // --- 3. Step Free Football Physics & Particles ---
      const ball = ballRef.current;
      const bounds = stageSizeRef.current;
      if (ball.mode === 'free') {
        stepFreeBall(ball, dt, bounds, periodLocalPosRef.current, () => {
          const p = periodLocalPosRef.current;
          if (p) {
            spawnImpactBurst(p.x, p.y, particlesRef.current, ringsRef.current, 0.72);
            setImpactShake(true);
            window.setTimeout(() => setImpactShake(false), 260);
          }
        });
      }

      // Update impact particles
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

      // Update shockwave rings
      const rings = ringsRef.current;
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.radius += (rg.maxRadius - rg.radius) * (1 - Math.exp(-dt * 11));
        rg.alpha -= dt * 2.1;
        if (rg.alpha <= 0.01) rings.splice(i, 1);
      }

      // --- 4. Render Canvas 2D Overlay (Shockwaves, Shards, Aim Vector, Football) ---
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, bounds.width, bounds.height);

        // Shockwave rings
        for (const rg of rings) {
          ctx.save();
          ctx.globalAlpha = rg.alpha;
          ctx.strokeStyle = rg.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, rg.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Geometric impact shards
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
          } else if (pt.shape === 'shard') {
            ctx.beginPath();
            ctx.moveTo(0, -pt.size);
            ctx.lineTo(pt.size * 0.7, pt.size * 0.6);
            ctx.lineTo(-pt.size * 0.7, pt.size * 0.6);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
          }
          ctx.restore();
        }

        // Slingshot aim vector while dragging the football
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
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(ball.x, ball.y);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = FOOTER_PALETTE.vermilion;
            ctx.beginPath();
            ctx.arc(tipX, tipY, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        drawEditorialFootball(ctx, ball);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, userPaused, reducedMotion, phase]);

  // Interactive Pointer Handlers for Drag-to-Kick Football
  const onStagePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ball = ballRef.current;
    if (!ball.visible || ball.mode === 'incoming') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const dist = Math.hypot(px - ball.x, py - ball.y);
    if (dist <= ball.radius + 20) {
      e.currentTarget.setPointerCapture(e.pointerId);
      ball.mode = 'dragging';
      ball.vx = 0;
      ball.vy = 0;
      dragRef.current = {
        active: true,
        pointerId: e.pointerId,
        startX: px,
        startY: py,
        currX: px,
        currY: py,
      };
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
        const hit = Math.hypot(px - ball.x, py - ball.y) <= ball.radius + 16;
        e.currentTarget.style.cursor = hit ? 'grab' : 'default';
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
      // Quick tap on ball gives a playful upward pop
      ball.vx = (Math.random() > 0.5 ? 1 : -1) * 260;
      ball.vy = -440;
    } else {
      const power = Math.min(920, mag * 6.2);
      const ang = Math.atan2(dy, dx);
      ball.vx = Math.cos(ang) * power;
      ball.vy = Math.sin(ang) * power;
    }
    ball.omega = ball.vx / ball.radius;
    ball.mode = 'free';
  };

  // Determine active candidate panel to display for inspected or sampling English token
  const inspectedSlotIdx =
    hoveredTokenIdx !== null
      ? hoveredTokenIdx
      : localResampleSlot !== null
        ? localResampleSlot.idx
        : activeTokenSlot >= 0
          ? activeTokenSlot
          : null;

  const inspectedCandidates = useMemo(() => {
    if (inspectedSlotIdx === null) return null;
    if (localResampleSlot && localResampleSlot.idx === inspectedSlotIdx) {
      return localResampleSlot.frames[localResampleSlot.frame];
    }
    const slot = sim.tokenSlots[inspectedSlotIdx];
    if (!slot) return null;
    if (activeTokenSlot === inspectedSlotIdx && revealedTokens <= inspectedSlotIdx) {
      return slot.jumpFrames[activeTokenJumpFrame] ?? slot.finalCandidates;
    }
    return slot.finalCandidates;
  }, [inspectedSlotIdx, localResampleSlot, sim.tokenSlots, activeTokenSlot, revealedTokens, activeTokenJumpFrame]);

  const phaseLabel = useMemo(() => {
    const map: Record<PerfPhase, { zh: string; en: string }> = {
      Idle: { zh: '待命', en: 'IDLE' },
      Reveal: { zh: '舞台激活', en: 'ACTIVATING' },
      Sampling: { zh: 'Token 阶梯采样', en: 'TOKEN SAMPLING' },
      Rollout: { zh: 'Rollout 路径探索', en: 'RL ROLLOUT' },
      FootballIncoming: { zh: '足球飞入', en: 'INCOMING SHOT' },
      Impact: { zh: '句点定音', en: 'PERIOD IMPACT' },
      Persistent: { zh: '持续呼吸', en: 'STEADY STATE' },
      Paused: { zh: '已暂停', en: 'PAUSED' },
    };
    return map[phase][locale];
  }, [phase, locale]);

  return (
    <footer
      ref={footerRef}
      data-site-footer
      data-footer-phase={phase}
      className="relative w-full border-t border-[#19222C]/20 overflow-hidden"
      style={{
        backgroundColor: FOOTER_PALETTE.paper,
        color: FOOTER_PALETTE.ink,
      }}
    >
      <div className="studio-shell py-8 md:py-10 flex flex-col justify-between min-h-[68vh] lg:min-h-[74vh] gap-6">
        {/* ====================================================================
            LAYER 1: GENERATION INDEX & CONTROLS (Compact, quiet, keyboard-ready)
            ==================================================================== */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#19222C]/15 font-mono text-[0.72rem] tracking-[0.1em] uppercase">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#4A5563]">
            <span className="inline-flex items-center gap-2 text-[#19222C] font-semibold">
              <span
                aria-hidden="true"
                className="w-2 h-2 inline-block"
                style={{
                  backgroundColor:
                    phase === 'Impact' || phase === 'FootballIncoming'
                      ? FOOTER_PALETTE.vermilion
                      : phase === 'Persistent'
                        ? FOOTER_PALETTE.acidLime
                        : FOOTER_PALETTE.cobalt,
                  outline: '1px solid #19222C',
                }}
              />
              <span>{phaseLabel}</span>
            </span>
            <span aria-hidden="true" className="opacity-35">/</span>
            <span>SEED #{formatSeedHex(sim.seed)}</span>
            <span aria-hidden="true" className="opacity-35 hidden sm:inline">/</span>
            <span className="hidden sm:inline opacity-80">
              {isZh ? '程序化模拟采样艺术' : 'SIMULATED GENERATIVE ART'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReplay}
              className="cursor-pointer px-2.5 py-1 border border-[#19222C]/25 text-[#19222C] hover:border-[#2848D7] hover:text-[#2848D7] transition-colors duration-150"
            >
              {isZh ? '↻ Replay' : '↻ Replay'}
            </button>
            <button
              type="button"
              onClick={handleResample}
              className="cursor-pointer px-2.5 py-1 border border-[#19222C] bg-[#19222C] text-[#F1EEE5] hover:bg-[#2848D7] hover:border-[#2848D7] transition-colors duration-150"
            >
              {isZh ? '✦ Resample' : '✦ Resample'}
            </button>
            <button
              type="button"
              onClick={triggerBallKick}
              className="cursor-pointer px-2.5 py-1 border border-[#19222C]/25 text-[#4A5563] hover:border-[#F45B34] hover:text-[#F45B34] transition-colors duration-150"
              title={isZh ? '键盘或点击踢出足球' : 'Kick football'}
            >
              {isZh ? '踢一脚' : 'Kick'}
            </button>
            {!reducedMotion && (
              <button
                type="button"
                onClick={() => setUserPaused((v) => !v)}
                aria-pressed={userPaused}
                className="cursor-pointer px-2.5 py-1 border border-[#19222C]/20 text-[#4A5563] hover:border-[#19222C] hover:text-[#19222C] transition-colors duration-150"
              >
                {userPaused ? (isZh ? '▶ 继续' : '▶ Play') : isZh ? '⏸ 暂停' : '⏸ Pause'}
              </button>
            )}
          </div>
        </div>

        {/* ====================================================================
            LAYER 2: BRAND MAIN STAGE (ZXJC. Logprobs + 松鹤猫院 RL Rollout + Football Canvas)
            ==================================================================== */}
        <div
          ref={stageRef}
          className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-end py-4 md:py-6 min-h-[360px] lg:min-h-[410px]"
        >
          {/* Canvas 2D Physics Overlay (Pointer-events enabled ONLY for ball drag; passes through elsewhere via transparent handling) */}
          <canvas
            ref={canvasRef}
            onPointerDown={onStagePointerDown}
            onPointerMove={onStagePointerMove}
            onPointerUp={onStagePointerUp}
            onPointerCancel={onStagePointerUp}
            aria-hidden="true"
            className="absolute inset-0 z-20 w-full h-full touch-none pointer-events-auto"
            style={{ pointerEvents: phase === 'Persistent' || phase === 'Impact' || phase === 'FootballIncoming' ? 'auto' : 'none' }}
          />

          {/* LEFT (7 cols): Oversized ZXJC. + Stepped Next Token Logprobs */}
          <div className="lg:col-span-7 relative z-30 flex flex-col justify-end gap-5 pointer-events-none">
            {/* Compact Stepped Logprobs Inspector Strip (directly linked to hovered or sampling token) */}
            <div className="min-h-[76px] flex items-end pointer-events-auto">
              {inspectedCandidates && inspectedSlotIdx !== null ? (
                <div className="w-full max-w-[540px] border border-[#19222C]/20 bg-[#FAF8F2]/95 px-3.5 py-2.5">
                  <div className="flex items-center justify-between font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[#4A5563] mb-2">
                    <span>
                      TOKEN[{inspectedSlotIdx}] · NEXT-TOKEN LOGPROBS
                    </span>
                    <span className="text-[#2848D7] font-semibold">
                      {isZh ? '点击字母局部重采样' : 'CLICK LETTER TO RESAMPLE'}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-2 items-end">
                    {inspectedCandidates.map((cand, cIdx) => {
                      const barHeightPx = Math.max(8, Math.round(cand.prob * 32));
                      return (
                        <div key={`${cand.token}-${cIdx}`} className="flex flex-col gap-1">
                          <div className="h-[34px] flex items-end">
                            <div
                              className="w-full transition-all duration-150"
                              style={{
                                height: `${barHeightPx}px`,
                                backgroundColor: cand.isWinner
                                  ? FOOTER_PALETTE.cobalt
                                  : cIdx === 1
                                    ? FOOTER_PALETTE.vermilion
                                    : 'rgba(25, 34, 44, 0.18)',
                              }}
                            />
                          </div>
                          <div className="flex items-baseline justify-between font-mono text-[0.68rem]">
                            <span
                              className={
                                cand.isWinner
                                  ? 'font-bold text-[#2848D7]'
                                  : 'text-[#4A5563]'
                              }
                            >
                              {cand.token}
                            </span>
                            <span className="text-[0.6rem] text-[#4A5563]">
                              {cand.logprob.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="font-mono text-[0.7rem] tracking-[0.08em] text-[#4A5563]/85 uppercase">
                  {isZh
                    ? '悬停 ZXJC 查看模拟概率与 log(p) · 拖拽足球自由弹跳'
                    : 'HOVER ZXJC FOR SIMULATED LOG(P) · DRAG FOOTBALL TO KICK'}
                </div>
              )}
            </div>

            {/* Oversized Editorial ZXJC. Wordmark with Per-Slot Stepped Jumps */}
            <div
              className={`relative flex items-end select-none pointer-events-auto ${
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

                // Discrete stair offset during sampling jumps
                const jumpOffsetY = isSamplingNow
                  ? -(FOOTER_MOTION_CONFIG.tokens.jumpStepsPerSlot - 1 - activeTokenJumpFrame) * 7
                  : isLocalResampling
                    ? -(3 - localResampleSlot.frame) * 6
                    : 0;

                const isHovered = hoveredTokenIdx === idx;
                const topCand = activeFrame?.[0];

                return (
                  <button
                    key={slot.target}
                    type="button"
                    onMouseEnter={() => setHoveredTokenIdx(idx)}
                    onMouseLeave={() => setHoveredTokenIdx(null)}
                    onFocus={() => setHoveredTokenIdx(idx)}
                    onBlur={() => setHoveredTokenIdx(null)}
                    onClick={() => handleTokenClick(idx)}
                    aria-label={`${slot.target} — p=${topCand ? topCand.prob.toFixed(2) : '0.80'}, ln(p)=${topCand ? topCand.logprob.toFixed(2) : '-0.22'}`}
                    className={`group relative cursor-pointer inline-flex flex-col items-center px-0.5 sm:px-1 focus-visible:outline-2 focus-visible:outline-[#2848D7] ${
                      phase === 'Persistent' && !reducedMotion && !userPaused
                        ? 'footer-breath-latin'
                        : ''
                    }`}
                    style={{
                      animationDelay: `${idx * 0.9}s`,
                      opacity: isLocked || isSamplingNow || isLocalResampling ? 1 : 0.16,
                      transform: `translateY(${jumpOffsetY}px)`,
                      transition: 'transform 110ms steps(2, end), opacity 140ms ease',
                    }}
                  >
                    {/* Tiny inline stepped probability bar above each letter */}
                    <span
                      aria-hidden="true"
                      className="mb-1.5 font-mono text-[0.62rem] tracking-[0.04em] transition-colors"
                      style={{
                        color:
                          isHovered || isSamplingNow || isLocalResampling
                            ? FOOTER_PALETTE.cobalt
                            : FOOTER_PALETTE.inkMuted,
                      }}
                    >
                      {topCand ? `p=${topCand.prob.toFixed(2)}` : ''}
                    </span>
                    <span
                      className="font-sans font-black leading-[0.86] tracking-[-0.055em] text-[4.5rem] sm:text-[6.25rem] md:text-[7.5rem] xl:text-[8.6rem] transition-colors duration-150"
                      style={{
                        color:
                          isSamplingNow || isLocalResampling
                            ? FOOTER_PALETTE.cobalt
                            : isHovered
                              ? FOOTER_PALETTE.cobalt
                              : FOOTER_PALETTE.ink,
                      }}
                    >
                      {displayChar}
                    </span>
                  </button>
                );
              })}

              {/* Reserved Final Period "." — Materialized by Football Physical Impact! */}
              <span
                ref={periodAnchorRef}
                aria-hidden="true"
                className="inline-block font-sans font-black leading-[0.86] text-[4.5rem] sm:text-[6.25rem] md:text-[7.5rem] xl:text-[8.6rem] ml-0.5 transition-all duration-150"
                style={{
                  color: FOOTER_PALETTE.vermilion,
                  opacity: periodLanded ? 1 : 0.08,
                  transform: periodLanded ? 'scale(1)' : 'scale(0.35)',
                }}
              >
                .
              </span>
            </div>
          </div>

          {/* RIGHT (5 cols): 松鹤猫院 + Agentic RL Rollout Branching SVG + Tibetan Colophon */}
          <div className="lg:col-span-5 relative z-30 flex flex-col justify-end gap-4 pointer-events-none">
            {/* Stepped Agentic RL Rollout Trajectory Graph directly linked to 松 鹤 猫 院 */}
            <div className="w-full pointer-events-auto">
              <div className="flex items-center justify-between font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[#4A5563] mb-1.5">
                <span>AGENTIC RL ROLLOUT</span>
                <span>{isZh ? '悬停汉字探查分支' : 'HOVER GLYPH FOR BRANCHES'}</span>
              </div>

              <svg
                viewBox="0 0 420 112"
                className="w-full h-[92px] sm:h-[106px] block overflow-visible select-none"
                role="img"
                aria-label={isZh ? '松鹤猫院阶梯探索分支轨迹' : 'Agentic rollout branching paths for 松鹤猫院'}
              >
                {/* Stepped connection edges between stages */}
                {sim.rolloutStages.map((stage, sIdx) => {
                  const x = 48 + sIdx * 108;
                  const prevX = sIdx === 0 ? 12 : 48 + (sIdx - 1) * 108;
                  const prevWinner =
                    sIdx === 0
                      ? { lane: 0 }
                      : sim.rolloutStages[sIdx - 1].nodes.find((n) => n.status === 'chosen') ?? {
                          lane: 0,
                        };
                  const prevY = 56 + prevWinner.lane * 30;
                  const stageVisible = sIdx < revealedRollout || sIdx === activeRolloutStage;
                  const isSpotlit = hoveredRolloutIdx === null || hoveredRolloutIdx === sIdx;

                  return (
                    <g
                      key={stage.stageIndex}
                      style={{
                        opacity: stageVisible ? (isSpotlit ? 1 : 0.25) : 0.08,
                        transition: 'opacity 180ms ease',
                      }}
                    >
                      {stage.nodes.map((node) => {
                        const ny = 56 + node.lane * 30;
                        const midX = prevX + (x - prevX) * 0.52;
                        const isChosen = node.status === 'chosen';
                        const isBacktrack = node.status === 'backtrack';
                        // Orthogonal stepped trajectory path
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
                                    : 'rgba(25, 34, 44, 0.28)'
                              }
                              strokeWidth={isChosen ? 2.2 : 1.2}
                              strokeDasharray={isChosen ? undefined : '3 3'}
                            />
                            {/* Node marker */}
                            <circle
                              cx={x}
                              cy={ny}
                              r={isChosen ? 5 : 3.2}
                              fill={
                                isChosen
                                  ? FOOTER_PALETTE.acidLime
                                  : isBacktrack
                                    ? FOOTER_PALETTE.vermilion
                                    : FOOTER_PALETTE.paper
                              }
                              stroke={isChosen ? FOOTER_PALETTE.ink : 'rgba(25,34,44,0.45)'}
                              strokeWidth={isChosen ? 1.8 : 1.1}
                            />
                            {/* Candidate decoy glyph label on pruned/backtrack branches */}
                            {!isChosen && (
                              <text
                                x={x + 8}
                                y={ny + 3.5}
                                fontSize="10.5"
                                fill={isBacktrack ? FOOTER_PALETTE.vermilion : '#4A5563'}
                                fontFamily="var(--font-sans)"
                                opacity={hoveredRolloutIdx === sIdx ? 0.95 : 0.55}
                              >
                                {node.char}
                              </text>
                            )}
                          </g>
                        );
                      })}
                      {/* Vertical drop connector linking winning rollout node straight to Chinese glyph below */}
                      {(() => {
                        const winner = stage.nodes.find((n) => n.status === 'chosen');
                        const wy = 56 + (winner?.lane ?? 0) * 30;
                        return (
                          <line
                            x1={x}
                            y1={wy + 5}
                            x2={x}
                            y2={108}
                            stroke={FOOTER_PALETTE.cobalt}
                            strokeWidth="1.2"
                            strokeDasharray="2 3"
                            opacity={sIdx < revealedRollout ? 0.7 : 0.25}
                          />
                        );
                      })()}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Chinese Editorial Lockup: 松 鹤 猫 院 */}
            <div className="grid grid-cols-4 gap-2 pt-1 pointer-events-auto">
              {sim.rolloutStages.map((stage, idx) => {
                const locked = idx < revealedRollout;
                const exploring = idx === activeRolloutStage && !locked;
                const isHovered = hoveredRolloutIdx === idx;
                const winnerNode = stage.nodes.find((n) => n.status === 'chosen');

                return (
                  <button
                    key={stage.targetChar}
                    type="button"
                    onMouseEnter={() => setHoveredRolloutIdx(idx)}
                    onMouseLeave={() => setHoveredRolloutIdx(null)}
                    onFocus={() => setHoveredRolloutIdx(idx)}
                    onBlur={() => setHoveredRolloutIdx(null)}
                    className={`cursor-pointer flex flex-col items-center py-1.5 border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#2848D7] ${
                      isHovered
                        ? 'border-[#2848D7] bg-[#FAF8F2]'
                        : exploring
                          ? 'border-[#F45B34] bg-[#FAF8F2]/80'
                          : 'border-transparent hover:border-[#19222C]/20'
                    } ${
                      phase === 'Persistent' && !reducedMotion && !userPaused
                        ? 'footer-breath-cjk'
                        : ''
                    }`}
                    style={{
                      animationDelay: `${idx * 1.15}s`,
                      opacity: locked || exploring ? 1 : 0.18,
                    }}
                  >
                    <span
                      className="font-serif font-bold text-3xl sm:text-4xl md:text-[2.65rem] leading-none"
                      style={{
                        color: isHovered
                          ? FOOTER_PALETTE.cobalt
                          : exploring
                            ? FOOTER_PALETTE.vermilion
                            : FOOTER_PALETTE.ink,
                      }}
                    >
                      {stage.targetChar}
                    </span>
                    <span className="mt-1.5 font-mono text-[0.6rem] text-[#4A5563]">
                      {winnerNode ? `R=${winnerNode.score.toFixed(2)}` : ''}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Tibetan Cultural Colophon */}
            <div className="flex items-center justify-between pt-2 border-t border-[#19222C]/12 text-xs">
              <span className="text-[0.95rem] tracking-[0.04em] text-[#19222C]/85" lang="bo">
                {tibetanGreeting}
              </span>
              <span className="font-mono text-[0.66rem] uppercase tracking-[0.14em] text-[#4A5563]">
                {isZh ? '推理有结果 · 探索无终点' : 'CONVERGENCE × ENDLESS JOURNEY'}
              </span>
            </div>
          </div>
        </div>

        {/* ====================================================================
            LAYER 3: ENDLESS CYCLING CORRIDOR (Independent lifecycle)
            ==================================================================== */}
        <EndlessCyclingTrack
          locale={locale}
          motto={motto}
          active={inView && !userPaused}
          reducedMotion={reducedMotion}
        />

        {/* ====================================================================
            LAYER 4: CLEAN UTILITY BAR (Verified links only — zero bloat)
            ==================================================================== */}
        <div className="pt-3 border-t border-[#19222C]/18 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-mono text-xs">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#19222C] hover:text-[#2848D7] transition-colors"
            >
              GitHub ↗
            </a>
            <a
              href={scholarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#19222C] hover:text-[#2848D7] transition-colors"
            >
              Google Scholar ↗
            </a>
            <a
              href={`mailto:${academicEmail}`}
              className="text-[#19222C] hover:text-[#2848D7] transition-colors"
            >
              {academicEmail}
            </a>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-6 text-[#4A5563]">
            <span>© {year} 松鹤猫院 · ZXJC</span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
              className="cursor-pointer text-[#19222C] hover:text-[#2848D7] transition-colors uppercase tracking-[0.1em]"
            >
              {isZh ? '返回顶部 ↑' : 'Top ↑'}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes footerImpactShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-5px); }
          45% { transform: translateX(4px); }
          70% { transform: translateX(-2px); }
        }
        .footer-impact-shake {
          animation: footerImpactShake 320ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        @keyframes footerBreathLatin {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.84; }
        }
        .footer-breath-latin {
          animation: footerBreathLatin 7.2s ease-in-out infinite;
        }
        @keyframes footerBreathCjk {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.86; }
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
