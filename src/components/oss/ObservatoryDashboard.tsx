import { useMemo, useState } from 'react';
import type { CuratedContribution } from '../../data/contributions';
import type { GitHubPullRequest, GitHubSnapshot } from '../../data/githubTypes';
import { formatSnapshotDate } from '../../data/githubTypes';

interface ObservatoryDashboardProps {
  locale: 'zh' | 'en';
  snapshot: GitHubSnapshot;
  curated: CuratedContribution[];
}

const CATEGORY_META: Record<string, { zh: string; en: string; color: string }> = {
  feature: { zh: '新特性', en: 'Feature', color: '#b4edb5' },
  fix: { zh: '缺陷修复', en: 'Bug Fix', color: '#80c9d6' },
  docs: { zh: '文档教程', en: 'Docs', color: '#a5b8ac' },
  'ci-test': { zh: 'CI / 测试', en: 'CI & Test', color: '#e6c27a' },
  refactor: { zh: '重构整理', en: 'Refactor', color: '#c4a7d6' },
};

const LANG_COLORS: Record<string, string> = {
  Python: '#80c9d6',
  TypeScript: '#b4edb5',
  JavaScript: '#e6c27a',
  Astro: '#d49a6a',
  Shell: '#90b494',
  HTML: '#c98878',
  CSS: '#9aa8c7',
  Markdown: '#84968b',
};

