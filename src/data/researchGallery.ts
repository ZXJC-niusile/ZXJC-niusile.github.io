import type { BilingualText } from './profile';
import { SILVER_EDITORIAL } from './silverTheme';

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
  paper: 'transparent',
  paperCard: SILVER_EDITORIAL.surfaceCrisp,
  ink: SILVER_EDITORIAL.ink,
  cobalt: SILVER_EDITORIAL.ultramarine,
  vermilion: SILVER_EDITORIAL.coral,
  acidLime: SILVER_EDITORIAL.champagne,
  icePoster: SILVER_EDITORIAL.iceBlueTint,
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
  figureWidth?: number;
  figureHeight?: number;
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
    figureUrl: '/images/research/ammr-bench-fig2.webp',
    figureWidth: 2252,
    figureHeight: 870,
    figureAlt: {
      zh: 'AMMR-Bench 论文 Figure 2：基准构建与评测流水线总览',
      en: 'AMMR-Bench Figure 2: Benchmark construction (top) and evaluation pipeline (bottom)',
    },
    figureCaption: {
      zh: 'FIG. 02 · 基准构建与评测流水线',
      en: 'FIG. 02 · Benchmark Construction & Evaluation Pipeline',
    },
    surfaceHex: RESEARCH_GALLERY_PALETTE.paperCard,
    inkHex: RESEARCH_GALLERY_PALETTE.ink,
    mutedInkHex: '#656B78',
    borderHex: '#17191F',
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
    figureUrl: '/images/research/csc-2026-fig1.webp',
    figureWidth: 1404,
    figureHeight: 665,
    figureAlt: {
      zh: 'CSC 2026 论文 Fig. 1：基于奖励驱动的多智能体生物仿真决策优化框架',
      en: 'CSC 2026 Fig. 1: Overview of the proposed reward-driven decision optimization framework',
    },
    figureCaption: {
      zh: 'FIG. 01 · 奖励驱动决策优化框架',
      en: 'FIG. 01 · Reward-Driven Decision Optimization Framework',
    },
    surfaceHex: RESEARCH_GALLERY_PALETTE.icePoster,
    inkHex: RESEARCH_GALLERY_PALETTE.ink,
    mutedInkHex: '#3B4559',
    borderHex: '#17191F',
    layoutVariant: 'editorial-poster',
    desktopGridClass: 'lg:col-span-5',
    offsetYDesktopPx: 54,
    breathPeriodSec: 8.8,
    breathPhaseSec: 2.9,
    driftAmpPx: 14,
    driftPeriodSec: 10.2,
    driftPhaseSec: 3.1,
    scrollSpeed: 1.15,
    externalLabel: 'Springer DOI',
  },
  'cui-2026-ieee-smc-llmpafl': {
    id: 'cui-2026-ieee-smc-llmpafl',
    issueNo: 'NO. 03',
    figureUrl: '/images/research/ieee-smc-2026-fig1.webp',
    figureWidth: 1086,
    figureHeight: 791,
    figureAlt: {
      zh: 'IEEE SMC 2026 论文 Fig. 1：LLMPAFL 语句级软件故障定位框架',
      en: 'IEEE SMC 2026 Fig. 1: The Framework of LLMPAFL',
    },
    figureCaption: {
      zh: 'FIG. 01 · LLMPAFL 语句级故障定位框架',
      en: 'FIG. 01 · The Framework of LLMPAFL',
    },
    surfaceHex: RESEARCH_GALLERY_PALETTE.cobalt,
    inkHex: '#F2F3F5',
    mutedInkHex: '#CFD9FA',
    borderHex: '#17191F',
    layoutVariant: 'editorial-monolith',
    desktopGridClass: 'lg:col-span-9 lg:col-start-3',
    offsetYDesktopPx: 14,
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
