import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const USERNAME = 'ZXJC-niusile';
const OUTPUT_PATH = path.resolve(process.cwd(), 'src/data/github-snapshot.json');
const ALLOW_FALLBACK = process.argv.includes('--allow-fallback');

// Explicitly verified co-authored upstream PRs where the PR author is a maintainer
// crediting ZXJC-niusile via `Co-authored-by: @ZXJC-niusile` (verified against GitHub API).
const VERIFIED_COAUTHORED_PRS = [
  {
    repo: 'stepfun-ai/Step-Code',
    number: 243,
    authorRole: 'co-author',
    noteZh: '共同作者（基于 fork PRs #1/#2 合并，修复 Issue #136 Windows Git Bash 自动发现与后台日志管道问题）',
    noteEn: 'Co-author (merged from fork PRs #1/#2, fixing Issue #136 Windows native Git Bash discovery & background stdout/stderr piping)',
  },
];

// Own original public repos + lead upstream repo to track in repository overview
const TRACKED_OWN_REPOS = [
  'ZXJC-niusile/OfferGet',
  'ZXJC-niusile/DobStudio',
  'ZXJC-niusile/start-accept-skills',
  'ZXJC-niusile/SoccerStack',
  'ZXJC-niusile/JudoPro-Backend',
  'ZXJC-niusile/ZXJC-niusile.github.io',
];

const UPSTREAM_LEAD_REPOS = ['datawhalechina/start-mllm'];

function resolveToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN.trim();
  try {
    const token = execFileSync('gh', ['auth', 'token'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (token) return token;
  } catch {
    // Fallback to unauthenticated public GitHub API
  }
  return '';
}

const TOKEN = resolveToken();

async function ghFetch(endpoint) {
  const url = endpoint.startsWith('http')
    ? endpoint
    : `https://api.github.com/${endpoint.replace(/^\//, '')}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'songhe-maoyuan-static-collector/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (TOKEN) {
    headers.Authorization = `Bearer ${TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} on ${endpoint}: ${await res.text()}`);
  }
  return res.json();
}

function classifyPr(title, repo) {
  const t = (title || '').toLowerCase();
  if (t.startsWith('feat') || t.includes('add gammagl reproduction') || t.includes('新方法') || t.includes('新增了')) {
    return 'feature';
  }
  if (t.startsWith('fix') || t.includes('修复') || t.includes('修正') || t.includes('compatibility')) {
    return 'fix';
  }
  if (t.startsWith('ci') || t.startsWith('test') || t.startsWith('deps') || t.includes('离线测试') || t.includes('ci')) {
    return 'ci-test';
  }
  if (t.startsWith('refactor') || t.includes('重构') || t.includes('整理') || t.includes('精简')) {
    return 'refactor';
  }
  if (t.startsWith('docs') || t.includes('doc') || t.includes('readme') || t.includes('文档') || t.includes('章节') || t.includes('勘误') || t.includes('术语')) {
    return 'docs';
  }
  if (repo.startsWith('datawhalechina/')) return 'docs';
  return 'feature';
}

async function fetchAllPublicPrs() {
  const items = [];
  for (let page = 1; page <= 5; page++) {
    const data = await ghFetch(
      `search/issues?q=type:pr+author:${USERNAME}+is:public&per_page=100&page=${page}&sort=created&order=desc`
    );
    if (!data?.items?.length) break;
    items.push(...data.items);
    if (items.length >= (data.total_count || 0)) break;
  }
  return items;
}

async function main() {
  try {
    console.log(`[collect-github] Fetching public GitHub data for ${USERNAME} (${TOKEN ? 'authenticated' : 'unauthenticated'})...`);

    const user = await ghFetch(`users/${USERNAME}`);
    const publicOwnedReposRaw = await ghFetch(`users/${USERNAME}/repos?type=owner&per_page=100`);
    const publicOwnedRepos = publicOwnedReposRaw.filter((r) => !r.private);

    // Fetch search PRs
    const rawSearchPrs = await fetchAllPublicPrs();

    // Collect unique upstream repos + tracked repos
    const upstreamRepoSet = new Set(UPSTREAM_LEAD_REPOS);
    for (const item of rawSearchPrs) {
      const repoFull = item.repository_url.replace('https://api.github.com/repos/', '');
      if (!repoFull.startsWith(`${USERNAME}/`)) {
        upstreamRepoSet.add(repoFull);
      }
    }
    for (const co of VERIFIED_COAUTHORED_PRS) {
      upstreamRepoSet.add(co.repo);
    }

    // Fetch repo details + languages for tracked owned repos & upstream repos
    const repoMetaMap = new Map();
    const allRepoNames = new Set([...TRACKED_OWN_REPOS, ...upstreamRepoSet]);
    for (const fullName of allRepoNames) {
      try {
        const info = await ghFetch(`repos/${fullName}`);
        if (info.private) continue;
        const languages = await ghFetch(`repos/${fullName}/languages`);
        repoMetaMap.set(fullName, {
          fullName: info.full_name,
          owner: info.owner.login,
          name: info.name,
          description: info.description || '',
          htmlUrl: info.html_url,
          homepage: info.homepage || null,
          stars: info.stargazers_count || 0,
          forks: info.forks_count || 0,
          primaryLanguage: info.language || 'Unknown',
          languages: languages || {},
          license: info.license?.spdx_id && info.license.spdx_id !== 'NOASSERTION' ? info.license.spdx_id : null,
          createdAt: info.created_at,
          pushedAt: info.pushed_at,
          isFork: Boolean(info.fork),
          role: UPSTREAM_LEAD_REPOS.includes(fullName)
            ? 'lead'
            : fullName.startsWith(`${USERNAME}/`)
              ? 'maintainer'
              : 'contributor',
        });
      } catch (err) {
        console.warn(`[collect-github] Skipping repo ${fullName}: ${err.message}`);
      }
    }

    // Normalize pull requests
    // Exclude fork mirror PRs (ZXJC-niusile/start-mllm) from aggregate PR metrics to prevent double counting against datawhalechina/start-mllm
    const normalizedPrs = [];

    for (const item of rawSearchPrs) {
      const repoFull = item.repository_url.replace('https://api.github.com/repos/', '');
      const isForkMirror = repoFull === `${USERNAME}/start-mllm`;
      if (isForkMirror) continue;

      const isUpstream = !repoFull.startsWith(`${USERNAME}/`);
      const mergedAt = item.pull_request?.merged_at || null;
      const status = mergedAt ? 'merged' : item.state === 'open' ? 'open' : 'closed';
      const repoInfo = repoMetaMap.get(repoFull);

      normalizedPrs.push({
        id: `${repoFull}#${item.number}`,
        repo: repoFull,
        org: repoFull.split('/')[0],
        number: item.number,
        title: item.title,
        status,
        authorRole: 'author',
        isUpstream,
        createdAt: item.created_at,
        mergedAt,
        closedAt: item.closed_at,
        year: Number(item.created_at.slice(0, 4)),
        month: item.created_at.slice(0, 7),
        language: repoInfo?.primaryLanguage || 'Unknown',
        category: classifyPr(item.title, repoFull),
        htmlUrl: item.html_url,
        additions: null,
        deletions: null,
        changedFiles: null,
      });
    }

    // Fetch explicitly verified co-authored upstream PRs directly from GitHub API
    for (const co of VERIFIED_COAUTHORED_PRS) {
      const detail = await ghFetch(`repos/${co.repo}/pulls/${co.number}`);
      const repoInfo = repoMetaMap.get(co.repo);
      const status = detail.merged ? 'merged' : detail.state === 'open' ? 'open' : 'closed';
      normalizedPrs.push({
        id: `${co.repo}#${co.number}`,
        repo: co.repo,
        org: co.repo.split('/')[0],
        number: co.number,
        title: detail.title,
        status,
        authorRole: co.authorRole,
        isUpstream: true,
        createdAt: detail.created_at,
        mergedAt: detail.merged_at,
        closedAt: detail.closed_at,
        year: Number(detail.created_at.slice(0, 4)),
        month: detail.created_at.slice(0, 7),
        language: repoInfo?.primaryLanguage || 'TypeScript',
        category: classifyPr(detail.title, co.repo),
        htmlUrl: detail.html_url,
        additions: detail.additions ?? null,
        deletions: detail.deletions ?? null,
        changedFiles: detail.changed_files ?? null,
        noteZh: co.noteZh,
        noteEn: co.noteEn,
      });
    }

    // Fetch exact additions / deletions / changedFiles for ALL upstream PRs (around ~110 PRs)
    // plus recent own-repo PRs (OfferGet, DobStudio, start-accept-skills, JudoPro-Backend)
    // so diff stats are 100% real from GitHub API.
    const prsToEnrich = normalizedPrs.filter((pr) => pr.additions === null);
    console.log(`[collect-github] Enriching diff metrics for ${prsToEnrich.length} public PRs...`);

    const BATCH = 12;
    for (let i = 0; i < prsToEnrich.length; i += BATCH) {
      const slice = prsToEnrich.slice(i, i + BATCH);
      await Promise.all(
        slice.map(async (pr) => {
          try {
            const detail = await ghFetch(`repos/${pr.repo}/pulls/${pr.number}`);
            pr.additions = detail.additions ?? 0;
            pr.deletions = detail.deletions ?? 0;
            pr.changedFiles = detail.changed_files ?? 0;
            if (detail.merged && pr.status !== 'merged') {
              pr.status = 'merged';
              pr.mergedAt = detail.merged_at;
            }
          } catch (err) {
            console.warn(`[collect-github] Diff enrich failed for ${pr.id}: ${err.message}`);
          }
        })
      );
    }

    normalizedPrs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    // Aggregate repository-level language bytes strictly for ZXJC-niusile's original public non-fork repos
    const ownRepoLangBytes = {};
    for (const fullName of TRACKED_OWN_REPOS) {
      const meta = repoMetaMap.get(fullName);
      if (!meta || meta.isFork) continue;
      for (const [lang, bytes] of Object.entries(meta.languages)) {
        ownRepoLangBytes[lang] = (ownRepoLangBytes[lang] || 0) + bytes;
      }
    }
    const totalLangBytes = Object.values(ownRepoLangBytes).reduce((a, b) => a + b, 0) || 1;
    const repoLanguageBreakdown = Object.entries(ownRepoLangBytes)
      .sort((a, b) => b[1] - a[1])
      .map(([language, bytes]) => ({
        language,
        bytes,
        share: Number(((bytes / totalLangBytes) * 100).toFixed(2)),
      }));

    // Build monthly activity & code delta timeline (strictly from public PRs)
    const monthMap = new Map();
    for (const pr of normalizedPrs) {
      const key = pr.month;
      if (!monthMap.has(key)) {
        monthMap.set(key, {
          month: key,
          upstreamMerged: 0,
          upstreamOpen: 0,
          upstreamClosed: 0,
          ownMerged: 0,
          ownOther: 0,
          additions: 0,
          deletions: 0,
          totalPrs: 0,
        });
      }
      const bucket = monthMap.get(key);
      bucket.totalPrs += 1;
      if (pr.isUpstream) {
        if (pr.status === 'merged') bucket.upstreamMerged += 1;
        else if (pr.status === 'open') bucket.upstreamOpen += 1;
        else bucket.upstreamClosed += 1;
      } else {
        if (pr.status === 'merged') bucket.ownMerged += 1;
        else bucket.ownOther += 1;
      }
      if (pr.status === 'merged') {
        bucket.additions += pr.additions || 0;
        bucket.deletions += pr.deletions || 0;
      }
    }
    const monthlyTimeline = Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month));

    // Category breakdown across upstream merged PRs & all merged PRs
    const categoryCountsUpstream = {};
    const categoryCountsAll = {};
    for (const pr of normalizedPrs) {
      if (pr.status !== 'merged') continue;
      categoryCountsAll[pr.category] = (categoryCountsAll[pr.category] || 0) + 1;
      if (pr.isUpstream) {
        categoryCountsUpstream[pr.category] = (categoryCountsUpstream[pr.category] || 0) + 1;
      }
    }

    // Build Organization -> Repository relation graph for visualization
    const orgMap = new Map();
    for (const pr of normalizedPrs) {
      if (!pr.isUpstream) continue;
      if (!orgMap.has(pr.org)) {
        orgMap.set(pr.org, { org: pr.org, mergedPrs: 0, totalPrs: 0, repos: new Map() });
      }
      const orgNode = orgMap.get(pr.org);
      orgNode.totalPrs += 1;
      if (pr.status === 'merged') orgNode.mergedPrs += 1;
      if (!orgNode.repos.has(pr.repo)) {
        const meta = repoMetaMap.get(pr.repo);
        orgNode.repos.set(pr.repo, {
          repo: pr.repo,
          name: pr.repo.split('/')[1],
          mergedPrs: 0,
          totalPrs: 0,
          stars: meta?.stars || 0,
          forks: meta?.forks || 0,
          language: meta?.primaryLanguage || 'Unknown',
          role: UPSTREAM_LEAD_REPOS.includes(pr.repo)
            ? 'lead'
            : pr.authorRole === 'co-author'
              ? 'co-author'
              : 'contributor',
          htmlUrl: meta?.htmlUrl || `https://github.com/${pr.repo}`,
        });
      }
      const rNode = orgNode.repos.get(pr.repo);
      rNode.totalPrs += 1;
      if (pr.status === 'merged') rNode.mergedPrs += 1;
      if (pr.authorRole === 'co-author' && rNode.role === 'contributor') {
        rNode.role = 'co-author';
      }
    }

    const relationGraph = Array.from(orgMap.values())
      .filter((o) => o.mergedPrs > 0)
      .sort((a, b) => b.mergedPrs - a.mergedPrs)
      .map((o) => ({
        org: o.org,
        mergedPrs: o.mergedPrs,
        totalPrs: o.totalPrs,
        repos: Array.from(o.repos.values())
          .filter((r) => r.mergedPrs > 0)
          .sort((a, b) => b.mergedPrs - a.mergedPrs || b.stars - a.stars),
      }));

    // Summary stats
    const upstreamPrs = normalizedPrs.filter((p) => p.isUpstream);
    const ownPrs = normalizedPrs.filter((p) => !p.isUpstream);
    const summary = {
      publicOriginalRepos: publicOwnedRepos.filter((r) => !r.fork).length,
      publicTotalRepos: publicOwnedRepos.length,
      upstreamReposMerged: new Set(upstreamPrs.filter((p) => p.status === 'merged').map((p) => p.repo)).size,
      upstreamOrgsMerged: new Set(upstreamPrs.filter((p) => p.status === 'merged').map((p) => p.org)).size,
      upstreamMergedPrs: upstreamPrs.filter((p) => p.status === 'merged').length,
      upstreamOpenPrs: upstreamPrs.filter((p) => p.status === 'open').length,
      upstreamClosedUnmergedPrs: upstreamPrs.filter((p) => p.status === 'closed').length,
      ownMergedPrs: ownPrs.filter((p) => p.status === 'merged').length,
      totalTrackedPublicPrs: normalizedPrs.length,
    };

    const snapshot = {
      meta: {
        collectedAt: new Date().toISOString(),
        source: 'GitHub Public REST API (api.github.com)',
        username: USERNAME,
        scopeZh: '仅统计 ZXJC-niusile 公开仓库与公开 Pull Requests（不含任何私有仓库，并剔除个人 fork 镜像重复计数，包含经核验的共同作者上游 PR）。',
        scopeEn: 'Strictly covers public repositories and public Pull Requests associated with ZXJC-niusile (excludes private repos and fork-mirror duplicates; includes verified co-authored upstream PR).',
      },
      profile: {
        login: user.login,
        name: user.name || 'ZXJC',
        company: user.company || 'Beijing Information Science & Technology University',
        location: (user.location || 'Beijing, China').trim(),
        followers: user.followers || 0,
        publicRepos: user.public_repos || 0,
        htmlUrl: user.html_url,
        createdAt: user.created_at,
      },
      summary,
      featuredRepositories: [...UPSTREAM_LEAD_REPOS, ...TRACKED_OWN_REPOS]
        .map((name) => repoMetaMap.get(name))
        .filter(Boolean),
      upstreamRepositories: Array.from(upstreamRepoSet)
        .map((name) => repoMetaMap.get(name))
        .filter(Boolean)
        .sort((a, b) => b.stars - a.stars),
      repoLanguageBreakdown,
      monthlyTimeline,
      categoryBreakdown: {
        upstreamMerged: categoryCountsUpstream,
        allMerged: categoryCountsAll,
      },
      relationGraph,
      pullRequests: normalizedPrs,
    };

    const serialized = JSON.stringify(snapshot, null, 2) + '\n';
    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, serialized, 'utf8');
    const publicOutputPath = path.resolve(process.cwd(), 'public/data/github-snapshot.json');
    await fs.mkdir(path.dirname(publicOutputPath), { recursive: true });
    await fs.writeFile(publicOutputPath, serialized, 'utf8');
    console.log(
      `[collect-github] Wrote ${OUTPUT_PATH} & ${publicOutputPath}: ${summary.upstreamMergedPrs} upstream merged PRs across ${summary.upstreamReposMerged} repos, ${summary.ownMergedPrs} own merged PRs.`
    );
  } catch (error) {
    console.error(`[collect-github] Error: ${error.message}`);
    if (ALLOW_FALLBACK) {
      try {
        await fs.access(OUTPUT_PATH);
        console.warn('[collect-github] Keeping existing verified snapshot due to --allow-fallback.');
        process.exit(0);
      } catch {
        // No existing snapshot to fall back to
      }
    }
    process.exit(1);
  }
}

main();
