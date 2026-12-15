/**
 * Shared math, noise, and pointer utilities for the ambient particle ring.
 */
import * as THREE from 'three';

export const mapLinear = (value, inMin, inMax, outMin, outMax) =>
  ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;

export class ValueNoise1D {
  MAX_VERTICES = 256;
  MAX_VERTICES_MASK = 255;
  amplitude = 1;
  scale = 1;
  r = [];

  constructor() {
    for (let i = 0; i < this.MAX_VERTICES; i++) {
      this.r.push(Math.random());
    }
  }

  getVal(x) {
    const t = x * this.scale;
    const i = Math.floor(t);
    const f = t - i;
    const s = f * f * (3 - 2 * f);
    const idx = i & this.MAX_VERTICES_MASK;
    const idx2 = (idx + 1) & this.MAX_VERTICES_MASK;
    return this.lerp(this.r[idx], this.r[idx2], s) * this.amplitude;
  }

  lerp(a, b, t) {
    return a * (1 - t) + b * t;
  }
}

class PointerTracker {
  cursor = new THREE.Vector2();
  screenWidth = window.innerWidth;
  screenHeight = window.innerHeight;
  #listening = false;

  #onMove = (e) => {
    this.cursor.x = e.clientX;
    this.cursor.y = e.clientY;
  };

  #onResize = () => {
    this.screenWidth = window.innerWidth;
    this.screenHeight = window.innerHeight;
  };

  attach() {
    if (this.#listening) return;
    this.#listening = true;
    this.screenWidth = window.innerWidth;
    this.screenHeight = window.innerHeight;
    window.addEventListener('mousemove', this.#onMove, { passive: true });
    window.addEventListener('resize', this.#onResize, { passive: true });
  }

  detach() {
    if (!this.#listening) return;
    this.#listening = false;
    window.removeEventListener('mousemove', this.#onMove);
    window.removeEventListener('resize', this.#onResize);
  }
}

export const pointerTracker = new PointerTracker();
