import type { BilingualText } from './profile';

export type ResearchCategory = 'published' | 'under-review' | 'reading-notes';

export type GalleryLayoutVariant =
  | 'hero-figure-top'
  | 'editorial-poster'
  | 'editorial-monolith';

/**
 * Contemporary Science Magazine Color System
 * Fixed semantic classification accents + free per-cover editorial surface colors.
 */
export const RESEARCH_GALLERY_PALETTE = {
  paper: '#F1EEE5',
  paperCard: '#FAF8F2',
  ink: '#19222C',
  cobalt: '#2848D7',
  vermilion: '#F45B34',
  acidLime: '#D3E84D',
} as const;

export const CATEGORY_META: Record<
  ResearchCategory,
  {
    colorHex: string;
    onColorHex: string;
    label: BilingualText;
    shortTag: string;
  }
> = {
  published: {
    colorHex: RESEARCH_GALLERY_PALETTE.cobalt,
    onColorHex: '#F7F9FF',
    label: { zh: '已发表 · Published', en: 'Published' },
    shortTag: 'PUBLISHED',
  },
  'under-review': {
    colorHex: RESEARCH_GALLERY_PALETTE.vermilion,
    onColorHex: '#FFFDFB',
    label: { zh: '在投 · Under Review', en: 'Under Review' },
    shortTag: 'UNDER REVIEW',
  },
  'reading-notes': {
    colorHex: RESEARCH_GALLERY_PALETTE.acidLime,
    onColorHex: RESEARCH_GALLERY_PALETTE.ink,
    label: { zh: '阅读笔记 · Reading Notes', en: 'Reading Notes' },
    shortTag: 'READING NOTES',
  },
};

export interface ResearchGalleryTuning {
  breathIntensity: number; // multiplier (default 1.0)
  driftAmplitudeScale: number; // multiplier (default 1.0)
  parallaxScale: number; // multiplier (default 1.0)
  speedScale: number; // multiplier (default 1.0)
}

export const DEFAULT_RESEARCH_GALLERY_TUNING: ResearchGalleryTuning = {
  breathIntensity: 1.0,
  driftAmplitudeScale: 1.0,
  parallaxScale: 1.0,
  speedScale: 1.0,
};

export interface ResearchGalleryVisualConfig {
  /** Matches PublicationEntry.id (or future reading note ID) */
  id: string;
  issueNo: string;
  /** Real paper main figure path (undefined = crisp pure typographic editorial cover fallback) */
  figureUrl?: string;
  figureAlt?: BilingualText;
  figureCaption?: BilingualText;
  /** Free cover surface & ink colors independent of semantic category color */
  surfaceHex: string;
  inkHex: string;
  mutedInkHex: string;
  borderHex: string;
  /** Layout variant for asymmetric magazine rhythm */
  layoutVariant: GalleryLayoutVariant;
  /** Deterministic desktop 12-column grid placement */
  desktopGridClass: string;
  /** Initial asymmetric vertical offset (px) on desktop */
  offsetYDesktopPx: number;
  /** Kinetic parameters (independent per cover for alternating rhythm) */
  breathPeriodSec: number;
  breathPhaseSec: number;
  driftAmpPx: number;
  driftPeriodSec: number;
  driftPhaseSec: number;
  /** Differentiated scroll speed multiplier (e.g. 0.85x, 1.15x, 0.95x) */
  scrollSpeed: number;
  /** Concise venue/link CTA label */
  externalLabel: string;
}

/**
 * Curated deterministic visual configs for the 3 authentic papers.
 * Adding future papers or reading notes only requires appending entries here + publications.ts.
 */
export const RESEARCH_GALLERY_VISUALS: Record<string, ResearchGalleryVisualConfig> = {
  'ammr-bench-2026': {
    id: 'ammr-bench-2026',
    issueNo: 'NO. 01',
    figureUrl: '/images/research/ammr-bench-execution.png',
    figureAlt: {
      zh: 'AMMR-Bench 论文执行与冷启动回读评测架构主图（M1 Full Context / M2 Retrieval / M3 Same-Plan Replay）',
      en: 'AMMR-Bench execution & cold-readback evaluation architecture figure (M1 Full context, M2 Retrieval, M3 Same-plan replay)',
    },
    figureCaption: {
      zh: 'FIG. 01 · 执行与冷读回验协议（M1 / M2 / M3）',
      en: 'FIG. 01 · Execution & Cold Readback Protocol (M1 / M2 / M3)',
    },
    surfaceHex: RESEARCH_GALLERY_PALETTE.paperCard,
    inkHex: RESEARCH_GALLERY_PALETTE.ink,
    mutedInkHex: '#4E5A68',
    borderHex: '#19222C',
    layoutVariant: 'hero-figure-top',
    desktopGridClass: 'lg:col-span-7',
    offsetYDesktopPx: 0,
    breathPeriodSec: 7.4,
    breathPhaseSec: 0.0,
    driftAmpPx: 11,
    driftPeriodSec: 8.6,
    driftPhaseSec: 0.0,
    scrollSpeed: 0.88,
    externalLabel: 'OpenReview',
  },
  'wang-2026-reward-driven-biological-simulation': {
    id: 'wang-2026-reward-driven-biological-simulation',
    issueNo: 'NO. 02',
    surfaceHex: RESEARCH_GALLERY_PALETTE.acidLime,
    inkHex: RESEARCH_GALLERY_PALETTE.ink,
    mutedInkHex: '#2F3B30',
    borderHex: '#19222C',
    layoutVariant: 'editorial-poster',
    desktopGridClass: 'lg:col-span-5',
    offsetYDesktopPx: 68,
    breathPeriodSec: 8.8,
    breathPhaseSec: 2.9,
    driftAmpPx: 15,
    driftPeriodSec: 10.2,
    driftPhaseSec: 3.1,
    scrollSpeed: 1.15,
    externalLabel: 'Springer DOI',
  },
  'cui-2026-ieee-smc-llmpafl': {
    id: 'cui-2026-ieee-smc-llmpafl',
    issueNo: 'NO. 03',
    surfaceHex: RESEARCH_GALLERY_PALETTE.cobalt,
    inkHex: '#F5F3EC',
    mutedInkHex: '#C7D3F8',
    borderHex: '#19222C',
    layoutVariant: 'editorial-monolith',
    desktopGridClass: 'lg:col-span-8 lg:col-start-4',
    offsetYDesktopPx: 18,
    breathPeriodSec: 9.6,
    breathPhaseSec: 5.4,
    driftAmpPx: 12,
    driftPeriodSec: 9.2,
    driftPhaseSec: 5.7,
    scrollSpeed: 0.95,
    externalLabel: 'IEEE DOI',
  },
};

/**
 * Future-ready interface for Paper Reading Notes (distinct from authored papers).
 * Kept empty until the first real reading note is authored.
 */
export interface ResearchReadingNote {
  id: string;
  category: 'reading-notes';
  title: string;
  originalAuthors: string;
  venue: string;
  year: number;
  noteDate: string;
  href: string;
  figureUrl?: string;
}

export const READING_NOTES: ResearchReadingNote[] = [];
