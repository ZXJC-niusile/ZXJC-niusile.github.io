/**
 * Unified Dynamic Token-Streaming & Real-Time Logprobs Evolution Engine
 *
 * - Drives EVERY text token (ZXJC, 松鹤猫院, Tibetan, Motto, Utility links)
 * - Computes live competing probability distributions at 60fps so the histogram
 *   bars, candidate ordering, highlight state, and displayed token stay 100% locked together.
 * - Sequence:
 *     1. ZXJC (without ".") + 松鹤猫院 + Tibetan stream in
 *     2. Football flies in and stamps ZXJC.'s period "."
 *     3. Post-impact wave streams "I've got a long way to go." + Utility links
 *     4. Cyclist keeps cruising endlessly along the scrolling road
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
  isTarget: boolean;
  isLeader: boolean;
}

export interface StreamToken {
  id: string;
  zone: 'brand-en' | 'brand-zh' | 'tibetan' | 'motto' | 'utility';
  text: string;
  startSec: number;
  lockSec: number;
  /** Top-4 candidate pool: index 0 is always the true target, indices 1..3 are rivals */
  pool: string[];
  /** Per-candidate deterministic oscillation phases & frequencies for organic competition */
  phases: number[];
  freqs: number[];
  /** Base target winning logit strength after convergence */
  finalBoost: number;
}

export interface FooterStreamPlan {
  seed: number;
  tokens: StreamToken[];
  /** Time (sec) when brand finishes and football launches toward ZXJC.'s period */
  footballLaunchSec: number;
  /** Time (sec) when football impacts ZXJC.'s period "." */
  footballImpactSec: number;
  /** Time (sec) when "I've got a long way to go." + utility links finish streaming */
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
  "I've": ["We've", "I'll", 'Still'],
  got: ['run', 'walk', 'ride'],
  a: ['the', 'one', 'my'],
  long: ['wide', 'far', 'open'],
  way: ['road', 'path', 'mile'],
  to: ['yet', 'left', 'for'],
  'go.': ['run.', 'ride.', 'move.'],
};
const UTILITY_ALT: Record<string, string[]> = {
  'GitHub ↗': ['git.pull', 'repo.io', 'code.sh'],
  'Google Scholar ↗': ['cite.pub', 'paper.db', 'arxiv.id'],
  'jiancuozhaxi@bistu.edu.cn': ['mail.send()', 'ping@bistu', 'msg.compose'],
  '2632590648@qq.com': ['qq.mail()', '26325@qq', 'ping.qq'],
  '© 2026 松鹤猫院 · ZXJC': ['colophon.26', 'brand.seal', '2026.end'],
  '返回顶部 ↑': ['scroll(0)', 'top.jump', 'up.vec'],
  'Top ↑': ['scroll(0)', 'top.jump', 'up.vec'],
};

function makeToken(
  id: string,
  zone: StreamToken['zone'],
  text: string,
  startSec: number,
  lockSec: number,
  decoys: string[],
  rng: () => number
): StreamToken {
  const pool = [text, ...decoys.slice(0, 3)];
  const phases = pool.map(() => rng() * Math.PI * 2);
  const freqs = pool.map((_, i) => (i === 0 ? 6.2 : 7.0 + rng() * 4.5));
  return {
    id,
    zone,
    text,
    startSec,
    lockSec,
    pool,
    phases,
    freqs,
    finalBoost: 2.3 + rng() * 0.9,
  };
}

