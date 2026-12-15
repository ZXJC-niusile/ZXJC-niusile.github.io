import rawSnapshot from './github-snapshot.json';
import type { GitHubRepoMeta, GitHubSnapshot } from './githubTypes';

export type {
  GitHubRepoMeta,
  GitHubPullRequest,
  MonthlyActivityPoint,
  OrgRelationRepo,
  OrgRelationNode,
  GitHubSnapshot,
} from './githubTypes';
export { formatSnapshotDate } from './githubTypes';

export const GITHUB_SNAPSHOT = rawSnapshot as unknown as GitHubSnapshot;

const repoIndex = new Map<string, GitHubRepoMeta>();
for (const r of [...GITHUB_SNAPSHOT.featuredRepositories, ...GITHUB_SNAPSHOT.upstreamRepositories]) {
  repoIndex.set(r.fullName.toLowerCase(), r);
}

export function getRepoMeta(fullName?: string): GitHubRepoMeta | undefined {
  if (!fullName) return undefined;
  return repoIndex.get(fullName.toLowerCase());
}
