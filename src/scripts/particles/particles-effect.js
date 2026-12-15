import { ParticleRingController } from './ParticleRingController.js';

const CONFIG = {
  density: 230,
  particlesScale: 0.6,
  ringWidth: 0.15,
  ringWidth2: 0.05,
  ringDisplacement: 0.15,
};

class ParticleSystem {
  constructor(container) {
    this.container = container;
    this.controller = null;
    this.rafId = 0;
    this.running = false;
    this.init();
  }

  init() {
    try {
      this.controller = new ParticleRingController({
        container: this.container,
        particlesScale: CONFIG.particlesScale,
        density: CONFIG.density,
        interactive: true,
        ringWidth: CONFIG.ringWidth,
        ringWidth2: CONFIG.ringWidth2,
        ringDisplacement: CONFIG.ringDisplacement,
      });

      document.addEventListener('visibilitychange', this.#onVisibilityChange);
      window.addEventListener('pagehide', this.#onPageHide);
      window.addEventListener('pageshow', this.#onPageShow);

      if (!document.hidden) {
        this.start();
      }
    } catch {
      this.container.style.display = 'none';
    }
  }

  #onVisibilityChange = () => {
    if (!this.controller) return;
    if (document.hidden) {
      this.stop();
    } else {
      this.start();
    }
  };

  #onPageHide = (e) => {
    if (e.persisted) {
      this.stop();
    } else {
      this.destroy();
    }
  };

  #onPageShow = (e) => {
    if (e.persisted && !document.hidden) {
      this.start();
    }
  };

  #animate = () => {
    if (!this.running || !this.controller) return;
    this.controller.render();
    this.rafId = requestAnimationFrame(this.#animate);
  };

  start() {
    if (this.running || !this.controller) return;
    this.running = true;
    this.controller.resume();
    this.rafId = requestAnimationFrame(this.#animate);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.controller?.stop();
  }

  destroy() {
    this.stop();
    document.removeEventListener('visibilitychange', this.#onVisibilityChange);
    window.removeEventListener('pagehide', this.#onPageHide);
    window.removeEventListener('pageshow', this.#onPageShow);
    this.controller?.dispose();
    this.controller = null;
  }
}

let particleSystem = null;

export function initParticleEffect() {
  if (particleSystem) return;

  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const container = document.getElementById('particles-container');
  if (!container) return;

  particleSystem = new ParticleSystem(container);
}

export function destroyParticleEffect() {
  particleSystem?.destroy();
  particleSystem = null;
}
