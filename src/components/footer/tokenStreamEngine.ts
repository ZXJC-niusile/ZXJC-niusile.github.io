/**
 * Unified Continuous Token-Streaming & Real-Time Logprobs Evolution Engine
 *
 * - Drives EVERY text token (ZXJC, 松鹤猫院, Tibetan, Utility links, Motto)
 * - Fixed 4 candidate slots per round (labels & slot colors stay stable throughout a round)
 * - Smooth continuous logit competition with real lead overtakes (winner can occupy any slot 0..3)
 * - Exact softmax normalization (probabilities always sum to 1.0, realistic winning share ~52–74%)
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
  slotIndex: number;
  label: string;
  prob: number;
  isTarget: boolean;
  isLeader: boolean;
}

export interface LiveDistributionSnapshot {
  bars: LiveCandidateBar[];
  leaderSlot: number;
  targetSlot: number;
  progress: number;
  isLocked: boolean;
}

export interface StreamToken {
  id: string;
  zone: 'brand-en' | 'brand-zh' | 'tibetan' | 'motto' | 'utility';
  text: string;
  startSec: number;
  lockSec: number;
  /** Fixed 4 candidate labels in stable slot order 0..3 */
  slots: string[];
  /** Which slot (0..3) holds the true target token for this round */
  targetSlot: number;
  /** Which rival slot surges early so a real lead overtake happens mid-round */
  earlyRivalSlot: number;
  /** Per-slot deterministic phase offsets for smooth continuous competition */
  phases: number[];
  /** Per-slot continuous angular frequencies (rad/s) */
  freqs: number[];
  /** Target winning logit boost (calibrated so final winner lands realistically around 52–74%) */
  finalBoost: number;
}

export interface FooterStreamPlan {
  seed: number;
  tokens: StreamToken[];
  /** Time (sec) when brand finishes and football launches toward ZXJC.'s period */
  footballLaunchSec: number;
  /** Time (sec) when football impacts ZXJC.'s period "." */
  footballImpactSec: number;
  /** Time (sec) when "I've got a long way to go." finishes streaming */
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
  // Place target in any of the 4 slots (0..3) deterministically so winner isn't always bar #1
  const targetSlot = Math.floor(rng() * 4);
  const rivals = decoys.slice(0, 3);
  const slots: string[] = new Array(4);
  let rIdx = 0;
  for (let i = 0; i < 4; i++) {
    slots[i] = i === targetSlot ? text : rivals[rIdx++];
  }

  // Pick a distinct rival slot that leads early before target overtakes it
  const rivalCandidates = [0, 1, 2, 3].filter((i) => i !== targetSlot);
  const earlyRivalSlot = rivalCandidates[Math.floor(rng() * rivalCandidates.length)];

  const phases = slots.map(() => rng() * Math.PI * 2);
  const freqs = slots.map(() => 6.5 + rng() * 4.5);

