/**
 * Silver Editorial V2 — Centralized Site-Wide Art Direction & Color System
 *
 * Separates:
 * 1. Global Canvas & UI Surfaces (Silver White / Light Silver Grey)
 * 2. Typography Hierarchy (Graphite Black / Titanium Grey)
 * 3. Art & Interactive Accents (Ultramarine Blue / Ice Crystal Blue / Coral Red / Champagne Gold)
 * 4. Semantic Status & Editorial Classification Colors
 *
 * Authentic media (39 Messi photos, paper figures, org brand logos, avatar) retain their true colors.
 */

export const SILVER_EDITORIAL = {
  // 1. Global Canvas & Structural Surfaces
  canvas: '#F2F3F5',
  canvasSubtle: '#E3E6EB',
  surfaceCrisp: '#FAFBFD',
  surfaceGlass: 'rgba(242, 243, 245, 0.86)',

  // 2. Typography & Rules
  ink: '#17191F',
  inkSecondary: '#2E323D',
  muted: '#656B78',
  hairline: 'rgba(23, 25, 31, 0.11)',
  hairlineStrong: 'rgba(23, 25, 31, 0.22)',

  // 3. Art & Interactive Accents
  ultramarine: '#4055D8',
  ultramarineSoft: 'rgba(64, 85, 216, 0.10)',
  iceBlue: '#A7BAF2',
  iceBlueTint: '#E2E9FC',
  coral: '#E65B46',
  coralSoft: 'rgba(230, 91, 70, 0.12)',
  champagne: '#D6B77A',
  champagneTint: '#F2EAD9',
} as const;
