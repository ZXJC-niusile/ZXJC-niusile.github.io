/**
 * Global Non-Interactive Click -> Coalescing Falling Characters -> Session Token Reservoir
 *
 * Pure native TypeScript + DOM transforms:
 * - Clicks on non-interactive page areas spawn 3–6 characters at the cursor
 * - Brief particle-to-glyph coalesce pop -> ballistic launch -> gravity fall -> exits viewport bottom -> stored in reservoir
 * - Caps concurrent in-flight DOM elements at 36
 * - On-demand RAF sleeps completely when no characters are falling (0 idle CPU)
 * - Respects prefers-reduced-motion (directly collects without falling animation)
 */

import {
  addCharsToReservoir,
  sampleFallingChars,
  type ReservoirChar,
} from './tokenReservoir';

interface FallingBody {
  char: ReservoirChar;
  el: HTMLSpanElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  omega: number;
  age: number;
}

const INTERACTIVE_SELECTOR = [
  'a',
  'button',
  'input',
  'textarea',
  'select',
  'label',
  'summary',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="scrollbar"]',
  '[role="dialog"]',
  '[contenteditable="true"]',
  '[data-fsb-rail]',
  '[data-fsb-thumb]',
  '#constellation-stage',
  '[data-site-footer] canvas',
].join(',');

const MAX_ACTIVE_FALLING = 36;
const GRAVITY = 1220; // px/s^2

let initialized = false;

export function initFallingChars(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const reducedMql = window.matchMedia('(prefers-reduced-motion: reduce)');
  const bodies: FallingBody[] = [];
  let layer: HTMLDivElement | null = null;
  let rafId = 0;
  let lastFrameMs = 0;

  const getLayer = (): HTMLDivElement => {
    if (layer && layer.isConnected) return layer;
    layer = document.createElement('div');
    layer.id = 'falling-chars-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText =
      'position:fixed;inset:0;z-index:42;pointer-events:none;overflow:hidden;';
    document.body.appendChild(layer);
    return layer;
  };

  const commitAndRemove = (body: FallingBody) => {
    body.el.remove();
    addCharsToReservoir([body.char]);
  };

  const flushAll = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameMs = 0;
    if (bodies.length === 0) return;
    const collected = bodies.map((b) => {
      b.el.remove();
      return b.char;
    });
    bodies.length = 0;
    addCharsToReservoir(collected);
  };

  const tick = (now: number) => {
    rafId = 0;
    if (document.hidden) {
      flushAll();
      return;
    }

    const dt = lastFrameMs ? Math.min(0.05, Math.max(0.004, (now - lastFrameMs) / 1000)) : 0.016;
    lastFrameMs = now;
    const exitY = window.innerHeight + 44;

    const exited: ReservoirChar[] = [];

    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      b.age += dt;
      b.vy += GRAVITY * dt;
      b.vx *= Math.exp(-dt * 0.75);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.omega * dt;

      if (b.y > exitY) {
        b.el.remove();
        exited.push(b.char);
        bodies.splice(i, 1);
        continue;
      }

      // Brief 85ms particle-to-glyph coalesce pop at spawn, then full crisp scale
      const pop = b.age < 0.085 ? 0.36 + (b.age / 0.085) * 0.64 : 1;
      b.el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${b.angle.toFixed(1)}deg) scale(${pop.toFixed(2)})`;
    }

    if (exited.length > 0) {
      addCharsToReservoir(exited);
    }

    if (bodies.length > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      lastFrameMs = 0;
    }
  };

  const spawnAt = (clientX: number, clientY: number) => {
    const count = 3 + Math.floor(Math.random() * 4); // 3..6 chars
    const sampled = sampleFallingChars(count);

    if (reducedMql.matches) {
      addCharsToReservoir(sampled);
      return;
    }

    // Enforce hard cap on concurrent falling nodes by committing oldest first
    while (bodies.length + sampled.length > MAX_ACTIVE_FALLING && bodies.length > 0) {
      const oldest = bodies.shift();
      if (oldest) commitAndRemove(oldest);
    }

    const host = getLayer();
    for (let i = 0; i < sampled.length; i++) {
      const ch = sampled[i];
      const el = document.createElement('span');
      el.textContent = ch.glyph;
      el.style.cssText =
        `position:absolute;top:0;left:0;will-change:transform;user-select:none;line-height:1;` +
        `font-family:var(--font-sans);font-weight:700;font-size:${ch.size}px;color:${ch.color};`;

      // Fan out slightly around cursor as if nearby particles coalesced and popped outward
      const spreadAngle = -Math.PI / 2 + ((i - (sampled.length - 1) / 2) * 0.42) + (Math.random() - 0.5) * 0.3;
      const speed = 130 + Math.random() * 145;
      const body: FallingBody = {
        char: ch,
        el,
        x: clientX + (Math.random() - 0.5) * 14,
        y: clientY + (Math.random() - 0.5) * 10,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed - 40,
        angle: ch.angle,
        omega: (Math.random() - 0.5) * 210,
        age: 0,
      };

      el.style.transform = `translate3d(${body.x.toFixed(1)}px, ${body.y.toFixed(1)}px, 0) translate(-50%, -50%) rotate(${body.angle.toFixed(1)}deg) scale(0.36)`;
      host.appendChild(el);
      bodies.push(body);
    }

    if (!rafId) {
      lastFrameMs = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  };

  const onClick = (e: MouseEvent) => {
    if (e.button !== 0 || e.defaultPrevented) return;
    const target = e.target as Element | null;
    if (!target || target.closest(INTERACTIVE_SELECTOR)) return;
    // Do not trigger when user is dragging to select text
    const sel = window.getSelection();
    if (sel && sel.type === 'Range' && sel.toString().length > 0) return;

    spawnAt(e.clientX, e.clientY);
  };

  const onVisibility = () => {
    if (document.hidden) flushAll();
  };

  document.addEventListener('click', onClick, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', flushAll);
}
