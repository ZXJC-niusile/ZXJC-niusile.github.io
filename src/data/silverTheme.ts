/**
 * Gallery Ivory V3 — Centralized Site-Wide Art Direction & Color System
 *
 * Clean, luminous museum-ivory canvas (#F8F6F0) with deep ink typography (#20211E),
 * ultramarine links (#2549BD), vermilion kinetic highlights (#DF5035),
 * and disciplined violet / glacier-blue / amber-gold art accents.
 */

export const GALLERY_IVORY = {
  // 1. Global Canvas & Structural Surfaces
  canvas: '#F8F6F0',
  canvasSubtle: '#EFECE4',
  surfaceCrisp: '#FCFBF7',
  surfaceGlass: 'rgba(248, 246, 240, 0.88)',

  // 2. Typography & Rules
  ink: '#20211E',
  inkSecondary: '#41433F',
  muted: '#6A6B65',
  hairline: 'rgba(32, 33, 30, 0.12)',
  hairlineStrong: 'rgba(32, 33, 30, 0.24)',

  // 3. Art & Interactive Accents
  ultramarine: '#2549BD',
  ultramarineSoft: 'rgba(37, 73, 189, 0.10)',
  vermilion: '#DF5035',
  vermilionSoft: 'rgba(223, 80, 53, 0.12)',
  violet: '#7952B3',
  glacierBlue: '#9ABFDB',
  amberGold: '#C99D46',

  // 4. Research Classification Accents
  researchPublished: '#2549BD',
  researchUnderReview: '#B63C27',
  researchReadingNotes: '#7952B3',
} as const;