export function buildFooterStreamPlan(
  seed: number,
  locale: 'zh' | 'en',
  academicEmail: string,
  personalEmail: string,
  tibetanGreeting: string,
  year: number
): FooterStreamPlan {
  const rng = createRng(seed);
  const tokens: StreamToken[] = [];

  // STAGE 1: Brand Lockup (0.18s -> 2.95s) — leaves ZXJC.'s period "." empty for the football!
  ['Z', 'X', 'J', 'C'].forEach((ch, idx) => {
    const decoys = UPPER_POOL.filter((c) => c !== ch)
      .sort(() => rng() - 0.5)
      .slice(0, 3);
    const startSec = 0.18 + idx * 0.34;
    tokens.push(makeToken(`en-${idx}`, 'brand-en', ch, startSec, startSec + 0.58, decoys, rng));
  });

  ['松', '鹤', '猫', '院'].forEach((ch, idx) => {
    const decoys = [...(CJK_POOLS[ch] ?? ['云', '山', '风'])].sort(() => rng() - 0.5).slice(0, 3);
    const startSec = 1.08 + idx * 0.36;
    tokens.push(makeToken(`zh-${idx}`, 'brand-zh', ch, startSec, startSec + 0.6, decoys, rng));
  });

  const tibParts = tibetanGreeting.includes('བདེ') ? ['བཀྲ་ཤིས་', 'བདེ་ལེགས'] : [tibetanGreeting];
  tibParts.forEach((seg, idx) => {
    const decoys = ['བཀྲ་ལེགས་', 'བདེ་ཤིས་', 'འགྲུལ་བཞུད་'];
    const startSec = 2.22 + idx * 0.34;
    tokens.push(makeToken(`tib-${idx}`, 'tibetan', seg, startSec, startSec + 0.52, decoys, rng));
  });

  // STAGE 2: Utility Links & Emails stream BEFORE the football impact & final motto! (2.78s -> 4.75s)
  const topLabel = locale === 'zh' ? '返回顶部 ↑' : 'Top ↑';
  const copyLabel = `© ${year} 松鹤猫院 · ZXJC`;
  const utilities: Array<{ id: string; text: string }> = [
    { id: 'u-github', text: 'GitHub ↗' },
    { id: 'u-scholar', text: 'Google Scholar ↗' },
    { id: 'u-email', text: academicEmail },
    { id: 'u-qq', text: personalEmail },
    { id: 'u-copy', text: copyLabel },
    { id: 'u-top', text: topLabel },
  ];
  utilities.forEach((u, idx) => {
    const decoys = UTILITY_ALT[u.text] ?? ['link.io', 'open()', 'ref.sh'];
    const startSec = 2.78 + idx * 0.28;
    tokens.push(makeToken(u.id, 'utility', u.text, startSec, startSec + 0.52, decoys, rng));
  });

  // STAGE 3: Football launches at 4.35s and stamps ZXJC.'s period "." at 5.05s!
  const footballLaunchSec = 4.35;
  const footballImpactSec = 5.05;

  // STAGE 4 (FINAL CLIMAX): Post-Impact -> "I've got a long way to go." streams LAST! (5.15s -> 7.75s)
  const mottoWords = ["I've", 'got', 'a', 'long', 'way', 'to', 'go.'];
  mottoWords.forEach((word, idx) => {
    const decoys = [...(MOTTO_ALT[word] ?? ['open', 'road', 'path'])].sort(() => rng() - 0.5).slice(0, 3);
    const startSec = 5.15 + idx * 0.34;
    tokens.push(makeToken(`motto-${idx}`, 'motto', word, startSec, startSec + 0.58, decoys, rng));
  });

  return {
    seed,
    tokens,
    footballLaunchSec,
    footballImpactSec,
    settledSec: 7.8,
  };
}

/**
 * Evaluates a token's live competing probability distribution at time `tSec`.
 * - During active sampling (progress 0..0.72), rivals vigorously surge & trade #1 rank
 *   so the probability bars and the displayed character stay 100% locked in sync!
 * - During convergence (progress 0.72..1.0), target surges cleanly to #1 and settles.
 */
export function sampleLiveDistribution(
  token: StreamToken,
  tSec: number,
  isHoverPreview = false
): LiveCandidateBar[] {
  const duration = Math.max(0.08, token.lockSec - token.startSec);
  const progress = isHoverPreview
    ? 1
    : Math.max(0, Math.min(1, (tSec - token.startSec) / duration));

  // Stepped quantum time gives calm, readable discrete sampling jumps (~6.5 Hz, like wenjia.me)
  const qTime = Math.floor(tSec * 6.5) / 6.5;

  // Convergence ramp: 0 during early chaos, rapidly rises after progress > 0.62
  const converge = isHoverPreview
    ? 1
    : progress < 0.58
      ? 0
      : Math.pow((progress - 0.58) / 0.42, 1.4);

  const logits = token.pool.map((_, i) => {
    const wave =
      Math.sin(qTime * token.freqs[i] + token.phases[i]) * 1.15 +
      Math.cos(qTime * (token.freqs[i] * 0.63) + token.phases[i] * 1.7) * 0.75;

    if (i === 0) {
      // Target competes early, then surges decisively to #1
      return wave * (1 - converge * 0.85) + converge * token.finalBoost;
    }
    // Rivals spike aggressively early, then decay as target locks
    return wave * (1 - converge * 0.78) + (1 - converge) * 0.35 - converge * (0.45 + i * 0.25);
  });

  const maxL = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - maxL));
  const sum = exps.reduce((a, b) => a + b, 0);

  const bars: LiveCandidateBar[] = token.pool.map((label, i) => {
    const prob = Math.max(0.01, exps[i] / sum);
    return {
      label,
      prob,
      logprob: Math.log(prob),
      isTarget: i === 0,
      isLeader: false,
    };
  });

  // Sort dynamically by live probability so bars actively reorder during competition!
  bars.sort((a, b) => b.prob - a.prob);
  if (bars.length > 0) bars[0].isLeader = true;
  return bars;
}
