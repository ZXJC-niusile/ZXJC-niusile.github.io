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
    deep: '#1756B5',
    mid: '#2786DE',
    light: '#70BCEB',
    gem: '#D4EDFA',
    accent: '#2786DE',
    sparkle: '#D4EDFA',
    flowHex: '#2786DE',
  },
  'stepfun-ai': {
    id: 'stepfun-ai',
    deep: '#0B0D12',
    mid: '#292D36',
    light: '#666E7B',
    gem: '#F7F7F2',
    accent: '#F7F7F2',
    sparkle: '#666E7B',
    flowHex: '#292D36',
  },
  ZXJC: {
    id: 'ZXJC',
    deep: '#2549BD',
    mid: '#2549BD',
    light: '#9ABFDB',
    gem: '#D8EAF6',
    accent: '#C99D46',
    sparkle: '#C99D46',
    flowHex: '#2549BD',
  },
  tensorlayer: {
    id: 'tensorlayer',
    deep: '#087C77',
    mid: '#159F98',
    light: '#50C8B8',
    gem: '#BDEDE1',
    accent: '#159F98',
    sparkle: '#BDEDE1',
    flowHex: '#159F98',
  },
  'BUPT-GAMMA': {
    id: 'BUPT-GAMMA',
    deep: '#2549BD',
    mid: '#487DE0',
    light: '#83BCEB',
    gem: '#7952B3',
    accent: '#7952B3',
    sparkle: '#83BCEB',
    flowHex: '#487DE0',
  },
  TsinghuaC3I: {
    id: 'TsinghuaC3I',
    deep: '#6334AD',
    mid: '#8958D0',
    light: '#B79CEB',
    gem: '#E6DCFA',
    accent: '#C99D46',
    sparkle: '#C99D46',
    flowHex: '#8958D0',
  },
};

// =============================================================================
// Perceptually Uniform OKLab Color Space Interpolation (Zero Muddy Midpoints!)
// =============================================================================

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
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
