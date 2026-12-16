/**
 * Unified Continuous Token-Streaming & Real-Time Logprobs Evolution Engine
 *
 * - Drives EVERY text token sequentially with brisk, fluid LLM decoding cadence (~240–290ms/token)
 * - Realistic entropy variety across rounds: high-confidence peaks (~70–82%), close 2-way races (~48–58%),
 *   and 3-way splits (~40–49%) — never a robotic repeating template
 * - Fixed 4 candidate slots per round (labels & slot colors stay stable throughout a round)
 * - Exact softmax normalization (probabilities always sum to 1.0)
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
  /** Rival slot that surges early before being overtaken */
  earlyRivalSlot: number;
  /** Secondary rival slot for authentic 2-way / 3-way race variety */
  runnerUpSlot: number;
  /** Final winning logit strength (varied per token: sharp peak vs close race) */
  finalBoost: number;
  /** Final runner-up logit (creates realistic close races on some tokens, clean separation on others) */
  runnerUpFinal: number;
  /** Early rival surge amplitude */
  rivalPeak: number;
  /** Per-slot continuous phase & gentle organic flow frequency */
  phases: number[];
  freqs: number[];
}

export interface FooterStreamPlan {
  seed: number;
  tokens: StreamToken[];
  footballLaunchSec: number;
  footballImpactSec: number;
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
  const runnerUpSlot = otherSlots[(earlyIdx + 1) % otherSlots.length];

  // Intense, realistic LLM decoding archetypes — high vertical drama!
  const archetype = rng();
  let finalBoost: number;
  let runnerUpFinal: number;
  if (archetype < 0.55) {
    // High-confidence decisive surge (~78–91% winner towering to top!)
    finalBoost = 3.05 + rng() * 0.85;
    runnerUpFinal = 0.25 + rng() * 0.35;
  } else if (archetype < 0.85) {
    // Fierce 2-way duel (~62–74% winner vs ~20–30% runner-up)
    finalBoost = 2.45 + rng() * 0.55;
    runnerUpFinal = 1.25 + rng() * 0.35;
  } else {
    // Tense 3-way clash (~52–64% winner)
    finalBoost = 2.05 + rng() * 0.45;
    runnerUpFinal = 1.1 + rng() * 0.3;
  }

  return {
    id,
    zone,
    text,
    startSec,
    lockSec,
    slots,
    targetSlot,
    earlyRivalSlot,
    runnerUpSlot,
    finalBoost,
    runnerUpFinal,
    // Strong early rival spike (~60–76%) so the overtake feels genuinely fierce!
    rivalPeak: 2.35 + rng() * 0.85,
    phases: slots.map(() => rng() * Math.PI * 2),
    freqs: slots.map(() => 7.5 + rng() * 4.5),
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
  let cursor = 0.05;
  let prevTarget = -1;

  const pushSeq = (
    id: string,
    zone: StreamToken['zone'],
    text: string,
    baseDuration: number,
    decoys: string[]
  ) => {
    // Natural micro-variation in token cadence (like real variable-speed token streaming!)
    const duration = Number((baseDuration + (rng() - 0.5) * 0.05).toFixed(3));
    const tk = makeToken(id, zone, text, cursor, cursor + duration, decoys, rng, prevTarget);
    tokens.push(tk);
    prevTarget = tk.targetSlot;
    cursor += duration;
  };

  // STAGE 1: Brand Lockup (brisk, organic 250–295ms cadence)
  ['Z', 'X', 'J', 'C'].forEach((ch, idx) => {
    const decoys = UPPER_POOL.filter((c) => c !== ch)
      .sort(() => rng() - 0.5)
      .slice(0, 3);
    pushSeq(`en-${idx}`, 'brand-en', ch, 0.265, decoys);
  });

  ['松', '鹤', '猫', '院'].forEach((ch, idx) => {
    const decoys = [...(CJK_POOLS[ch] ?? ['云', '山', '风'])].sort(() => rng() - 0.5).slice(0, 3);
    pushSeq(`zh-${idx}`, 'brand-zh', ch, 0.285, decoys);
  });

  const tibParts = tibetanGreeting.includes('བདེ') ? ['བཀྲ་ཤིས་', 'བདེ་ལེགས'] : [tibetanGreeting];
  tibParts.forEach((seg, idx) => {
    const decoys = ['བཀྲ་ལེགས་', 'བདེ་ཤིས་', 'འགྲུལ་བཞུད་'];
    pushSeq(`tib-${idx}`, 'tibetan', seg, 0.26, decoys);
  });

  // STAGE 2: Utility Links & Emails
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
    pushSeq(u.id, 'utility', u.text, 0.245, decoys);
  });

  // STAGE 3: Football impacts ZXJC.'s period right at stage boundary
  const footballImpactSec = cursor + 0.04;
  const footballLaunchSec = footballImpactSec - 0.52;
  cursor = footballImpactSec + 0.05;

  // STAGE 4 (FINAL CLIMAX): "I've got a long way to go."
  const mottoWords = ["I've", 'got', 'a', 'long', 'way', 'to', 'go.'];
  mottoWords.forEach((word, idx) => {
    const decoys = [...(MOTTO_ALT[word] ?? ['open', 'road', 'path'])].sort(() => rng() - 0.5).slice(0, 3);
    pushSeq(`motto-${idx}`, 'motto', word, 0.275, decoys);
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
 * Evaluates a fluid, non-mechanical probability distribution across 4 FIXED slots.
 * - Continuous organic logit flow (zero freeze-frame stiffness)
 * - Realistic entropy variety (high-confidence, 2-way race, 3-way split)
 */
export function sampleLiveDistribution(
  token: StreamToken,
  tSec: number,
  isHoverPreview = false
): LiveDistributionSnapshot {
  const duration = Math.max(0.16, token.lockSec - token.startSec);
  const progress = isHoverPreview
    ? 1
    : Math.max(0, Math.min(1, (tSec - token.startSec) / duration));

  const earlySurge = isHoverPreview
    ? 0
    : Math.sin(Math.min(1, progress / 0.54) * Math.PI);
  const midChallenge = isHoverPreview
    ? 0
    : smoothstep(0.14, 0.32, progress) * (1 - smoothstep(0.40, 0.62, progress));
  const targetSurge = isHoverPreview ? 1 : smoothstep(0.18, 0.58, progress);
  const isLocked = isHoverPreview || progress >= 0.78;

  const logits = token.slots.map((_, i) => {
    const breath = isHoverPreview
      ? 0
      : Math.sin(tSec * token.freqs[i] + token.phases[i]) * 0.34 * (1 - targetSurge * 0.8);

    if (i === token.targetSlot) {
      return -0.2 + targetSurge * token.finalBoost + breath;
    }
    if (i === token.earlyRivalSlot) {
      return earlySurge * token.rivalPeak - targetSurge * 0.5 + breath;
    }
    if (i === token.runnerUpSlot) {
      return midChallenge * 1.45 + targetSurge * token.runnerUpFinal + breath;
    }
    return -0.35 - targetSurge * 0.65 + breath;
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
