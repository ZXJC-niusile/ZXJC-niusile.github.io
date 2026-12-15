/**
 * Life Archive & Irregular Photographic Collage Data
 *
 * All 39 authentic Messi & Argentina photographs live in public/images/life/.
 * Future free-floating life entries (football essays, cycling logs, travel fragments,
 * handwritten notes) append to LIFE_ARCHIVE_ENTRIES without imposing uniform cards.
 */

export interface LifeCollagePhoto {
  id: string;
  src: string;
  width: number;
  height: number;
  ratio: number;
  depth: 0 | 1 | 2;
  rotateDeg: number;
  widthScale: number;
  shiftX: number;
  overlapY: number;
}

export interface LifeArchiveEntry {
  id: string;
  kind: 'photo-essay' | 'field-note' | 'cycling-log' | 'football-memory' | 'travel-fragment';
  date: string;
  title: { zh: string; en: string };
  href: string;
}

export const LIFE_ARCHIVE_ENTRIES: LifeArchiveEntry[] = [];

export const LIFE_COLLAGE_PHOTOS: LifeCollagePhoto[] = [
  { id: 'messi-01', src: '/images/life/messi-01.webp', width: 768, height: 960, ratio: 0.8, depth: 2, rotateDeg: -2.2, widthScale: 1.08, shiftX: -6, overlapY: 0 },
  { id: 'messi-02', src: '/images/life/messi-02.webp', width: 960, height: 960, ratio: 1.0, depth: 0, rotateDeg: 1.4, widthScale: 0.94, shiftX: 8, overlapY: 0 },
  { id: 'messi-03', src: '/images/life/messi-03.webp', width: 960, height: 960, ratio: 1.0, depth: 1, rotateDeg: -0.8, widthScale: 1.14, shiftX: -10, overlapY: 0 },
  { id: 'messi-04', src: '/images/life/messi-04.webp', width: 768, height: 960, ratio: 0.8, depth: 2, rotateDeg: 2.1, widthScale: 0.98, shiftX: 5, overlapY: 0 },
  { id: 'messi-05', src: '/images/life/messi-05.webp', width: 768, height: 960, ratio: 0.8, depth: 1, rotateDeg: -1.6, widthScale: 1.05, shiftX: -4, overlapY: 0 },
  { id: 'messi-06', src: '/images/life/messi-06.webp', width: 768, height: 960, ratio: 0.8, depth: 0, rotateDeg: 0.9, widthScale: 0.92, shiftX: 10, overlapY: -18 },
  { id: 'messi-07', src: '/images/life/messi-07.webp', width: 720, height: 960, ratio: 0.75, depth: 2, rotateDeg: -2.5, widthScale: 1.12, shiftX: -8, overlapY: -24 },
  { id: 'messi-08', src: '/images/life/messi-08.webp', width: 720, height: 960, ratio: 0.75, depth: 1, rotateDeg: 1.8, widthScale: 1.02, shiftX: 6, overlapY: -10 },
  { id: 'messi-09', src: '/images/life/messi-09.webp', width: 960, height: 852, ratio: 1.127, depth: 0, rotateDeg: -1.1, widthScale: 0.96, shiftX: -5, overlapY: -16 },
  { id: 'messi-10', src: '/images/life/messi-10.webp', width: 960, height: 960, ratio: 1.0, depth: 1, rotateDeg: 0.6, widthScale: 1.1, shiftX: 9, overlapY: -26 },
  { id: 'messi-11', src: '/images/life/messi-11.webp', width: 960, height: 960, ratio: 1.0, depth: 2, rotateDeg: -1.9, widthScale: 0.95, shiftX: -7, overlapY: -14 },
  { id: 'messi-12', src: '/images/life/messi-12.webp', width: 960, height: 740, ratio: 1.297, depth: 0, rotateDeg: 2.3, widthScale: 1.08, shiftX: 4, overlapY: -8 },
  { id: 'messi-13', src: '/images/life/messi-13.webp', width: 772, height: 960, ratio: 0.804, depth: 1, rotateDeg: -0.5, widthScale: 0.94, shiftX: -9, overlapY: -22 },
  { id: 'messi-14', src: '/images/life/messi-14.webp', width: 960, height: 640, ratio: 1.5, depth: 2, rotateDeg: -2.2, widthScale: 1.14, shiftX: -6, overlapY: -12 },
  { id: 'messi-15', src: '/images/life/messi-15.webp', width: 720, height: 960, ratio: 0.75, depth: 0, rotateDeg: 1.4, widthScale: 0.98, shiftX: 8, overlapY: -28 },
  { id: 'messi-16', src: '/images/life/messi-16.webp', width: 540, height: 960, ratio: 0.562, depth: 1, rotateDeg: -0.8, widthScale: 1.05, shiftX: -10, overlapY: -6 },
  { id: 'messi-17', src: '/images/life/messi-17.webp', width: 960, height: 956, ratio: 1.004, depth: 2, rotateDeg: 2.1, widthScale: 0.92, shiftX: 5, overlapY: -18 },
  { id: 'messi-18', src: '/images/life/messi-18.webp', width: 960, height: 956, ratio: 1.004, depth: 1, rotateDeg: -1.6, widthScale: 1.12, shiftX: -4, overlapY: -24 },
  { id: 'messi-19', src: '/images/life/messi-19.webp', width: 444, height: 960, ratio: 0.463, depth: 0, rotateDeg: 0.9, widthScale: 1.02, shiftX: 10, overlapY: -10 },
  { id: 'messi-20', src: '/images/life/messi-20.webp', width: 540, height: 960, ratio: 0.562, depth: 2, rotateDeg: -2.5, widthScale: 0.96, shiftX: -8, overlapY: -16 },
  { id: 'messi-21', src: '/images/life/messi-21.webp', width: 768, height: 960, ratio: 0.8, depth: 1, rotateDeg: 1.8, widthScale: 1.1, shiftX: 6, overlapY: -26 },
  { id: 'messi-22', src: '/images/life/messi-22.webp', width: 768, height: 960, ratio: 0.8, depth: 0, rotateDeg: -1.1, widthScale: 0.95, shiftX: -5, overlapY: -14 },
  { id: 'messi-23', src: '/images/life/messi-23.webp', width: 960, height: 960, ratio: 1.0, depth: 1, rotateDeg: 0.6, widthScale: 1.08, shiftX: 9, overlapY: -8 },
  { id: 'messi-24', src: '/images/life/messi-24.webp', width: 960, height: 960, ratio: 1.0, depth: 2, rotateDeg: -1.9, widthScale: 0.94, shiftX: -7, overlapY: -22 },
  { id: 'messi-25', src: '/images/life/messi-25.webp', width: 768, height: 960, ratio: 0.8, depth: 0, rotateDeg: 2.3, widthScale: 1.14, shiftX: 4, overlapY: -12 },
  { id: 'messi-26', src: '/images/life/messi-26.webp', width: 640, height: 960, ratio: 0.667, depth: 1, rotateDeg: -0.5, widthScale: 0.98, shiftX: -9, overlapY: -28 },
  { id: 'messi-27', src: '/images/life/messi-27.webp', width: 790, height: 960, ratio: 0.823, depth: 2, rotateDeg: -2.2, widthScale: 1.05, shiftX: -6, overlapY: -6 },
  { id: 'messi-28', src: '/images/life/messi-28.webp', width: 960, height: 934, ratio: 1.028, depth: 0, rotateDeg: 1.4, widthScale: 0.92, shiftX: 8, overlapY: -18 },
  { id: 'messi-29', src: '/images/life/messi-29.webp', width: 720, height: 960, ratio: 0.75, depth: 1, rotateDeg: -0.8, widthScale: 1.12, shiftX: -10, overlapY: -24 },
  { id: 'messi-30', src: '/images/life/messi-30.webp', width: 960, height: 710, ratio: 1.352, depth: 2, rotateDeg: 2.1, widthScale: 1.02, shiftX: 5, overlapY: -10 },
  { id: 'messi-31', src: '/images/life/messi-31.webp', width: 960, height: 654, ratio: 1.468, depth: 1, rotateDeg: -1.6, widthScale: 0.96, shiftX: -4, overlapY: -16 },
  { id: 'messi-32', src: '/images/life/messi-32.webp', width: 960, height: 813, ratio: 1.181, depth: 0, rotateDeg: 0.9, widthScale: 1.1, shiftX: 10, overlapY: -26 },
  { id: 'messi-33', src: '/images/life/messi-33.webp', width: 960, height: 960, ratio: 1.0, depth: 2, rotateDeg: -2.5, widthScale: 0.95, shiftX: -8, overlapY: -14 },
  { id: 'messi-34', src: '/images/life/messi-34.webp', width: 960, height: 928, ratio: 1.034, depth: 1, rotateDeg: 1.8, widthScale: 1.08, shiftX: 6, overlapY: -8 },
  { id: 'messi-35', src: '/images/life/messi-35.webp', width: 960, height: 928, ratio: 1.034, depth: 0, rotateDeg: -1.1, widthScale: 0.94, shiftX: -5, overlapY: -22 },
  { id: 'messi-36', src: '/images/life/messi-36.webp', width: 768, height: 960, ratio: 0.8, depth: 1, rotateDeg: 0.6, widthScale: 1.14, shiftX: 9, overlapY: -12 },
  { id: 'messi-37', src: '/images/life/messi-37.webp', width: 960, height: 641, ratio: 1.498, depth: 2, rotateDeg: -1.9, widthScale: 0.98, shiftX: -7, overlapY: -28 },
  { id: 'messi-38', src: '/images/life/messi-38.webp', width: 960, height: 639, ratio: 1.502, depth: 0, rotateDeg: 2.3, widthScale: 1.05, shiftX: 4, overlapY: -6 },
  { id: 'messi-39', src: '/images/life/messi-39.webp', width: 960, height: 843, ratio: 1.139, depth: 1, rotateDeg: -0.5, widthScale: 0.92, shiftX: -9, overlapY: -18 },
];
