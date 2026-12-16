import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FOOTER_PALETTE } from '../../data/brandConfig';
import { GALLERY_IVORY } from '../../data/theme';
import {
  buildFooterStreamPlan,
  sampleLiveDistribution,
  type FooterStreamPlan,
  type LiveDistributionSnapshot,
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
import TokenGlassBottle from './TokenGlassBottle';
import {
  consumeOneChar,
  ensureMinChars,
  getReservoirChars,
  RESERVOIR_ADD_EVENT,
  type ReservoirChar,
} from '../../scripts/tokenReservoir';

interface FlyingTokenChar {
  glyph: string;
  color: string;
  size: number;
  bottomX: number;
  bottomY: number;
  mouthX: number;
  mouthY: number;
  endX: number;
  endY: number;
  ctrlX: number;
  ctrlY: number;
  age: number;
  duration: number;
  spin: number;
}

const MAX_BAR_HEIGHT = 110;
const SLOT_COLORS = [
  GALLERY_IVORY.ultramarine, // Slot 0: #2549BD
  GALLERY_IVORY.vermilion,   // Slot 1: #DF5035
  GALLERY_IVORY.glacierBlue, // Slot 2: #9ABFDB
  GALLERY_IVORY.amberGold,   // Slot 3: #C99D46
] as const;

/** Largest-remainder integer rounding so 4 displayed percentages ALWAYS sum to exactly 100%. */
function normalizePercentages(probs: readonly number[]): [number, number, number, number] {
  const scaled = probs.map((p) => Math.max(0, p) * 100);
  const floors = scaled.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = scaled
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < order.length && remainder > 0; k++, remainder--) {
    floors[order[k].i] += 1;
  }
  return [floors[0], floors[1], floors[2], floors[3]];
}

