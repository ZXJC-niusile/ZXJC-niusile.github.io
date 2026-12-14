/**
 * Restrained Neutral Gallery & Authentic Brand Material System
 * for the Projects 3D Open Source Constellation.
 *
 * Design principles:
 * - Warm-neutral off-white backdrop (#F7F6F2 -> #F3F5F8) seamlessly bridging the cream top navbar.
 * - Extremely subtle cool-mist / pale-aqua spatial depth (zero heavy blue/purple blotches).
 * - Authentic brand colors unified by shared diffused studio reflections and satin-ceramic material precision.
 * - No harsh white plastic hotspots or gaudy saturated metallic double-frames.
 */

export const CONSTELLATION_THEME = {
  palette: {
    stageBase: '#F7F6F2',
    spatialCool: '#EFF3F8',
    deepInk: '#243242',
    darkTheaterBase: '#111827',
    darkTheaterDeep: '#182235',
  },

  stageCss: {
    lightBackground: [
      'radial-gradient(58% 50% at 24% 42%, rgba(214, 229, 244, 0.28) 0%, rgba(247, 246, 242, 0) 70%)',
      'radial-gradient(48% 44% at 78% 36%, rgba(216, 236, 234, 0.22) 0%, rgba(247, 246, 242, 0) 68%)',
      'linear-gradient(180deg, #F7F6F2 0%, #F5F6F7 56%, #F1F4F8 100%)',
    ].join(', '),
    darkBackground: [
      'radial-gradient(52% 46% at 50% 48%, rgba(56, 98, 158, 0.18) 0%, rgba(24, 34, 53, 0.78) 54%, rgba(17, 24, 39, 0.98) 100%)',
      'linear-gradient(180deg, #111827 0%, #151E30 58%, #0E1524 100%)',
    ].join(', '),
  },

  three: {
    toneMappingExposure: 0.96,
    brightFogColor: '#F3F5F8',
    darkFogColor: '#111827',
    fogDensity: 0.011,
    // Broad, softly diffused gallery studio dome: eliminates harsh plastic specular blobs
    env: {
      domeBackground: '#C4CCD8',
      topSoftbox: '#F8F9FB',
      warmKeyRibbon: '#F7F3EA',
      coolFillRibbon: '#DDE7F2',
      backRimRibbon: '#E8EEF5',
      floorBounce: '#8A96A6',
    },
    lights: {
      hemiSky: '#FAF9F6',
      hemiGround: '#7C8899',
      hemiIntensity: 1.05,
      keyColor: '#FFFDF8',
      keyIntensity: 1.35,
      fillColor: '#C8DDF2',
      fillIntensity: 0.55,
      rimColor: '#DCE8F5',
      rimIntensity: 1.1,
      datawhaleRimColor: '#C5DCF5',
      datawhaleRimIntensity: 0.45,
    },
    filaments: {
      datawhaleCore: '#7EA2CC',
      datawhaleGlow: '#A5C4E8',
      defaultCore: '#A3B1C4',
      datawhaleBead: '#E6EFFA',
      defaultBead: '#F3F6FA',
    },
    particles: ['#8EA8C7', '#8DBAB6', '#A79EC7', '#C9B99B', '#9FB2C9'],
  },

  sculptures: {
    datawhale: {
      // Authentic calm Datawhale brand blue from official datawhalechina.png
      bodyColor: '#2569B4',
      spoutColor: '#4A8FD6',
      pearlColor: '#F8FAFC',
    },
    datawhaleParticles: {
      // Luminous, airy Datawhale brand-blue range (clear light-blue top, rich cobalt underside, never black)
      bodyDeep: '#1E58A6',
      bodyMid: '#2B72CE',
      bodyLight: '#5CA6F0',
      spoutBase: '#2BA2CC',
      spoutTip: '#5AC5E6',
      pearl: '#FFFFFF',
    },
    stepfun: {
      // Deep navy-slate body + understated satin-titanium rim + clean porcelain blocks
      obsidian: '#1C2940',
      warmTitanium: '#B8C1CE',
      porcelain: '#F4F6F9',
    },
    zxjc: {
      // Restrained soft sage-slate ceramic housing + muted hairline champagne trim (keeps avatar center stage)
      jadeResin: '#5B766E',
      champagneGold: '#C7B89C',
      avatarEnamel: '#FFFFFF',
    },
    tensorlayer: {
      // Refreshing clean brand teal (never washed-out white) + matte brushed silver
      tealResin: '#238F8C',
      aquaGlass: '#3AAEA9',
      brushedSilver: '#CED7E2',
    },
    buptGamma: {
      // Unified cool-indigo & slate-blue molecular family (zero cluttered multi-color competition)
      indigoNode: '#3B5EA3',
      obsidianNode: '#2A3B54',
      cyanNode: '#5A8EC9',
      coreGlass: '#5C73BF',
      platinumEdge: '#C7D1DE',
    },
    tsinghuaC3I: {
      // Official Tsinghua purple hero + restrained, muted antique-gold accent
      royalPurple: '#6A3F9E',
      amethyst: '#825BB5',
      imperialGold: '#C8A96E',
    },
  },
} as const;
