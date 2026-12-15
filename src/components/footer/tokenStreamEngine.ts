/**
 * Unified Token-Streaming & Candidate Convergence Engine
 *
 * Drives EVERY text element in the Footer (giant brand, Chinese rollout, Tibetan colophon,
 * hero motto, and small utility links) through a single continuous fluid wave:
 *   uncommitted (low-opacity live candidate shimmer)
 *   -> active focus (highlighted sampling competition)
 *   -> committed (crisp, permanent final text)
 */

export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LiveCandidateBar {
  label: string;
  prob: number;
  logprob: number;
  isWinner: boolean;
}

export interface StreamToken {
  id: string;
  zone: 'brand-en' | 'brand-zh' | 'tibetan' | 'motto' | 'utility';
  text: string;
  /** Time (sec) when this token becomes active focus */
  startSec: number;
  /** Time (sec) when this token commits to its final text */
  lockSec: number;
  /** Plausible candidate strings cycled while uncommitted or actively sampling */
  candidates: string[];
  /** Simulated normalized top-4 probabilities + natural log(p) for the ephemeral micro sparkbar */
  distribution: LiveCandidateBar[];
}

export interface FooterStreamPlan {
  seed: number;
  tokens: StreamToken[];
  /** Time (sec) when all tokens EXCEPT the final period "." are committed */
  preImpactSec: number;
  /** Time (sec) when the football slams the final period "." */
  impactSec: number;
  /** Time (sec) when everything settles into calm steady state */
  settledSec: number;
}

const UPPER_POOL = ['A', 'K', 'M', 'S', 'R', 'V', 'N', 'E', 'T', 'Q', 'G', 'D'];
const CJK_POOLS: Record<string, string[]> = {
  松: ['竹', '梅', '柏', '青', '林'],
  鹤: ['云', '羽', '鹿', '舟', '风'],
  猫: ['狸', '庭', '茶', '星', '影'],
  院: ['居', '馆', '轩', '舍', '斋'],
};
const MOTTO_ALT: Record<string, string[]> = {
  "I've": ["We've", "I'll", 'Still', 'Keep'],
  got: ['run', 'walk', 'ride', 'find'],
  a: ['the', 'one', 'my', 'an'],
  long: ['wide', 'far', 'deep', 'open'],
  way: ['road', 'path', 'mile', 'line'],
  to: ['yet', 'left', 'for', 'on'],
  go: ['run', 'ride', 'move', 'grow'],
};
const UTILITY_ALT: Record<string, string[]> = {
  'GitHub ↗': ['git.pull', 'repo.io', 'code.sh', 'src.dev'],
  'Google Scholar ↗': ['cite.pub', 'paper.db', 'arxiv.id', 'ref.org'],
  'jiancuozhaxi@bistu.edu.cn': ['mail.send()', 'ping@bistu', 'msg.compose', 'addr.edu'],
  '© 2026 松鹤猫院 · ZXJC': ['© 2026 ████ · ████', 'colophon.26', 'brand.seal', '2026.end'],
  '返回顶部 ↑': ['scroll(0)', 'top.jump', 'goto.00', 'up.vec'],
  'Top ↑': ['scroll(0)', 'top.jump', 'goto.00', 'up.vec'],
};

function makeDistribution(target: string, decoys: string[], rng: () => number): LiveCandidateBar[] {
  const labels = [target, ...decoys.slice(0, 3)];
  const logits = labels.map((_, i) => (i === 0 ? 1.85 + rng() * 0.9 : -0.2 + rng() * 1.1));
  const maxL = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - maxL));
  const sum = exps.reduce((a, b) => a + b, 0);
  return labels.map((label, i) => {
    const prob = Math.max(1e-3, exps[i] / sum);
    return {
      label,
      prob,
      logprob: Math.log(prob),
      isWinner: i === 0,
    };
  });
}

function scrambleLike(text: string, rng: () => number): string[] {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789._';
  const out: string[] = [];
  for (let k = 0; k < 4; k++) {
    let s = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === ' ' || ch === '.' || ch === '@' || ch === '↗' || ch === '↑') {
        s += ch;
      } else {
        s += chars[Math.floor(rng() * chars.length)];
      }
    }
    out.push(s);
  }
  return out;
}