export default function ObservatoryDashboard({
  locale,
  snapshot,
  curated,
}: ObservatoryDashboardProps) {
  const isZh = locale === 'zh';
  const updatedText = formatSnapshotDate(snapshot.meta.collectedAt, locale);

  // Section 02A — Contribution Activity state
  const [timelineMetric, setTimelineMetric] = useState<'prs' | 'loc'>('prs');
  const [activeMonth, setActiveMonth] = useState<string>(
    snapshot.monthlyTimeline[snapshot.monthlyTimeline.length - 1]?.month ?? ''
  );

  // Section 02B — Open Source Network state
  const [selectedOrg, setSelectedOrg] = useState<string | null>(null);

  // Section 03 — Curated expandable row state
  const [expandedCuratedId, setExpandedCuratedId] = useState<string | null>(
    curated[0]?.id ?? null
  );

  // Section 03 — Full PR Explorer filters
  const [scopeFilter, setScopeFilter] = useState<'all' | 'upstream' | 'own'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'merged' | 'open' | 'closed'>('all');
  const [repoFilter, setRepoFilter] = useState<string>('all');
  const [orgFilter, setOrgFilter] = useState<string>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [visibleLimit, setVisibleLimit] = useState<number>(20);

  const filterOptions = useMemo(() => {
    const repos = Array.from(new Set(snapshot.pullRequests.map((p) => p.repo))).sort();
    const years = Array.from(new Set(snapshot.pullRequests.map((p) => String(p.year)))).sort(
      (a, b) => Number(b) - Number(a)
    );
    const langs = Array.from(new Set(snapshot.pullRequests.map((p) => p.language))).sort();
    return { repos, years, langs };
  }, [snapshot.pullRequests]);

  const filteredPrs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.pullRequests.filter((pr) => {
      if (scopeFilter === 'upstream' && !pr.isUpstream) return false;
      if (scopeFilter === 'own' && pr.isUpstream) return false;
      if (statusFilter !== 'all' && pr.status !== statusFilter) return false;
      if (repoFilter !== 'all' && pr.repo !== repoFilter) return false;
      if (orgFilter !== 'all' && pr.org !== orgFilter) return false;
      if (yearFilter !== 'all' && String(pr.year) !== yearFilter) return false;
      if (monthFilter !== 'all' && pr.month !== monthFilter) return false;
      if (langFilter !== 'all' && pr.language !== langFilter) return false;
      if (catFilter !== 'all' && pr.category !== catFilter) return false;
      if (q) {
        const hay = `${pr.title} ${pr.repo} #${pr.number} ${pr.org} ${pr.language}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    snapshot.pullRequests,
    scopeFilter,
    statusFilter,
    repoFilter,
    orgFilter,
    yearFilter,
    monthFilter,
    langFilter,
    catFilter,
    query,
  ]);

  const hasActiveFilters =
    scopeFilter !== 'all' ||
    statusFilter !== 'all' ||
    repoFilter !== 'all' ||
    orgFilter !== 'all' ||
    yearFilter !== 'all' ||
    monthFilter !== 'all' ||
    langFilter !== 'all' ||
    catFilter !== 'all' ||
    query.trim() !== '';

  const resetAllFilters = () => {
    setScopeFilter('all');
    setStatusFilter('all');
    setRepoFilter('all');
    setOrgFilter('all');
    setYearFilter('all');
    setMonthFilter('all');
    setLangFilter('all');
    setCatFilter('all');
    setQuery('');
    setVisibleLimit(20);
  };

  const jumpToExplorerWithMonth = (month: string) => {
    setMonthFilter(month);
    setYearFilter('all');
    setVisibleLimit(20);
    const el = document.getElementById('contribution-explorer');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const jumpToExplorerWithOrg = (org: string) => {
    setOrgFilter(org);
    setRepoFilter('all');
    setScopeFilter('upstream');
    setVisibleLimit(20);
    const el = document.getElementById('contribution-explorer');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Timeline scaling
  const maxPrBar = useMemo(
    () =>
      Math.max(
        1,
        ...snapshot.monthlyTimeline.map(
          (m) => m.upstreamMerged + m.ownMerged + m.upstreamClosed + m.upstreamOpen
        )
      ),
    [snapshot.monthlyTimeline]
  );

  const maxLocBar = useMemo(
    () =>
      Math.max(
        1,
        ...snapshot.monthlyTimeline.map((m) => Math.max(m.additions, m.deletions))
      ),
    [snapshot.monthlyTimeline]
  );

  const selectedMonth =
    snapshot.monthlyTimeline.find((m) => m.month === activeMonth) ??
    snapshot.monthlyTimeline[snapshot.monthlyTimeline.length - 1];

  // Category total
  const categoryEntries = Object.entries(snapshot.categoryBreakdown.upstreamMerged).sort(
    (a, b) => b[1] - a[1]
  );
  const categoryTotal = Math.max(
    1,
    categoryEntries.reduce((acc, [, v]) => acc + v, 0)
  );

  // Deterministic layered topology layout for Open Source Network (SVG)
  const networkLayout = useMemo(() => {
    const orgs = snapshot.relationGraph;
    const flatRepos = orgs.flatMap((o) =>
      o.repos.map((r) => ({ ...r, org: o.org }))
    );

    const svgW = 920;
    const rowH = 38;
    const svgH = Math.max(300, flatRepos.length * rowH + 44);

    const hubX = 104;
    const hubY = svgH / 2;

    const orgX = 360;
    const repoX = 670;

    // Position repos evenly vertically
    const repoNodes = flatRepos.map((r, i) => {
      const y = 34 + i * ((svgH - 68) / Math.max(1, flatRepos.length - 1));
      return { ...r, x: repoX, y };
    });

    // Position each org at the centroid Y of its connected repos
    const orgNodes = orgs.map((o) => {
      const matching = repoNodes.filter((r) => r.org === o.org);
      const avgY =
        matching.length > 0
          ? matching.reduce((s, r) => s + r.y, 0) / matching.length
          : svgH / 2;
      return { ...o, x: orgX, y: avgY };
    });

    return { svgW, svgH, hubX, hubY, orgNodes, repoNodes };
  }, [snapshot.relationGraph]);

  const activeOrgNode = selectedOrg
    ? snapshot.relationGraph.find((o) => o.org === selectedOrg) ?? null
    : null;

  const statusBadge = (status: GitHubPullRequest['status'], role: GitHubPullRequest['authorRole']) => {
    if (status === 'merged') {
      return {
        label:
          role === 'co-author'
            ? isZh
              ? '已合并 · 共同作者'
              : 'Merged · Co-author'
            : isZh
              ? '已合并'
              : 'Merged',
        cls: 'text-[#b4edb5] border-[#b4edb5]/30 bg-[#b4edb5]/10',
      };
    }
    if (status === 'open') {
      return {
        label: isZh ? '审阅中' : 'Open',
        cls: 'text-[#e6c27a] border-[#e6c27a]/30 bg-[#e6c27a]/10',
      };
    }
    return {
      label: isZh ? '已关闭未合并' : 'Closed (Unmerged)',
      cls: 'text-[#84968b] border-white/12 bg-white/[0.04]',
    };
  };

  return (
    <div className="divide-y divide-[var(--hairline)]">
      {/* ====================================================================
          02 — OPEN SOURCE SIGNALS
          ==================================================================== */}
      <section id="open-source-signals" className="py-14 md:py-20">
        <div className="studio-shell space-y-10">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--hairline)]">
            <div className="space-y-1.5">
              <div className="font-mono text-xs uppercase tracking-[0.14em] text-[var(--accent-2)]">
                02 — Open Source Signals
              </div>
              <h2 className="font-sans text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[var(--ink)]">
                {isZh ? '开源贡献信号与组织拓扑' : 'Contribution Telemetry & Open Source Network'}
              </h2>
            </div>
            <p className="font-mono text-[0.72rem] text-[var(--muted)] sm:text-right">
              {isZh
                ? `GitHub REST API 公开快照 · 更新于 ${updatedText}`
                : `GitHub REST API snapshot · Updated ${updatedText}`}
            </p>
          </div>

          {/* ----------------------------------------------------------------
              A. CONTRIBUTION ACTIVITY (Primary Hero Interactive Chart)
              ---------------------------------------------------------------- */}
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-5 sm:p-7 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--accent)]">
                  A · {isZh ? '月度活动时序' : 'Monthly Time-Series'}
                </div>
                <h3 className="font-sans text-lg sm:text-xl font-semibold text-[var(--ink)] mt-1">
                  {timelineMetric === 'prs'
                    ? isZh
                      ? '月度公开 PR 活跃趋势（上游 vs 个人仓库）'
                      : 'Monthly Public PR Activity (Upstream vs Own Repos)'
                    : isZh
                      ? '已合并公开 PR 代码增删行数趋势'
                      : 'Merged Public PR Code Additions & Deletions'}
                </h3>
                <p className="text-xs text-[var(--muted)] mt-1">
                  {isZh
                    ? '点击任意月份柱体查看当月精确指标，并可一键联动筛选下方 PR 台账。'
                    : 'Select any month column to inspect exact metrics and filter the PR ledger below.'}
                </p>
              </div>

              <div
                className="inline-flex rounded-lg border border-[var(--hairline)] bg-[var(--surface-dark)] p-1 font-mono text-xs self-start"
                role="tablist"
                aria-label={isZh ? '切换时间序列指标' : 'Switch timeline metric'}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={timelineMetric === 'prs'}
                  onClick={() => setTimelineMetric('prs')}
                  className={`cursor-pointer px-3 py-1.5 rounded-md transition-colors ${
                    timelineMetric === 'prs'
                      ? 'bg-[var(--accent)] text-[#0c110e] font-semibold'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {isZh ? 'PR 数量' : 'PR Volume'}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={timelineMetric === 'loc'}
                  onClick={() => setTimelineMetric('loc')}
                  className={`cursor-pointer px-3 py-1.5 rounded-md transition-colors ${
                    timelineMetric === 'loc'
                      ? 'bg-[var(--accent-2)] text-[#0c110e] font-semibold'
                      : 'text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {isZh ? '代码增删 (+/-)' : 'Code Delta (+/-)'}
                </button>
              </div>
            </div>

            {/* Interactive Bar Chart Viewport */}
            <div className="relative overflow-x-auto pb-1">
              <div className="min-w-[540px] relative pt-5">
                {/* Horizontal Reference Gridlines */}
                <div
                  className="pointer-events-none absolute inset-x-0 top-5 bottom-7 flex flex-col justify-between"
                  aria-hidden="true"
                >
                  {[1, 0.5, 0].map((ratio) => {
                    const maxVal = timelineMetric === 'prs' ? maxPrBar : maxLocBar;
                    const tick = Math.round(maxVal * ratio);
                    return (
                      <div key={ratio} className="flex items-center gap-2">
                        <span className="font-mono text-[0.62rem] text-[var(--muted)] w-10 text-right tabular-nums">
                          {tick >= 1000 ? `${(tick / 1000).toFixed(1)}k` : tick}
                        </span>
                        <div className="flex-1 border-t border-dashed border-white/[0.08]" />
                      </div>
                    );
                  })}
                </div>

                <div className="pl-12 grid grid-flow-col auto-cols-fr gap-2 items-end h-56">
                  {snapshot.monthlyTimeline.map((pt) => {
                    const isActive = selectedMonth?.month === pt.month;
                    if (timelineMetric === 'prs') {
                      const hUp = Math.round((pt.upstreamMerged / maxPrBar) * 168);
                      const hOwn = Math.round((pt.ownMerged / maxPrBar) * 168);
                      const hOther = Math.round(
                        ((pt.upstreamClosed + pt.upstreamOpen) / maxPrBar) * 168
                      );
                      const total =
                        pt.upstreamMerged + pt.ownMerged + pt.upstreamClosed + pt.upstreamOpen;
                      return (
                        <button
                          key={pt.month}
                          type="button"
                          onClick={() => setActiveMonth(pt.month)}
                          aria-pressed={isActive}
                          aria-label={`${pt.month}: ${total} PRs`}
                          className={`cursor-pointer group flex flex-col items-center justify-end h-full rounded-lg px-1 pt-2 pb-1 transition-colors ${
                            isActive
                              ? 'bg-white/[0.06] ring-1 ring-[var(--accent)]/45'
                              : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <span className="font-mono text-[0.62rem] text-[var(--muted)] mb-1 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                            {total}
                          </span>
                          <div className="w-full max-w-[26px] flex flex-col justify-end gap-[2px]">
                            {hOther > 0 && (
                              <span
                                style={{ height: `${Math.max(3, hOther)}px` }}
                                className="w-full rounded-t-[2px] bg-[#5f6f66] block"
                              />
                            )}
                            {hOwn > 0 && (
                              <span
                                style={{ height: `${Math.max(3, hOwn)}px` }}
                                className="w-full bg-[#80c9d6] block"
                              />
                            )}
                            {hUp > 0 && (
                              <span
                                style={{ height: `${Math.max(4, hUp)}px` }}
                                className="w-full rounded-b-[2px] bg-[#b4edb5] block"
                              />
                            )}
                          </div>
                          <span
                            className={`font-mono text-[0.65rem] mt-2 tabular-nums ${
                              isActive ? 'text-[var(--accent)] font-semibold' : 'text-[var(--muted)]'
                            }`}
                          >
                            {pt.month.slice(2)}
                          </span>
                        </button>
                      );
                    }

                    const hAdd = Math.max(
                      pt.additions > 0 ? 4 : 0,
                      Math.round((pt.additions / maxLocBar) * 168)
                    );
                    const hDel = Math.max(
                      pt.deletions > 0 ? 4 : 0,
                      Math.round((pt.deletions / maxLocBar) * 168)
                    );
                    return (
                      <button
                        key={pt.month}
                        type="button"
                        onClick={() => setActiveMonth(pt.month)}
                        aria-pressed={isActive}
                        aria-label={`${pt.month}: +${pt.additions} / -${pt.deletions}`}
                        className={`cursor-pointer group flex flex-col items-center justify-end h-full rounded-lg px-1 pt-2 pb-1 transition-colors ${
                          isActive
                            ? 'bg-white/[0.06] ring-1 ring-[var(--accent-2)]/45'
                            : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <div className="flex items-end gap-1">
                          <span
                            style={{ height: `${hAdd}px` }}
                            className="w-2.5 sm:w-3 rounded-t-[2px] bg-[#b4edb5] block"
                          />
                          <span
                            style={{ height: `${hDel}px` }}
                            className="w-2.5 sm:w-3 rounded-t-[2px] bg-[#d98a82] block"
                          />
                        </div>
                        <span
                          className={`font-mono text-[0.65rem] mt-2 tabular-nums ${
                            isActive ? 'text-[var(--accent-2)] font-semibold' : 'text-[var(--muted)]'
                          }`}
                        >
                          {pt.month.slice(2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Month Telemetry Readout + Legend + Cross-Filter CTA */}
            {selectedMonth && (
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-lg bg-[var(--surface-dark)] border border-[var(--hairline)] px-4 py-3 font-mono text-xs tabular-nums">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <span className="text-[var(--ink)] font-semibold">{selectedMonth.month}</span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--accent)]">
                    <span className="w-2 h-2 rounded-sm bg-[#b4edb5]" />
                    {isZh ? '上游已合并' : 'Upstream Merged'}: {selectedMonth.upstreamMerged}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--accent-2)]">
                    <span className="w-2 h-2 rounded-sm bg-[#80c9d6]" />
                    {isZh ? '个人仓库合并' : 'Own Merged'}: {selectedMonth.ownMerged}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[var(--muted)]">
                    <span className="w-2 h-2 rounded-sm bg-[#5f6f66]" />
                    {isZh ? '未合并' : 'Unmerged'}: {selectedMonth.upstreamClosed + selectedMonth.upstreamOpen}
                  </span>
                  <span className="text-[var(--ink-secondary)]">
                    <span className="text-[#b4edb5]">+{selectedMonth.additions.toLocaleString()}</span>
                    {' / '}
                    <span className="text-[#d98a82]">-{selectedMonth.deletions.toLocaleString()}</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => jumpToExplorerWithMonth(selectedMonth.month)}
                  className="cursor-pointer self-start lg:self-auto shrink-0 px-3 py-1.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[#0c110e] transition-colors"
                >
                  {isZh
                    ? `检索 ${selectedMonth.month} 的 PR ↓`
                    : `Filter ${selectedMonth.month} PRs ↓`}
                </button>
              </div>
            )}

            <p className="font-mono text-[0.68rem] text-[var(--muted)] leading-relaxed">
              {isZh
                ? `口径说明：仅统计 GitHub 公开非镜像 PR（已剔除 ZXJC-niusile/start-mllm 同步分支 PR 防重复计数）；增删行数仅累计已合并 PR；数据更新于 ${updatedText}。`
                : `Methodology: Public non-mirror PRs only (fork-mirror PRs on ZXJC-niusile/start-mllm excluded); code delta sums merged PRs only; updated ${updatedText}.`}
            </p>
          </div>

          {/* ----------------------------------------------------------------
              B. OPEN SOURCE NETWORK (Signature Interactive Topology)
              ---------------------------------------------------------------- */}
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-5 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <div className="font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--accent-2)]">
                  B · {isZh ? '开源协作关系网络' : 'Open Source Network'}
                </div>
                <h3 className="font-sans text-lg sm:text-xl font-semibold text-[var(--ink)] mt-1">
                  {isZh ? '组织、上游仓库与贡献信号图谱' : 'Organizations, Upstream Repositories & Contribution Topology'}
                </h3>
                <p className="text-xs text-[var(--muted)] mt-1">
                  {isZh
                    ? '点击或悬停组织节点聚焦其上游仓库信号路径，并可直接下钻到该组织的 PR 证据列表。'
                    : 'Click or hover any organization node to trace connected repositories and filter PR evidence below.'}
                </p>
              </div>

              <div className="flex items-center gap-2 self-start">
                {activeOrgNode && (
                  <button
                    type="button"
                    onClick={() => jumpToExplorerWithOrg(activeOrgNode.org)}
                    className="cursor-pointer font-mono text-xs px-3 py-1.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[#0c110e] transition-colors"
                  >
                    {isZh
                      ? `查看 ${activeOrgNode.org} PR ↓`
                      : `View ${activeOrgNode.org} PRs ↓`}
                  </button>
                )}
                {selectedOrg && (
                  <button
                    type="button"
                    onClick={() => setSelectedOrg(null)}
                    className="cursor-pointer font-mono text-xs px-3 py-1.5 rounded-md border border-[var(--hairline-strong)] text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors"
                  >
                    {isZh ? '重置 ✕' : 'Reset ✕'}
                  </button>
                )}
              </div>
            </div>

            {/* Desktop/Tablet Deterministic SVG Topology */}
            <div className="hidden md:block rounded-lg border border-[var(--hairline)] bg-[var(--surface-dark)] p-4 overflow-x-auto">
              <svg
                viewBox={`0 0 ${networkLayout.svgW} ${networkLayout.svgH}`}
                className="w-full h-auto block select-none"
                role="img"
                aria-label={isZh ? '开源组织与上游仓库关系图谱' : 'Open source organization and repository topology'}
              >
                {/* Layer 1: Hub -> Org Bezier Edges */}
                {networkLayout.orgNodes.map((o) => {
                  const active = selectedOrg === null || selectedOrg === o.org;
                  const strokeW = Math.min(3.2, 1.1 + Math.log2(o.mergedPrs + 1) * 0.35);
                  const d = `M ${networkLayout.hubX + 74} ${networkLayout.hubY} C ${networkLayout.hubX + 145} ${networkLayout.hubY}, ${o.x - 105} ${o.y}, ${o.x - 84} ${o.y}`;
                  return (
                    <path
                      key={`hub-${o.org}`}
                      d={d}
                      fill="none"
                      stroke={active ? '#b4edb5' : 'rgba(233,238,231,0.14)'}
                      strokeOpacity={active ? (selectedOrg === o.org ? 0.92 : 0.45) : 0.16}
                      strokeWidth={selectedOrg === o.org ? strokeW + 0.6 : strokeW}
                    />
                  );
                })}

                {/* Layer 2: Org -> Repo Bezier Edges */}
                {networkLayout.repoNodes.map((r) => {
                  const parent = networkLayout.orgNodes.find((o) => o.org === r.org);
                  if (!parent) return null;
                  const active = selectedOrg === null || selectedOrg === r.org;
                  const d = `M ${parent.x + 84} ${parent.y} C ${parent.x + 150} ${parent.y}, ${r.x - 100} ${r.y}, ${r.x - 14} ${r.y}`;
                  return (
                    <path
                      key={`edge-${r.repo}`}
                      d={d}
                      fill="none"
                      stroke={active ? '#80c9d6' : 'rgba(233,238,231,0.12)'}
                      strokeOpacity={active ? (selectedOrg === r.org ? 0.9 : 0.4) : 0.14}
                      strokeWidth={selectedOrg === r.org ? 1.9 : 1.2}
                    />
                  );
                })}

                {/* Hub Node (@ZXJC-niusile) */}
                <g transform={`translate(${networkLayout.hubX}, ${networkLayout.hubY})`}>
                  <rect
                    x={-74}
                    y={-24}
                    width={148}
                    height={48}
                    rx={8}
                    fill="#1c2721"
                    stroke="#b4edb5"
                    strokeWidth={1.4}
                  />
                  <text
                    x={0}
                    y={-3}
                    textAnchor="middle"
                    fill="#e9eee7"
                    fontSize={12}
                    fontFamily="var(--font-mono)"
                    fontWeight={600}
                  >
                    @ZXJC-niusile
                  </text>
                  <text
                    x={0}
                    y={14}
                    textAnchor="middle"
                    fill="#b4edb5"
                    fontSize={10}
                    fontFamily="var(--font-mono)"
                  >
                    {snapshot.summary.upstreamMergedPrs} merged · {snapshot.summary.upstreamOrgsMerged} orgs
                  </text>
                </g>

                {/* Org Nodes (Interactive) */}
                {networkLayout.orgNodes.map((o) => {
                  const isFocused = selectedOrg === o.org;
                  const isDimmed = selectedOrg !== null && !isFocused;
                  return (
                    <g
                      key={o.org}
                      transform={`translate(${o.x}, ${o.y})`}
                      onClick={() => setSelectedOrg(isFocused ? null : o.org)}
                      onMouseEnter={() => setSelectedOrg(o.org)}
                      style={{ cursor: 'pointer', opacity: isDimmed ? 0.35 : 1 }}
                      role="button"
                      tabIndex={0}
                      aria-label={`${o.org}: ${o.mergedPrs} merged PRs`}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedOrg(isFocused ? null : o.org);
                        }
                      }}
                    >
                      <rect
                        x={-84}
                        y={-18}
                        width={168}
                        height={36}
                        rx={7}
                        fill={isFocused ? '#223029' : '#151e19'}
                        stroke={isFocused ? '#b4edb5' : 'rgba(233,238,231,0.22)'}
                        strokeWidth={isFocused ? 1.5 : 1}
                      />
                      <text
                        x={-72}
                        y={4}
                        fill="#e9eee7"
                        fontSize={11.5}
                        fontFamily="var(--font-mono)"
                        fontWeight={isFocused ? 600 : 500}
                      >
                        {o.org}
                      </text>
                      <text
                        x={72}
                        y={4}
                        textAnchor="end"
                        fill="#b4edb5"
                        fontSize={10.5}
                        fontFamily="var(--font-mono)"
                      >
                        {o.mergedPrs}
                      </text>
                    </g>
                  );
                })}

                {/* Upstream Repo Nodes (Clickable Links) */}
                {networkLayout.repoNodes.map((r) => {
                  const isDimmed = selectedOrg !== null && selectedOrg !== r.org;
                  return (
                    <a
                      key={r.repo}
                      href={r.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ opacity: isDimmed ? 0.25 : 1 }}
                    >
                      <g transform={`translate(${r.x}, ${r.y})`}>
                        <circle
                          cx={-14}
                          cy={0}
                          r={3.5}
                          fill={selectedOrg === r.org ? '#b4edb5' : '#80c9d6'}
                        />
                        <text
                          x={-2}
                          y={4}
                          fill="#e9eee7"
                          fontSize={11.5}
                          fontFamily="var(--font-mono)"
                          fontWeight={500}
                        >
                          {r.name}
                        </text>
                        <text
                          x={236}
                          y={4}
                          textAnchor="end"
                          fill="#84968b"
                          fontSize={10}
                          fontFamily="var(--font-mono)"
                        >
                          {r.mergedPrs} PR · ★{r.stars}
                        </text>
                      </g>
                    </a>
                  );
                })}
              </svg>
            </div>

            {/* Mobile Touch-Friendly Org & Repo Explorer */}
            <div className="md:hidden space-y-4">
              <div className="flex flex-wrap gap-2">
                {snapshot.relationGraph.map((orgNode) => {
                  const active = selectedOrg === orgNode.org;
                  return (
                    <button
                      key={orgNode.org}
                      type="button"
                      onClick={() => setSelectedOrg(active ? null : orgNode.org)}
                      className={`cursor-pointer font-mono text-xs px-3 py-1.5 rounded-md border transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--hairline)] bg-[var(--surface-dark)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {orgNode.org} ({orgNode.mergedPrs})
                    </button>
                  );
                })}
              </div>

              <div className="divide-y divide-[var(--hairline)] border-y border-[var(--hairline)]">
                {snapshot.relationGraph
                  .filter((o) => !selectedOrg || o.org === selectedOrg)
                  .flatMap((o) =>
                    o.repos.map((r) => (
                      <a
                        key={r.repo}
                        href={r.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-3 flex items-center justify-between gap-3 font-mono text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-[var(--ink)] font-medium truncate">
                            {o.org}/{r.name} ↗
                          </div>
                          <div className="text-[0.68rem] text-[var(--muted)] mt-0.5 uppercase">
                            {r.role}
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="text-[var(--accent)]">{r.mergedPrs} merged</div>
                          <div className="text-[var(--muted)] text-[0.68rem]">★ {r.stars}</div>
                        </div>
                      </a>
                    ))
                  )}
              </div>
            </div>
          </div>

          {/* ----------------------------------------------------------------
              C. ENGINEERING SIGNALS (Secondary Lower-Weight 3-Column Strip)
              ---------------------------------------------------------------- */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* C1: Owned Repo Language Byte Share (Clearly Distinguished) */}
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--bg-subtle)] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                <div>
                  <div className="font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[var(--muted)]">
                    C1 · {isZh ? '仓库语言字节占比' : 'Owned Repo Languages'}
                  </div>
                  <h3 className="font-sans text-sm font-semibold text-[var(--ink)] mt-1">
                    {isZh ? '个人公开仓库语言分布（字节口径）' : 'Owned Public Repos Language Share (Bytes)'}
                  </h3>
                </div>

                {/* Stacked Proportion Bar */}
                <div className="h-2 w-full rounded-full overflow-hidden flex bg-[var(--surface-dark)]">
                  {snapshot.repoLanguageBreakdown.slice(0, 6).map((item) => {
                    const pct = item.share <= 1 ? item.share * 100 : item.share;
                    return (
                      <div
                        key={item.language}
                        style={{
                          width: `${Math.max(2, pct)}%`,
                          backgroundColor: LANG_COLORS[item.language] ?? '#7a8b81',
                        }}
                        title={`${item.language}: ${pct.toFixed(1)}%`}
                      />
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 font-mono text-[0.72rem] tabular-nums">
                  {snapshot.repoLanguageBreakdown.slice(0, 6).map((item) => {
                    const pct = item.share <= 1 ? item.share * 100 : item.share;
                    return (
                      <div key={item.language} className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: LANG_COLORS[item.language] ?? '#7a8b81' }}
                          />
                          {item.language}
                        </span>
                        <span className="text-[var(--muted)]">{pct.toFixed(1)}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="font-mono text-[0.65rem] text-[var(--muted)] pt-3 border-t border-[var(--hairline)] leading-relaxed">
                {isZh
                  ? '注：按 GitHub 个人原创公开仓库语言字节聚合，区别于个人编写代码行数占比。'
                  : 'Note: Aggregated by GitHub repository language bytes across owned original repos, distinct from personal authored LOC share.'}
              </p>
            </div>

            {/* C2: Upstream PR Category Breakdown */}
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--bg-subtle)] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3.5">
                <div>
                  <div className="font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[var(--muted)]">
                    C2 · {isZh ? '贡献类别结构' : 'PR Categories'}
                  </div>
                  <h3 className="font-sans text-sm font-semibold text-[var(--ink)] mt-1">
                    {isZh ? '上游已合并 PR 类别分布' : 'Upstream Merged PR Categories'}
                  </h3>
                </div>

                <div className="space-y-2.5 font-mono text-[0.72rem] tabular-nums">
                  {categoryEntries.map(([key, count]) => {
                    const meta = CATEGORY_META[key] ?? { zh: key, en: key, color: '#84968b' };
                    const pct = Math.round((count / categoryTotal) * 100);
                    return (
                      <div key={key} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[var(--ink-secondary)]">
                            {isZh ? meta.zh : meta.en}
                          </span>
                          <span className="text-[var(--muted)]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--surface-dark)] overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.max(3, pct)}%`, backgroundColor: meta.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <p className="font-mono text-[0.65rem] text-[var(--muted)] pt-3 border-t border-[var(--hairline)]">
                {isZh
                  ? `基于 ${snapshot.summary.upstreamMergedPrs} 条已合并上游 PR 标题与变更类型归类`
                  : `Classified from ${snapshot.summary.upstreamMergedPrs} merged upstream PRs`}
              </p>
            </div>

            {/* C3: Featured Repositories Stars & Forks */}
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--bg-subtle)] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div>
                  <div className="font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[var(--muted)]">
                    C3 · {isZh ? '仓库声誉快照' : 'Featured Repos'}
                  </div>
                  <h3 className="font-sans text-sm font-semibold text-[var(--ink)] mt-1">
                    {isZh ? '精选仓库 Stars / Forks' : 'Featured Stars & Forks'}
                  </h3>
                </div>

                <div className="divide-y divide-[var(--hairline)] font-mono text-[0.72rem] tabular-nums">
                  {snapshot.featuredRepositories.slice(0, 5).map((repo) => (
                    <a
                      key={repo.fullName}
                      href={repo.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2 flex items-center justify-between gap-2 hover:text-[var(--accent)] transition-colors"
                    >
                      <span className="text-[var(--ink)] truncate">{repo.name}</span>
                      <span className="text-[var(--muted)] shrink-0">
                        ★ {repo.stars.toLocaleString()} · ⑂ {repo.forks}
                      </span>
                    </a>
                  ))}
                </div>
              </div>

              <p className="font-mono text-[0.65rem] text-[var(--muted)] pt-3 border-t border-[var(--hairline)]">
                {isZh ? `公开仓库元数据 · ${updatedText}` : `Public repo metadata · ${updatedText}`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          03 — CONTRIBUTION EXPLORER
          ==================================================================== */}
      <section id="contribution-explorer" className="py-14 md:py-20">
        <div className="studio-shell space-y-10">
          {/* Section Header */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[var(--hairline)]">
            <div className="space-y-1.5">
              <div className="font-mono text-xs uppercase tracking-[0.14em] text-[var(--accent)]">
                03 — Contribution Explorer
              </div>
              <h2 className="font-sans text-2xl sm:text-3xl font-semibold tracking-[-0.025em] text-[var(--ink)]">
                {isZh ? '精选代表贡献与全量 PR 检索台账' : 'Curated Highlights & Pull Request Explorer'}
              </h2>
            </div>
            <div className="font-mono text-xs text-[var(--muted)] tabular-nums">
              {isZh
                ? `显示 ${Math.min(visibleLimit, filteredPrs.length)} / ${filteredPrs.length} 条公开 PR`
                : `Showing ${Math.min(visibleLimit, filteredPrs.length)} of ${filteredPrs.length} public PRs`}
            </div>
          </div>

          {/* 3A: Compact Expandable Curated Highlights (Zero Giant Marketing Cards) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between font-mono text-[0.7rem] uppercase tracking-[0.12em] text-[var(--muted)]">
              <span>{isZh ? '代表性上游贡献（点击展开代码变更摘要）' : 'Selected Upstream Highlights (Click to inspect diff summary)'}</span>
              <span>{curated.length} {isZh ? '条精选' : 'featured'}</span>
            </div>

            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] divide-y divide-[var(--hairline)] overflow-hidden">
              {curated.map((item) => {
                const open = expandedCuratedId === item.id;
                const roleLabel =
                  item.authorRole === 'co-author'
                    ? isZh
                      ? '共同作者'
                      : 'Co-author'
                    : item.authorRole === 'lead'
                      ? isZh
                        ? '项目负责人'
                        : 'Project Lead'
                      : isZh
                        ? '已合并'
                        : 'Merged';
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      onClick={() => setExpandedCuratedId(open ? null : item.id)}
                      aria-expanded={open}
                      className="cursor-pointer w-full text-left px-4 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2 hover:bg-white/[0.025] transition-colors"
                    >
                      <div className="min-w-0 flex flex-wrap items-center gap-2 font-mono text-xs">
                        <span className="text-[var(--accent-2)] font-medium">{item.repo}</span>
                        {item.prNumber && (
                          <span className="text-[var(--muted)]">#{item.prNumber}</span>
                        )}
                        <span className="px-2 py-0.5 rounded border border-[var(--accent)]/30 bg-[var(--accent-soft)] text-[var(--accent)] text-[0.66rem]">
                          {roleLabel}
                        </span>
                        <span className="font-sans text-sm font-medium text-[var(--ink)] truncate max-w-full">
                          {item.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 font-mono text-[0.7rem] text-[var(--muted)] shrink-0">
                        <span>{item.date}</span>
                        <span className="text-[var(--ink-secondary)]">{open ? '−' : '+'}</span>
                      </div>
                    </button>

                    {open && (
                      <div className="px-4 sm:px-5 pb-4 pt-1 bg-[var(--surface-dark)] border-t border-[var(--hairline)] space-y-3">
                        <p className="text-xs sm:text-sm text-[var(--ink-secondary)] leading-relaxed">
                          {item.summary[locale]}
                        </p>
                        <div className="rounded-md border border-[var(--hairline)] bg-[#0b100d] p-3 font-mono text-[0.72rem] space-y-1 overflow-x-auto">
                          {item.diffHighlights.map((line, i) => (
                            <div
                              key={i}
                              className={
                                line.startsWith('+')
                                  ? 'text-[#b4edb5]'
                                  : line.startsWith('-')
                                    ? 'text-[#d98a82]'
                                    : 'text-[var(--muted)]'
                              }
                            >
                              {line}
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[0.7rem]">
                          <div className="flex flex-wrap gap-1.5 text-[var(--muted)]">
                            {item.techTags.map((tag) => (
                              <span
                                key={tag}
                                className="px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--hairline)]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                          <a
                            href={item.prUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[var(--accent)] hover:underline shrink-0"
                          >
                            {isZh ? '查看 GitHub 原始证据 ↗' : 'View on GitHub ↗'}
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3B: Developer-Tool Filter Toolbar */}
          <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['all', isZh ? '全部范围' : 'All Scope'],
                  ['upstream', isZh ? '上游开源项目' : 'Upstream'],
                  ['own', isZh ? '个人仓库' : 'Own Repos'],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setScopeFilter(val);
                    setVisibleLimit(20);
                  }}
                  className={`cursor-pointer font-mono text-xs px-3 py-1.5 rounded-md border transition-colors ${
                    scopeFilter === val
                      ? 'border-[var(--accent-2)] bg-[var(--accent-2-soft)] text-[var(--accent-2)]'
                      : 'border-[var(--hairline)] text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}

              <span className="h-4 w-px bg-[var(--hairline)] mx-1 hidden sm:inline-block" aria-hidden="true" />

              {(
                [
                  ['all', isZh ? '全部状态' : 'All Status'],
                  ['merged', isZh ? '已合并' : 'Merged'],
                  ['open', isZh ? '审阅中' : 'Open'],
                  ['closed', isZh ? '已关闭未合并' : 'Closed'],
                ] as const
              ).map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setStatusFilter(val);
                    setVisibleLimit(20);
                  }}
                  className={`cursor-pointer font-mono text-xs px-3 py-1.5 rounded-md border transition-colors ${
                    statusFilter === val
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--hairline)] text-[var(--muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}

              {/* Active Cross-Filter Badges (from Chart A / Network B) */}
              {monthFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setMonthFilter('all')}
                  className="cursor-pointer font-mono text-xs px-2.5 py-1.5 rounded-md border border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                >
                  {monthFilter} ✕
                </button>
              )}
              {orgFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setOrgFilter('all')}
                  className="cursor-pointer font-mono text-xs px-2.5 py-1.5 rounded-md border border-[var(--accent-2)]/40 bg-[var(--accent-2-soft)] text-[var(--accent-2)]"
                >
                  org:{orgFilter} ✕
                </button>
              )}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="cursor-pointer ml-auto font-mono text-xs text-[var(--muted)] hover:text-[var(--ink)] underline underline-offset-4"
                >
                  {isZh ? '清空筛选' : 'Reset'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isZh ? '搜索 PR 标题、仓库或编号...' : 'Search PR title, repo, or #number...'}
                aria-label={isZh ? '搜索 PR' : 'Search pull requests'}
                className="lg:col-span-2 px-3.5 py-2 rounded-md bg-[var(--surface-dark)] border border-[var(--hairline)] text-sm text-[var(--ink)] placeholder:text-[var(--muted)]"
              />
              <select
                value={repoFilter}
                onChange={(e) => {
                  setRepoFilter(e.target.value);
                  setVisibleLimit(20);
                }}
                aria-label={isZh ? '按仓库筛选' : 'Filter by repository'}
                className="px-3 py-2 rounded-md bg-[var(--surface-dark)] border border-[var(--hairline)] font-mono text-xs text-[var(--ink-secondary)]"
              >
                <option value="all">{isZh ? '全部仓库' : 'All Repos'}</option>
                {filterOptions.repos.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <select
                value={langFilter}
                onChange={(e) => {
                  setLangFilter(e.target.value);
                  setVisibleLimit(20);
                }}
                aria-label={isZh ? '按语言筛选' : 'Filter by language'}
                className="px-3 py-2 rounded-md bg-[var(--surface-dark)] border border-[var(--hairline)] font-mono text-xs text-[var(--ink-secondary)]"
              >
                <option value="all">{isZh ? '全部语言' : 'All Languages'}</option>
                {filterOptions.langs.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <select
                  value={yearFilter}
                  onChange={(e) => {
                    setYearFilter(e.target.value);
                    setMonthFilter('all');
                    setVisibleLimit(20);
                  }}
                  aria-label={isZh ? '按年份筛选' : 'Filter by year'}
                  className="w-1/2 px-2.5 py-2 rounded-md bg-[var(--surface-dark)] border border-[var(--hairline)] font-mono text-xs text-[var(--ink-secondary)]"
                >
                  <option value="all">{isZh ? '年份' : 'Year'}</option>
                  {filterOptions.years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
                <select
                  value={catFilter}
                  onChange={(e) => {
                    setCatFilter(e.target.value);
                    setVisibleLimit(20);
                  }}
                  aria-label={isZh ? '按类别筛选' : 'Filter by category'}
                  className="w-1/2 px-2.5 py-2 rounded-md bg-[var(--surface-dark)] border border-[var(--hairline)] font-mono text-xs text-[var(--ink-secondary)]"
                >
                  <option value="all">{isZh ? '类型' : 'Type'}</option>
                  {Object.entries(CATEGORY_META).map(([k, m]) => (
                    <option key={k} value={k}>
                      {isZh ? m.zh : m.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 3C: Compact Developer-Tool PR Ledger */}
          {filteredPrs.length === 0 ? (
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] p-10 text-center font-mono text-sm text-[var(--muted)]">
              {isZh ? '当前筛选条件下暂无公开 PR 记录。' : 'No public pull requests match the current filters.'}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--hairline)] bg-[var(--surface)] divide-y divide-[var(--hairline)] overflow-hidden">
              {filteredPrs.slice(0, visibleLimit).map((pr) => {
                const badge = statusBadge(pr.status, pr.authorRole);
                const cat = CATEGORY_META[pr.category];
                return (
                  <div
                    key={pr.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 hover:bg-white/[0.025] transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[0.7rem]">
                        <span className="text-[var(--muted)] tabular-nums">{pr.createdAt.slice(0, 10)}</span>
                        <span className="text-[var(--accent-2)]">{pr.repo}</span>
                        <span className="text-[var(--muted)]">#{pr.number}</span>
                        <span className={`px-2 py-0.5 rounded border text-[0.65rem] ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {cat && (
                          <span className="text-[var(--muted)]">
                            [{isZh ? cat.zh : cat.en}]
                          </span>
                        )}
                      </div>
                      <a
                        href={pr.htmlUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block text-sm font-medium text-[var(--ink)] hover:text-[var(--accent)] transition-colors"
                      >
                        {pr.title} <span aria-hidden="true" className="text-[var(--muted)]">↗</span>
                      </a>
                      {(pr.noteZh || pr.noteEn) && (
                        <p className="text-xs text-[var(--muted)]">{isZh ? pr.noteZh : pr.noteEn}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 font-mono text-[0.72rem] shrink-0 text-[var(--muted)] tabular-nums">
                      <span>{pr.language}</span>
                      {pr.additions !== null && pr.deletions !== null && (
                        <span className="px-2 py-0.5 rounded bg-[var(--surface-dark)] border border-[var(--hairline)]">
                          <span className="text-[#b4edb5]">+{pr.additions}</span>{' '}
                          <span className="text-[#d98a82]">-{pr.deletions}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {filteredPrs.length > visibleLimit && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + 25)}
                className="cursor-pointer font-mono text-xs px-5 py-2.5 rounded-md border border-[var(--hairline-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                {isZh
                  ? `加载更多（剩余 ${filteredPrs.length - visibleLimit} 条）`
                  : `Load more (${filteredPrs.length - visibleLimit} remaining)`}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
