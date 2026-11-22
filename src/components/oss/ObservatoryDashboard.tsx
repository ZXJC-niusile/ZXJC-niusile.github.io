import { useMemo, useState } from 'react';
import {
  GITHUB_SNAPSHOT,
  formatSnapshotDate,
  type GitHubPullRequest,
  type MonthlyActivityPoint,
} from '../../data/github';
import { CURATED_CONTRIBUTIONS } from '../../data/contributions';

interface Props {
  locale: 'zh' | 'en';
}

const CATEGORY_META: Record<string, { zh: string; en: string; color: string }> = {
  feature: { zh: '功能与模型复现', en: 'Feature & Reproduction', color: '#38BDF8' },
  fix: { zh: '缺陷修复与兼容', en: 'Bugfix & Compatibility', color: '#34D399' },
  docs: { zh: '教程与文档体系', en: 'Docs & Curriculum', color: '#A78BFA' },
  'ci-test': { zh: 'CI 与离线测试', en: 'CI & Testing', color: '#FBBF24' },
  refactor: { zh: '重构与工程清理', en: 'Refactor & Cleanup', color: '#FB7185' },
};

const LANG_COLORS: Record<string, string> = {
  Python: '#38BDF8',
  Java: '#F59E0B',
  TypeScript: '#60A5FA',
  HTML: '#FB7185',
  CSS: '#A78BFA',
  Shell: '#34D399',
  JavaScript: '#FDE047',
  Markdown: '#94A3B8',
  'Jupyter Notebook': '#FB923C',
};

