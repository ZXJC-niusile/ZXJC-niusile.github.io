/**
 * Shared Session Token Character Reservoir
 *
 * Single source of truth for collected characters across all pages in this session:
 * - Initial capacity: 48 chars
 * - Maximum capacity: 120 chars
 * - Persisted in sessionStorage ONLY on actual mutations (zero per-frame writes)
 * - Priority sampling from Footer authentic copy (ZXJC, 松鹤猫院, complete Tibetan clusters, motto, punctuation) + A-Z, a-z, 0-9
 * - Strictly Gallery Ivory V3 5-color art palette
 */

export interface ReservoirChar {
  id: number;
  glyph: string;
  color: string;
  size: number;
  angle: number;
  xNorm: number; // 0..1 horizontal resting bias inside bottle
}

export const RESERVOIR_INITIAL_COUNT = 48;
export const RESERVOIR_MAX_COUNT = 120;
export const RESERVOIR_ADD_EVENT = 'zxjc:reservoir-add';

const STORAGE_KEY = 'zxjc-token-reservoir-v1';

export const RESERVOIR_COLORS = [
  '#20211E', // Deep ink
  '#2549BD', // Ultramarine
  '#DF5035', // Vermilion
  '#7952B3', // Violet
  '#C99D46', // Amber gold
] as const;

// Priority glyphs drawn from Footer's authentic copy (with complete Tibetan grapheme clusters)
const FOOTER_PRIORITY_GLYPHS = [
  'Z', 'X', 'J', 'C', '.',
  '松', '鹤', '猫', '院',
  'བཀྲ', 'ཤིས', 'བདེ', 'ལེགས',
  'I', "'", 'v', 'e', 'g', 'o', 't', 'a', 'l', 'n', 'w', 'y',
  'G', 'i', 't', 'H', 'u', 'b', 'S', 'c', 'h', 'r',
  '2', '0', '2', '6', '·', '↗',
] as const;

const ALPHANUM_GLYPHS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.split('');

let nextIdCounter = 1;
let memoryCache: ReservoirChar[] | null = null;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeChar(rng: () => number): ReservoirChar {
  // 72% priority from Footer authentic copy, 28% clean A-Z / a-z / 0-9
  const usePriority = rng() < 0.72;
  const pool = usePriority ? FOOTER_PRIORITY_GLYPHS : ALPHANUM_GLYPHS;
  const glyph = pool[Math.floor(rng() * pool.length)];
  const color = RESERVOIR_COLORS[Math.floor(rng() * RESERVOIR_COLORS.length)];
  const size = Math.round(12 + rng() * 12); // 12..24px
  const angle = Math.round((rng() - 0.5) * 56); // -28..+28 deg
  const xNorm = Number((0.14 + rng() * 0.72).toFixed(3));
  return {
    id: nextIdCounter++,
    glyph,
    color,
    size,
    angle,
    xNorm,
  };
}

function createInitialPool(): ReservoirChar[] {
  const rng = mulberry32(0x20260418);
  const chars: ReservoirChar[] = [];
  for (let i = 0; i < RESERVOIR_INITIAL_COUNT; i++) {
    chars.push(makeChar(rng));
  }
  return chars;
}

function readFromStorage(): ReservoirChar[] {
  if (typeof window === 'undefined') return createInitialPool();
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ReservoirChar[];
      if (Array.isArray(parsed)) {
        const clamped = parsed.slice(0, RESERVOIR_MAX_COUNT);
        let maxId = 0;
        for (const c of clamped) {
          if (typeof c.id === 'number' && c.id > maxId) maxId = c.id;
        }
        nextIdCounter = Math.max(nextIdCounter, maxId + 1);
        return clamped;
      }
    }
  } catch {
    // sessionStorage unavailable (private mode) -> fallback to in-memory pool
  }
  const initial = createInitialPool();
  writeToStorage(initial);
  return initial;
}

function writeToStorage(chars: ReservoirChar[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(chars));
  } catch {
    // ignore quota / privacy errors
  }
}

export function getReservoirChars(): ReservoirChar[] {
  if (!memoryCache) {
    memoryCache = readFromStorage();
  }
  return memoryCache;
}

export function sampleFallingChars(count: number): ReservoirChar[] {
  // Ensure nextIdCounter is synced with any persisted session items
  getReservoirChars();
  const out: ReservoirChar[] = [];
  for (let i = 0; i < count; i++) {
    out.push(makeChar(Math.random));
  }
  return out;
}

export function addCharsToReservoir(incoming: ReservoirChar[]): ReservoirChar[] {
  const current = getReservoirChars();
  const space = Math.max(0, RESERVOIR_MAX_COUNT - current.length);
  if (space === 0 || incoming.length === 0) return [];

  const accepted = incoming.slice(0, space);
  memoryCache = [...current, ...accepted];
  writeToStorage(memoryCache);

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<ReservoirChar[]>(RESERVOIR_ADD_EVENT, { detail: accepted })
    );
  }
  return accepted;
}

export function consumeOneChar(): ReservoirChar | null {
  const current = getReservoirChars();
  if (current.length === 0) return null;
  const popped = current[current.length - 1];
  memoryCache = current.slice(0, -1);
  writeToStorage(memoryCache);
  return popped;
}

/**
 * Ensures at least `minNeeded` characters exist for a complete generation pass.
 * Only tops up the exact deficit; never refills the bottle to capacity.
 */
export function ensureMinChars(minNeeded: number): ReservoirChar[] {
  const current = getReservoirChars();
  const target = Math.min(RESERVOIR_MAX_COUNT, Math.max(0, minNeeded));
  if (current.length >= target) return current;

  const deficit = target - current.length;
  const topUp: ReservoirChar[] = [];
  for (let i = 0; i < deficit; i++) {
    topUp.push(makeChar(Math.random));
  }
  memoryCache = [...current, ...topUp];
  writeToStorage(memoryCache);
  return memoryCache;
}