export interface GenerativeFooterProps {
  locale: 'zh' | 'en';
  githubUrl: string;
  scholarUrl: string;
  academicEmail: string;
  personalEmail: string;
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
  personalEmail,
  tibetanGreeting,
  year,
}: GenerativeFooterProps) {
  const isZh = locale === 'zh';

  const [plan, setPlan] = useState<FooterStreamPlan>(() =>
    buildFooterStreamPlan(INITIAL_SEED, locale, academicEmail, personalEmail, tibetanGreeting, year)
  );
  // Minimal React state: only coarse lifecycle flags (all 60fps text/bar/SVG/canvas animations run in RAF!)
  const [settled, setSettled] = useState<boolean>(true);
  const [periodLanded, setPeriodLanded] = useState<boolean>(true);
  const [impactRecoil, setImpactRecoil] = useState<boolean>(false);
  const [inView, setInView] = useState<boolean>(false);
  const [paused, setPaused] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [bottleChars, setBottleChars] = useState<ReservoirChar[]>([]);
  const [droppingIds, setDroppingIds] = useState<Set<number>>(() => new Set());

  const footerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const brandPeriodRef = useRef<HTMLSpanElement | null>(null);
  const tokenElRefs = useRef<Map<string, HTMLElement>>(new Map());
  const hoveredTokenIdRef = useRef<string | null>(null);

  // Direct DOM refs for continuous damped probability bars + live Bezier focus curve (ZERO React re-renders!)
  const sparkWrapRef = useRef<HTMLDivElement | null>(null);
  const focusArcRef = useRef<SVGPathElement | null>(null);
  const barColRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const barFillRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const barLabelRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);
  const barProbRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);
  const barProbsRef = useRef<number[]>([0.25, 0.25, 0.25, 0.25]);
  const barOpacitiesRef = useRef<number[]>([1, 1, 1, 1]);
  const activeBarTokenIdRef = useRef<string | null>(null);
  const arcCoordsRef = useRef<{ x1: number; y1: number; init: boolean }>({ x1: 0, y1: 0, init: false });

  // Minimalist cyclist & continuous road refs
  const roadLineRef = useRef<SVGPathElement | null>(null);
  const progressLineRef = useRef<SVGPathElement | null>(null);
  const roadTicksRef = useRef<SVGGElement | null>(null);
  const bikeGroupRef = useRef<SVGGElement | null>(null);
  const bikeWheelARef = useRef<SVGGElement | null>(null);
  const bikeWheelBRef = useRef<SVGGElement | null>(null);
  const bikeSpeedLinesRef = useRef<SVGGElement | null>(null);

  const hasAutoPlayedRef = useRef(false);
  const timelineSecRef = useRef<number>(99);
  const impactFiredRef = useRef<boolean>(true);
  const settledFiredRef = useRef<boolean>(true);
  const planRef = useRef<FooterStreamPlan>(plan);
  planRef.current = plan;

  const ballRef = useRef<BallState>(createInitialBall(19));
  const particlesRef = useRef<ImpactParticle[]>([]);
  const ringsRef = useRef<ShockwaveRing[]>([]);
  const dragRef = useRef({ active: false, pointerId: -1, startX: 0, startY: 0, currX: 0, currY: 0 });
  const stageSizeRef = useRef({ width: 1120, height: 320 });
  const periodPosRef = useRef<{ x: number; y: number } | null>(null);

  // Independent cyclist state: advances with streaming progress, then rides endlessly forever!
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

  const tokenCoordsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const sparkAnchorRef = useRef<{ x: number; y: number } | null>(null);
  const bottleMouthRef = useRef<HTMLDivElement | null>(null);
  const bottleMouthPosRef = useRef<{ x: number; y: number } | null>(null);
  const bottleBottomPosRef = useRef<{ x: number; y: number } | null>(null);
  const extractedTokenIdsRef = useRef<Set<string>>(new Set());
  const consumedTokenIdsRef = useRef<Set<string>>(new Set());
  const flyingCharsRef = useRef<FlyingTokenChar[]>([]);
  const dropTimersRef = useRef<number[]>([]);
  const lastHoveredIdRef = useRef<string | null>(null);
  const tokensFinalizedRef = useRef<boolean>(false);
  const recoilTimerRef = useRef<number>(0);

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

    if (brandPeriodRef.current) {
      const pRect = brandPeriodRef.current.getBoundingClientRect();
      periodPosRef.current = {
        x: pRect.left - rect.left + pRect.width * 0.5,
        y: pRect.top - rect.top + pRect.height * 0.62,
      };
    }

    // Cache token centers & sparkbar anchor once on resize (zero per-frame getBoundingClientRect!)
    const coords = tokenCoordsRef.current;
    coords.clear();
    tokenElRefs.current.forEach((el, id) => {
      const tRect = el.getBoundingClientRect();
      coords.set(id, {
        x: tRect.left - rect.left + tRect.width * 0.5,
        y: tRect.top - rect.top + tRect.height * 0.16,
      });
    });
    if (sparkWrapRef.current) {
      const bRect = sparkWrapRef.current.getBoundingClientRect();
      sparkAnchorRef.current = {
        x: bRect.left - rect.left + 4,
        y: bRect.top - rect.top + bRect.height * 0.55,
      };
    }
    if (bottleMouthRef.current) {
      const mRect = bottleMouthRef.current.getBoundingClientRect();
      const mx = mRect.left - rect.left + mRect.width * 0.5;
      const my = mRect.top - rect.top + mRect.height * 0.5;
      bottleMouthPosRef.current = { x: mx, y: my };
      bottleBottomPosRef.current = { x: mx, y: my + 86 };
    }
  }, []);

  // Hydrate bottle from shared sessionStorage reservoir & receive live clicks while Footer is visible
  useEffect(() => {
    setBottleChars([...getReservoirChars()]);

    const onReservoirAdd = (e: Event) => {
      const added = (e as CustomEvent<ReservoirChar[]>).detail;
      if (!Array.isArray(added) || added.length === 0) return;
      setBottleChars([...getReservoirChars()]);
      const ids = added.map((c) => c.id);
      setDroppingIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.add(id);
        return next;
      });
      const tid = window.setTimeout(() => {
        setDroppingIds((prev) => {
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        });
      }, 520);
      dropTimersRef.current.push(tid);
    };

    window.addEventListener(RESERVOIR_ADD_EVENT, onReservoirAdd);
    return () => {
      window.removeEventListener(RESERVOIR_ADD_EVENT, onReservoirAdd);
      for (const tid of dropTimersRef.current) window.clearTimeout(tid);
      dropTimersRef.current = [];
    };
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
      settledFiredRef.current = false;
      tokensFinalizedRef.current = false;
      extractedTokenIdsRef.current.clear();
      consumedTokenIdsRef.current.clear();
      activeBarTokenIdRef.current = null;
      flyingCharsRef.current = [];
      // Only top up exact minimum deficit if reservoir has fewer chars than tokens in this run
      const readyPool = ensureMinChars(nextPlan.tokens.length);
      setBottleChars([...readyPool]);
      if (recoilTimerRef.current) {
        window.clearTimeout(recoilTimerRef.current);
        recoilTimerRef.current = 0;
      }
      particlesRef.current = [];
      ringsRef.current = [];
      ballRef.current = createInitialBall(19);
      cycleRef.current.bikeScreenX = 48;
      arcCoordsRef.current.init = false;

      setSettled(false);
      setPeriodLanded(false);
      setImpactRecoil(false);
      measureStage();
    },
    [measureStage]
  );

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
            // Reduced motion: directly complete consumption without flying animation
            const needed = planRef.current.tokens.length;
            ensureMinChars(needed);
            for (let i = 0; i < needed; i++) consumeOneChar();
            setBottleChars([...getReservoirChars()]);
            measureStage();
            const b = createInitialBall(19);
            b.visible = true;
            b.x = Math.min(stageSizeRef.current.width - 42, (periodPosRef.current?.x ?? 320) + 120);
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
    const nextPlan = buildFooterStreamPlan(
      nextSeed,
      locale,
      academicEmail,
      personalEmail,
      tibetanGreeting,
      year
    );
    setPlan(nextPlan);
    setPaused(false);
    if (reducedMotion) return;
    startStream(nextPlan);
  }, [locale, academicEmail, personalEmail, tibetanGreeting, year, reducedMotion, startStream]);

  const triggerCycleSprint = () => {
    cycleRef.current.sprintExtra = Math.min(240, cycleRef.current.sprintExtra + 145);
  };

  // Unified 60fps RAF engine:
  // 1. Live Token Competition + Synchronized Spring Probability Bars + Gliding SVG Focus Arc (ZERO React churn!)
  // 2. Football launches at 2.15s -> impacts ZXJC.'s period "." at 2.75s -> triggers "I've got a long way to go." stream!
  // 3. Minimalist Cyclist advances with stream progress and cruises endlessly afterward with scrolling road ticks!
  useEffect(() => {
    if (!inView || paused) return;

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

      const curPlan = planRef.current;
      const nextT = timelineSecRef.current + dt;
      timelineSecRef.current = nextT;

      // Mark settled once post-impact motto + utility links complete
      if (!settledFiredRef.current && nextT >= curPlan.settledSec) {
        settledFiredRef.current = true;
        setSettled(true);
      }

      // --- 1. Direct-DOM Token Streaming, Bottle Extraction & Continuous Logprobs Bars ---
      let focusToken: StreamToken | null = null;
      let focusDist: LiveDistributionSnapshot | null = null;
      const hoveredId = hoveredTokenIdRef.current;
      const hoverChanged = hoveredId !== lastHoveredIdRef.current;
      lastHoveredIdRef.current = hoveredId;

      // Once settled and no token is hovered, skip iterating all 25+ locked tokens every frame!
      const needTokenPass = !reducedMotion && (!tokensFinalizedRef.current || Boolean(hoveredId) || hoverChanged);

      if (needTokenPass) {
        let allCommitted = true;
        let consumedThisFrame = false;
        for (const tk of curPlan.tokens) {
          const el = tokenElRefs.current.get(tk.id);
          if (!el) continue;

          const isHovered = hoveredId === tk.id;
          let state: 'uncommitted' | 'active' | 'committed';
          let displayText = tk.text;

          // Causal Step 1: When a new token round begins, lift a char from bottle bottom -> mouth -> probability bars
          if (nextT >= tk.startSec && !extractedTokenIdsRef.current.has(tk.id)) {
            extractedTokenIdsRef.current.add(tk.id);
            const pool = getReservoirChars();
            const peeked = pool.length > 0 ? pool[pool.length - 1] : null;
            const mouth = bottleMouthPosRef.current;
            const bottom = bottleBottomPosRef.current;
            const spark = sparkAnchorRef.current;
            if (peeked && mouth && bottom && spark) {
              const targetX = spark.x + 68 + (Math.random() - 0.5) * 48;
              const targetY = spark.y + (Math.random() - 0.5) * 24;
              flyingCharsRef.current.push({
                glyph: peeked.glyph,
                color: peeked.color,
                size: Math.min(17, Math.max(12, peeked.size * 0.85)),
                bottomX: bottom.x + (Math.random() - 0.5) * 14,
                bottomY: bottom.y - Math.random() * 14,
                mouthX: mouth.x + (Math.random() - 0.5) * 4,
                mouthY: mouth.y,
                endX: targetX,
                endY: targetY,
                ctrlX: (mouth.x + targetX) * 0.5,
                ctrlY: Math.min(mouth.y, targetY) - 28 - Math.random() * 12,
                age: 0,
                duration: 0.34,
                spin: (Math.random() - 0.5) * 2.6,
              });
            }
          }

          if (nextT >= tk.lockSec) {
            state = 'committed';
            displayText = tk.text;
            // Causal Step 2: Formally consume exactly 1 character from reservoir when this token locks
            if (!consumedTokenIdsRef.current.has(tk.id)) {
              consumedTokenIdsRef.current.add(tk.id);
              const popped = consumeOneChar();
              if (popped) consumedThisFrame = true;
            }
            if (isHovered) {
              focusToken = tk;
              focusDist = sampleLiveDistribution(tk, nextT, true);
            }
          } else if (nextT >= tk.startSec) {
            allCommitted = false;
            state = 'active';
            const dist = sampleLiveDistribution(tk, nextT, false);
            displayText = dist.isLocked ? tk.text : (dist.bars[dist.leaderSlot]?.label ?? tk.text);
            focusToken = tk;
            focusDist = dist;
          } else {
            allCommitted = false;
            state = 'uncommitted';
            const q = Math.floor(nextT * 7.5);
            const idx = Math.abs(q + tk.id.charCodeAt(0) + tk.id.charCodeAt(tk.id.length - 1)) % tk.slots.length;
            displayText = tk.slots[idx];
          }

          if (el.textContent !== displayText) {
            el.textContent = displayText;
          }

          const highlight = state === 'active' || (isHovered && state === 'committed');
          if (el.dataset.tkState !== (highlight ? 'active' : state)) {
            el.dataset.tkState = highlight ? 'active' : state;
            if (highlight) {
              el.style.opacity = '1';
              if (tk.zone === 'brand-en') {
                el.style.backgroundColor = FOOTER_PALETTE.cobalt;
                el.style.color = FOOTER_PALETTE.paper;
              } else if (tk.zone === 'motto') {
                el.style.backgroundColor = FOOTER_PALETTE.vermilion;
                el.style.color = FOOTER_PALETTE.paperSoft;
              } else {
                el.style.backgroundColor = FOOTER_PALETTE.acidLime;
                el.style.color = FOOTER_PALETTE.ink;
              }
            } else if (state === 'uncommitted') {
              el.style.backgroundColor = 'transparent';
              el.style.color = '';
              el.style.opacity = tk.zone === 'utility' ? '0.32' : '0.24';
            } else {
              el.style.backgroundColor = 'transparent';
              el.style.color = '';
              el.style.opacity = '1';
            }
          }
        }
        if (consumedThisFrame) {
          setBottleChars([...getReservoirChars()]);
        }
        if (allCommitted) tokensFinalizedRef.current = true;
      }

      // Continuous critically-damped probability bars (no spring overshoot, no reset-to-zero, height & % strictly locked!)
      const sparkWrap = sparkWrapRef.current;
      const targetSparkOp = focusToken && focusDist ? '1' : '0';
      if (sparkWrap && sparkWrap.style.opacity !== targetSparkOp) {
        sparkWrap.style.opacity = targetSparkOp;
      }
      if (focusToken && focusDist) {
        const roundChanged = activeBarTokenIdRef.current !== focusToken.id;
        if (roundChanged) {
          activeBarTokenIdRef.current = focusToken.id;
          // Candidate labels update ONLY on round transition (never on per-frame probability ticks)
          for (let i = 0; i < 4; i++) {
            const lblEl = barLabelRefs.current[i];
            if (lblEl) {
              const shortLbl = focusDist.bars[i].label.slice(0, 5);
              if (lblEl.textContent !== shortLbl) lblEl.textContent = shortLbl;
            }
          }
        }

        // Slightly staggered critically-damped tracking per slot (64–88ms) so the 4 bars ripple organically like liquid ink
        const slotTaus = [0.064, 0.078, 0.088, 0.072];
        const curProbs = barProbsRef.current;
        let pSum = 0;
        for (let i = 0; i < 4; i++) {
          const targetP = focusDist.bars[i].prob;
          const trackAlpha = 1 - Math.exp(-dt / slotTaus[i]);
          curProbs[i] += (targetP - curProbs[i]) * trackAlpha;
          pSum += curProbs[i];
        }
        if (pSum > 0.0001) {
          for (let i = 0; i < 4; i++) curProbs[i] /= pSum;
        }

        // Single source of truth: displayed integer % sums to 100% and strictly matches live bar heights
        const pcts = normalizePercentages(curProbs);
        const dimAlpha = 1 - Math.exp(-dt / 0.036); // fluid ~75–100ms lock emphasis & recovery

        for (let i = 0; i < 4; i++) {
          const curP = curProbs[i];
          const curH = Math.max(3, curP * MAX_BAR_HEIGHT);
          const isWinner = focusDist.isLocked && i === focusDist.targetSlot;
          const targetOp = focusDist.isLocked && !isWinner ? 0.35 : 1.0;
          barOpacitiesRef.current[i] += (targetOp - barOpacitiesRef.current[i]) * dimAlpha;

          const colEl = barColRefs.current[i];
          const fillEl = barFillRefs.current[i];
          const lblEl = barLabelRefs.current[i];
          const probEl = barProbRefs.current[i];

          if (colEl) {
            colEl.style.opacity = barOpacitiesRef.current[i].toFixed(3);
          }
          if (fillEl) {
            fillEl.style.transform = `scaleY(${(curH / MAX_BAR_HEIGHT).toFixed(4)})`;
          }
          if (lblEl) {
            const isLead = i === focusDist.leaderSlot;
            const fw = isWinner || isLead ? '600' : '400';
            if (lblEl.style.fontWeight !== fw) lblEl.style.fontWeight = fw;
            const lc = isWinner ? SLOT_COLORS[i] : isLead ? GALLERY_IVORY.ink : GALLERY_IVORY.muted;
            if (lblEl.style.color !== lc) lblEl.style.color = lc;
          }
          if (probEl) {
            const pText = `${pcts[i]}%`;
            if (probEl.textContent !== pText) probEl.textContent = pText;
            probEl.style.transform = `translateY(${(MAX_BAR_HEIGHT - curH).toFixed(1)}px)`;
          }
        }
      }

      // Smoothly glide the hairline SVG focus arc using cached stage coordinates (zero per-frame getBoundingClientRect!)
      const arcEl = focusArcRef.current;
      if (arcEl) {
        const anchor = sparkAnchorRef.current;
        const tkPos = focusToken ? tokenCoordsRef.current.get(focusToken.id) : null;
        if (focusToken && anchor && tkPos) {
          const tx1 = tkPos.x;
          const ty1 = tkPos.y;
          const x2 = anchor.x;
          const y2 = anchor.y;

          if (!arcCoordsRef.current.init) {
            arcCoordsRef.current = { x1: tx1, y1: ty1, init: true };
          } else {
            const glide = 1 - Math.exp(-dt * 15);
            arcCoordsRef.current.x1 += (tx1 - arcCoordsRef.current.x1) * glide;
            arcCoordsRef.current.y1 += (ty1 - arcCoordsRef.current.y1) * glide;
          }
          const x1 = arcCoordsRef.current.x1;
          const y1 = arcCoordsRef.current.y1;
          const cx = (x1 + x2) * 0.5;
          const cy = Math.min(y1, y2) - 24;
          arcEl.setAttribute(
            'd',
            `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`
          );
          if (arcEl.style.opacity !== '0.7') arcEl.style.opacity = '0.7';
        } else if (arcEl.style.opacity !== '0') {
          arcEl.style.opacity = '0';
        }
      }

      // --- 2. Minimalist Cyclist = Streaming Progress Bar -> Endless Cruising Road ---
      if (!reducedMotion) {
        const cy = cycleRef.current;
        if (cy.sprintExtra > 0.5) cy.sprintExtra *= Math.exp(-dt * 0.8);
        else cy.sprintExtra = 0;

        const streamProgress = Math.min(1, nextT / curPlan.settledSec);
        const targetBikeX =
          streamProgress < 1
            ? 56 + streamProgress * (ROAD_W - 180)
            : ROAD_W - 124;

        cy.bikeScreenX += (targetBikeX - cy.bikeScreenX) * (1 - Math.exp(-dt * 5.2));
        const cruiseSpeed = (cy.hovering ? 140 : 88) + cy.sprintExtra;
        const roadSpeed = streamProgress < 1 ? cruiseSpeed * 0.58 : cruiseSpeed;
        cy.roadScroll += roadSpeed * dt;
        cy.wheelAngle = (cy.wheelAngle + ((roadSpeed + (streamProgress < 1 ? 65 : 0)) * dt) / 7.5) % (Math.PI * 2);

        if (roadLineRef.current) {
          roadLineRef.current.setAttribute('d', buildRoadPath(cy.roadScroll));
        }
        if (progressLineRef.current) {
          let pd = '';
          const maxX = Math.max(12, Math.min(ROAD_W, cy.bikeScreenX));
          for (let x = 0; x <= maxX; x += 20) {
            const y = roadY(cy.roadScroll + x);
            pd += x === 0 ? `M 0 ${y.toFixed(1)}` : ` L ${x} ${y.toFixed(1)}`;
          }
          progressLineRef.current.setAttribute('d', pd);
        }

        // Strictly clip scrolling road ticks inside [8, ROAD_W - 8] so no orphan tick leaks past road ends
        if (roadTicksRef.current) {
          const spacing = 160;
          const firstIdx = Math.floor(cy.roadScroll / spacing);
          const children = roadTicksRef.current.children;
          for (let i = 0; i < children.length; i++) {
            const worldX = (firstIdx + i) * spacing;
            const sx = worldX - cy.roadScroll;
            const lineEl = children[i] as SVGLineElement;
            if (sx < 8 || sx > ROAD_W - 8) {
              lineEl.setAttribute('opacity', '0');
              continue;
            }
            const sy = roadY(worldX);
            lineEl.setAttribute('opacity', '1');
            lineEl.setAttribute('x1', sx.toFixed(1));
            lineEl.setAttribute('y1', (sy + 2).toFixed(1));
            lineEl.setAttribute('x2', sx.toFixed(1));
            lineEl.setAttribute('y2', (sy + 7).toFixed(1));
          }
        }

        const bx = cy.bikeScreenX;
        const yL = roadY(cy.roadScroll + bx - 11);
        const yR = roadY(cy.roadScroll + bx + 11);
        const by = (yL + yR) * 0.5;
        const degSlope = (Math.atan2(yR - yL, 22) * 180) / Math.PI;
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

      // --- 3. Football High-Speed Shot -> Impacts ZXJC.'s Period "." -> Triggers Motto Stream! ---
      const ball = ballRef.current;
      const bounds = stageSizeRef.current;
      const target = periodPosRef.current ?? { x: bounds.width * 0.28, y: bounds.height * 0.3 };

      if (!reducedMotion && nextT >= curPlan.footballLaunchSec && !impactFiredRef.current) {
        const u = Math.min(
          1,
          (nextT - curPlan.footballLaunchSec) / (curPlan.footballImpactSec - curPlan.footballLaunchSec)
        );
        const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const startX = bounds.width + 36;
        const startY = Math.max(12, target.y - 110);
        const ctrlX = (startX + target.x) * 0.52;
        const ctrlY = Math.min(startY, target.y) - 70;
        const inv = 1 - ease;
        const bx = inv * inv * startX + 2 * inv * ease * ctrlX + ease * ease * target.x;
        const by = inv * inv * startY + 2 * inv * ease * ctrlY + ease * ease * target.y;

        ball.visible = true;
        ball.mode = 'incoming';
        ball.x = bx;
        ball.y = by;
        ball.angle -= dt * 28;
        ball.scaleX = 1.14;
        ball.scaleY = 0.86;
        ball.trail.push({ x: bx, y: by, alpha: 0.6 });
        if (ball.trail.length > 10) ball.trail.shift();

        if (u >= 1) {
          impactFiredRef.current = true;
          setPeriodLanded(true);
          setImpactRecoil(true);
          if (recoilTimerRef.current) window.clearTimeout(recoilTimerRef.current);
          recoilTimerRef.current = window.setTimeout(() => setImpactRecoil(false), 360);

          spawnImpactBurst(target.x, target.y, particlesRef.current, ringsRef.current, 0.95);

          ball.x = target.x + 14;
          ball.y = target.y + 4;
          ball.vx = 430;
          ball.vy = -340;
          ball.omega = 19;
          ball.scaleX = 0.72;
          ball.scaleY = 1.3;
          ball.mode = 'free';
        }
      }

      if (ball.mode === 'free') {
        stepFreeBall(ball, dt, { ...bounds, ceilingY: 6 }, periodPosRef.current, () => {
          const p = periodPosRef.current;
          if (p) {
            spawnImpactBurst(p.x, p.y, particlesRef.current, ringsRef.current, 0.75);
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
      const flyers = flyingCharsRef.current;
      for (let i = flyers.length - 1; i >= 0; i--) {
        flyers[i].age += dt;
        if (flyers[i].age >= flyers[i].duration) {
          flyers.splice(i, 1);
        }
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

        // Draw 2-phase causal extraction: bottle bottom -> open bottle mouth -> short arc into probability bars
        for (const fl of flyers) {
          const u = Math.min(1, fl.age / fl.duration);
          let fx: number;
          let fy: number;
          let rot: number;
          let alpha: number;
          if (u < 0.34) {
            // Phase 1: Lift smoothly from inside bottle pile up to the open mouth
            const lift = u / 0.34;
            const easeLift = lift * lift * (3 - 2 * lift);
            fx = fl.bottomX + (fl.mouthX - fl.bottomX) * easeLift;
            fy = fl.bottomY + (fl.mouthY - fl.bottomY) * easeLift;
            rot = fl.spin * 0.25 * easeLift;
            alpha = 0.85 + 0.15 * easeLift;
          } else {
            // Phase 2: Arc out of bottle mouth into probability bar zone & fade in cleanly
            const arcU = (u - 0.34) / 0.66;
            const ease = 1 - Math.pow(1 - arcU, 2.0);
            const inv = 1 - ease;
            fx = inv * inv * fl.mouthX + 2 * inv * ease * fl.ctrlX + ease * ease * fl.endX;
            fy = inv * inv * fl.mouthY + 2 * inv * ease * fl.ctrlY + ease * ease * fl.endY;
            rot = fl.spin * (0.25 + 0.75 * ease);
            alpha = arcU < 0.68 ? 1 : Math.max(0, 1 - (arcU - 0.68) / 0.32);
          }
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(fx, fy);
          ctx.rotate(rot);
          ctx.fillStyle = fl.color;
          ctx.font = `700 ${fl.size.toFixed(0)}px "Plus Jakarta Sans", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(fl.glyph, 0, 0);
          ctx.restore();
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

  const brandEnTokens = useMemo(() => plan.tokens.filter((t) => t.zone === 'brand-en'), [plan.tokens]);
  const brandZhTokens = useMemo(() => plan.tokens.filter((t) => t.zone === 'brand-zh'), [plan.tokens]);
  const tibetanTokens = useMemo(() => plan.tokens.filter((t) => t.zone === 'tibetan'), [plan.tokens]);
  const mottoTokens = useMemo(() => plan.tokens.filter((t) => t.zone === 'motto'), [plan.tokens]);
  const utilityById = useMemo(() => {
    const m = new Map<string, StreamToken>();
    for (const t of plan.tokens) if (t.zone === 'utility') m.set(t.id, t);
    return m;
  }, [plan.tokens]);

  const bindTokenRef = (id: string) => (el: HTMLElement | null) => {
    if (el) tokenElRefs.current.set(id, el);
    else tokenElRefs.current.delete(id);
  };

  const renderUtilitySpan = (id: string) => {
    const tk = utilityById.get(id);
    if (!tk) return null;
    return (
      <span
        ref={bindTokenRef(tk.id)}
        onMouseEnter={() => {
          hoveredTokenIdRef.current = tk.id;
        }}
        onMouseLeave={() => {
          if (hoveredTokenIdRef.current === tk.id) hoveredTokenIdRef.current = null;
        }}
        className="inline-block px-0.5 transition-colors duration-100"
      >
        {tk.text}
      </span>
    );
  };

  return (
    <footer
      ref={footerRef}
      data-site-footer
      data-footer-settled={settled ? 'true' : 'false'}
      data-footer-paused={paused ? 'true' : 'false'}
      className="relative w-full border-t border-[#20211E]/18 overflow-hidden"
      style={{
        backgroundColor: 'transparent',
        color: FOOTER_PALETTE.ink,
      }}
    >
      {/* Top 2.5px Ultramarine-Coral-Champagne Editorial Accent Rule */}
      <div
        aria-hidden="true"
        className="h-[2.5px] w-full"
        style={{
          background: `linear-gradient(90deg, ${FOOTER_PALETTE.cobalt} 0%, ${FOOTER_PALETTE.cobalt} 62%, ${FOOTER_PALETTE.vermilion} 62%, ${FOOTER_PALETTE.vermilion} 84%, ${FOOTER_PALETTE.champagne} 84%, ${FOOTER_PALETTE.champagne} 100%)`,
        }}
      />

      <div ref={stageRef} className="studio-shell relative py-8 sm:py-10 md:py-11">
        {/* 60fps Gliding Hairline SVG Focus Arc */}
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
            style={{ opacity: 0, transition: 'opacity 180ms ease' }}
          />
        </svg>

        {/* Canvas 2D Overlay for Football Dot Impact & Free Physics */}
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
            ROW 1: UNIFIED BRAND LOCKUP (ZXJC. + 松鹤猫院 + Tibetan) + 60FPS SPRING LOGPROBS
            ==================================================================== */}
        <div className="relative z-30 flex flex-col md:flex-row md:items-end justify-between gap-5 pointer-events-none">
          <div className="flex flex-wrap items-end gap-x-5 sm:gap-x-7 gap-y-2 pointer-events-auto">
            {/* Oversized Editorial ZXJC. — Football stamps this period "."! */}
            <div
              className={`inline-flex items-baseline select-none leading-none ${
                impactRecoil ? 'footer-dot-recoil' : ''
              }`}
            >
              {brandEnTokens.map((tk) => (
                <span
                  key={tk.id}
                  ref={bindTokenRef(tk.id)}
                  onMouseEnter={() => {
                    hoveredTokenIdRef.current = tk.id;
                  }}
                  onMouseLeave={() => {
                    if (hoveredTokenIdRef.current === tk.id) hoveredTokenIdRef.current = null;
                  }}
                  className="inline-block font-sans font-black tracking-[-0.055em] leading-[0.84] text-[clamp(3.6rem,8.5vw,7.2rem)] px-[1px] transition-colors duration-75"
                >
                  {tk.text}
                </span>
              ))}
              {/* THE FOOTBALL-STAMPED PERIOD "." */}
              <span
                ref={brandPeriodRef}
                aria-hidden="true"
                className="inline-block font-sans font-black leading-[0.84] text-[clamp(3.6rem,8.5vw,7.2rem)] transition-all duration-150"
                style={{
                  color: FOOTER_PALETTE.vermilion,
                  opacity: periodLanded ? 1 : 0.1,
                  transform: periodLanded ? 'scale(1)' : 'scale(0.35)',
                }}
              >
                .
              </span>
            </div>

            {/* Unified Chinese Brand Lockup: 松鹤猫院 + Tibetan */}
            <div className="flex flex-col gap-1 pb-1">
              <div className="inline-flex items-baseline gap-0.5 select-none">
                {brandZhTokens.map((tk) => (
                  <span
                    key={tk.id}
                    ref={bindTokenRef(tk.id)}
                    onMouseEnter={() => {
                      hoveredTokenIdRef.current = tk.id;
                    }}
                    onMouseLeave={() => {
                      if (hoveredTokenIdRef.current === tk.id) hoveredTokenIdRef.current = null;
                    }}
                    className="inline-block font-serif font-bold text-3xl sm:text-4xl md:text-[2.65rem] leading-none px-0.5 transition-colors duration-75"
                  >
                    {tk.text}
                  </span>
                ))}
              </div>

              <div className="inline-flex items-center gap-0.5 text-sm tracking-[0.04em] text-[#6A6B65]" lang="bo">
                {tibetanTokens.map((tk) => (
                  <span
                    key={tk.id}
                    ref={bindTokenRef(tk.id)}
                    onMouseEnter={() => {
                      hoveredTokenIdRef.current = tk.id;
                    }}
                    onMouseLeave={() => {
                      if (hoveredTokenIdRef.current === tk.id) hoveredTokenIdRef.current = null;
                    }}
                    className="transition-colors duration-75"
                  >
                    {tk.text}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Continuous Flat-Ink Scientific Probability Bars (26px × 110px, 10px gap) + Laboratory Token Glass Bottle */}
          <div className="flex flex-col items-start md:items-end gap-2 pointer-events-auto shrink-0">
            <div className="flex items-end gap-5">
              <div
                ref={sparkWrapRef}
                data-token-bars
                className="flex items-end gap-[10px] transition-opacity duration-150"
                style={{ opacity: 0 }}
                aria-hidden="true"
              >
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    ref={(el) => {
                      barColRefs.current[idx] = el;
                    }}
                    className="flex flex-col items-center gap-1.5 w-[26px]"
                  >
                    <div className="h-[126px] w-full flex flex-col items-center justify-end gap-1">
                      <span
                        ref={(el) => {
                          barProbRefs.current[idx] = el;
                        }}
                        data-bar-prob={idx}
                        className="font-mono text-[11px] tabular-nums text-[#6A6B65] leading-none whitespace-nowrap"
                      />
                      <div
                        ref={(el) => {
                          barFillRefs.current[idx] = el;
                        }}
                        data-bar-fill={idx}
                        className="w-[26px] h-[110px] rounded-t-[2px] rounded-b-none origin-bottom"
                        style={{
                          transform: 'scaleY(0.25)',
                          backgroundColor: SLOT_COLORS[idx],
                        }}
                      />
                    </div>
                    <span
                      ref={(el) => {
                        barLabelRefs.current[idx] = el;
                      }}
                      data-bar-label={idx}
                      className="font-mono text-[11px] truncate max-w-[34px] text-[#6A6B65] leading-tight text-center"
                    />
                  </div>
                ))}
              </div>

              <TokenGlassBottle
                chars={bottleChars}
                droppingIds={droppingIds}
                reducedMotion={reducedMotion}
                mouthRef={bottleMouthRef}
              />
            </div>

            {/* Whisper-light controls */}
            <div className="inline-flex items-center gap-2 font-mono text-[0.68rem] text-[#41433F]">
              <button
                type="button"
                onClick={handleReplay}
                aria-label={isZh ? '重播流式生成' : 'Replay token stream'}
                className="cursor-pointer px-1.5 py-0.5 hover:text-[#2549BD] transition-colors"
              >
                ↻ Replay
              </button>
              <span className="opacity-30" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleResample}
                aria-label={isZh ? '重新采样生成' : 'Resample token stream'}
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
            ROW 2: POST-IMPACT STREAMED MOTTO — "I've got a long way to go."
            ==================================================================== */}
        <div className="relative z-30 mt-5 sm:mt-6 pointer-events-none">
          <p className="inline-flex flex-wrap items-baseline gap-x-[0.26em] font-serif italic font-semibold text-[clamp(1.75rem,3.9vw,3.35rem)] leading-[1.08] tracking-[-0.015em] pointer-events-auto">
            {mottoTokens.map((tk) => (
              <span
                key={tk.id}
                ref={bindTokenRef(tk.id)}
                onMouseEnter={() => {
                  hoveredTokenIdRef.current = tk.id;
                }}
                onMouseLeave={() => {
                  if (hoveredTokenIdRef.current === tk.id) hoveredTokenIdRef.current = null;
                }}
                className="inline-block px-0.5 transition-colors duration-75"
              >
                {tk.text}
              </span>
            ))}
          </p>
        </div>

        {/* ====================================================================
            ROW 3: STREAMED UTILITY LINKS (Information converges cleanly above the endless road)
            ==================================================================== */}
        <div className="relative z-30 mt-5 sm:mt-6 pt-3.5 border-t border-[#20211E]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs pointer-events-auto">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <a
              href={githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#20211E] hover:text-[#2549BD] transition-colors"
            >
              {renderUtilitySpan('u-github')}
            </a>
            <a
              href={scholarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#20211E] hover:text-[#2549BD] transition-colors"
            >
              {renderUtilitySpan('u-scholar')}
            </a>
            <a
              href={`mailto:${academicEmail}`}
              className="text-[#6A6B65] hover:text-[#2549BD] transition-colors"
            >
              {renderUtilitySpan('u-email')}
            </a>
            <a
              href={`mailto:${personalEmail}`}
              className="text-[#6A6B65] hover:text-[#2549BD] transition-colors"
            >
              {renderUtilitySpan('u-qq')}
            </a>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-5 text-[#6A6B65]">
            <span>{renderUtilitySpan('u-copy')}</span>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })}
              className="cursor-pointer text-[#20211E] hover:text-[#2549BD] transition-colors"
            >
              {renderUtilitySpan('u-top')}
            </button>
          </div>
        </div>

        {/* ====================================================================
            ROW 4 (VERY BOTTOM): MINIMALIST CYCLIST & ENDLESS ROAD
            "Generation has finished, yet exploration continues forever."
            ==================================================================== */}
        <div className="relative z-30 mt-3.5 sm:mt-4">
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
            className="block w-full overflow-visible cursor-pointer focus-visible:outline-2 focus-visible:outline-[#2549BD]"
          >
            <svg
              viewBox={`0 0 ${ROAD_W} ${ROAD_H}`}
              preserveAspectRatio="xMaxYMid slice"
              className="w-full h-[40px] sm:h-[46px] block select-none overflow-visible"
              role="img"
              aria-hidden="true"
            >
              <path
                ref={roadLineRef}
                d={buildRoadPath(0)}
                fill="none"
                stroke="rgba(32, 33, 30, 0.16)"
                strokeWidth="1.5"
              />
              <path
                ref={progressLineRef}
                d={buildRoadPath(0)}
                fill="none"
                stroke={FOOTER_PALETTE.cobalt}
                strokeWidth="2.4"
              />
              {/* Strictly clipped scrolling road mileage ticks */}
              <g ref={roadTicksRef} stroke="rgba(32, 33, 30, 0.28)" strokeWidth="1.2">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <line key={i} x1={i * 160} y1="33" x2={i * 160} y2="38" opacity={i === 0 ? 0 : 1} />
                ))}
              </g>
              {/* Minimalist Geometric Cyclist Silhouette */}
              <g ref={bikeGroupRef} transform="translate(980, 31)">
                <g ref={bikeSpeedLinesRef} style={{ opacity: 0 }}>
                  <line x1="-42" y1="-15" x2="-22" y2="-15" stroke={FOOTER_PALETTE.vermilion} strokeWidth="2" strokeLinecap="round" />
                  <line x1="-50" y1="-9" x2="-26" y2="-9" stroke={FOOTER_PALETTE.cobalt} strokeWidth="1.5" strokeLinecap="round" />
                </g>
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
        @keyframes bottleCharDrop {
          0% {
            transform: translateY(-64px) rotate(calc(var(--bc-rot, 0deg) * 1.6));
            opacity: 0.45;
          }
          66% {
            transform: translateY(2px) rotate(var(--bc-rot, 0deg));
            opacity: 1;
          }
          82% {
            transform: translateY(-4.5px) rotate(calc(var(--bc-rot, 0deg) * 0.9));
          }
          100% {
            transform: translateY(0) rotate(var(--bc-rot, 0deg));
            opacity: 1;
          }
        }
        .bottle-char-drop {
          animation: bottleCharDrop 460ms cubic-bezier(0.28, 0.85, 0.42, 1) both;
        }
        [data-footer-paused='true'] .bottle-char-drop {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .footer-dot-recoil,
          .bottle-char-drop {
            animation: none !important;
          }
        }
      `}</style>
    </footer>
  );
}
