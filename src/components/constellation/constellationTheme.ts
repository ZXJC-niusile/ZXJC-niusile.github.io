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
  // Preset 1: Pure Transparent Silver Editorial Canvas (inherits global #F2F3F5)
  light: {
    label: 'Silver Editorial Transparent',
    baseHex: '#F2F3F5',
    fogHex: '#F2F3F5',
    backgroundCss: 'transparent',
  },
  // Preset 2: Default Transparent Silver Canvas (particles float directly on #F2F3F5)
  mid: {
    label: 'Silver Editorial Canvas',
    baseHex: '#F2F3F5',
    fogHex: '#F2F3F5',
    backgroundCss: 'transparent',
  },
  // Preset 3: Subtle Cool Silver-Grey Architectural Mist (optional ?bg=deep)
  deep: {
    label: 'Silver Slate Mist',
    baseHex: '#E3E6EB',
    fogHex: '#E3E6EB',
    backgroundCss: 'linear-gradient(168deg, rgba(242,243,245,0.4) 0%, rgba(227,230,235,0.72) 100%)',
  },
};

export const DEFAULT_BACKDROP_TONE: BackdropTone = 'mid';

export const CONSTELLATION_THEME = {
  palette: {
    stageBase: '#F2F3F5',
    spatialCool: '#E3E6EB',
    deepInk: '#17191F',
    darkTheaterBase: '#17191F',
    darkTheaterDeep: '#1E222D',
  },

  stageCss: {
    lightBackground: 'transparent',
    darkBackground: [
      'radial-gradient(56% 50% at 50% 48%, rgba(64, 85, 216, 0.22) 0%, rgba(23, 25, 31, 0.78) 56%, rgba(23, 25, 31, 0.94) 100%)',
    ].join(', '),
  },

  three: {
    toneMappingExposure: 0.96,
    brightFogColor: '#F2F3F5',
    darkFogColor: '#17191F',
    fogDensity: 0.0055,
    env: {
      domeBackground: '#BCC5D2',
      topSoftbox: '#F8F9FB',
      warmKeyRibbon: '#F7F3EA',
      coolFillRibbon: '#DDE7F2',
      backRimRibbon: '#E8EEF5',
      floorBounce: '#828E9E',
    },
    lights: {
      hemiSky: '#FAF9F6',
      hemiGround: '#758294',
      hemiIntensity: 1.05,
      keyColor: '#FFFDF8',
      keyIntensity: 1.38,
      fillColor: '#C8DDF2',
      fillIntensity: 0.58,
      rimColor: '#DCE8F5',
      rimIntensity: 1.15,
      datawhaleRimColor: '#C5DCF5',
      datawhaleRimIntensity: 0.5,
    },
    filaments: {
      datawhaleCore: '#7EA2CC',
      datawhaleGlow: '#A5C4E8',
      defaultCore: '#95A5BA',
      datawhaleBead: '#E6EFFA',
      defaultBead: '#F3F6FA',
    },
    particles: ['#4055D8', '#656B78', '#A7BAF2', '#E65B46', '#D6B77A'],
  },

  sculptures: {
    datawhale: {
      bodyColor: '#2569B4',
      spoutColor: '#4A8FD6',
      pearlColor: '#F8FAFC',
    },
    datawhaleParticles: {
      bodyDeep: '#1C62C9',
      bodyMid: '#358CF5',
      bodyLight: '#7FD0FF',
      spoutBase: '#2BA2CC',
      spoutTip: '#64D4F2',
      pearl: '#FFFFFF',
    },
    stepfun: {
      obsidian: '#1C2940',
      warmTitanium: '#B8C1CE',
      porcelain: '#F4F6F9',
    },
    zxjc: {
      jadeResin: '#5B766E',
      champagneGold: '#C7B89C',
      avatarEnamel: '#FFFFFF',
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