export default function ObservatoryDashboard({ locale }: Props) {
  const isZh = locale === 'zh';
  const snapshot = GITHUB_SNAPSHOT;
  const updatedText = formatSnapshotDate(snapshot.meta.collectedAt, locale);

  // Interactive chart states
  const [timelineMode, setTimelineMode] = useState<'prs' | 'churn'>('prs');
  const [selectedMonth, setSelectedMonth] = useState<MonthlyActivityPoint>(
    snapshot.monthlyTimeline[snapshot.monthlyTimeline.length - 1]
  );
  const [selectedOrg, setSelectedOrg] = useState<string | null>(null);
  const [expandedCuratedId, setExpandedCuratedId] = useState<string>(CURATED_CONTRIBUTIONS[0].id);

  // Full PR timeline filters
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'merged' | 'open' | 'closed' | 'maintained'
  >('all');
  const [scopeFilter, setScopeFilter] = useState<'upstream' | 'all' | 'own'>('upstream');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [repoFilter, setRepoFilter] = useState<string>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(18);

  const filterOptions = useMemo(() => {
    const years = Array.from(new Set(snapshot.pullRequests.map((p) => String(p.year)))).sort(
      (a, b) => Number(b) - Number(a)
    );
    const repos = Array.from(new Set(snapshot.pullRequests.map((p) => p.repo))).sort();
    const langs = Array.from(new Set(snapshot.pullRequests.map((p) => p.language))).sort();
    return { years, repos, langs };
  }, [snapshot.pullRequests]);

  const filteredPrs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.pullRequests.filter((pr: GitHubPullRequest) => {
      if (scopeFilter === 'upstream' && !pr.isUpstream) return false;
      if (scopeFilter === 'own' && pr.isUpstream) return false;

      if (statusFilter === 'maintained') {
        const isMaintained = !pr.isUpstream || pr.repo === 'datawhalechina/start-mllm';
        if (!isMaintained) return false;
      } else if (statusFilter !== 'all' && pr.status !== statusFilter) {
        return false;
      }

      if (yearFilter !== 'all' && String(pr.year) !== yearFilter) return false;
      if (repoFilter !== 'all' && pr.repo !== repoFilter) return false;
      if (langFilter !== 'all' && pr.language !== langFilter) return false;
      if (catFilter !== 'all' && pr.category !== catFilter) return false;

      if (q) {
        const hay = `${pr.repo} #${pr.number} ${pr.title} ${pr.category} ${pr.language}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.pullRequests, scopeFilter, statusFilter, yearFilter, repoFilter, langFilter, catFilter, query]);

  const maxPrPerMonth = Math.max(
    1,
    ...snapshot.monthlyTimeline.map((m) => m.upstreamMerged + m.ownMerged + m.upstreamClosed)
  );
  const maxChurnPerMonth = Math.max(
    1,
    ...snapshot.monthlyTimeline.map((m) => Math.max(m.additions, m.deletions))
  );

  const categoryEntries = Object.entries(snapshot.categoryBreakdown.upstreamMerged).sort(
    (a, b) => b[1] - a[1]
  );
  const totalUpstreamMergedForCat = categoryEntries.reduce((acc, [, v]) => acc + v, 0) || 1;

  const statusBadge = (status: string, role?: string) => {
    if (status === 'maintained') {
      return {
        label: isZh ? '核心维护项目' : 'Maintained Project',
        cls: 'text-sky-300 border-sky-400/35 bg-sky-400/10',
      };
    }
    if (status === 'merged') {
      return {
        label:
          role === 'co-author'
            ? isZh
              ? '已合并 · 共同作者'
              : 'PR Merged · Co-author'
            : isZh
              ? 'PR 已合并'
              : 'PR Merged',
        cls: 'text-emerald-300 border-emerald-400/35 bg-emerald-400/10',
      };
    }
    if (status === 'open') {
      return {
        label: isZh ? 'PR 进行中' : 'PR Open',
        cls: 'text-amber-300 border-amber-400/35 bg-amber-400/10',
      };
    }
    return {
      label: isZh ? '已关闭未合并' : 'Closed Unmerged',
      cls: 'text-slate-400 border-slate-500/35 bg-slate-500/10',
    };
  };

  return (
    <div className="space-y-16">
      {/* =================================================================
          SECTION 1: FEATURED UPSTREAM CONTRIBUTIONS (DIFF-STYLE INSPECTOR)
         ================================================================= */}
      <section aria-labelledby="featured-oss-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="font-mono text-xs tracking-[0.16em] uppercase text-sky-400 mb-2">
              01 // {isZh ? '精选上游开源贡献' : 'Featured Upstream Contributions'}
            </p>
            <h2 id="featured-oss-heading" className="display-serif text-3xl md:text-4xl text-white">
              {isZh ? '经核验的上游 PR 与核心代码贡献' : 'Verified Upstream Pull Requests & Maintainer Work'}
            </h2>
          </div>
          <p className="font-mono text-xs text-slate-400 max-w-md">
            {isZh
              ? '每一条记录均直接核验自 GitHub 公开 PR 状态，严格区分作者、共同作者与未合并 PR。'
              : 'Every record is verified directly against public GitHub PRs, strictly distinguishing author, co-author, and unmerged states.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {CURATED_CONTRIBUTIONS.map((item, idx) => {
            const expanded = expandedCuratedId === item.id;
            const badge = statusBadge(item.status, item.authorRole);
            const isFullSpanLast =
              CURATED_CONTRIBUTIONS.length % 2 === 1 && idx === CURATED_CONTRIBUTIONS.length - 1;
            return (
              <article
                key={item.id}
                className={`rounded-2xl border transition-colors ${
                  isFullSpanLast ? 'lg:col-span-12' : 'lg:col-span-6'
                } ${
                  expanded
                    ? 'border-sky-400/45 bg-[#141A26]'
                    : 'border-white/10 bg-[#11151E] hover:border-white/25'
                }`}
              >
                <div className="p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="text-sky-300 font-medium">{item.repo}</span>
                      {item.prNumber && <span className="text-slate-500">#{item.prNumber}</span>}
                    </div>
                    <span
                      className={`font-mono text-[0.68rem] px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold text-white leading-snug">
                    <a
                      href={item.prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-sky-300 transition-colors"
                    >
                      {item.title}
                    </a>
                  </h3>

                  <p className="text-sm text-slate-300 leading-relaxed">{item.summary[locale]}</p>

                  {/* Diff-style technical summary */}
                  <div className="rounded-xl border border-white/10 bg-[#0A0D14] p-3.5 font-mono text-xs space-y-1.5 overflow-x-auto">
                    <div className="flex items-center justify-between text-[0.66rem] text-slate-500 pb-1.5 border-b border-white/8">
                      <span>diff --git verified-contribution</span>
                      <span>
                        {item.date} · {item.language}
                      </span>
                    </div>
                    {item.diffHighlights.map((line, i) => (
                      <div
                        key={i}
                        className={
                          line.startsWith('+')
                            ? 'text-emerald-300/95'
                            : line.startsWith('-')
                              ? 'text-rose-300/90'
                              : 'text-slate-300'
                        }
                      >
                        {line}
                      </div>
                    ))}
                  </div>

                  {expanded && (
                    <div className="pt-1 space-y-3 text-sm text-slate-300">
                      <p className="border-l-2 border-sky-400/60 pl-3 text-slate-200">
                        {item.impact[locale]}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {item.techTags.map((tag) => (
                          <span
                            key={tag}
                            className="font-mono text-[0.68rem] px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/8 flex items-center justify-between gap-3 text-xs font-mono">
                    <button
                      type="button"
                      onClick={() => setExpandedCuratedId(expanded ? '' : item.id)}
                      className="cursor-pointer text-slate-400 hover:text-white transition-colors"
                      aria-expanded={expanded}
                    >
                      {expanded
                        ? isZh
                          ? '收起详情 ↑'
                          : 'Collapse details ↑'
                        : isZh
                          ? '查看影响与技术栈 ↓'
                          : 'Inspect impact & stack ↓'}
                    </button>
                    <a
                      href={item.prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-300 hover:text-sky-200"
                    >
                      {isZh ? '查看原始 PR ↗' : 'View on GitHub ↗'}
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* =================================================================
          SECTION 2: INTERACTIVE GITHUB DATA VISUALIZATIONS
         ================================================================= */}
      <section aria-labelledby="telemetry-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="font-mono text-xs tracking-[0.16em] uppercase text-emerald-400 mb-2">
              02 // {isZh ? '公开贡献数据可视化' : 'Public GitHub Data Studio'}
            </p>
            <h2 id="telemetry-heading" className="display-serif text-3xl md:text-4xl text-white">
              {isZh ? '构建期采集的交互式开源档案图表' : 'Build-Time Collected Contribution Telemetry'}
            </h2>
          </div>
          <div className="font-mono text-[0.72rem] text-slate-400 bg-white/[0.03] border border-white/10 rounded-lg px-3.5 py-2">
            <div>
              {isZh ? '数据源：' : 'Source: '}
              <span className="text-slate-200">{snapshot.meta.source}</span>
            </div>
            <div>
              {isZh ? '快照更新时间：' : 'Snapshot Updated: '}
              <span className="text-emerald-300">{updatedText}</span>
            </div>
          </div>
        </div>

        {/* Row A: Monthly Activity / Code Delta Interactive Chart */}
        <div className="rounded-2xl border border-white/10 bg-[#11151E] p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-white">
                {timelineMode === 'prs'
                  ? isZh
                    ? '月度公开 Pull Request 活跃趋势'
                    : 'Monthly Public Pull Request Activity'
                  : isZh
                    ? '已合并公开 PR 代码增删行数趋势'
                    : 'Merged Public PR Additions & Deletions Trend'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {timelineMode === 'prs'
                  ? isZh
                    ? '悬停或点选任意月份柱状条查看上游合并、个人维护合并及关闭未合并 PR 细分。'
                    : 'Hover or tap any month bar to inspect upstream merged, own-repo merged, and closed-unmerged PR counts.'
                  : isZh
                    ? '统计公开已合并 PR 的 diff 增删行数（含教程文档与模型复现代码，不作为个人编码能力评分）。'
                    : 'Aggregated diff additions/deletions across merged public PRs (includes tutorials & model reproductions; never a coding-skill score).'}
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-white/12 p-1 bg-[#0B0E15] font-mono text-xs self-start">
              <button
                type="button"
                onClick={() => setTimelineMode('prs')}
                className={`cursor-pointer px-3 py-1.5 rounded-md transition-colors ${
                  timelineMode === 'prs' ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
                }`}
              >
                {isZh ? 'PR 数量' : 'PR Volume'}
              </button>
              <button
                type="button"
                onClick={() => setTimelineMode('churn')}
                className={`cursor-pointer px-3 py-1.5 rounded-md transition-colors ${
                  timelineMode === 'churn'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {isZh ? '代码增删 (+/-)' : 'Code Delta (+/-)'}
              </button>
            </div>
          </div>

          {/* Interactive Bar Chart (accessible buttons for keyboard & touch!) */}
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[560px] grid items-end gap-3 h-56 pt-4 px-2 border-b border-white/10"
              style={{ gridTemplateColumns: `repeat(${snapshot.monthlyTimeline.length}, minmax(0, 1fr))` }}
            >
              {snapshot.monthlyTimeline.map((pt) => {
                const isSelected = selectedMonth?.month === pt.month;
                if (timelineMode === 'prs') {
                  const total = pt.upstreamMerged + pt.ownMerged + pt.upstreamClosed;
                  const hTotal = Math.max(6, Math.round((total / maxPrPerMonth) * 165));
                  const hUp = Math.round((pt.upstreamMerged / Math.max(total, 1)) * hTotal);
                  const hOwn = Math.round((pt.ownMerged / Math.max(total, 1)) * hTotal);
                  const hClosed = Math.max(0, hTotal - hUp - hOwn);
                  return (
                    <button
                      key={pt.month}
                      type="button"
                      onMouseEnter={() => setSelectedMonth(pt)}
                      onFocus={() => setSelectedMonth(pt)}
                      onClick={() => setSelectedMonth(pt)}
                      className={`cursor-pointer group flex flex-col items-center justify-end h-full pb-1 rounded-t-lg transition-colors ${
                        isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                      }`}
                      aria-label={`${pt.month}: ${total} PRs`}
                    >
                      <span className="font-mono text-[0.68rem] text-slate-400 mb-1.5 group-hover:text-white">
                        {total}
                      </span>
                      <div className="w-7 sm:w-9 flex flex-col-reverse rounded-t overflow-hidden">
                        {hUp > 0 && (
                          <span
                            style={{ height: `${hUp}px` }}
                            className="w-full bg-emerald-400/90 block"
                          />
                        )}
                        {hOwn > 0 && (
                          <span
                            style={{ height: `${hOwn}px` }}
                            className="w-full bg-sky-400/85 block"
                          />
                        )}
                        {hClosed > 0 && (
                          <span
                            style={{ height: `${hClosed}px` }}
                            className="w-full bg-slate-500/75 block"
                          />
                        )}
                      </div>
                      <span className="font-mono text-[0.65rem] text-slate-400 mt-2">
                        {pt.month.slice(2)}
                      </span>
                    </button>
                  );
                }

                const hAdd = Math.max(4, Math.round((pt.additions / maxChurnPerMonth) * 150));
                const hDel = Math.max(2, Math.round((pt.deletions / maxChurnPerMonth) * 150));
                return (
                  <button
                    key={pt.month}
                    type="button"
                    onMouseEnter={() => setSelectedMonth(pt)}
                    onFocus={() => setSelectedMonth(pt)}
                    onClick={() => setSelectedMonth(pt)}
                    className={`cursor-pointer group flex flex-col items-center justify-end h-full pb-1 rounded-t-lg transition-colors ${
                      isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                    }`}
                    aria-label={`${pt.month}: +${pt.additions} / -${pt.deletions}`}
                  >
                    <div className="flex items-end gap-1">
                      <span
                        style={{ height: `${hAdd}px` }}
                        className="w-3 sm:w-4 rounded-t bg-emerald-400/90 block"
                      />
                      <span
                        style={{ height: `${hDel}px` }}
                        className="w-3 sm:w-4 rounded-t bg-rose-400/85 block"
                      />
                    </div>
                    <span className="font-mono text-[0.65rem] text-slate-400 mt-2">
                      {pt.month.slice(2)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Month Telemetry Readout + Legend */}
          {selectedMonth && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl bg-[#0B0E15] border border-white/10 px-4 py-3 font-mono text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-white font-semibold">{selectedMonth.month}</span>
                <span className="text-emerald-300">
                  {isZh ? '上游已合并' : 'Upstream Merged'}: {selectedMonth.upstreamMerged}
                </span>
                <span className="text-sky-300">
                  {isZh ? '个人仓库合并' : 'Own Merged'}: {selectedMonth.ownMerged}
                </span>
                <span className="text-slate-400">
                  {isZh ? '上游未合并' : 'Closed Unmerged'}: {selectedMonth.upstreamClosed}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-emerald-300">+{selectedMonth.additions.toLocaleString()}</span>
                <span className="text-rose-300">-{selectedMonth.deletions.toLocaleString()}</span>
              </div>
            </div>
          )}

          <p className="font-mono text-[0.68rem] text-slate-500">
            {isZh
              ? `统计定义：仅纳入 GitHub 公开非镜像 PR（已剔除 ZXJC-niusile/start-mllm 同步分支 PR 防重复计数）；增删行数仅累计已合并 PR；数据更新于 ${updatedText}。`
              : `Definition: Public non-mirror PRs only (fork-mirror PRs on ZXJC-niusile/start-mllm excluded to avoid double counting); additions/deletions sum merged PRs only; updated ${updatedText}.`}
          </p>
        </div>

        {/* Row B: Organization -> Repository Relation Graph */}
        <div className="rounded-2xl border border-white/10 bg-[#11151E] p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-white">
                {isZh ? '开源组织与上游仓库关系图谱' : 'Organization & Upstream Repository Relation Graph'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isZh
                  ? '点击或悬停组织节点聚焦对应的上游仓库与已合并 PR 证据链路。'
                  : 'Click or hover any organization node to highlight connected upstream repositories and merged PR evidence.'}
              </p>
            </div>
            {selectedOrg && (
              <button
                type="button"
                onClick={() => setSelectedOrg(null)}
                className="cursor-pointer self-start font-mono text-xs px-3 py-1 rounded-full border border-sky-400/40 text-sky-300 hover:bg-sky-400/10"
              >
                {isZh ? '重置聚焦 ✕' : 'Clear focus ✕'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Center Profile + Organizations column */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="p-3.5 rounded-xl border border-sky-400/40 bg-sky-400/10 flex items-center justify-between font-mono text-xs">
                <span className="text-white font-semibold">@ZXJC-niusile</span>
                <span className="text-sky-300">
                  {snapshot.summary.upstreamOrgsMerged} {isZh ? '个组织' : 'Orgs'} ·{' '}
                  {snapshot.summary.upstreamReposMerged} {isZh ? '个上游仓库' : 'Repos'}
                </span>
              </div>

              {snapshot.relationGraph.map((orgNode) => {
                const active = selectedOrg === orgNode.org;
                return (
                  <button
                    key={orgNode.org}
                    type="button"
                    onClick={() => setSelectedOrg(active ? null : orgNode.org)}
                    onMouseEnter={() => setSelectedOrg(orgNode.org)}
                    className={`cursor-pointer w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                      active
                        ? 'border-emerald-400/50 bg-emerald-400/10'
                        : 'border-white/10 bg-[#0B0E15] hover:border-white/25'
                    }`}
                  >
                    <div>
                      <div className="font-mono text-sm text-white font-medium">{orgNode.org}</div>
                      <div className="font-mono text-[0.68rem] text-slate-400 mt-0.5">
                        {orgNode.repos.length} {isZh ? '个已合入仓库' : 'merged repos'}
                      </div>
                    </div>
                    <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-emerald-400/15 text-emerald-300">
                      {orgNode.mergedPrs} merged
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Connected Upstream Repositories */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {snapshot.relationGraph.flatMap((orgNode) =>
                orgNode.repos.map((r) => {
                  const dimmed = selectedOrg !== null && selectedOrg !== orgNode.org;
                  return (
                    <a
                      key={r.repo}
                      href={r.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`block p-4 rounded-xl border transition-all ${
                        dimmed
                          ? 'opacity-30 border-white/5 bg-[#0B0E15]'
                          : 'border-white/12 bg-[#0D1119] hover:border-sky-400/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[0.68rem] mb-1.5">
                        <span className="text-slate-400">{orgNode.org}</span>
                        <span className="px-2 py-0.5 rounded bg-white/8 text-sky-300 uppercase">
                          {r.role}
                        </span>
                      </div>
                      <div className="font-semibold text-white text-sm mb-2">{r.name} ↗</div>
                      <div className="flex items-center justify-between font-mono text-[0.7rem] text-slate-400">
                        <span className="text-emerald-300">{r.mergedPrs} merged PRs</span>
                        <span>★ {r.stars.toLocaleString()}</span>
                      </div>
                    </a>
                  );
                })
              )}
            </div>
          </div>
          <p className="font-mono text-[0.68rem] text-slate-500">
            {isZh
              ? `数据源：GitHub Public REST API · 统计范围：存在至少 1 个已合并（含经核验共同作者）公开 PR 的上游组织与仓库 · 更新于 ${updatedText}。`
              : `Source: GitHub Public REST API · Scope: Upstream organizations & repositories with ≥1 verified merged PR (including verified co-authored PR) · Updated ${updatedText}.`}
          </p>
        </div>

        {/* Row C: 3-Column Metrics Grid (Categories, Featured Stars/Forks, Own Repo Languages) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* PR Category Breakdown */}
          <div className="rounded-2xl border border-white/10 bg-[#11151E] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {isZh ? '上游 PR 贡献类别分布' : 'Upstream PR Category Breakdown'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isZh
                    ? `共 ${totalUpstreamMergedForCat} 个上游已合并 PR 按标题语义归类`
                    : `${totalUpstreamMergedForCat} merged upstream PRs grouped by change type`}
                </p>
              </div>
              <div className="space-y-3">
                {categoryEntries.map(([cat, count]) => {
                  const meta = CATEGORY_META[cat] || { zh: cat, en: cat, color: '#94A3B8' };
                  const pct = Math.round((count / totalUpstreamMergedForCat) * 100);
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-slate-200">{isZh ? meta.zh : meta.en}</span>
                        <span className="text-slate-400">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.max(4, pct)}%`, backgroundColor: meta.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="font-mono text-[0.65rem] text-slate-500">
              {isZh
                ? `范围：上游已合并公开 PR（不含未合并 PR）· ${updatedText}`
                : `Scope: Merged upstream public PRs only · ${updatedText}`}
            </p>
          </div>

          {/* Featured Repositories Stars / Forks */}
          <div className="rounded-2xl border border-white/10 bg-[#11151E] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {isZh ? '精选仓库 Stars / Forks' : 'Featured Repo Stars & Forks'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isZh
                    ? '涵盖担任负责人的上游仓库与个人原创公开仓库'
                    : 'Covers upstream Lead repo & public original repositories'}
                </p>
              </div>
              <div className="space-y-2.5">
                {snapshot.featuredRepositories.map((repo) => (
                  <a
                    key={repo.fullName}
                    href={repo.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0B0E15] border border-white/8 hover:border-sky-400/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-white truncate">{repo.name}</div>
                      <div className="font-mono text-[0.65rem] text-slate-500">
                        {repo.owner} · {repo.role}
                      </div>
                    </div>
                    <div className="font-mono text-xs shrink-0 flex items-center gap-3">
                      <span className="text-amber-300">★ {repo.stars}</span>
                      <span className="text-slate-400">⑂ {repo.forks}</span>
                    </div>
                  </a>
                ))}
              </div>
            </div>
            <p className="font-mono text-[0.65rem] text-slate-500">
              {isZh
                ? `数据源：GitHub Repos API 实测快照 · ${updatedText}`
                : `Source: GitHub Repos API snapshot · ${updatedText}`}
            </p>
          </div>

          {/* Owned Original Repositories Language Composition */}
          <div className="rounded-2xl border border-white/10 bg-[#11151E] p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-white">
                  {isZh ? '原创公开仓库语言构成' : 'Owned Repo Language Bytes'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isZh
                    ? '按 GitHub 仓库语言字节统计，反映仓库整体构成而非个人净代码比例。'
                    : 'GitHub repository language byte totals across original non-fork repos (not claimed as personal authorship ratio).'}
                </p>
              </div>

              {/* Stacked proportion bar */}
              <div className="h-3 w-full rounded-full overflow-hidden flex bg-white/8">
                {snapshot.repoLanguageBreakdown.map((l) => (
                  <div
                    key={l.language}
                    title={`${l.language}: ${l.share}%`}
                    style={{
                      width: `${Math.max(1.5, l.share)}%`,
                      backgroundColor: LANG_COLORS[l.language] || '#94A3B8',
                    }}
                  />
                ))}
              </div>

              <div className="space-y-2">
                {snapshot.repoLanguageBreakdown.map((l) => (
                  <div
                    key={l.language}
                    className="flex items-center justify-between font-mono text-xs"
                  >
                    <span className="inline-flex items-center gap-2 text-slate-200">
                      <span
                        className="w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: LANG_COLORS[l.language] || '#94A3B8' }}
                      />
                      {l.language}
                    </span>
                    <span className="text-slate-400">
                      {l.share}% · {(l.bytes / 1024).toFixed(0)} KB
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <p className="font-mono text-[0.65rem] text-slate-500">
              {isZh
                ? `定义：统计 ZXJC-niusile 非 fork 公开项目仓库级字节占比 · ${updatedText}`
                : `Definition: Repo-level byte share across ZXJC-niusile public non-fork repos · ${updatedText}`}
            </p>
          </div>
        </div>
      </section>

      {/* =================================================================
          SECTION 3: FULL FILTERABLE CONTRIBUTION TIMELINE
         ================================================================= */}
      <section aria-labelledby="timeline-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="font-mono text-xs tracking-[0.16em] uppercase text-amber-300 mb-2">
              03 // {isZh ? '可检索贡献时间轴' : 'Filterable Contribution Timeline'}
            </p>
            <h2 id="timeline-heading" className="display-serif text-3xl md:text-4xl text-white">
              {isZh ? '全部公开 PR 原始档案' : 'Complete Public Pull Request Ledger'}
            </h2>
          </div>
          <div className="font-mono text-xs text-slate-400">
            {isZh
              ? `当前匹配 ${filteredPrs.length} 条记录`
              : `${filteredPrs.length} matching records`}
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="rounded-2xl border border-white/10 bg-[#11151E] p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['upstream', isZh ? '仅上游贡献' : 'Upstream Only'],
                ['all', isZh ? '全部公开 PR' : 'All Public PRs'],
                ['own', isZh ? '自研/维护项目' : 'Own Projects'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setScopeFilter(val);
                  setVisibleLimit(18);
                }}
                className={`cursor-pointer font-mono text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  scopeFilter === val
                    ? 'border-sky-400 bg-sky-400/15 text-sky-200'
                    : 'border-white/12 text-slate-400 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}

            <span className="hidden sm:inline-block w-px h-6 bg-white/10 self-center mx-1" />

            {(
              [
                ['all', isZh ? '全部状态' : 'All Status'],
                ['merged', 'PR Merged'],
                ['open', 'PR Open'],
                ['closed', isZh ? '已关闭未合并' : 'Closed Unmerged'],
                ['maintained', isZh ? '维护项目' : 'Maintained Project'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setStatusFilter(val);
                  setVisibleLimit(18);
                }}
                className={`cursor-pointer font-mono text-xs px-3 py-1.5 rounded-full border transition-colors ${
                  statusFilter === val
                    ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                    : 'border-white/12 text-slate-400 hover:text-white'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isZh ? '搜索 PR 标题或仓库...' : 'Search PR title or repo...'}
              aria-label={isZh ? '搜索 PR' : 'Search pull requests'}
              className="lg:col-span-2 px-3.5 py-2 rounded-lg bg-[#0A0D14] border border-white/12 text-sm text-white placeholder:text-slate-500"
            />
            <select
              value={repoFilter}
              onChange={(e) => setRepoFilter(e.target.value)}
              aria-label={isZh ? '按仓库筛选' : 'Filter by repository'}
              className="px-3 py-2 rounded-lg bg-[#0A0D14] border border-white/12 font-mono text-xs text-slate-200"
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
              onChange={(e) => setLangFilter(e.target.value)}
              aria-label={isZh ? '按语言筛选' : 'Filter by language'}
              className="px-3 py-2 rounded-lg bg-[#0A0D14] border border-white/12 font-mono text-xs text-slate-200"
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
                onChange={(e) => setYearFilter(e.target.value)}
                aria-label={isZh ? '按年份筛选' : 'Filter by year'}
                className="w-1/2 px-2.5 py-2 rounded-lg bg-[#0A0D14] border border-white/12 font-mono text-xs text-slate-200"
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
                onChange={(e) => setCatFilter(e.target.value)}
                aria-label={isZh ? '按类别筛选' : 'Filter by category'}
                className="w-1/2 px-2.5 py-2 rounded-lg bg-[#0A0D14] border border-white/12 font-mono text-xs text-slate-200"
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

        {/* PR List */}
        {filteredPrs.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#11151E] p-10 text-center font-mono text-sm text-slate-400">
            {isZh ? '当前筛选条件下暂无公开 PR 记录。' : 'No public pull requests match the current filters.'}
          </div>
        ) : (
          <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#11151E] overflow-hidden">
            {filteredPrs.slice(0, visibleLimit).map((pr) => {
              const badge = statusBadge(pr.status, pr.authorRole);
              const cat = CATEGORY_META[pr.category];
              return (
                <div
                  key={pr.id}
                  className="p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[0.7rem]">
                      <span className="text-slate-500">{pr.createdAt.slice(0, 10)}</span>
                      <span className="text-sky-300">{pr.repo}</span>
                      <span className="text-slate-500">#{pr.number}</span>
                      <span className={`px-2 py-0.5 rounded-full border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      {cat && (
                        <span className="px-2 py-0.5 rounded bg-white/6 text-slate-300">
                          {isZh ? cat.zh : cat.en}
                        </span>
                      )}
                    </div>
                    <a
                      href={pr.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-sm sm:text-[0.95rem] font-medium text-white hover:text-sky-300 transition-colors"
                    >
                      {pr.title} ↗
                    </a>
                    {(pr.noteZh || pr.noteEn) && (
                      <p className="text-xs text-slate-400">{isZh ? pr.noteZh : pr.noteEn}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 font-mono text-xs shrink-0 text-slate-400">
                    <span>{pr.language}</span>
                    {pr.additions !== null && pr.deletions !== null && (
                      <span className="px-2 py-1 rounded bg-[#0A0D14] border border-white/8">
                        <span className="text-emerald-400">+{pr.additions}</span>{' '}
                        <span className="text-rose-400">-{pr.deletions}</span>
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
              className="cursor-pointer font-mono text-xs px-5 py-2.5 rounded-full border border-white/15 bg-[#11151E] text-white hover:border-sky-400 transition-colors"
            >
              {isZh
                ? `加载更多（剩余 ${filteredPrs.length - visibleLimit} 条）`
                : `Load more (${filteredPrs.length - visibleLimit} remaining)`}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
