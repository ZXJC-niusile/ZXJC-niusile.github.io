import * as THREE from 'three';

export interface OrgParticlePalette {
  id: string;
  deep: string;
  mid: string;
  light: string;
  accent: string;
  sparkle: string;
  flowHex: string;
}

/**
 * Unified, bright, luminous, and distinct brand particle palettes for all 6 organizations.
 * Shared brightness range & translucent ceramic-glass energy language; zero muddy gray or harsh neon.
 */
export const ORG_PARTICLE_PALETTES: Record<string, OrgParticlePalette> = {
  datawhalechina: {
    id: 'datawhalechina',
    deep: '#1958B8',
    mid: '#2E7EE8',
    light: '#6EC2FF',
    accent: '#3CC2E8',
    sparkle: '#BCE6FF',
    flowHex: '#2E82ED',
  },
  'stepfun-ai': {
    id: 'stepfun-ai',
    deep: '#1E3156',
    mid: '#2C4778',
    light: '#5276B4',
    accent: '#FFFFFF',
    sparkle: '#A9CBFA',
    flowHex: '#355894',
  },
  ZXJC: {
    id: 'ZXJC',
    deep: '#24988E',
    mid: '#34BCB0',
    light: '#76E2D7',
    accent: '#F5CD7A',
    sparkle: '#FFE7B0',
    flowHex: '#30B8AC',
  },
  tensorlayer: {
    id: 'tensorlayer',
    deep: '#129694',
    mid: '#25C4BE',
    light: '#74EAE4',
    accent: '#E2F0FA',
    sparkle: '#B6F7F3',
    flowHex: '#22BFB8',
  },
  'BUPT-GAMMA': {
    id: 'BUPT-GAMMA',
    deep: '#2B448A',
    mid: '#4474E8',
    light: '#68B8F8',
    accent: '#7D6CF0',
    sparkle: '#BBD6FF',
    flowHex: '#4A76EC',
  },
  TsinghuaC3I: {
    id: 'TsinghuaC3I',
    deep: '#693EC4',
    mid: '#8B60E6',
    light: '#BE9EFF',
    accent: '#F2C96B',
    sparkle: '#E2D0FF',
    flowHex: '#8A5FE6',
  },
};

// =============================================================================
// Perceptually Uniform OKLab Color Space Interpolation (Zero Muddy Midpoints!)
// =============================================================================

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
}

function linearRgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(Math.max(0, l));
  const m_ = Math.cbrt(Math.max(0, m));
  const s_ = Math.cbrt(Math.max(0, s));

  return [
    0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  ];
}

function oklabToLinearRgb(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/**
 * Perceptually uniform OKLab interpolation returning a Three.js Color (linear-ready).
 */
export function lerpColorOKLab(hexA: string, hexB: string, t: number, out = new THREE.Color()): THREE.Color {
  const ca = new THREE.Color(hexA);
  const cb = new THREE.Color(hexB);
  // Three.Color stores linear internally when constructed from hex in modern Three.js
  const labA = linearRgbToOklab(ca.r, ca.g, ca.b);
  const labB = linearRgbToOklab(cb.r, cb.g, cb.b);

  const clamped = Math.max(0, Math.min(1, t));
  const L = labA[0] + (labB[0] - labA[0]) * clamped;
  const a = labA[1] + (labB[1] - labA[1]) * clamped;
  const b = labA[2] + (labB[2] - labA[2]) * clamped;

  const [lr, lg, lb] = oklabToLinearRgb(L, a, b);
  return out.setRGB(
    Math.max(0, Math.min(1, lr)),
    Math.max(0, Math.min(1, lg)),
    Math.max(0, Math.min(1, lb))
  );
}

/** Helper to convert sRGB 0..255 pixel channel to linear float 0..1 */
export function srgb255ToLinear(v: number): number {
  return srgbToLinear(Math.max(0, Math.min(1, v / 255)));
}

export function linearToHexString(r: number, g: number, b: number): string {
  const sr = Math.round(linearToSrgb(r) * 255);
  const sg = Math.round(linearToSrgb(g) * 255);
  const sb = Math.round(linearToSrgb(b) * 255);
  return `#${((1 << 24) + (sr << 16) + (sg << 8) + sb).toString(16).slice(1)}`;
}
