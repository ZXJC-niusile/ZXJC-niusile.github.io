import type { GitHubPullRequest, GitHubSnapshot } from '../../data/githubTypes';
import type { ProjectEntry } from '../../data/projects';

export type ConstellationRole = 'lead' | 'maintainer' | 'co-author' | 'contributor';

export interface PrCategoryGroup {
  category: GitHubPullRequest['category'];
  labelZh: string;
  labelEn: string;
  accent: string;
  prs: GitHubPullRequest[];
}

export interface ConstellationProject {
  id: string;
  repoFullName: string;
  name: string;
  orgId: string;
  role: ConstellationRole;
  isLeadOrMaintainer: boolean;
  mergedPrs: number;
  totalPrs: number;
  stars: number;
  forks: number;
  language: string;
  htmlUrl: string;
  slug?: string;
  taglineZh: string;
  taglineEn: string;
  colorHex: string;
  prs: GitHubPullRequest[];
  categoryGroups: PrCategoryGroup[];
}

export interface ConstellationOrg {
  id: string;
  displayName: string;
  subtitleZh: string;
  subtitleEn: string;
  logoUrl: string;
  accentHex: string;
  secondaryHex: string;
  sculptureKind: 'whale-torus' | 'jade-prism' | 'gamma-octa' | 'step-halo' | 'c3i-orbit' | 'tensor-stack';
  /** Decentralized artistic 3D rest position (x, y, z) */
  position: [number, number, number];
  /** Scale weight for visual hierarchy */
  scale: number;
  mergedPrs: number;
  totalPrs: number;
  repoCount: number;
  htmlUrl: string;
  projects: ConstellationProject[];
}

const PR_CATEGORY_ORDER: Array<{
  key: GitHubPullRequest['category'];
  zh: string;
  en: string;
  accent: string;
}> = [
  { key: 'feature', zh: '新特性 · Feature', en: 'Feature', accent: '#34d399' },
  { key: 'fix', zh: '缺陷修复 · Fix', en: 'Fix', accent: '#38bdf8' },
  { key: 'docs', zh: '文档教程 · Docs', en: 'Docs', accent: '#a78bfa' },
  { key: 'ci-test', zh: 'CI / 测试', en: 'CI & Test', accent: '#fbbf24' },
  { key: 'refactor', zh: '重构整理 · Refactor', en: 'Refactor', accent: '#f472b6' },
];

/**
 * True progressive PR count gradient with 50 / 100 / 150 PR watersheds:
 * - 0..49   PRs: Sky-Cyan (#38bdf8 -> #06b6d4)
 * - 50..99  PRs: Vivid Emerald (#10b981 -> #34d399)
 * - 100..149 PRs: Luminous Violet (#818cf8 -> #a855f7)
 * - 150+    PRs: Radiant Solar Amber (#f59e0b -> #fb7185)
 * Applies to ALL projects (including Lead/Maintainer) so PR scale is always visibly graded.
 */
