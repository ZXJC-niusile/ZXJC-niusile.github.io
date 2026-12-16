/**
 * Unified Continuous Token-Streaming & Real-Time Logprobs Evolution Engine
 *
 * - Drives EVERY text token sequentially (zero mid-round hijacking!) so every token
 *   completes its full causal arc on the 4-bar probability chart:
 *     1. Early rival surge (lead at ~50–62%)
 *     2. Mid-round overtake (target surges past rival)
 *     3. Decisive winner lock (~68–84%, non-winners drop to ~5–14% and dim to 35% for ~70ms)
 * - Fixed 4 candidate slots per round (labels & slot colors stay stable throughout a round)
 * - Exact softmax normalization (probabilities always sum to 1.0, realistic winning share)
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
  /** Rival slot that surges ahead in Beat 1 before being overtaken */
  earlyRivalSlot: number;
  /** Secondary rival slot that challenges briefly in Beat 2 */
  midRivalSlot: number;
  /** Target winning logit strength (lands realistically at 66–84%, never artificially 100%) */
  finalBoost: number;
  /** Early rival surge strength */
  rivalPeak: number;
}

export interface FooterStreamPlan {
  seed: number;
  tokens: StreamToken[];
  /** Time (sec) when football launches toward ZXJC.'s period */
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
  rng: () => number,
  prevTargetSlot: number
): StreamToken {
  // Ensure consecutive rounds rarely win in the exact same slot so the visual focus visibly jumps across bars
  let targetSlot = Math.floor(rng() * 4);
  if (targetSlot === prevTargetSlot) {
    targetSlot = (targetSlot + 1 + Math.floor(rng() * 3)) % 4;
  }

  const rivals = decoys.slice(0, 3);
  const slots: string[] = new Array(4);
  let rIdx = 0;
  for (let i = 0; i < 4; i++) {
    slots[i] = i === targetSlot ? text : rivals[rIdx++];
  }

  const otherSlots = [0, 1, 2, 3].filter((i) => i !== targetSlot);
  const earlyIdx = Math.floor(rng() * otherSlots.length);
  const earlyRivalSlot = otherSlots[earlyIdx];
  const midRivalSlot = otherSlots[(earlyIdx + 1) % otherSlots.length];

  return {
    id,
    zone,
    text,
    startSec,
    lockSec,
    slots,
    targetSlot,
    earlyRivalSlot,
    midRivalSlot,
    // Calibrated so softmax winner lands realistically at ~68–84% (tall, authoritative bar without hitting 100%)
    finalBoost: 2.65 + rng() * 0.75,
    rivalPeak: 1.85 + rng() * 0.55,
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
  let cursor = 0.06;
  let prevTarget = -1;

  const pushSeq = (
    id: string,
    zone: StreamToken['zone'],
    text: string,
    duration: number,
    decoys: string[]
  ) => {
    const tk = makeToken(id, zone, text, cursor, cursor + duration, decoys, rng, prevTarget);
    tokens.push(tk);
    prevTarget = tk.targetSlot;
    cursor += duration;
  };

  // STAGE 1: Brand Lockup (sequential 320–360ms rounds -> clear early rival surge + dramatic overtake + 75ms winner lock)
  ['Z', 'X', 'J', 'C'].forEach((ch, idx) => {
    const decoys = UPPER_POOL.filter((c) => c !== ch)
      .sort(() => rng() - 0.5)
      .slice(0, 3);
    pushSeq(`en-${idx}`, 'brand-en', ch, 0.34, decoys);
  });

  ['松', '鹤', '猫', '院'].forEach((ch, idx) => {
    const decoys = [...(CJK_POOLS[ch] ?? ['云', '山', '风'])].sort(() => rng() - 0.5).slice(0, 3);
    pushSeq(`zh-${idx}`, 'brand-zh', ch, 0.36, decoys);
  });

  const tibParts = tibetanGreeting.includes('བདེ') ? ['བཀྲ་ཤིས་', 'བདེ་ལེགས'] : [tibetanGreeting];
  tibParts.forEach((seg, idx) => {
    const decoys = ['བཀྲ་ལེགས་', 'བདེ་ཤིས་', 'འགྲུལ་བཞུད་'];
    pushSeq(`tib-${idx}`, 'tibetan', seg, 0.32, decoys);
  });

  // STAGE 2: Utility Links & Emails stream BEFORE football impact & final motto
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
  utilities.forEach((u) => {
    const decoys = UTILITY_ALT[u.text] ?? ['link.io', 'open()', 'ref.sh'];
    pushSeq(u.id, 'utility', u.text, 0.28, decoys);
  });

  // STAGE 3: Football launches cleanly while last utility tokens finish and impacts ZXJC.'s period right at stage boundary
  const footballImpactSec = cursor + 0.04;
  const footballLaunchSec = footballImpactSec - 0.54;
  cursor = footballImpactSec + 0.06;

  // STAGE 4 (FINAL CLIMAX): Post-Impact -> "I've got a long way to go." streams LAST!
  const mottoWords = ["I've", 'got', 'a', 'long', 'way', 'to', 'go.'];
  mottoWords.forEach((word, idx) => {
    const decoys = [...(MOTTO_ALT[word] ?? ['open', 'road', 'path'])].sort(() => rng() - 0.5).slice(0, 3);
    pushSeq(`motto-${idx}`, 'motto', word, 0.34, decoys);
  });

  return {
    seed,
    tokens,
    footballLaunchSec,
    footballImpactSec,
    settledSec: Number((cursor + 0.04).toFixed(2)),
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a token's dramatic, realistic 3-beat probability evolution across its 4 FIXED slots:
 *   Beat 1 (0.00 -> 0.34): Early rival surges sharply (~48–62%) while target trails (~18–26%)
 *   Beat 2 (0.34 -> 0.74): Target counter-surges & decisively overtakes the rival
 *   Beat 3 (0.74 -> 1.00): Winner locks cleanly at ~68–84% while rivals collapse to ~4–14%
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

  // Beat 1: Early rival surge (strong peak around progress=0.18, collapses cleanly by 0.52)
  const earlySurge = isHoverPreview
    ? 0
    : smoothstep(0.0, 0.12, progress) * (1 - smoothstep(0.24, 0.52, progress));

  // Beat 2: Secondary rival brief challenge around progress=0.30
  const midChallenge = isHoverPreview
    ? 0
    : smoothstep(0.14, 0.30, progress) * (1 - smoothstep(0.38, 0.60, progress));

  // Beat 3: Decisive target overtake & lock (0.20 -> 0.60, leaving full ~130ms for bar height to reach 70–84%)
  const targetSurge = isHoverPreview ? 1 : smoothstep(0.20, 0.60, progress);

  // Final ~75ms of each round holds winner lock feedback (non-winners dim cleanly to 35%)
  const isLocked = isHoverPreview || progress >= 0.76;

  const logits = token.slots.map((_, i) => {
    if (i === token.targetSlot) {
      return -0.25 + targetSurge * token.finalBoost;
    }
    if (i === token.earlyRivalSlot) {
      return earlySurge * token.rivalPeak - targetSurge * 0.45;
    }
    if (i === token.midRivalSlot) {
      return midChallenge * 0.85 - targetSurge * 0.55;
    }
    // 4th slot stays low baseline with slight dip as winner consolidates
    return -0.35 - targetSurge * 0.65;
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
