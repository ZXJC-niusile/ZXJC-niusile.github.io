import { YA } from './YA.js';

const CONFIG = {
  theme: 'light',
  density: 230,
  particlesScale: 0.6,
  ringWidth: 0.15,
  ringWidth2: 0.05,
  ringDisplacement: 0.15,
};

class ParticleSystem {
  constructor() {
    this.wrapper = null;
    this.rafId = 0;
    this.paused = false;
    this.init();
  }

  getCurrentTheme() {
    const surface = document.documentElement.dataset.surface;
    if (surface === 'observatory' || document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  }

  syncTheme() {
    if (!this.wrapper) return;
    const newTheme = this.getCurrentTheme();
    if (this.wrapper.theme === newTheme) return;
    if (typeof this.wrapper.setTheme === 'function') {
      this.wrapper.setTheme(newTheme);
    }
  }

  init() {
    const container = document.getElementById('particles-container');
    if (!container) return;

    try {
      CONFIG.theme = this.getCurrentTheme();
      this.wrapper = new YA({
        container,
        theme: CONFIG.theme,
        particlesScale: CONFIG.particlesScale,
        density: CONFIG.density,
        interactive: true,
        gui: false,
        verbose: false,
        ringWidth: CONFIG.ringWidth,
        ringWidth2: CONFIG.ringWidth2,
        ringDisplacement: CONFIG.ringDisplacement,
      });

      this.animate();
      window.particlesWrapper = this;

      document.addEventListener('visibilitychange', () => {
        if (!this.wrapper) return;
        if (document.hidden) {
          this.paused = true;
          this.wrapper.stop();
        } else {
          this.paused = false;
          this.wrapper.resume();
        }
      });

      this.watchSurface();
    } catch {
      // Graceful fallback when WebGL float textures or GPU context are unavailable
      container.style.display = 'none';
    }
  }

  animate = () => {
    if (!this.paused && this.wrapper && this.wrapper.render) {
      this.syncTheme();
      this.wrapper.render();
    }
    this.rafId = requestAnimationFrame(this.animate);
  };

  watchSurface() {
    const observer = new MutationObserver(() => this.syncTheme());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-surface', 'class'],
    });
  }
}

let particleSystem = null;

export function initParticleEffect() {
  if (particleSystem) return;

  // Respect Academic CV formal print document & reduced-motion accessibility preference
  const surface = document.documentElement.dataset.surface;
  if (surface === 'document') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const container = document.getElementById('particles-container');
  if (!container) return;

  particleSystem = new ParticleSystem();
  window.ParticleDebug = {
    system: particleSystem,
    CONFIG,
  };
}
