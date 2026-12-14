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
  // Preset 1: Soft Warm Gallery Matte (#F1EFEB / #E8E4DE / #E9EEF3)
  light: {
    label: 'Warm Matte Light',
    baseHex: '#EAE7E1',
    fogHex: '#E5E8EC',
    backgroundCss: [
      'radial-gradient(56% 52% at 50% 48%, rgba(246, 244, 240, 0.88) 0%, rgba(235, 232, 226, 0.35) 50%, rgba(220, 226, 233, 0) 82%)',
      'radial-gradient(46% 42% at 22% 38%, rgba(214, 228, 243, 0.42) 0%, rgba(232, 236, 241, 0) 70%)',
      'radial-gradient(42% 38% at 78% 58%, rgba(222, 218, 238, 0.28) 0%, rgba(232, 236, 241, 0) 72%)',
      'radial-gradient(44% 40% at 38% 82%, rgba(208, 230, 229, 0.30) 0%, rgba(232, 236, 241, 0) 70%)',
      'linear-gradient(168deg, #EFECE7 0%, #E7E5DF 48%, #DEE4EB 100%)',
    ].join(', '),
  },
  // Preset 2: Balanced Mid-Tone Matte Mist (#DEDBD5 -> #CFD7E0) — strong contrast for white logos & ice-blue gems
  mid: {
    label: 'Balanced Matte Mist',
    baseHex: '#D8D6D1',
    fogHex: '#D2D8E0',
    backgroundCss: [
      'radial-gradient(54% 50% at 50% 48%, rgba(236, 234, 229, 0.78) 0%, rgba(216, 216, 214, 0.28) 52%, rgba(196, 205, 216, 0) 84%)',
      'radial-gradient(46% 42% at 20% 36%, rgba(192, 213, 236, 0.45) 0%, rgba(210, 216, 224, 0) 70%)',
      'radial-gradient(44% 38% at 80% 56%, rgba(204, 200, 228, 0.30) 0%, rgba(210, 216, 224, 0) 72%)',
      'radial-gradient(44% 38% at 36% 84%, rgba(188, 218, 218, 0.32) 0%, rgba(210, 216, 224, 0) 70%)',
      'linear-gradient(168deg, #E2DFD9 0%, #D7D9DC 50%, #C9D2DC 100%)',
    ].join(', '),
  },
  // Preset 3: Deeper Slate-Warm Architectural Mist (#C9CED4 -> #B8C2CE) — gallery jewel-box contrast
  deep: {
    label: 'Architectural Slate Mist',
    baseHex: '#C5CBD3',
    fogHex: '#BFC7D1',
    backgroundCss: [
      'radial-gradient(52% 48% at 50% 48%, rgba(220, 221, 218, 0.65) 0%, rgba(194, 200, 208, 0.22) 54%, rgba(170, 180, 194, 0) 86%)',
      'radial-gradient(46% 42% at 20% 36%, rgba(166, 194, 224, 0.44) 0%, rgba(186, 196, 208, 0) 70%)',
      'radial-gradient(44% 38% at 80% 56%, rgba(184, 180, 214, 0.32) 0%, rgba(186, 196, 208, 0) 72%)',
      'radial-gradient(44% 38% at 36% 84%, rgba(164, 202, 202, 0.32) 0%, rgba(186, 196, 208, 0) 70%)',
      'linear-gradient(168deg, #D1CFCB 0%, #C2C8D0 50%, #B4BECA 100%)',
    ].join(', '),
  },
};

export const DEFAULT_BACKDROP_TONE: BackdropTone = 'mid';

export const CONSTELLATION_THEME = {
  palette: {
    stageBase: BACKDROP_PRESETS[DEFAULT_BACKDROP_TONE].baseHex,
    spatialCool: '#CFD7E0',
    deepInk: '#1F2C3D',
    darkTheaterBase: '#131C2D',
    darkTheaterDeep: '#1A263D',
  },

  stageCss: {
    lightBackground: BACKDROP_PRESETS[DEFAULT_BACKDROP_TONE].backgroundCss,
    darkBackground: [
      'radial-gradient(54% 48% at 50% 48%, rgba(56, 102, 168, 0.22) 0%, rgba(26, 38, 61, 0.80) 54%, rgba(19, 28, 45, 0.98) 100%)',
      'linear-gradient(180deg, #131C2D 0%, #172236 58%, #101829 100%)',
    ].join(', '),
  },

  three: {
    toneMappingExposure: 0.98,
    brightFogColor: BACKDROP_PRESETS[DEFAULT_BACKDROP_TONE].fogHex,
    darkFogColor: '#131C2D',
    fogDensity: 0.012,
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
    particles: ['#6C8DB5', '#5DA6A0', '#8A80B8', '#BA9E6B', '#7C93B0'],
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
