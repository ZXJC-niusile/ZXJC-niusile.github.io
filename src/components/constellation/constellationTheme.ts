/**
 * V2 Matte Neutral-Gray Spatial Gallery & Particle Universe Theme
 *
 * Includes 3 calibrated matte backdrop luminance presets (`light`, `mid`, `deep`)
 * selectable via `?bg=light|mid|deep` for side-by-side visual evaluation so light
 * particles, StepFun's white logo, and ZXJC's white avatar stand out with rich contrast.
 */

export type BackdropTone = 'light' | 'mid' | 'deep';

export const BACKDROP_PRESETS: Record<
  BackdropTone,
  {
    label: string;
    baseHex: string;
    fogHex: string;
    backgroundCss: string;
  }
> = {
  // Preset 1: Pure Transparent Gallery Ivory Canvas (inherits global #F8F6F0)
  light: {
    label: 'Gallery Ivory Transparent',
    baseHex: '#F8F6F0',
    fogHex: '#F8F6F0',
    backgroundCss: 'transparent',
  },
  // Preset 2: Default Transparent Gallery Ivory Canvas (particles float directly on #F8F6F0)
  mid: {
    label: 'Gallery Ivory Canvas',
    baseHex: '#F8F6F0',
    fogHex: '#F8F6F0',
    backgroundCss: 'transparent',
  },
  // Preset 3: Subtle Warm Ivory Auxiliary Surface (optional ?bg=deep)
  deep: {
    label: 'Gallery Ivory Subtle',
    baseHex: '#EFECE4',
    fogHex: '#EFECE4',
    backgroundCss: 'transparent',
  },
};

export const DEFAULT_BACKDROP_TONE: BackdropTone = 'mid';

export const CONSTELLATION_THEME = {
  palette: {
    stageBase: '#F8F6F0',
    spatialCool: '#EFECE4',
    deepInk: '#20211E',
    darkTheaterBase: '#18191B',
    darkTheaterDeep: '#20211E',
  },

  stageCss: {
    lightBackground: 'transparent',
    darkBackground: [
      'radial-gradient(56% 50% at 50% 48%, rgba(37, 73, 189, 0.20) 0%, rgba(24, 25, 27, 0.84) 56%, rgba(24, 25, 27, 0.96) 100%)',
    ].join(', '),
  },

  three: {
    toneMappingExposure: 0.94,
    brightFogColor: '#F8F6F0',
    darkFogColor: '#18191B',
    fogDensity: 0.0022,
    env: {
      domeBackground: '#C8C5BC',
      topSoftbox: '#FCFBF7',
      warmKeyRibbon: '#F8F6F0',
      coolFillRibbon: '#E4E8EE',
      backRimRibbon: '#EFECE4',
      floorBounce: '#8A8880',
    },
    lights: {
      hemiSky: '#FCFBF7',
      hemiGround: '#6A6B65',
      hemiIntensity: 0.72,
      keyColor: '#FFFDF8',
      keyIntensity: 1.52,
      fillColor: '#D6E2EE',
      fillIntensity: 0.36,
      rimColor: '#E8EEF5',
      rimIntensity: 1.25,
      datawhaleRimColor: '#9ABFDB',
      datawhaleRimIntensity: 0.65,
    },
    filaments: {
      datawhaleCore: '#2786DE',
      datawhaleGlow: '#70BCEB',
      defaultCore: '#6A6B65',
      datawhaleBead: '#D4EDFA',
      defaultBead: '#F8F6F0',
    },
    particles: ['#2549BD', '#6A6B65', '#9ABFDB', '#DF5035', '#C99D46'],
  },

  sculptures: {
    datawhale: {
      bodyColor: '#1756B5',
      spoutColor: '#2786DE',
      pearlColor: '#F7F7F2',
    },
    datawhaleParticles: {
      bodyDeep: '#1756B5',
      bodyMid: '#2786DE',
      bodyLight: '#70BCEB',
      spoutBase: '#2786DE',
      spoutTip: '#70BCEB',
      pearl: '#F7F7F2',
    },
    stepfun: {
      obsidian: '#0B0D12',
      warmTitanium: '#292D36',
      porcelain: '#F7F7F2',
    },
    zxjc: {
      jadeResin: '#2549BD',
      champagneGold: '#C99D46',
      avatarEnamel: '#FCFBF7',
    },
    tensorlayer: {
      tealResin: '#238F8C',
      aquaGlass: '#3AAEA9',
      brushedSilver: '#CED7E2',
    },
    buptGamma: {
      indigoNode: '#3B5EA3',
      obsidianNode: '#2A3B54',
      cyanNode: '#5A8EC9',
      coreGlass: '#5C73BF',
      platinumEdge: '#C7D1DE',
    },
    tsinghuaC3I: {
      royalPurple: '#6A3F9E',
      amethyst: '#825BB5',
      imperialGold: '#C8A96E',
    },
  },
} as const;
