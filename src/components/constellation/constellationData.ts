import type { GitHubPullRequest, GitHubSnapshot } from '../../data/github';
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

export const PR_CATEGORY_ORDER: Array<{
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
 * Special signature color for Lead / Maintainer projects, and continuous
 * sky-cyan -> teal -> iris gradient for contributor projects by real PR count.
 */
export function resolveProjectColor(role: ConstellationRole, prCount: number): string {
  if (role === 'lead' || role === 'maintainer') {
    return '#f59e0b'; // Warm sculptural amber-gold for Project Lead / Main Maintainer
  }
  // Continuous gradient from cool sky-cyan (1 PR) -> vivid teal (3-6 PRs) -> iris violet (10+ PRs)
  const t = Math.min(1, Math.log2(Math.max(1, prCount)) / 3.5);
  const stops: Array<[number, number, number]> = [
    [56, 189, 248], // #38bdf8 sky-cyan
    [20, 184, 166], // #14b8a6 vibrant teal
    [129, 140, 248], // #818cf8 luminous iris
  ];
  const seg = t < 0.5 ? 0 : 1;
  const localT = seg === 0 ? t * 2 : (t - 0.5) * 2;
  const a = stops[seg];
  const b = stops[seg + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * localT);
  const g = Math.round(a[1] + (b[1] - a[1]) * localT);
  const bl = Math.round(a[2] + (b[2] - a[2]) * localT);
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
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
    accentHex: '#0ea5e9',
    secondaryHex: '#38bdf8',
    sculptureKind: 'whale-torus',
    position: [-3.35, 1.05, 0.35],
    scale: 1.18,
    htmlUrl: 'https://github.com/datawhalechina',
  },
  ZXJC: {
    displayName: 'ZXJC',
    subtitleZh: '松鹤猫院 · 个人开源工程实验室',
    subtitleEn: 'Songhe Maoyuan · Personal Open Source Studio',
    logoUrl: '/img/avatar.jpg',
    accentHex: '#10b981',
    secondaryHex: '#f59e0b',
    sculptureKind: 'jade-prism',
    position: [3.2, 0.85, 0.25],
    scale: 1.16,
    htmlUrl: 'https://github.com/ZXJC-niusile',
  },
  'BUPT-GAMMA': {
    displayName: 'BUPT-GAMMA',
    subtitleZh: '北邮 GAMMA 实验室 · GammaGL 图神经网络',
    subtitleEn: 'BUPT GAMMA Lab · GammaGL Graph Neural Networks',
    logoUrl: '/images/orgs/BUPT-GAMMA.png',
    accentHex: '#6366f1',
    secondaryHex: '#a5b4fc',
    sculptureKind: 'gamma-octa',
    position: [-1.1, -1.65, 0.65],
    scale: 0.98,
    htmlUrl: 'https://github.com/BUPT-GAMMA',
  },
  'stepfun-ai': {
    displayName: 'StepFun',
    subtitleZh: '阶跃星辰 · Step-Code 终端编程 Agent',
    subtitleEn: 'StepFun AI · Step-Code Terminal Coding Agent',
    logoUrl: '/images/orgs/stepfun-ai.png',
    accentHex: '#f97316',
    secondaryHex: '#fdba74',
    sculptureKind: 'step-halo',
    position: [0.35, 2.05, -0.55],
    scale: 0.96,
    htmlUrl: 'https://github.com/stepfun-ai',
  },
  TsinghuaC3I: {
    displayName: 'TsinghuaC3I',
    subtitleZh: '清华 C3I 实验室 · MARTI 多智能体强化学习',
    subtitleEn: 'Tsinghua C3I Lab · MARTI Multi-Agent RL',
    logoUrl: '/images/orgs/TsinghuaC3I.png',
    accentHex: '#8b5cf6',
    secondaryHex: '#c4b5fd',
    sculptureKind: 'c3i-orbit',
    position: [2.2, -1.7, 0.45],
    scale: 0.95,
    htmlUrl: 'https://github.com/TsinghuaC3I',
  },
  tensorlayer: {
    displayName: 'TensorLayer',
    subtitleZh: '多后端深度学习框架 · TensorLayerX',
    subtitleEn: 'Multi-Backend Deep Learning · TensorLayerX',
    logoUrl: '/images/orgs/tensorlayer.png',
    accentHex: '#ec4899',
    secondaryHex: '#f9a8d4',
    sculptureKind: 'tensor-stack',
    position: [-3.6, -1.55, -0.55],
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
        colorHex: resolveProjectColor(role, r.mergedPrs),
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
      colorHex: resolveProjectColor(role, mergedCount),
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
