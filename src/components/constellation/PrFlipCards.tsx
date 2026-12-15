import { useEffect, useState } from 'react';
import type { GitHubPullRequest } from '../../data/github';
import type { ConstellationProject } from './constellationData';

interface PrFlipCardsProps {
  project: ConstellationProject;
  locale: 'zh' | 'en';
  variant: 'radial' | 'tree' | 'mobile';
}

function FlipCard({
  pr,
  locale,
  accent,
  delayMs,
}: {
  pr: GitHubPullRequest;
  locale: 'zh' | 'en';
  accent: string;
  delayMs: number;
}) {
  const isZh = locale === 'zh';
  const statusText =
    pr.status === 'merged'
      ? pr.authorRole === 'co-author'
        ? isZh
          ? '已合并 · 共同作者'
          : 'Merged · Co-author'
        : isZh
          ? '已合并'
          : 'Merged'
      : pr.status === 'open'
        ? isZh
          ? '审阅中'
          : 'Open'
        : isZh
          ? '已关闭未合并'
          : 'Closed';

  const statusCls =
    pr.status === 'merged'
      ? 'text-emerald-300 bg-emerald-400/12 border-emerald-400/30'
      : pr.status === 'open'
        ? 'text-amber-200 bg-amber-400/12 border-amber-400/30'
        : 'text-slate-300 bg-white/8 border-white/15';

  return (
    <a
      href={pr.htmlUrl}
      target="_blank"
      rel="noopener noreferrer"
      style={{ animationDelay: `${delayMs}ms` }}
      className="constellation-flip-card group relative block rounded-xl border border-white/15 border-b-[3px] border-b-white/25 bg-[#151d36]/90 backdrop-blur-md p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-white/35 hover:bg-[#1a2544]/95 shadow-[0_14px_32px_-16px_rgba(0,0,0,0.65)]"
    >
      {/* Tactile digital fold crease highlight */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 top-1/2 h-px bg-gradient-to-r from-transparent via-white/12 to-transparent"
      />
      {/* Left accent thickness spine */}
      <span
        aria-hidden="true"
        style={{ backgroundColor: accent }}
        className="pointer-events-none absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full opacity-85"
      />

      <div className="pl-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[0.68rem]">
          <div className="flex items-center gap-1.5">
            <span className="text-sky-300 font-semibold">#{pr.number}</span>
            <span className={`px-1.5 py-0.5 rounded border text-[0.62rem] leading-none ${statusCls}`}>
              {statusText}
            </span>
          </div>
          <span className="text-slate-400 tabular-nums">{pr.createdAt.slice(0, 10)}</span>
        </div>

        <div className="text-[0.82rem] font-medium text-white leading-snug line-clamp-2 group-hover:text-sky-200 transition-colors">
          {pr.title}
        </div>

        <div className="flex items-center justify-between gap-2 font-mono text-[0.68rem] pt-0.5 tabular-nums">
          {pr.additions !== null && pr.deletions !== null ? (
            <div className="inline-flex items-center gap-2">
              <span className="text-emerald-300">+{pr.additions.toLocaleString()}</span>
              <span className="text-rose-300">−{pr.deletions.toLocaleString()}</span>
            </div>
          ) : (
            <span className="text-slate-400">{pr.language}</span>
          )}
          <span className="text-slate-400 group-hover:text-white transition-colors">GitHub ↗</span>
        </div>
      </div>
    </a>
  );
}

export default function PrFlipCards({ project, locale, variant }: PrFlipCardsProps) {
  const isZh = locale === 'zh';
  const [activeCategory, setActiveCategory] = useState<string>(
    project.categoryGroups[0]?.category ?? ''
  );
  const [pageLimit, setPageLimit] = useState<number>(8);

  useEffect(() => {
    setActiveCategory(project.categoryGroups[0]?.category ?? '');
    setPageLimit(8);
  }, [project.id]);

  // Sync first category once lazy PR snapshot hydrates without flashing empty state
  useEffect(() => {
    if (!activeCategory && project.categoryGroups.length > 0) {
      setActiveCategory(project.categoryGroups[0].category);
    }
  }, [activeCategory, project.categoryGroups]);

  // While lazy PR snapshot is still loading for a project that has PRs, avoid flashing the empty fallback card
  if (project.categoryGroups.length === 0 && project.totalPrs > 0) {
    return null;
  }

  if (project.categoryGroups.length === 0) {
    return (
      <div className="pointer-events-auto absolute right-6 sm:right-12 top-1/2 -translate-y-1/2 z-30 max-w-sm rounded-2xl border border-white/15 bg-[#141c33]/90 backdrop-blur-md p-5 text-white space-y-3 shadow-xl">
        <div className="font-mono text-xs text-sky-300">{project.repoFullName}</div>
        <p className="text-sm text-slate-300 leading-relaxed">
          {isZh
            ? '该项目在当前 GitHub 公开快照中暂无独立 Pull Request 记录（以主分支直接提交为主）。'
            : 'No standalone public Pull Requests recorded in the current GitHub snapshot (primarily direct commits).'}
        </p>
        <div className="flex flex-wrap gap-2 pt-1 font-mono text-xs">
          {project.slug && (
            <a
              href={locale === 'en' ? `/en/projects/${project.slug}/` : `/projects/${project.slug}/`}
              className="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-semibold hover:bg-amber-300 transition-colors"
            >
              {isZh ? '查看项目详情 →' : 'Case Study →'}
            </a>
          )}
          <a
            href={project.htmlUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-lg border border-white/20 text-white hover:border-sky-300 transition-colors"
          >
            GitHub ↗
          </a>
        </div>
      </div>
    );
  }

  const currentGroup =
    project.categoryGroups.find((g) => g.category === activeCategory) ??
    project.categoryGroups[0];
  const visiblePrs = currentGroup.prs.slice(0, pageLimit);

  // RADIAL LAYOUT (few PRs <= 6 on desktop)
  if (variant === 'radial') {
    const radialPositions = [
      'right-[8%] top-[24%]',
      'right-[10%] bottom-[16%]',
      'left-[24%] bottom-[16%]',
      'right-[26%] top-[16%]',
      'left-[8%] top-[48%]',
      'left-[40%] bottom-[8%]',
    ];

    return (
      <div className="pointer-events-none absolute inset-0 z-20">
        {/* Top-center category switcher pill */}
        <div className="pointer-events-auto absolute top-16 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#0f162b]/85 backdrop-blur-md px-2.5 py-1.5 shadow-lg">
          {project.categoryGroups.map((g) => {
            const active = g.category === currentGroup.category;
            return (
              <button
                key={g.category}
                type="button"
                onClick={() => {
                  setActiveCategory(g.category);
                  setPageLimit(8);
                }}
                className={`cursor-pointer font-mono text-[0.7rem] px-2.5 py-1 rounded-full transition-colors ${
                  active
                    ? 'bg-white text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isZh ? g.labelZh : g.labelEn} ({g.prs.length})
              </button>
            );
          })}
        </div>

        {/* Radial Flip Cards around centered 3D project sculpture */}
        {visiblePrs.map((pr, idx) => (
          <div
            key={pr.id}
            className={`pointer-events-auto absolute w-[265px] xl:w-[290px] ${
              radialPositions[idx % radialPositions.length]
            }`}
          >
            <FlipCard
              pr={pr}
              locale={locale}
              accent={currentGroup.accent}
              delayMs={Math.min(idx * 24, 96)}
            />
          </div>
        ))}
      </div>
    );
  }

  // TREE FOLDOUT LAYOUT (many PRs > 6 on desktop: Project on left, PR tree on right)
  // OR MOBILE VERTICAL FOLDOUT
  const isTree = variant === 'tree';

  return (
    <div
      className={
        isTree
          ? 'pointer-events-auto absolute right-4 sm:right-6 top-16 bottom-14 z-20 w-[min(560px,54vw)] flex flex-col rounded-2xl border border-white/15 bg-[#0f162b]/82 backdrop-blur-xl shadow-2xl overflow-hidden'
          : 'w-full flex flex-col rounded-2xl border border-white/15 bg-[#0f162b]/90 backdrop-blur-lg overflow-hidden'
      }
    >
      {/* Category Header Bar */}
      <div className="px-4 py-3 border-b border-white/10 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2 font-mono text-[0.7rem]">
          <span className="text-slate-300">
            {isZh
              ? `按类别分组 · 组内按时间从新到旧（共 ${project.prs.length} 条）`
              : `Grouped by category · Newest first (${project.prs.length} total)`}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {project.slug && (
              <a
                href={locale === 'en' ? `/en/projects/${project.slug}/` : `/projects/${project.slug}/`}
                className="text-amber-300 hover:underline"
              >
                {isZh ? '详情页 →' : 'Case Study →'}
              </a>
            )}
            <a
              href={project.htmlUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-300 hover:underline"
            >
              Repo ↗
            </a>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist">
          {project.categoryGroups.map((g) => {
            const active = g.category === currentGroup.category;
            return (
              <button
                key={g.category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveCategory(g.category);
                  setPageLimit(8);
                }}
                className={`cursor-pointer inline-flex items-center gap-1.5 font-mono text-[0.7rem] px-2.5 py-1 rounded-lg border transition-colors ${
                  active
                    ? 'border-white/40 bg-white text-slate-950 font-semibold'
                    : 'border-white/12 bg-white/[0.04] text-slate-300 hover:text-white'
                }`}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: g.accent }}
                />
                <span>{isZh ? g.labelZh : g.labelEn}</span>
                <span className="opacity-70">{g.prs.length}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tree Spine + Flip Cards List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        <div className="relative pl-4 space-y-2.5">
          {/* Glowing Tree Spine */}
          <span
            aria-hidden="true"
            style={{ backgroundColor: currentGroup.accent }}
            className="pointer-events-none absolute left-1 top-2 bottom-2 w-[2px] rounded-full opacity-45"
          />
          {visiblePrs.map((pr, idx) => (
            <div key={pr.id} className="relative">
              <span
                aria-hidden="true"
                style={{ backgroundColor: currentGroup.accent }}
                className="pointer-events-none absolute -left-3.5 top-5 w-2.5 h-[2px] opacity-65"
              />
              <FlipCard
                pr={pr}
                locale={locale}
                accent={currentGroup.accent}
                delayMs={Math.min(idx * 45, 320)}
              />
            </div>
          ))}
        </div>

        {currentGroup.prs.length > pageLimit && (
          <div className="pt-2 text-center">
            <button
              type="button"
              onClick={() => setPageLimit((v) => v + 10)}
              className="cursor-pointer font-mono text-xs px-4 py-2 rounded-lg border border-white/20 bg-white/[0.05] text-white hover:border-sky-300 transition-colors"
            >
              {isZh
                ? `展开更多 ${currentGroup.labelZh}（剩余 ${currentGroup.prs.length - pageLimit} 条）`
                : `Expand more (${currentGroup.prs.length - pageLimit} remaining)`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
