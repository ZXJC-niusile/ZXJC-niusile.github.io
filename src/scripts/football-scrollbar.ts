/**
 * Liquid-Metal Football Trophy Artistic Scrollbar Controller
 *
 * Pure native TypeScript — zero frameworks, zero continuous idle RAF.
 * - Passive scroll + ResizeObserver + pointer drag + keyboard scrollbar controls
 * - Hides native scrollbar visually ONLY once initialized on scrollable desktop pages
 * - Respects prefers-reduced-motion
 */

interface TrophyState {
  el: HTMLElement;
  centerY: number;
  sway: number;
  swayVel: number;
  highlight: number;
}

interface ConnectorState {
  el: HTMLElement;
  centerY: number;
  flex: number;
}

const DESKTOP_QUERY = '(min-width: 1024px) and (pointer: fine)';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

export function initFootballScrollbar(): void {
  const root = document.getElementById('football-scrollbar');
  const rail = root?.querySelector<HTMLElement>('[data-fsb-rail]');
  const thumb = root?.querySelector<HTMLElement>('[data-fsb-thumb]');
  const ballInner = root?.querySelector<HTMLElement>('[data-fsb-ball]');
  if (!root || !rail || !thumb || !ballInner) return;

  const desktopMql = window.matchMedia(DESKTOP_QUERY);
  const reducedMql = window.matchMedia(REDUCED_QUERY);

  const trophies: TrophyState[] = Array.from(
    rail.querySelectorAll<HTMLElement>('[data-fsb-trophy]')
  ).map((el) => ({
    el,
    centerY: 0,
    sway: 0,
    swayVel: 0,
    highlight: 0,
  }));

  const connectors: ConnectorState[] = Array.from(
    rail.querySelectorAll<HTMLElement>('[data-fsb-connector]')
  ).map((el) => ({
    el,
    centerY: 0,
    flex: 0,
  }));

  let active = false;
  let dragging = false;
  let dragOffsetY = 0;
  let railTop = 0;
  let railHeight = 0;
  let thumbSize = 26;
  let maxScroll = 0;

  let progress = 0;
  let lastProgress = 0;
  let scrollVelocity = 0;
  let rafId = 0;
  let lastFrameMs = 0;

  const getMaxScroll = () =>
    Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

  const setActive = (next: boolean) => {
    if (active === next) return;
    active = next;
    root.hidden = !next;
    root.dataset.fsbActive = next ? 'true' : 'false';
    document.documentElement.classList.toggle('has-football-scrollbar', next);
    if (!next && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const measureLayout = () => {
    maxScroll = getMaxScroll();
    const shouldShow = desktopMql.matches && maxScroll > 24;
    setActive(shouldShow);
    if (!shouldShow) return;

    const rRect = rail.getBoundingClientRect();
    railTop = rRect.top;
    railHeight = rRect.height;
    thumbSize = thumb.offsetHeight || 26;

    for (const t of trophies) {
      const tr = t.el.getBoundingClientRect();
      t.centerY = tr.top - railTop + tr.height * 0.5;
    }
    for (const c of connectors) {
      const cr = c.el.getBoundingClientRect();
      c.centerY = cr.top - railTop + cr.height * 0.5;
    }

    syncFromScroll(true);
  };

  const applyVisuals = (immediate: boolean, dt: number): boolean => {
    const travel = Math.max(1, railHeight - thumbSize);
    const thumbY = progress * travel;
    const ballCenterY = thumbY + thumbSize * 0.5;
    const reduced = reducedMql.matches;

    thumb.style.transform = `translate3d(0, ${thumbY.toFixed(2)}px, 0)`;
    thumb.setAttribute('aria-valuenow', String(Math.round(progress * 100)));

    if (!reduced) {
      const rollDeg = progress * 540;
      ballInner.style.transform = `rotate(${rollDeg.toFixed(1)}deg)`;
    } else {
      ballInner.style.transform = 'none';
    }

    if (reduced || immediate) {
      for (const t of trophies) {
        t.sway = 0;
        t.swayVel = 0;
        t.highlight = 0;
        t.el.style.removeProperty('--fsb-sway');
        t.el.style.removeProperty('--fsb-glow');
      }
      for (const c of connectors) {
        c.flex = 0;
        c.el.style.removeProperty('--fsb-flex-x');
        c.el.style.removeProperty('--fsb-skew');
      }
      scrollVelocity = 0;
      return false;
    }

    let needsMoreFrames = false;
    const velSign = scrollVelocity >= 0 ? 1 : -1;
    const speedMag = Math.min(1, Math.abs(scrollVelocity) * 18);

    // Subtle pendulum sway + silver specular highlight as the ball passes each trophy
    for (const t of trophies) {
      const dist = Math.abs(ballCenterY - t.centerY);
      const proximity = Math.max(0, 1 - dist / 58);
      const targetSway = proximity * speedMag * 8.5 * velSign;
      const targetHighlight = proximity * 0.9;

      // Damped spring impulse
      const force = (targetSway - t.sway) * 28 - t.swayVel * 9.5;
      t.swayVel += force * dt;
      t.sway += t.swayVel * dt;
      t.highlight += (targetHighlight - t.highlight) * Math.min(1, dt * 14);

      if (Math.abs(t.sway) > 0.06 || Math.abs(t.swayVel) > 0.08 || t.highlight > 0.015) {
        t.el.style.setProperty('--fsb-sway', `${t.sway.toFixed(2)}deg`);
        t.el.style.setProperty('--fsb-glow', t.highlight.toFixed(3));
        needsMoreFrames = true;
      } else if (t.sway !== 0 || t.highlight !== 0) {
        t.sway = 0;
        t.swayVel = 0;
        t.highlight = 0;
        t.el.style.removeProperty('--fsb-sway');
        t.el.style.removeProperty('--fsb-glow');
      }
    }

    // Subtle liquid-metal elastic flex on connectors near the football
    for (const c of connectors) {
      const dist = Math.abs(ballCenterY - c.centerY);
      const proximity = Math.max(0, 1 - dist / 64);
      const targetFlex = proximity * (0.28 + speedMag * 0.72) * velSign;
      c.flex += (targetFlex - c.flex) * Math.min(1, dt * 12);

      if (Math.abs(c.flex) > 0.015) {
        const scaleX = 1 + Math.abs(c.flex) * 0.14;
        const skewDeg = c.flex * 5.5;
        c.el.style.setProperty('--fsb-flex-x', scaleX.toFixed(3));
        c.el.style.setProperty('--fsb-skew', `${skewDeg.toFixed(2)}deg`);
        needsMoreFrames = true;
      } else if (c.flex !== 0) {
        c.flex = 0;
        c.el.style.removeProperty('--fsb-flex-x');
        c.el.style.removeProperty('--fsb-skew');
      }
    }

    // Decay velocity toward zero when scroll pauses
    scrollVelocity *= Math.exp(-dt * 10);
    if (Math.abs(scrollVelocity) < 0.0005) {
      scrollVelocity = 0;
    } else {
      needsMoreFrames = true;
    }

    return needsMoreFrames;
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!active) return;

    const dt = lastFrameMs ? Math.min(0.05, Math.max(0.004, (now - lastFrameMs) / 1000)) : 0.016;
    lastFrameMs = now;

    const keepRunning = applyVisuals(false, dt);
    if (keepRunning || dragging) {
      rafId = requestAnimationFrame(tick);
    } else {
      lastFrameMs = 0;
    }
  };

  const scheduleFrame = () => {
    if (!active || rafId) return;
    rafId = requestAnimationFrame(tick);
  };

  const syncFromScroll = (immediate = false) => {
    if (!active) return;
    maxScroll = getMaxScroll();
    if (maxScroll <= 24) {
      setActive(false);
      return;
    }
    const nextProgress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    const delta = nextProgress - lastProgress;
    lastProgress = nextProgress;
    progress = nextProgress;

    if (!immediate) {
      scrollVelocity = scrollVelocity * 0.45 + delta * 2.4;
      scheduleFrame();
    } else {
      applyVisuals(true, 0);
    }
  };

  const scrollToClientY = (clientY: number) => {
    maxScroll = getMaxScroll();
    const travel = Math.max(1, railHeight - thumbSize);
    const localY = clientY - railTop - dragOffsetY;
    const ratio = Math.max(0, Math.min(1, localY / travel));
    window.scrollTo({ top: ratio * maxScroll, behavior: 'auto' });
  };

  // Dragging the football thumb
  const onThumbPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || !active) return;
    e.preventDefault();
    e.stopPropagation();
    dragging = true;
    root.dataset.fsbDragging = 'true';
    const tRect = thumb.getBoundingClientRect();
    dragOffsetY = e.clientY - tRect.top;
    thumb.setPointerCapture(e.pointerId);
    scheduleFrame();
  };

  const onThumbPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    scrollToClientY(e.clientY);
  };

  const onThumbPointerUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    delete root.dataset.fsbDragging;
    if (thumb.hasPointerCapture(e.pointerId)) {
      thumb.releasePointerCapture(e.pointerId);
    }
  };

  // Clicking/scrubbing directly on the rail moves the football there
  const onRailPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || !active) return;
    if (e.target === thumb || thumb.contains(e.target as Node)) return;
    e.preventDefault();
    dragging = true;
    root.dataset.fsbDragging = 'true';
    dragOffsetY = thumbSize * 0.5;
    rail.setPointerCapture(e.pointerId);
    scrollToClientY(e.clientY);
    scheduleFrame();
  };

  const onRailPointerMove = (e: PointerEvent) => {
    if (!dragging || e.target !== rail) return;
    scrollToClientY(e.clientY);
  };

  const onRailPointerUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    delete root.dataset.fsbDragging;
    if (rail.hasPointerCapture(e.pointerId)) {
      rail.releasePointerCapture(e.pointerId);
    }
  };

  // Keyboard accessibility for role="scrollbar"
  const onThumbKeyDown = (e: KeyboardEvent) => {
    if (!active) return;
    maxScroll = getMaxScroll();
    const step = 120;
    const pageStep = Math.round(window.innerHeight * 0.85);
    let targetTop: number | null = null;

    switch (e.key) {
      case 'ArrowDown':
        targetTop = window.scrollY + step;
        break;
      case 'ArrowUp':
        targetTop = window.scrollY - step;
        break;
      case 'PageDown':
        targetTop = window.scrollY + pageStep;
        break;
      case 'PageUp':
        targetTop = window.scrollY - pageStep;
        break;
      case 'Home':
        targetTop = 0;
        break;
      case 'End':
        targetTop = maxScroll;
        break;
      default:
        return;
    }

    e.preventDefault();
    window.scrollTo({
      top: Math.max(0, Math.min(maxScroll, targetTop)),
      behavior: reducedMql.matches ? 'auto' : 'smooth',
    });
  };

  const onScroll = () => syncFromScroll(false);
  const onResize = () => measureLayout();

  thumb.addEventListener('pointerdown', onThumbPointerDown);
  thumb.addEventListener('pointermove', onThumbPointerMove);
  thumb.addEventListener('pointerup', onThumbPointerUp);
  thumb.addEventListener('pointercancel', onThumbPointerUp);
  thumb.addEventListener('keydown', onThumbKeyDown);

  rail.addEventListener('pointerdown', onRailPointerDown);
  rail.addEventListener('pointermove', onRailPointerMove);
  rail.addEventListener('pointerup', onRailPointerUp);
  rail.addEventListener('pointercancel', onRailPointerUp);

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  desktopMql.addEventListener('change', onResize);
  reducedMql.addEventListener('change', onResize);

  const ro = new ResizeObserver(() => measureLayout());
  ro.observe(document.documentElement);

  measureLayout();
}
