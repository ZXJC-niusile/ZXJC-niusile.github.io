import * as THREE from 'three';

export interface OrgParticlePalette {
  id: string;
  deep: string;
  mid: string;
  light: string;
  gem: string;
  accent: string;
  sparkle: string;
  flowHex: string;
}

/**
 * Bright, luminous, crystal-clear "Digital Gem & Stardust" brand palettes for all 6 orgs.
 * High clarity, zero muddy gray, zero dead black, unified luminous energy range.
 */
export const ORG_PARTICLE_PALETTES: Record<string, OrgParticlePalette> = {
  datawhalechina: {
    id: 'datawhalechina',
    deep: '#1C62C9',
    mid: '#358CF5',
    light: '#7FD0FF',
    gem: '#C8EEFF',
    accent: '#3AD0EE',
    sparkle: '#D6F3FF',
    flowHex: '#3590F8',
  },
  'stepfun-ai': {
    id: 'stepfun-ai',
    deep: '#243D6E',
    mid: '#355794',
    light: '#648CD1',
    gem: '#BCD7FF',
    accent: '#FFFFFF',
    sparkle: '#C6DEFF',
    flowHex: '#3F66AD',
  },
  ZXJC: {
    id: 'ZXJC',
    deep: '#1FA89E',
    mid: '#34D1C4',
    light: '#86F2E7',
    gem: '#D4FFF9',
    accent: '#FFD478',
    sparkle: '#FFF0C2',
    flowHex: '#2ECBBF',
  },
  tensorlayer: {
    id: 'tensorlayer',
    deep: '#10A6A4',
    mid: '#28D6D0',
    light: '#84F6F0',
    gem: '#D8FFFC',
    accent: '#EAF5FF',
    sparkle: '#C6FCF8',
    flowHex: '#22CFC9',
  },
  'BUPT-GAMMA': {
    id: 'BUPT-GAMMA',
    deep: '#2E4FA6',
    mid: '#4C84F7',
    light: '#76CBFF',
    gem: '#CBE5FF',
    accent: '#8874FF',
    sparkle: '#D2E2FF',
    flowHex: '#4E82F6',
  },
  TsinghuaC3I: {
    id: 'TsinghuaC3I',
    deep: '#7546D8',
    mid: '#9B6EF5',
    light: '#CCAFFF',
    gem: '#EADBFF',
    accent: '#FFD46E',
    sparkle: '#F0E4FF',
    flowHex: '#9A6DF2',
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

export function lerpColorOKLab(hexA: string, hexB: string, t: number, out = new THREE.Color()): THREE.Color {
  const ca = new THREE.Color(hexA);
  const cb = new THREE.Color(hexB);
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

export function srgb255ToLinear(v: number): number {
  return srgbToLinear(Math.max(0, Math.min(1, v / 255)));
}

export function linearToHexString(r: number, g: number, b: number): string {
  const sr = Math.round(linearToSrgb(r) * 255);
  const sg = Math.round(linearToSrgb(g) * 255);
  const sb = Math.round(linearToSrgb(b) * 255);
  return `#${((1 << 24) + (sr << 16) + (sg << 8) + sb).toString(16).slice(1)}`;
}
