/**
 * Unified Color, Material & Lighting System for the Projects 3D Open Source Constellation.
 *
 * Palette anchors:
 * - Stage Base:       #F5F9FF (bright, airy canvas)
 * - Spatial Cool:     #E5F1FF (depth tint & soft fog)
 * - Tech Blue:        #3478E5 (primary accent & Datawhale / GAMMA anchor)
 * - Teal Cyan:        #30B8B1 (secondary accent & TensorLayer / ZXJC anchor)
 * - Violet Purple:    #9374E8 (tertiary accent & TsinghuaC3I anchor)
 * - Warm Gold:        #FFC76A (sparing warm highlight for metallic trims & leads)
 * - Deep Ink:         #23344D (high-contrast typography & controls)
 */

export const CONSTELLATION_THEME = {
  // Core semantic tokens
  palette: {
    stageBase: '#F5F9FF',
    spatialCool: '#E5F1FF',
    techBlue: '#3478E5',
    tealCyan: '#30B8B1',
    violetPurple: '#9374E8',
    warmGold: '#FFC76A',
    deepInk: '#23344D',
    darkTheaterBase: '#0E172A',
    darkTheaterDeep: '#162442',
  },

  // Stage CSS atmosphere backgrounds (light gallery vs focused dark theater)
  stageCss: {
    lightBackground: [
      'radial-gradient(66% 58% at 22% 40%, rgba(52, 120, 229, 0.14) 0%, rgba(229, 241, 255, 0.45) 42%, rgba(245, 249, 255, 0) 76%)',
      'radial-gradient(52% 48% at 80% 30%, rgba(48, 184, 177, 0.12) 0%, rgba(229, 241, 255, 0) 70%)',
      'radial-gradient(48% 44% at 64% 80%, rgba(147, 116, 232, 0.11) 0%, rgba(229, 241, 255, 0) 72%)',
      'radial-gradient(36% 32% at 50% 18%, rgba(255, 199, 106, 0.09) 0%, rgba(245, 249, 255, 0) 68%)',
      'linear-gradient(180deg, #F5F9FF 0%, #EDF5FF 52%, #E5F1FF 100%)',
    ].join(', '),
    darkBackground: [
      'radial-gradient(54% 48% at 50% 48%, rgba(52, 120, 229, 0.22) 0%, rgba(22, 36, 66, 0.72) 52%, rgba(14, 23, 42, 0.96) 100%)',
      'radial-gradient(42% 38% at 24% 26%, rgba(48, 184, 177, 0.10) 0%, rgba(14, 23, 42, 0) 70%)',
      'radial-gradient(40% 36% at 78% 74%, rgba(147, 116, 232, 0.12) 0%, rgba(14, 23, 42, 0) 72%)',
      'linear-gradient(180deg, #0E172A 0%, #13203A 55%, #0B1324 100%)',
    ].join(', '),
  },

  // Three.js renderer, fog, studio PMREM environment & 3-point lighting
  three: {
    toneMappingExposure: 1.02,
    brightFogColor: '#E5F1FF',
    darkFogColor: '#0E172A',
    fogDensity: 0.014,
    // Studio PMREM dome: deeper cool-slate midtone prevents milky Fresnel washout on glossy resin,
    // while crisp focused softboxes carve jewel-like highlights
    env: {
      domeBackground: '#546E94',
      topSoftbox: '#FFFFFF',
      warmKeyRibbon: '#FFF4DC',
      coolFillRibbon: '#9ED0FF',
      backRimRibbon: '#E8F3FF',
      floorBounce: '#263854',
    },
    lights: {
      hemiSky: '#F5F9FF',
      hemiGround: '#5C7498',
      hemiIntensity: 0.88,
      keyColor: '#FFFBF2',
      keyIntensity: 1.85,
      fillColor: '#7DC3FA',
      fillIntensity: 0.85,
      rimColor: '#C5E0FF',
      rimIntensity: 1.85,
      datawhaleRimColor: '#76C2FF',
      datawhaleRimIntensity: 1.65,
    },
    filaments: {
      datawhaleCore: '#3478E5',
      datawhaleGlow: '#6EB3FF',
      defaultCore: '#9374E8',
      datawhaleBead: '#E5F1FF',
      defaultBead: '#FFFFFF',
    },
    particles: ['#3478E5', '#30B8B1', '#9374E8', '#FFC76A', '#64A2F5'],
  },

  // Harmonized PBR material colors for all 6 procedural organization sculptures
  sculptures: {
    datawhale: {
      bodyColor: '#256BE0',
      bodyEmissive: '#1646A8',
      spoutColor: '#30B8B1',
      spoutEmissive: '#1B8C8A',
      pearlColor: '#F7FAFF',
      chromeColor: '#DCE9FA',
    },
    stepfun: {
      obsidian: '#1D293D',
      warmTitanium: '#EBC87A',
      porcelain: '#F5F9FF',
    },
    zxjc: {
      jadeResin: '#26A69F',
      champagneGold: '#F2C162',
      avatarEnamel: '#FFFFFF',
    },
    tensorlayer: {
      tealResin: '#219F99',
      aquaGlass: '#4FD0C9',
      brushedSilver: '#DCE7F5',
    },
    buptGamma: {
      indigoNode: '#3478E5',
      obsidianNode: '#23344D',
      cyanNode: '#30B8B1',
      coreGlass: '#7B69E6',
      platinumEdge: '#D7E3F3',
    },
    tsinghuaC3I: {
      royalPurple: '#7855D6',
      amethyst: '#9A7CF0',
      imperialGold: '#F7C45E',
    },
  },
} as const;