function lerpRgbHex(a: [number, number, number], b: [number, number, number], t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const r = Math.round(a[0] + (b[0] - a[0]) * c);
  const g = Math.round(a[1] + (b[1] - a[1]) * c);
  const bl = Math.round(a[2] + (b[2] - a[2]) * c);
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function resolveProjectColor(_role: ConstellationRole, prCount: number): string {
  const n = Math.max(0, prCount);
  if (n < 50) {
    // 0..49: Ice Sky -> Vivid Cyan
    return lerpRgbHex([125, 211, 252], [6, 182, 212], n / 49);
  }
  if (n < 100) {
    // 50..99: Vivid Emerald -> Luminous Mint-Emerald
    return lerpRgbHex([16, 185, 129], [52, 211, 153], (n - 50) / 49);
  }
  if (n < 150) {
    // 100..149: Iris Indigo -> Vivid Violet
    return lerpRgbHex([129, 140, 248], [168, 85, 247], (n - 100) / 49);
  }
  // 150+: Solar Amber -> Radiant Coral-Gold
  return lerpRgbHex([245, 158, 11], [251, 113, 133], Math.min(1, (n - 150) / 100));
}

function buildCategoryGroups(prs: GitHubPullRequest[]): PrCategoryGroup[] {
  const byCat = new Map<GitHubPullRequest['category'], GitHubPullRequest[]>();
  for (const pr of prs) {
    const list = byCat.get(pr.category) ?? [];
    list.push(pr);
    byCat.set(pr.category, list);
  }

  const groups: PrCategoryGroup[] = [];
  for (const meta of PR_CATEGORY_ORDER) {
    const items = byCat.get(meta.key);
    if (!items || items.length === 0) continue;
    // Strictly sort newest -> oldest within each category
    items.sort((a, b) => (b.createdAt > a.createdAt ? 1 : b.createdAt < a.createdAt ? -1 : b.number - a.number));
    groups.push({
      category: meta.key,
      labelZh: meta.zh,
      labelEn: meta.en,
      accent: meta.accent,
      prs: items,
    });
  }
  return groups;
}

const ORG_ART_PRESETS: Record<
  string,
  {
    displayName: string;
    subtitleZh: string;
    subtitleEn: string;
    logoUrl: string;
    accentHex: string;
    secondaryHex: string;
    sculptureKind: ConstellationOrg['sculptureKind'];
    position: [number, number, number];
    scale: number;
    htmlUrl: string;
  }
> = {
  datawhalechina: {
    displayName: 'Datawhale',
    subtitleZh: '开源学习社区 · Start-MLLM 负责人',
    subtitleEn: 'Open-Source Learning Community · Start-MLLM Lead',
    logoUrl: '/images/orgs/datawhalechina.png',
    accentHex: '#2E82ED',
    secondaryHex: '#6EC2FF',
    sculptureKind: 'whale-torus',
    position: [-3.65, 1.08, 0.25],
    scale: 1.14,
    htmlUrl: 'https://github.com/datawhalechina',
  },
  ZXJC: {
    displayName: 'ZXJC',
    subtitleZh: '松鹤猫院 · 个人开源工程中心',
    subtitleEn: 'Songhe Maoyuan · Personal Open Source Hub',
    logoUrl: '/img/avatar.jpg',
    accentHex: '#2ECBBF',
    secondaryHex: '#FFD478',
    sculptureKind: 'jade-prism',
    position: [0.05, 0.12, 0.55],
    scale: 1.04,
    htmlUrl: 'https://github.com/ZXJC-niusile',
  },
  'BUPT-GAMMA': {
    displayName: 'BUPT-GAMMA',
    subtitleZh: '北邮 GAMMA 实验室 · GammaGL 图神经网络',
    subtitleEn: 'BUPT GAMMA Lab · GammaGL Graph Neural Networks',
    logoUrl: '/images/orgs/BUPT-GAMMA.png',
    accentHex: '#4E82F6',
    secondaryHex: '#8874FF',
    sculptureKind: 'gamma-octa',
    position: [1.38, -1.78, 0.12],
    scale: 0.98,
    htmlUrl: 'https://github.com/BUPT-GAMMA',
  },
  'stepfun-ai': {
    displayName: 'StepFun',
    subtitleZh: '阶跃星辰 · Step-Code 终端编程 Agent',
    subtitleEn: 'StepFun AI · Step-Code Terminal Coding Agent',
    logoUrl: '/images/orgs/stepfun-ai.png',
    accentHex: '#20211E',
    secondaryHex: '#EFECE4',
    sculptureKind: 'step-halo',
    position: [1.45, 2.38, -0.45],
    scale: 0.9,
    htmlUrl: 'https://github.com/stepfun-ai',
  },
  TsinghuaC3I: {
    displayName: 'TsinghuaC3I',
    subtitleZh: '清华 C3I 实验室 · MARTI 多智能体强化学习',
    subtitleEn: 'Tsinghua C3I Lab · MARTI Multi-Agent RL',
    logoUrl: '/images/orgs/TsinghuaC3I.png',
    accentHex: '#9A6DF2',
    secondaryHex: '#FFD46E',
    sculptureKind: 'c3i-orbit',
    position: [3.85, 0.35, -0.15],
    scale: 0.98,
    htmlUrl: 'https://github.com/TsinghuaC3I',
  },
  tensorlayer: {
    displayName: 'TensorLayer',
    subtitleZh: '多后端深度学习框架 · TensorLayerX',
    subtitleEn: 'Multi-Backend Deep Learning · TensorLayerX',
    logoUrl: '/images/orgs/tensorlayer.png',
    accentHex: '#22CFC9',
    secondaryHex: '#84F6F0',
    sculptureKind: 'tensor-stack',
    position: [-2.85, -1.62, -0.35],
    scale: 0.92,
    htmlUrl: 'https://github.com/tensorlayer',
  },
};

export function buildConstellationData(
  snapshot: GitHubSnapshot,
  localProjects: ProjectEntry[]
): ConstellationOrg[] {
  const projectByRepo = new Map<string, ProjectEntry>();
  for (const p of localProjects) {
    if (p.repoFullName) {
      projectByRepo.set(p.repoFullName.toLowerCase(), p);
    }
  }

  const prsByRepo = new Map<string, GitHubPullRequest[]>();
  for (const pr of snapshot.pullRequests) {
    const key = pr.repo.toLowerCase();
    const list = prsByRepo.get(key) ?? [];
    list.push(pr);
    prsByRepo.set(key, list);
  }

  const orgs: ConstellationOrg[] = [];

  // 1. Real upstream organizations from snapshot.relationGraph
  for (const orgNode of snapshot.relationGraph) {
    const preset = ORG_ART_PRESETS[orgNode.org] ?? {
      displayName: orgNode.org,
      subtitleZh: '开源协作组织',
      subtitleEn: 'Open Source Organization',
      logoUrl: '/img/avatar.jpg',
      accentHex: '#38bdf8',
      secondaryHex: '#93c5fd',
      sculptureKind: 'gamma-octa' as const,
      position: [0, 0, 0] as [number, number, number],
      scale: 0.95,
      htmlUrl: `https://github.com/${orgNode.org}`,
    };

    const projects: ConstellationProject[] = orgNode.repos.map((r) => {
      const local = projectByRepo.get(r.repo.toLowerCase());
      const prs = prsByRepo.get(r.repo.toLowerCase()) ?? [];
      const role: ConstellationRole = r.role;
      const isLeadOrMaintainer = role === 'lead';
      return {
        id: r.repo,
        repoFullName: r.repo,
        name: local?.name ?? r.name,
        orgId: orgNode.org,
        role,
        isLeadOrMaintainer,
        mergedPrs: r.mergedPrs,
        totalPrs: r.totalPrs,
        stars: r.stars,
        forks: r.forks,
        language: r.language,
        htmlUrl: r.htmlUrl,
        slug: local?.slug,
        taglineZh: local?.tagline.zh ?? `${orgNode.org} 上游开源仓库`,
        taglineEn: local?.tagline.en ?? `Upstream open-source repository under ${orgNode.org}`,
        colorHex: resolveProjectColor(role, r.totalPrs || r.mergedPrs),
        prs,
        categoryGroups: buildCategoryGroups(prs),
      };
    });

    orgs.push({
      id: orgNode.org,
      displayName: preset.displayName,
      subtitleZh: preset.subtitleZh,
      subtitleEn: preset.subtitleEn,
      logoUrl: preset.logoUrl,
      accentHex: preset.accentHex,
      secondaryHex: preset.secondaryHex,
      sculptureKind: preset.sculptureKind,
      position: preset.position,
      scale: preset.scale,
      mergedPrs: orgNode.mergedPrs,
      totalPrs: orgNode.totalPrs,
      repoCount: projects.length,
      htmlUrl: preset.htmlUrl,
      projects,
    });
  }

  // 2. Peer personal organization node: ZXJC (strictly from featuredRepositories owned by ZXJC-niusile)
  const ownRepos = snapshot.featuredRepositories.filter(
    (r) => r.owner.toLowerCase() === 'zxjc-niusile'
  );
  const zxjcPreset = ORG_ART_PRESETS.ZXJC;
  const zxjcProjects: ConstellationProject[] = ownRepos.map((r) => {
    const local = projectByRepo.get(r.fullName.toLowerCase());
    const prs = prsByRepo.get(r.fullName.toLowerCase()) ?? [];
    const mergedCount = prs.filter((p) => p.status === 'merged').length;
    const role: ConstellationRole = r.role;
    const isLeadOrMaintainer = role === 'lead' || role === 'maintainer';
    return {
      id: r.fullName,
      repoFullName: r.fullName,
      name: local?.name ?? r.name,
      orgId: 'ZXJC',
      role,
      isLeadOrMaintainer,
      mergedPrs: mergedCount,
      totalPrs: prs.length,
      stars: r.stars,
      forks: r.forks,
      language: r.primaryLanguage || 'TypeScript',
      htmlUrl: r.htmlUrl,
      slug: local?.slug,
      taglineZh: local?.tagline.zh ?? (r.description || '个人开源工程项目'),
      taglineEn: local?.tagline.en ?? (r.description || 'Personal open-source software project'),
      colorHex: resolveProjectColor(role, prs.length || mergedCount),
      prs,
      categoryGroups: buildCategoryGroups(prs),
    };
  });

  const zxjcMergedTotal = zxjcProjects.reduce((acc, p) => acc + p.mergedPrs, 0);
  const zxjcAllTotal = zxjcProjects.reduce((acc, p) => acc + p.totalPrs, 0);

  orgs.push({
    id: 'ZXJC',
    displayName: zxjcPreset.displayName,
    subtitleZh: zxjcPreset.subtitleZh,
    subtitleEn: zxjcPreset.subtitleEn,
    logoUrl: zxjcPreset.logoUrl,
    accentHex: zxjcPreset.accentHex,
    secondaryHex: zxjcPreset.secondaryHex,
    sculptureKind: zxjcPreset.sculptureKind,
    position: zxjcPreset.position,
    scale: zxjcPreset.scale,
    mergedPrs: zxjcMergedTotal,
    totalPrs: zxjcAllTotal,
    repoCount: zxjcProjects.length,
    htmlUrl: zxjcPreset.htmlUrl,
    projects: zxjcProjects,
  });

  return orgs;
}

/**
 * Build-time lightweight constellation payload: strips bulky per-PR arrays so
 * initial `/projects/` HTML only serializes ~6 KB instead of the full 330 KB snapshot.
 */
export function buildLightweightConstellationOrgs(
  snapshot: GitHubSnapshot,
  projects: ProjectEntry[]
): ConstellationOrg[] {
  return buildConstellationData(snapshot, projects).map((org) => ({
    ...org,
    projects: org.projects.map((p) => ({
      ...p,
      prs: [],
      categoryGroups: [],
    })),
  }));
}

/**
 * Hydrates lightweight orgs with full PR arrays & categorized foldout groups
 * once `/data/github-snapshot.json` is fetched on demand.
 */
export function hydrateConstellationOrgs(
  orgs: ConstellationOrg[],
  pullRequests: GitHubPullRequest[]
): ConstellationOrg[] {
  const prsByRepo = new Map<string, GitHubPullRequest[]>();
  for (const pr of pullRequests) {
    const key = pr.repo.toLowerCase();
    const list = prsByRepo.get(key) ?? [];
    list.push(pr);
    prsByRepo.set(key, list);
  }
  return orgs.map((org) => ({
    ...org,
    projects: org.projects.map((p) => {
      const prs = prsByRepo.get(p.repoFullName.toLowerCase()) ?? [];
      return {
        ...p,
        prs,
        categoryGroups: buildCategoryGroups(prs),
      };
    }),
  }));
}
