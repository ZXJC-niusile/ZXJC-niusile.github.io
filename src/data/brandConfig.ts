import { GALLERY_IVORY } from './silverTheme';

/**
 * Centralized Brand Icon, Global Header, and Generative Footer Visual Config
 *
 * Future Doll-Icon Swap:
 * To replace the current personal avatar with the finished 3D doll front-portrait,
 * simply update `BRAND_ICON_CONFIG.activeVariant` or its asset paths below.
 * Header, Favicon, Web Manifest, and Open Graph metadata all read from this module.
 */

export interface BrandIconSet {
  /** High-DPI header avatar (recommended 256x256 WebP/PNG) */
  headerAvatar: string;
  /** Fallback original full-resolution avatar */
  fallbackAvatar: string;
  /** Multi-size ICO (16, 32, 48) */
  faviconIco: string;
  favicon16: string;
  favicon32: string;
  favicon48: string;
  appleTouchIcon: string;
  favicon192: string;
  favicon512: string;
  manifest: string;
  alt: { zh: string; en: string };
}

export const BRAND_ICON_CONFIG = {
  /** Switch to 'doll' in the future once the 3D doll portrait icon is finalized */
  activeVariant: 'avatar' as 'avatar' | 'doll',
  headerAvatarPx: 42,
  /** Corner radius ratio (~24% of side length -> 10px at 42px) */
  headerAvatarRadiusPx: 10,
  variants: {
    avatar: {
      headerAvatar: '/icons/brand-avatar-256.webp',
      fallbackAvatar: '/img/avatar.jpg',
      faviconIco: '/favicon.ico',
      favicon16: '/icons/favicon-16.png',
      favicon32: '/icons/favicon-32.png',
      favicon48: '/icons/favicon-48.png',
      appleTouchIcon: '/icons/apple-touch-icon.png',
      favicon192: '/icons/favicon-192.png',
      favicon512: '/icons/favicon-512.png',
      manifest: '/site.webmanifest',
      alt: {
        zh: '松鹤猫院 · ZXJC 个人头像',
        en: '松鹤猫院 · ZXJC Personal Avatar',
      },
    },
    doll: {
      headerAvatar: '/icons/brand-avatar-256.webp',
      fallbackAvatar: '/img/avatar.jpg',
      faviconIco: '/favicon.ico',
      favicon16: '/icons/favicon-16.png',
      favicon32: '/icons/favicon-32.png',
      favicon48: '/icons/favicon-48.png',
      appleTouchIcon: '/icons/apple-touch-icon.png',
      favicon192: '/icons/favicon-192.png',
      favicon512: '/icons/favicon-512.png',
      manifest: '/site.webmanifest',
      alt: {
        zh: '松鹤猫院 · ZXJC 玩偶标识',
        en: '松鹤猫院 · ZXJC Doll Brand Mark',
      },
    },
  } satisfies Record<'avatar' | 'doll', BrandIconSet>,
} as const;

export function getActiveBrandIcons(): BrandIconSet {
  return BRAND_ICON_CONFIG.variants[BRAND_ICON_CONFIG.activeVariant];
}

export const HEADER_CONFIG = {
  desktopHeightPx: 70,
  mobileHeightPx: 62,
  /** Distance from top (px) before leaving State 1 (At Top transparent) */
  topThresholdPx: 24,
  /** Minimum scroll delta (px) before hiding/showing to prevent trackpad jitter */
  hideDeltaPx: 14,
  showDeltaPx: 10,
  /** Never auto-hide until user has scrolled at least this far down */
  minHideScrollY: 96,
} as const;

export const FOOTER_PALETTE = {
  paper: GALLERY_IVORY.canvas,
  paperSoft: GALLERY_IVORY.surfaceCrisp,
  ink: GALLERY_IVORY.ink,
  inkMuted: GALLERY_IVORY.muted,
  cobalt: GALLERY_IVORY.ultramarine,
  vermilion: GALLERY_IVORY.vermilion,
  acidLime: GALLERY_IVORY.glacierBlue,
  champagne: GALLERY_IVORY.amberGold,
  violet: GALLERY_IVORY.violet,
  hairline: GALLERY_IVORY.hairline,
  hairlineStrong: GALLERY_IVORY.hairlineStrong,
} as const;

export const FOOTER_MOTION_CONFIG = {
  timeline: {
    activationEnd: 0.65,
    tokenStart: 0.65,
    tokenStepSec: 0.62,
    rolloutStart: 1.25,
    rolloutStepSec: 0.82,
    footballStart: 4.45,
    footballImpact: 5.18,
    persistentStart: 5.55,
  },
  tokens: {
    target: ['Z', 'X', 'J', 'C'] as const,
    candidatesPerSlot: 5,
    jumpStepsPerSlot: 4,
  },
  rollout: {
    target: ['松', '鹤', '猫', '院'] as const,
    branchesPerStep: 3,
  },
  football: {
    radiusPx: 18,
    gravityPx: 1180,
    restitution: 0.66,
    groundFriction: 0.982,
    airDrag: 0.996,
    sleepVelocityPx: 14,
    impactParticleCount: 24,
  },
  cycling: {
    baseCruiseSpeed: 64,
    hoverSpeedMultiplier: 1.55,
    sprintBoost: 150,
    maxSpeed: 290,
    sprintDecayRate: 0.72,
    terrainAmplitude: 11,
  },
  breathing: {
    latinPeriodSec: 7.2,
    cjkPeriodSec: 8.8,
  },
} as const;
