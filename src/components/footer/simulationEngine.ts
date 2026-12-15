import { FOOTER_MOTION_CONFIG } from '../../data/brandConfig';

/** Deterministic mulberry32 PRNG for reproducible Replay & fresh Resample */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface TokenCandidate {
  token: string;
  /** Normalized probability in (0, 1], sums to 1 across candidates in a slot */
  prob: number;
  /** Natural log probability ln(prob) <= 0 */
  logprob: number;
  /** Stepped vertical rank level (0 = highest, 4 = lowest) for discrete stair visualization */
  stepLevel: number;
  isWinner: boolean;
}

export interface TokenSlotSimulation {
  slotIndex: number;
  target: string;
  /** Discrete competition frames before locking target */
  jumpFrames: TokenCandidate[][];
  /** Final settled probability distribution (winner = target) */
  finalCandidates: TokenCandidate[];
}

export interface RolloutBranchNode {
  id: string;
  stageIndex: number;
  branchIndex: number;
  char: string;
  score: number;
  /** Vertical lane offset (-1 = upper branch, 0 = main trunk, +1 = lower branch) */
  lane: number;
  /** Whether this branch is pruned/abandoned or chosen */
  status: 'chosen' | 'pruned' | 'backtrack';
}

export interface RolloutStageSimulation {
  stageIndex: number;
  targetChar: string;
  nodes: RolloutBranchNode[];
  /** Index of the winning node inside `nodes` */
  winnerNodeId: string;
  /** Normalized cumulative rollout step position (0..1) */
  stepOffsetY: number;
}

export interface FooterSimulationData {
  seed: number;
  tokenSlots: TokenSlotSimulation[];
  rolloutStages: RolloutStageSimulation[];
  /** Slight deterministic variation in initial football launch angle/arc for Resample */
  footballArcBias: number;
}

const TOKEN_DECOY_POOLS: Record<string, string[]> = {
  Z: ['A', 'S', 'M', 'K', 'N', 'V', 'R', 'Q'],
  X: ['Y', 'K', 'H', 'E', 'T', 'V', 'N', 'Z'],
  J: ['I', 'L', 'G', 'T', 'P', 'R', 'Y', 'K'],
  C: ['G', 'O', 'S', 'D', 'E', 'Q', 'K', 'R'],
};

const ROLLOUT_DECOY_POOLS: Record<string, string[]> = {
  松: ['竹', '梅', '柏', '林', '山', '青'],
  鹤: ['云', '羽', '鹿', '舟', '风', '影'],
  猫: ['狸', '庭', '茶', '星', '书', '影'],
  院: ['居', '馆', '轩', '舍', '亭', '斋'],
};

function pickDistinct<T>(pool: T[], count: number, rng: () => number): T[] {
  const copy = [...pool];
  const out: T[] = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

/** Softmax over logits -> strictly normalized probabilities + natural logprobs */
function normalizeLogits(logits: number[]): Array<{ prob: number; logprob: number }> {
  const maxL = Math.max(...logits);
  const exps = logits.map((l) => Math.exp(l - maxL));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => {
    const prob = Math.max(1e-4, e / sum);
    return { prob, logprob: Math.log(prob) };
  });
}

export function buildTokenSlot(slotIndex: number, target: string, rng: () => number): TokenSlotSimulation {
  const decoys = pickDistinct(
    TOKEN_DECOY_POOLS[target] ?? ['A', 'B', 'D', 'E'],
    FOOTER_MOTION_CONFIG.tokens.candidatesPerSlot - 1,
    rng
  );
  const tokens = [target, ...decoys];

  // Build 4 discrete competition frames where logits shift and candidates jump in rank
  const jumpFrames: TokenCandidate[][] = [];
  const steps = FOOTER_MOTION_CONFIG.tokens.jumpStepsPerSlot;

  for (let s = 0; s < steps; s++) {
    const progress = s / (steps - 1);
    const logits = tokens.map((_tok, idx) => {
      if (idx === 0) {
        // Target starts competitive and pulls decisively ahead by final step
        return 0.4 + progress * 2.15 + (rng() - 0.5) * (0.8 * (1 - progress));
      }
      return 0.55 - progress * 0.45 + (rng() - 0.5) * (1.25 - progress * 0.4);
    });
    const dist = normalizeLogits(logits);
    const combined = tokens.map((tok, i) => ({
      token: tok,
      prob: dist[i].prob,
      logprob: dist[i].logprob,
      stepLevel: 0,
      isWinner: false,
    }));
    combined.sort((a, b) => b.prob - a.prob);
    combined.forEach((c, rank) => {
      c.stepLevel = rank;
      c.isWinner = s === steps - 1 ? c.token === target : rank === 0;
    });
    jumpFrames.push(combined);
  }

  // Ensure final frame strictly has target as #1 winner
  const finalCandidates = jumpFrames[jumpFrames.length - 1];
  const winnerIdx = finalCandidates.findIndex((c) => c.token === target);
  if (winnerIdx > 0) {
    const [w] = finalCandidates.splice(winnerIdx, 1);
    finalCandidates.unshift(w);
    finalCandidates.forEach((c, rank) => {
      c.stepLevel = rank;
      c.isWinner = rank === 0;
    });
  }

  return {
    slotIndex,
    target,
    jumpFrames,
    finalCandidates,
  };
}

export function buildFooterSimulation(seed: number): FooterSimulationData {
  const rng = createRng(seed);

  const tokenSlots = FOOTER_MOTION_CONFIG.tokens.target.map((target, idx) =>
    buildTokenSlot(idx, target, rng)
  );

  const rolloutStages: RolloutStageSimulation[] = FOOTER_MOTION_CONFIG.rollout.target.map(
    (targetChar, stageIndex) => {
      const decoys = pickDistinct(ROLLOUT_DECOY_POOLS[targetChar] ?? ['云', '山'], 2, rng);
      const upperFirst = rng() > 0.5;
      const lanes = upperFirst ? [-1, 0, 1] : [1, 0, -1];
      const winnerLane = stageIndex % 2 === 0 ? 0 : rng() > 0.5 ? -0.35 : 0.35;

      const nodes: RolloutBranchNode[] = [
        {
          id: `r-${stageIndex}-0`,
          stageIndex,
          branchIndex: 0,
          char: decoys[0],
          score: Number((0.42 + rng() * 0.24).toFixed(2)),
          lane: lanes[0],
          status: 'pruned',
        },
        {
          id: `r-${stageIndex}-1`,
          stageIndex,
          branchIndex: 1,
          char: targetChar,
          score: Number((0.84 + rng() * 0.13).toFixed(2)),
          lane: winnerLane,
          status: 'chosen',
        },
        {
          id: `r-${stageIndex}-2`,
          stageIndex,
          branchIndex: 2,
          char: decoys[1],
          score: Number((0.36 + rng() * 0.28).toFixed(2)),
          lane: lanes[2],
          status: stageIndex === 1 || stageIndex === 2 ? 'backtrack' : 'pruned',
        },
      ];

      return {
        stageIndex,
        targetChar,
        nodes,
        winnerNodeId: `r-${stageIndex}-1`,
        stepOffsetY: Number(((rng() - 0.5) * 14).toFixed(1)),
      };
    }
  );

  return {
    seed,
    tokenSlots,
    rolloutStages,
    footballArcBias: (rng() - 0.5) * 28,
  };
}

export function formatSeedHex(seed: number): string {
  return (seed >>> 0).toString(16).toUpperCase().padStart(4, '0').slice(-4);
}
