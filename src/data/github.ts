import rawSnapshot from './github-snapshot.json';

export interface GitHubRepoMeta {
  fullName: string;
  owner: string;
  name: string;
  description: string;
  htmlUrl: string;
  homepage: string | null;
  stars: number;
  forks: number;
  primaryLanguage: string;
  languages: Record<string, number>;
  license: string | null;
  createdAt: string;
  pushedAt: string;
  isFork: boolean;
  role: 'lead' | 'maintainer' | 'contributor';
}

export interface GitHubPullRequest {
  id: string;
  repo: string;
  org: string;
  number: number;
  title: string;
  status: 'merged' | 'open' | 'closed';
  authorRole: 'author' | 'co-author';
  isUpstream: boolean;
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  year: number;
  month: string;
  language: string;
  category: 'feature' | 'fix' | 'docs' | 'ci-test' | 'refactor';
  htmlUrl: string;
  additions: number | null;
  deletions: number | null;
  changedFiles: number | null;
  noteZh?: string;
  noteEn?: string;
}

export interface MonthlyActivityPoint {
  month: string;
  upstreamMerged: number;
  upstreamOpen: number;
  upstreamClosed: number;
  ownMerged: number;
  ownOther: number;
  additions: number;
  deletions: number;
  totalPrs: number;
}

export interface OrgRelationNode {
  org: string;
  mergedPrs: number;
  totalPrs: number;
  repos: Array<{
    repo: string;
    name: string;
    mergedPrs: number;
    totalPrs: number;
    stars: number;
    forks: number;
    language: string;
    role: 'lead' | 'co-author' | 'contributor';
    htmlUrl: string;
  }>;
}

export interface GitHubSnapshot {
  meta: {
    collectedAt: string;
    source: string;
    username: string;
    scopeZh: string;
    scopeEn: string;
  };
  profile: {
    login: string;
    name: string;
    company: string;
    location: string;
    followers: number;
    publicRepos: number;
    htmlUrl: string;
    createdAt: string;
  };
  summary: {
    publicOriginalRepos: number;
    publicTotalRepos: number;
    upstreamReposMerged: number;
    upstreamOrgsMerged: number;
    upstreamMergedPrs: number;
    upstreamOpenPrs: number;
    upstreamClosedUnmergedPrs: number;
    ownMergedPrs: number;
    totalTrackedPublicPrs: number;
  };
  featuredRepositories: GitHubRepoMeta[];
  upstreamRepositories: GitHubRepoMeta[];
  repoLanguageBreakdown: Array<{
    language: string;
    bytes: number;
    share: number;
  }>;
  monthlyTimeline: MonthlyActivityPoint[];
  categoryBreakdown: {
    upstreamMerged: Record<string, number>;
    allMerged: Record<string, number>;
  };
  relationGraph: OrgRelationNode[];
  pullRequests: GitHubPullRequest[];
}

export const GITHUB_SNAPSHOT = rawSnapshot as unknown as GitHubSnapshot;

const repoIndex = new Map<string, GitHubRepoMeta>();
for (const r of [...GITHUB_SNAPSHOT.featuredRepositories, ...GITHUB_SNAPSHOT.upstreamRepositories]) {
  repoIndex.set(r.fullName.toLowerCase(), r);
}

export function getRepoMeta(fullName?: string): GitHubRepoMeta | undefined {
  if (!fullName) return undefined;
  return repoIndex.get(fullName.toLowerCase());
}

export function formatSnapshotDate(iso: string, locale: 'zh' | 'en'): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return locale === 'zh'
    ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')} UTC`
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }) + ' UTC';
}