  return {
    id,
    zone,
    text,
    startSec,
    lockSec,
    slots,
    targetSlot,
    earlyRivalSlot,
    phases,
    freqs,
    // Calibrated so softmax winner settles realistically around 54–74% (never artificially 100%)
    finalBoost: 1.55 + rng() * 0.65,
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

  // STAGE 1: Brand Lockup (0.08s -> 1.82s), each round 280–360ms
  ['Z', 'X', 'J', 'C'].forEach((ch, idx) => {
    const decoys = UPPER_POOL.filter((c) => c !== ch)
      .sort(() => rng() - 0.5)
      .slice(0, 3);
    const startSec = 0.08 + idx * 0.2;
    tokens.push(makeToken(`en-${idx}`, 'brand-en', ch, startSec, startSec + 0.34, decoys, rng));
  });

  ['松', '鹤', '猫', '院'].forEach((ch, idx) => {
    const decoys = [...(CJK_POOLS[ch] ?? ['云', '山', '风'])].sort(() => rng() - 0.5).slice(0, 3);
    const startSec = 0.66 + idx * 0.21;
    tokens.push(makeToken(`zh-${idx}`, 'brand-zh', ch, startSec, startSec + 0.36, decoys, rng));
  });

  const tibParts = tibetanGreeting.includes('བདེ') ? ['བཀྲ་ཤིས་', 'བདེ་ལེགས'] : [tibetanGreeting];
  tibParts.forEach((seg, idx) => {
    const decoys = ['བཀྲ་ལེགས་', 'བདེ་ཤིས་', 'འགྲུལ་བཞུད་'];
    const startSec = 1.32 + idx * 0.2;
    tokens.push(makeToken(`tib-${idx}`, 'tibetan', seg, startSec, startSec + 0.32, decoys, rng));
  });

  // STAGE 2: Utility Links & Emails stream BEFORE football impact & final motto (1.68s -> 2.95s)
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
    const startSec = 1.68 + idx * 0.18;
    tokens.push(makeToken(u.id, 'utility', u.text, startSec, startSec + 0.31, decoys, rng));
  });

  // STAGE 3: Football launches at 2.62s and stamps ZXJC.'s period "." at 3.18s
  const footballLaunchSec = 2.62;
  const footballImpactSec = 3.18;

  // STAGE 4 (FINAL CLIMAX): Post-Impact -> "I've got a long way to go." streams LAST (3.24s -> 4.80s)
  const mottoWords = ["I've", 'got', 'a', 'long', 'way', 'to', 'go.'];
  mottoWords.forEach((word, idx) => {
    const decoys = [...(MOTTO_ALT[word] ?? ['open', 'road', 'path'])].sort(() => rng() - 0.5).slice(0, 3);
    const startSec = 3.24 + idx * 0.2;
    tokens.push(makeToken(`motto-${idx}`, 'motto', word, startSec, startSec + 0.35, decoys, rng));
  });

  return {
    seed,
    tokens,
    footballLaunchSec,
    footballImpactSec,
    settledSec: 4.82,
  };
}

/**
 * Evaluates a token's smooth, continuous probability distribution across its 4 FIXED slots.
 * - Zero quantization stutter, zero per-frame random jitter, zero slot reordering.
 * - Early rival leads first, then target smoothly overtakes and locks during the final ~70ms.
 */
export function sampleLiveDistribution(
  token: StreamToken,
  tSec: number,
  isHoverPreview = false
): LiveDistributionSnapshot {
  const duration = Math.max(0.18, token.lockSec - token.startSec);
  const progress = isHoverPreview
    ? 1
    : Math.max(0, Math.min(1, (tSec - token.startSec) / duration));

  // Smooth C1 S-curve for target overtaking rival (progress 0.35 -> 0.82)
  const overtakeU = isHoverPreview ? 1 : Math.max(0, Math.min(1, (progress - 0.32) / 0.5));
  const converge = overtakeU * overtakeU * (3 - 2 * overtakeU);

  // Early rival surge curve (peaks around progress 0.24, smoothly yields by 0.68)
  const rivalBell = isHoverPreview ? 0 : Math.sin(Math.min(1, progress / 0.72) * Math.PI);

  // Final ~70ms of each round enters lock feedback state
  const isLocked = isHoverPreview || progress >= 0.8;

  const logits = token.slots.map((_, i) => {
    // Gentle continuous wave (damped to 0 as token locks — no jitter!)
    const wave =
      (Math.sin(tSec * token.freqs[i] + token.phases[i]) * 0.42 +
        Math.cos(tSec * (token.freqs[i] * 0.58) + token.phases[i] * 1.4) * 0.24) *
      (1 - converge * 0.88);

    if (i === token.targetSlot) {
      return wave + converge * token.finalBoost - (1 - converge) * 0.15;
    }
    if (i === token.earlyRivalSlot) {
      return wave + rivalBell * 0.92 - converge * 0.18;
    }
    return wave - 0.12 - converge * (0.28 + (i % 2) * 0.18);
  });

  const maxL = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - maxL));
  const sum = exps.reduce((a, b) => a + b, 0);

  let leaderSlot = token.targetSlot;
  let maxProb = -1;
  const bars: LiveCandidateBar[] = token.slots.map((label, i) => {
    const prob = exps[i] / sum;
    if (prob > maxProb) {
      maxProb = prob;
      leaderSlot = i;
    }
    return {
      slotIndex: i,
      label,
      prob,
      isTarget: i === token.targetSlot,
      isLeader: false,
    };
  });

  if (bars[leaderSlot]) bars[leaderSlot].isLeader = true;

  return {
    bars,
    leaderSlot,
    targetSlot: token.targetSlot,
    progress,
    isLocked,
  };
}