export function buildFooterStreamPlan(
  seed: number,
  locale: 'zh' | 'en',
  academicEmail: string,
  tibetanGreeting: string,
  year: number
): FooterStreamPlan {
  const rng = createRng(seed);
  const tokens: StreamToken[] = [];

  // 1. Oversized English Brand: Z X J C (0.15s -> 1.15s, fast fluid overlapping cadence)
  const brandEn = ['Z', 'X', 'J', 'C'];
  brandEn.forEach((ch, idx) => {
    const decoys = UPPER_POOL.filter((c) => c !== ch)
      .sort(() => rng() - 0.5)
      .slice(0, 4);
    const startSec = 0.14 + idx * 0.22;
    const lockSec = startSec + 0.34;
    tokens.push({
      id: `en-${idx}`,
      zone: 'brand-en',
      text: ch,
      startSec,
      lockSec,
      candidates: decoys,
      distribution: makeDistribution(ch, decoys, rng),
    });
  });

  // 2. Chinese Brand (Rollout convergence): 松 鹤 猫 院 (overlapping from 0.72s -> 1.92s)
  const brandZh = ['松', '鹤', '猫', '院'];
  brandZh.forEach((ch, idx) => {
    const decoys = [...(CJK_POOLS[ch] ?? ['云', '山', '风', '影'])].sort(() => rng() - 0.5);
    const startSec = 0.72 + idx * 0.24;
    const lockSec = startSec + 0.38;
    tokens.push({
      id: `zh-${idx}`,
      zone: 'brand-zh',
      text: ch,
      startSec,
      lockSec,
      candidates: decoys,
      distribution: makeDistribution(ch, decoys, rng),
    });
  });

  // 3. Tibetan Colophon (1.45s -> 2.05s)
  const tibParts = ['བཀྲ་ཤིས་', 'བདེ་ལེགས'];
  const tibActual = tibetanGreeting.includes('བདེ') ? tibParts : [tibetanGreeting];
  tibActual.forEach((seg, idx) => {
    const decoys = ['བཀྲ་ལེགས་', 'བདེ་ཤིས་', 'སྨོན་ལམ་', 'འགྲུལ་བཞུད་'];
    const startSec = 1.48 + idx * 0.24;
    const lockSec = startSec + 0.34;
    tokens.push({
      id: `tib-${idx}`,
      zone: 'tibetan',
      text: seg,
      startSec,
      lockSec,
      candidates: decoys,
      distribution: makeDistribution(seg, decoys, rng),
    });
  });

  // 4. Hero Motto: "I've got a long way to go" (1.82s -> 3.45s, deliberately STOPPING before the final ".")
  const mottoWords = ["I've", 'got', 'a', 'long', 'way', 'to', 'go'];
  mottoWords.forEach((word, idx) => {
    const decoys = [...(MOTTO_ALT[word] ?? scrambleLike(word, rng))].sort(() => rng() - 0.5);
    const startSec = 1.82 + idx * 0.21;
    const lockSec = startSec + 0.32;
    tokens.push({
      id: `motto-${idx}`,
      zone: 'motto',
      text: word,
      startSec,
      lockSec,
      candidates: decoys,
      distribution: makeDistribution(word, decoys, rng),
    });
  });

  // 5. Utility Links & Small Text — ALSO streamed! (overlapping from 2.35s -> 3.68s)
  const topLabel = locale === 'zh' ? '返回顶部 ↑' : 'Top ↑';
  const copyLabel = `© ${year} 松鹤猫院 · ZXJC`;
  const utilities: Array<{ id: string; text: string }> = [
    { id: 'u-github', text: 'GitHub ↗' },
    { id: 'u-scholar', text: 'Google Scholar ↗' },
    { id: 'u-email', text: academicEmail },
    { id: 'u-copy', text: copyLabel },
    { id: 'u-top', text: topLabel },
  ];
  utilities.forEach((u, idx) => {
    const decoys = UTILITY_ALT[u.text] ?? scrambleLike(u.text, rng);
    const startSec = 2.35 + idx * 0.22;
    const lockSec = startSec + 0.3;
    tokens.push({
      id: u.id,
      zone: 'utility',
      text: u.text,
      startSec,
      lockSec,
      candidates: decoys,
      distribution: makeDistribution(u.text, decoys, rng),
    });
  });

  return {
    seed,
    tokens,
    preImpactSec: 3.68,
    impactSec: 4.32,
    settledSec: 4.9,
  };
}

/** Picks the live shimmering text for a token at time `tSec` */
export function resolveTokenDisplay(
  token: StreamToken,
  tSec: number,
  shimmerTick: number
): {
  text: string;
  state: 'uncommitted' | 'active' | 'committed';
} {
  if (tSec >= token.lockSec) {
    return { text: token.text, state: 'committed' };
  }
  if (tSec >= token.startSec) {
    const progress = (tSec - token.startSec) / Math.max(0.05, token.lockSec - token.startSec);
    // Converge on final candidate in the last 28% of the active window
    if (progress > 0.72) {
      return { text: token.text, state: 'active' };
    }
    const idx = Math.abs(shimmerTick + token.id.charCodeAt(token.id.length - 1)) % token.candidates.length;
    return { text: token.candidates[idx], state: 'active' };
  }
  // Uncommitted: continuously shimmer through low-opacity candidate pool
  const idx =
    Math.abs(Math.floor(shimmerTick * 0.7) + token.id.charCodeAt(0) + token.id.charCodeAt(token.id.length - 1)) %
    token.candidates.length;
  return { text: token.candidates[idx], state: 'uncommitted' };
}
