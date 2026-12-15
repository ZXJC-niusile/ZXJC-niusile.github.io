import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CuratedContribution } from '../../data/contributions';
import type { GitHubSnapshot } from '../../data/githubTypes';
import { formatSnapshotDate } from '../../data/githubTypes';
import {
  hydrateConstellationOrgs,
  type ConstellationOrg,
  type ConstellationProject,
} from './constellationData';
import {
  BACKDROP_PRESETS,
  CONSTELLATION_THEME,
  type BackdropTone,
} from './constellationTheme';
import {
  DEFAULT_PARTICLE_TUNING,
  type ParticleTuningConfig,
} from './particles/particleTuning';
import PrFlipCards from './PrFlipCards';
import ThreeConstellationStage, { type ProjectedNode } from './ThreeConstellationStage';

const ObservatoryDashboard = lazy(() => import('../oss/ObservatoryDashboard'));

interface OpenSourceConstellationProps {
  locale: 'zh' | 'en';
  initialOrgs: ConstellationOrg[];
  snapshotCollectedAt: string;
  curated: CuratedContribution[];
}

export default function OpenSourceConstellation({
  locale,
  initialOrgs,
  snapshotCollectedAt,
  curated,
}: OpenSourceConstellationProps) {
  const isZh = locale === 'zh';
  const updatedText = formatSnapshotDate(snapshotCollectedAt, locale);

  const [fullSnapshot, setFullSnapshot] = useState<GitHubSnapshot | null>(null);
  const snapshotReqRef = useRef<Promise<GitHubSnapshot | null> | null>(null);

  const ensureFullSnapshot = useCallback(() => {
    if (fullSnapshot) return Promise.resolve(fullSnapshot);
    if (snapshotReqRef.current) return snapshotReqRef.current;
    const req = fetch('/data/github-snapshot.json')
      .then((res) => (res.ok ? (res.json() as Promise<GitHubSnapshot>) : null))
      .then((data) => {
        if (data) {
          setFullSnapshot(data);
        } else {
          snapshotReqRef.current = null;
        }
        return data;
      })
      .catch(() => {
        snapshotReqRef.current = null;
        return null;
      });
    snapshotReqRef.current = req;
    return req;
  }, [fullSnapshot]);

  const orgs = useMemo(
    () => (fullSnapshot ? hydrateConstellationOrgs(initialOrgs, fullSnapshot.pullRequests) : initialOrgs),
    [initialOrgs, fullSnapshot]
  );

  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredKind, setHoveredKind] = useState<'org' | 'project' | null>(null);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [viewportMode, setViewportMode] = useState<'pending' | 'desktop' | 'mobile'>('pending');
  const isMobile = viewportMode === 'mobile';
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [debugMode, setDebugMode] = useState<boolean>(false);
  const [tuning, setTuning] = useState<ParticleTuningConfig>(DEFAULT_PARTICLE_TUNING);

  // Direct DOM refs for 60fps 3D-projected floating labels (zero React re-renders per frame)
  const labelRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const selectedOrg: ConstellationOrg | null = useMemo(
    () => orgs.find((o) => o.id === selectedOrgId) ?? null,
    [orgs, selectedOrgId]
  );

  const selectedProject: ConstellationProject | null = useMemo(() => {
    if (!selectedOrg || !selectedProjectId) return null;
    return selectedOrg.projects.find((p) => p.id === selectedProjectId) ?? null;
  }, [selectedOrg, selectedProjectId]);

  const hoveredOrg = hoveredKind === 'org' ? orgs.find((o) => o.id === hoveredId) ?? null : null;
  const hoveredProject =
    hoveredKind === 'project' && selectedOrg
      ? selectedOrg.projects.find((p) => p.id === hoveredId) ?? null
      : null;

  const projectHasTreeLayout = Boolean(selectedProject && selectedProject.prs.length > 6);
  const isTheaterDark = selectedOrgId !== null;

  // Responsive & reduced-motion listeners + #open-source deep-link auto-drawer
  useEffect(() => {
    const mqMobile = window.matchMedia('(max-width: 767px)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setViewportMode(mqMobile.matches ? 'mobile' : 'desktop');
      setReducedMotion(mqMotion.matches);
    };
    sync();
    mqMobile.addEventListener('change', sync);
    mqMotion.addEventListener('change', sync);

    if (window.location.hash === '#open-source') {
      void ensureFullSnapshot();
      setDrawerOpen(true);
    }

    const params = new URLSearchParams(window.location.search);
    const bgParam = params.get('bg');
    if (bgParam === 'light' || bgParam === 'mid' || bgParam === 'deep') {
      setTuning((prev) => ({ ...prev, backdropTone: bgParam }));
    }
    if (params.get('debug') === '1') {
      setDebugMode(true);
    }

    return () => {
      mqMobile.removeEventListener('change', sync);
      mqMotion.removeEventListener('change', sync);
    };
  }, []);

  // Keyboard Escape choreography: Drawer -> Project -> Org -> All
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (drawerOpen) {
        setDrawerOpen(false);
      } else if (showGuide) {
        setShowGuide(false);
      } else if (selectedProjectId) {
        setSelectedProjectId(null);
      } else if (selectedOrgId) {
        setSelectedOrgId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, showGuide, selectedProjectId, selectedOrgId]);

  const autoUnfoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSelectOrg = useCallback(
    (orgId: string) => {
      if (autoUnfoldTimerRef.current) {
        clearTimeout(autoUnfoldTimerRef.current);
        autoUnfoldTimerRef.current = null;
      }
      setHasInteracted(true);
      setHoveredId(null);
      setHoveredKind(null);

      // Clicking the already-focused org again explodes it and returns to the overview level
      if (selectedOrgId === orgId) {
        setSelectedOrgId(null);
        setSelectedProjectId(null);
        return;
      }

      setSelectedOrgId(orgId);
      setSelectedProjectId(null);
      void ensureFullSnapshot();

      // For single-project organizations, let all orgs burst & coalesce into the focused org, then unfold PR links
      const targetOrg = orgs.find((o) => o.id === orgId);
      if (targetOrg && targetOrg.projects.length === 1) {
        const soleProjId = targetOrg.projects[0].id;
        autoUnfoldTimerRef.current = setTimeout(() => {
          setSelectedProjectId(soleProjId);
        }, 520);
      }
    },
    [orgs, selectedOrgId]
  );

  useEffect(() => {
    return () => {
      if (autoUnfoldTimerRef.current) clearTimeout(autoUnfoldTimerRef.current);
    };
  }, []);

  const handleSelectProject = useCallback(
    (projectId: string) => {
      setHasInteracted(true);
      setHoveredId(null);
      setHoveredKind(null);
      // Clicking the already-focused project again explodes it and returns to Level 2 (org projects)
      if (selectedProjectId === projectId) {
        setSelectedProjectId(null);
        return;
      }
      setSelectedProjectId(projectId);
      void ensureFullSnapshot();
    },
    [selectedProjectId]
  );

  const handleHoverChange = useCallback(
    (id: string | null, kind: 'org' | 'project' | null) => {
      setHoveredId(id);
      setHoveredKind(kind);
    },
    []
  );

  const handleProjectionsUpdate = useCallback((nodes: Map<string, ProjectedNode>) => {
    labelRefs.current.forEach((el, id) => {
      const node = nodes.get(id);
      if (!node || !node.visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      el.style.transform = `translate3d(${node.x.toFixed(1)}px, ${node.y.toFixed(1)}px, 0) translate(-50%, 0)`;
      el.style.opacity = node.dimmed ? '0.28' : '1';
      el.style.pointerEvents = node.dimmed ? 'none' : 'auto';
    });
  }, []);

  const handleWebGLUnavailable = useCallback(() => {
    setWebglFailed(true);
  }, []);

  const roleBadgeLabel = (role: ConstellationProject['role']) => {
    if (role === 'lead') return isZh ? 'Project Lead' : 'Project Lead';
    if (role === 'maintainer') return isZh ? '核心维护者' : 'Maintainer';
    if (role === 'co-author') return isZh ? '共同作者' : 'Co-author';
    return isZh ? '开源贡献者' : 'Contributor';
  };

  return (
    <div
      id="constellation-stage"
      style={{
        backgroundColor: isTheaterDark
          ? CONSTELLATION_THEME.palette.darkTheaterBase
          : 'transparent',
      }}
      className={`relative w-full transition-colors duration-700 ${
        isTheaterDark ? 'text-white' : 'text-[#20211E]'
      }`}
    >
      {/* ====================================================================
          DESKTOP / TABLET INTERACTIVE 3D CONSTELLATION STAGE
          ==================================================================== */}
      {!isMobile && (
        <section className="relative w-full h-[calc(100vh-4rem)] min-h-[650px] max-h-[980px] overflow-hidden select-none">
          {/* Matte neutral-gray spatial gallery backdrop with subtle cool/warm depth layers */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-all duration-700"
            style={{
              background: isTheaterDark
                ? CONSTELLATION_THEME.stageCss.darkBackground
                : BACKDROP_PRESETS[tuning.backdropTone].backgroundCss,
            }}
          />

          {/* True Three.js 3D Stage (only mounted once desktop viewport confirmed — zero wasted mobile WebGL init, zero SSR fallback flash!) */}
          {viewportMode === 'desktop' && !webglFailed ? (
            <ThreeConstellationStage
              orgs={orgs}
              selectedOrgId={selectedOrgId}
              selectedProjectId={selectedProjectId}
              hoveredId={hoveredId}
              projectHasTreeLayout={projectHasTreeLayout}
              reducedMotion={reducedMotion}
              backdropTone={tuning.backdropTone}
              tuning={tuning}
              paused={drawerOpen}
              onSelectOrg={handleSelectOrg}
              onSelectProject={handleSelectProject}
              onHoverChange={handleHoverChange}
              onProjectionsUpdate={handleProjectionsUpdate}
              onWebGLUnavailable={handleWebGLUnavailable}
            />
          ) : webglFailed ? (
            /* Accessible 2.5D Sculptural Fallback ONLY when WebGL is genuinely unavailable */
            <div className="absolute inset-0 flex items-center justify-center p-12">
              <div className="grid grid-cols-3 gap-8 max-w-4xl w-full">
                {orgs.map((org) => {
                  const focused = selectedOrgId === org.id;
                  const dimmed = selectedOrgId !== null && !focused;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => handleSelectOrg(org.id)}
                      className={`cursor-pointer rounded-3xl border p-6 flex flex-col items-center gap-3 transition-all ${
                        focused
                          ? 'scale-105 border-sky-400 bg-white/15 text-white shadow-2xl'
                          : dimmed
                            ? 'scale-90 opacity-30 border-white/10 bg-white/5 text-slate-300'
                            : 'border-slate-200/80 bg-white/80 hover:scale-105 text-slate-900 shadow-lg'
                      }`}
                    >
                      <img
                        src={org.logoUrl}
                        alt={org.displayName}
                        className="w-16 h-16 rounded-full object-cover ring-4"
                        style={{ borderColor: org.accentHex }}
                      />
                      <span className="font-sans font-semibold text-base">{org.displayName}</span>
                      <span className="font-mono text-xs opacity-70">
                        {org.repoCount} repos · {org.mergedPrs} merged
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 3D-Projected Floating Labels (Minimal at rest, progressive on focus) */}
          {!webglFailed && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
              {orgs.map((org) => (
                <button
                  key={`lbl-org-${org.id}`}
                  ref={(el) => {
                    if (el) labelRefs.current.set(org.id, el);
                    else labelRefs.current.delete(org.id);
                  }}
                  type="button"
                  onClick={() => handleSelectOrg(org.id)}
                  onMouseEnter={() => handleHoverChange(org.id, 'org')}
                  onMouseLeave={() => handleHoverChange(null, null)}
                  style={{ left: 0, top: 0, opacity: 0 }}
                  className={`cursor-pointer absolute px-3 py-1 rounded-full font-sans text-xs font-semibold tracking-tight transition-colors duration-300 backdrop-blur-md border ${
                    isTheaterDark
                      ? selectedOrgId === org.id
                        ? 'bg-white/16 border-white/35 text-white shadow-lg'
                        : 'bg-slate-900/40 border-white/10 text-slate-300'
                      : 'bg-[#FCFBF7]/84 border-[#20211E]/14 text-[#20211E] shadow-[0_2px_10px_rgba(32,33,30,0.06)] hover:bg-[#FCFBF7] hover:border-[#2549BD]/45 hover:text-[#2549BD]'
                  }`}
                >
                  {org.displayName}
                </button>
              ))}

              {selectedOrg &&
                selectedOrg.projects.map((proj) => (
                  <button
                    key={`lbl-proj-${proj.id}`}
                    ref={(el) => {
                      if (el) labelRefs.current.set(proj.id, el);
                      else labelRefs.current.delete(proj.id);
                    }}
                    type="button"
                    onClick={() => handleSelectProject(proj.id)}
                    onMouseEnter={() => handleHoverChange(proj.id, 'project')}
                    onMouseLeave={() => handleHoverChange(null, null)}
                    style={{ left: 0, top: 0, opacity: 0 }}
                    className={`cursor-pointer absolute inline-flex items-center gap-2 px-3 py-1.5 rounded-full font-mono text-[0.72rem] backdrop-blur-md border transition-colors ${
                      selectedProjectId === proj.id
                        ? 'bg-white text-slate-950 border-white font-semibold shadow-xl'
                        : 'bg-[#121933]/82 text-white border-white/20 hover:border-white/50 shadow-lg'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: proj.colorHex }}
                    />
                    {proj.isLeadOrMaintainer && proj.orgId !== 'ZXJC' && (
                      <span className="text-[#f59e0b] text-[0.68rem] leading-none" aria-label="Lead">
                        ★
                      </span>
                    )}
                    <span
                      className="font-semibold"
                      style={selectedProjectId === proj.id ? undefined : { color: proj.colorHex }}
                    >
                      {proj.name}
                    </span>
                    <span className="opacity-65">{proj.totalPrs > 0 ? `${proj.totalPrs} PR` : 'Repo'}</span>
                  </button>
                ))}
            </div>
          )}

          {/* Top-Left Borderless Minimal Breadcrumb (only shown once inside an org/project) */}
          {(selectedOrg || selectedProject) && (
            <nav
              aria-label={isZh ? '星图层级导航' : 'Constellation breadcrumb'}
              className="absolute top-5 left-5 sm:left-7 z-30 flex items-center gap-3 font-mono text-xs text-slate-200"
            >
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrgId(null);
                    setSelectedProjectId(null);
                  }}
                  className="cursor-pointer opacity-70 hover:opacity-100 hover:underline transition-opacity"
                >
                  All
                </button>

                {selectedOrg && (
                  <>
                    <span className="opacity-40">/</span>
                    <button
                      type="button"
                      onClick={() => setSelectedProjectId(null)}
                      className={`cursor-pointer hover:underline ${
                        !selectedProject ? 'font-semibold text-sky-300' : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {selectedOrg.displayName}
                    </button>
                  </>
                )}

                {selectedProject && (
                  <>
                    <span className="opacity-40">/</span>
                    <span className="font-semibold" style={{ color: selectedProject.colorHex }}>
                      {selectedProject.name}
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (selectedProject) setSelectedProjectId(null);
                  else setSelectedOrgId(null);
                }}
                className="cursor-pointer text-[0.7rem] text-slate-300 hover:text-white underline decoration-white/30 underline-offset-4 transition-colors"
              >
                {isZh ? '← 返回 (Esc)' : '← Back (Esc)'}
              </button>
            </nav>
          )}

          {/* Top-Right Borderless Controls: Guide (?) + Collapsible Observatory Drawer */}
          <div className="absolute top-5 right-5 sm:right-7 z-30 flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              aria-expanded={showGuide}
              aria-label={isZh ? '交互说明' : 'Interaction guide'}
              className={`cursor-pointer font-mono text-xs font-semibold transition-colors ${
                isTheaterDark
                  ? 'text-slate-300 hover:text-white'
                  : 'text-[#6A6B65] hover:text-[#20211E]'
              }`}
            >
              ?
            </button>

            <button
              type="button"
              onClick={() => {
                void ensureFullSnapshot();
                setDrawerOpen(true);
              }}
              className={`cursor-pointer inline-flex items-center gap-2 font-mono text-xs transition-colors ${
                isTheaterDark
                  ? 'text-slate-200 hover:text-sky-300'
                  : 'text-[#41433F] hover:text-[#2549BD]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span>{isZh ? '数据观测与 PR 检索' : 'Signals & PR Explorer'}</span>
            </button>
          </div>

          {/* Optional Compact Guide Popover */}
          {showGuide && (
            <div className="absolute top-16 right-5 sm:right-7 z-40 w-80 rounded-2xl border border-white/15 bg-[#11182e]/95 text-slate-200 backdrop-blur-xl p-4 shadow-2xl space-y-2.5 text-xs">
              <div className="flex items-center justify-between font-mono text-sky-300">
                <span>{isZh ? '开源星图探索指南' : 'Constellation Guide'}</span>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="cursor-pointer text-slate-400 hover:text-white"
                >
                  ✕
                </button>
              </div>
              <ul className="space-y-1.5 leading-relaxed text-slate-300">
                <li>
                  {isZh
                    ? '1. 点击任意 3D 组织雕塑进入剧院聚焦，沿光轨展开旗下项目。'
                    : '1. Click any 3D organization sculpture to enter theater focus and unfold its projects.'}
                </li>
                <li>
                  {isZh
                    ? '2. 点击立体项目节点，按 Feature / Fix / Docs 类别翻开真实 PR 折页。'
                    : '2. Click a project sculpture to unfold real PR flip-cards grouped by category.'}
                </li>
                <li>
                  {isZh
                    ? '3. 点击左上角面包屑或按 Esc 逐层收起返回；右上角可随时展开完整图表与检索台账。'
                    : '3. Use top-left breadcrumbs or Esc to step back; open Signals & PR Explorer anytime.'}
                </li>
              </ul>
            </div>
          )}

          {/* Progressive Hover Telemetry Card (Bottom-Right, only on hover) */}
          {(hoveredOrg || hoveredProject) && !selectedProject && (
            <div
              className={`pointer-events-none absolute bottom-6 right-6 z-20 max-w-xs rounded-2xl border p-4 backdrop-blur-xl transition-all shadow-lg ${
                isTheaterDark
                  ? 'bg-[#111830]/88 border-white/15 text-white'
                  : 'bg-[#F4F2ED]/82 border-[#1F2C3D]/12 text-[#1F2C3D]'
              }`}
            >
              {hoveredOrg && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans font-semibold text-sm">{hoveredOrg.displayName}</span>
                    <span className="font-mono text-[0.68rem] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-500">
                      {hoveredOrg.repoCount} {isZh ? '项目' : 'repos'}
                    </span>
                  </div>
                  <p className="text-xs opacity-75">
                    {isZh ? hoveredOrg.subtitleZh : hoveredOrg.subtitleEn}
                  </p>
                  <div className="font-mono text-[0.7rem] opacity-80 pt-1">
                    {hoveredOrg.mergedPrs} {isZh ? '已合并 PR' : 'merged PRs'} ·{' '}
                    {isZh ? '点击展开 →' : 'Click to focus →'}
                  </div>
                </div>
              )}

              {hoveredProject && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans font-semibold text-sm">{hoveredProject.name}</span>
                    <span
                      className="font-mono text-[0.66rem] px-2 py-0.5 rounded-full text-slate-950 font-semibold"
                      style={{ backgroundColor: hoveredProject.colorHex }}
                    >
                      {roleBadgeLabel(hoveredProject.role)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {isZh ? hoveredProject.taglineZh : hoveredProject.taglineEn}
                  </p>
                  <div className="font-mono text-[0.7rem] text-sky-300 pt-1">
                    {hoveredProject.mergedPrs} merged / {hoveredProject.totalPrs} PRs · ★{' '}
                    {hoveredProject.stars.toLocaleString()}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Selected Project Summary Chip (Left-bottom when PRs are open) */}
          {selectedProject && (
            <div className="pointer-events-auto absolute bottom-16 left-5 sm:left-7 z-20 max-w-xs rounded-2xl border border-white/15 bg-[#10172c]/88 backdrop-blur-xl p-4 text-white space-y-2 shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans font-semibold text-base">{selectedProject.name}</span>
                <span
                  className="font-mono text-[0.66rem] px-2 py-0.5 rounded-full text-slate-950 font-semibold"
                  style={{ backgroundColor: selectedProject.colorHex }}
                >
                  {roleBadgeLabel(selectedProject.role)}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {isZh ? selectedProject.taglineZh : selectedProject.taglineEn}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[0.7rem] text-slate-300">
                <span>★ {selectedProject.stars.toLocaleString()}</span>
                <span>{selectedProject.language}</span>
                {selectedProject.slug && (
                  <a
                    href={
                      locale === 'en'
                        ? `/en/projects/${selectedProject.slug}/`
                        : `/projects/${selectedProject.slug}/`
                    }
                    className="text-amber-300 hover:underline ml-auto"
                  >
                    {isZh ? '架构详情 →' : 'Case Study →'}
                  </a>
                )}
              </div>
            </div>
          )}

          {/* PR Flip-Card Layer (Radial for <=6 PRs, Left-Project/Right-Tree for >6 PRs) */}
          {selectedProject && (
            <PrFlipCards
              project={selectedProject}
              locale={locale}
              variant={projectHasTreeLayout ? 'tree' : 'radial'}
            />
          )}

          {/* Bottom-Left Borderless Energy-Efficiency Stepped PR Tier Legend (hidden in Level 3 so it never collides with project card) */}
          {!selectedProject && (
            <div
              className={`pointer-events-none absolute bottom-5 left-5 sm:left-7 z-20 font-mono text-[0.66rem] transition-colors ${
                isTheaterDark ? 'text-slate-300' : 'text-[#41433F]'
              }`}
            >
              <div className="flex items-center gap-3 mb-2 opacity-80">
                <span className="font-semibold tracking-wider uppercase">
                  {isZh ? 'PR 数量梯度' : 'PR Tier Scale'}
                </span>
                <span className="inline-flex items-center gap-1 opacity-85">
                  <span className="text-[#f59e0b] text-[0.7rem] leading-none">★</span>
                  <span>{isZh ? '社区 Lead' : 'Lead'}</span>
                </span>
              </div>
              <div className="space-y-1.5">
                {[
                  { label: '0 – 49', widthClass: 'w-7', color: '#38bdf8' },
                  { label: '50 – 99', widthClass: 'w-11', color: '#10b981' },
                  { label: '100 – 149', widthClass: 'w-16', color: '#a855f7' },
                  { label: '150+', widthClass: 'w-[5.2rem]', color: '#f59e0b' },
                ].map((tier) => (
                  <div key={tier.label} className="flex items-center gap-2.5 leading-none">
                    <span
                      className={`${tier.widthClass} h-[7px] rounded-r-full rounded-l-[2px] shrink-0`}
                      style={{ backgroundColor: tier.color }}
                    />
                    <span className="tabular-nums opacity-85">{tier.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* First-Visit Hint Pill (auto-disappears after first click) */}
          {!hasInteracted && !selectedOrg && (
            <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-20 rounded-full border border-[#1F2C3D]/12 bg-[#F2F0EB]/74 backdrop-blur-md px-4 py-1.5 font-mono text-xs text-[#1F2C3D] shadow-[0_2px_10px_rgba(25,36,52,0.06)]">
              {isZh
                ? '点击任意开源组织雕塑，开启星图探索'
                : 'Click any organization sculpture to explore the constellation'}
            </div>
          )}

          {/* Debug-Only Live Tuning Panel (visible ONLY when ?debug=1 is in URL) */}
          {debugMode && (
            <div className="absolute top-16 left-5 sm:left-7 z-40 w-64 rounded-2xl border border-[#1F2C3D]/15 bg-[#121A2A]/90 text-slate-100 backdrop-blur-xl p-3.5 shadow-2xl space-y-3 font-mono text-[0.7rem]">
              <div className="flex items-center justify-between text-sky-300 font-semibold">
                <span>V2 Particle Debug</span>
                <button
                  type="button"
                  onClick={() => setTuning(DEFAULT_PARTICLE_TUNING)}
                  className="cursor-pointer text-[0.65rem] text-slate-300 hover:text-white underline"
                >
                  Reset
                </button>
              </div>
              <div className="space-y-1">
                <div className="text-slate-300">Backdrop Preset</div>
                <div className="grid grid-cols-3 gap-1">
                  {(['light', 'mid', 'deep'] as BackdropTone[]).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setTuning((p) => ({ ...p, backdropTone: tone }))}
                      className={`cursor-pointer rounded-lg py-1 border text-[0.66rem] capitalize transition-colors ${
                        tuning.backdropTone === tone
                          ? 'bg-sky-400/25 border-sky-300 text-white'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Mouse Attract</span>
                  <span>{tuning.mouseAttract.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  value={tuning.mouseAttract}
                  onChange={(e) =>
                    setTuning((p) => ({ ...p, mouseAttract: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-sky-400"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Drag Lag</span>
                  <span>{tuning.dragLag.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.05}
                  value={tuning.dragLag}
                  onChange={(e) =>
                    setTuning((p) => ({ ...p, dragLag: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-sky-400"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Burst Speed</span>
                  <span>{tuning.burstScale.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={tuning.burstScale}
                  onChange={(e) =>
                    setTuning((p) => ({ ...p, burstScale: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-sky-400"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Flow Glow</span>
                  <span>{tuning.flowVisibility.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={1.8}
                  step={0.05}
                  value={tuning.flowVisibility}
                  onChange={(e) =>
                    setTuning((p) => ({ ...p, flowVisibility: parseFloat(e.target.value) }))
                  }
                  className="w-full accent-sky-400"
                />
              </label>
            </div>
          )}
        </section>
      )}

      {/* ====================================================================
          MOBILE PORTRAIT CONSTELLATION & VERTICAL FOCUS VIEW (< 768px)
          ==================================================================== */}
      {isMobile && (
        <section className="min-h-[calc(100vh-4rem)] px-4 py-6 space-y-6">
          {/* Top Mobile Bar: Breadcrumb + Observatory Drawer Trigger */}
          <div className="flex items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs border ${
                isTheaterDark
                  ? 'bg-white/10 border-white/15 text-white'
                  : 'bg-white/85 border-slate-900/10 text-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedOrgId(null);
                  setSelectedProjectId(null);
                }}
                className="cursor-pointer font-semibold"
              >
                All
              </button>
              {selectedOrg && (
                <>
                  <span className="opacity-50">/</span>
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(null)}
                    className="cursor-pointer text-sky-300"
                  >
                    {selectedOrg.displayName}
                  </button>
                </>
              )}
              {selectedProject && (
                <>
                  <span className="opacity-50">/</span>
                  <span className="text-amber-300 truncate max-w-[110px]">
                    {selectedProject.name}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                void ensureFullSnapshot();
                setDrawerOpen(true);
              }}
              className={`cursor-pointer rounded-full px-3 py-1 font-mono text-[0.7rem] border ${
                isTheaterDark
                  ? 'bg-white/10 border-white/20 text-white'
                  : 'bg-white/85 border-slate-900/12 text-slate-800'
              }`}
            >
              {isZh ? '观测站' : 'Signals'}
            </button>
          </div>

          {/* Mobile Level 0: Compact Sculptural Org Constellation */}
          {!selectedOrg && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h1 className="font-sans text-2xl font-semibold tracking-tight text-slate-900">
                  {isZh ? '3D 开源关系星图' : 'Open Source Constellation'}
                </h1>
                <p className="text-xs text-slate-600">
                  {isZh
                    ? '点击任意开源组织节点，纵向展开项目与真实 PR 折页。'
                    : 'Tap any organization node to explore projects and PR flip-cards.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                {orgs.map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    onClick={() => handleSelectOrg(org.id)}
                    className="cursor-pointer rounded-2xl border border-slate-900/10 bg-white/85 backdrop-blur-md p-4 flex flex-col items-center text-center gap-2.5 shadow-sm active:scale-95 transition-transform"
                  >
                    <div
                      className="p-1 rounded-full"
                      style={{
                        background: `linear-gradient(135deg, ${org.accentHex}, ${org.secondaryHex})`,
                      }}
                    >
                      <img
                        src={org.logoUrl}
                        alt={org.displayName}
                        className="w-14 h-14 rounded-full object-cover bg-white"
                      />
                    </div>
                    <div className="font-sans font-semibold text-sm text-slate-900">
                      {org.displayName}
                    </div>
                    <div className="font-mono text-[0.68rem] text-slate-500">
                      {org.repoCount} {isZh ? '项目' : 'repos'} · {org.mergedPrs} merged
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mobile Level 1 & 2: Portrait Theater Focus (Org -> Projects -> Vertical PR Flip-Cards) */}
          {selectedOrg && (
            <div className="space-y-5">
              <div className="flex items-center gap-3.5 rounded-2xl border border-white/15 bg-white/[0.06] p-4">
                <img
                  src={selectedOrg.logoUrl}
                  alt={selectedOrg.displayName}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-white/30 shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-sans font-semibold text-base text-white">
                    {selectedOrg.displayName}
                  </div>
                  <div className="text-xs text-slate-300 truncate">
                    {isZh ? selectedOrg.subtitleZh : selectedOrg.subtitleEn}
                  </div>
                </div>
              </div>

              {/* Project Sculptural Pills */}
              <div className="space-y-2.5">
                {selectedOrg.projects.map((proj) => {
                  const active = selectedProjectId === proj.id;
                  return (
                    <div key={proj.id} className="space-y-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedProjectId(active ? null : proj.id)
                        }
                        className={`cursor-pointer w-full text-left rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                          active
                            ? 'border-white/40 bg-white/14 text-white'
                            : 'border-white/12 bg-white/[0.05] text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-sm rotate-45 shrink-0"
                            style={{ backgroundColor: proj.colorHex }}
                          />
                          <div className="min-w-0">
                            <div
                              className="font-sans font-semibold text-sm truncate"
                              style={{ color: isTheaterDark ? proj.colorHex : undefined }}
                            >
                              {proj.isLeadOrMaintainer && proj.orgId !== 'ZXJC' ? '★ ' : ''}{proj.name}
                            </div>
                            <div className="font-mono text-[0.68rem] text-slate-400">
                              {roleBadgeLabel(proj.role)} · ★ {proj.stars}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-xs text-sky-300 shrink-0">
                          {proj.totalPrs} PR {active ? '−' : '+'}
                        </span>
                      </button>

                      {active && (
                        <PrFlipCards
                          project={proj}
                          locale={locale}
                          variant="mobile"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mobile Energy-Efficiency Stepped Legend */}
              <div className="pt-2 space-y-1.5 font-mono text-[0.66rem] text-slate-400">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-300">{isZh ? 'PR 数量梯度' : 'PR Tier Scale'}</span>
                  <span className="inline-flex items-center gap-1">
                    <span className="text-[#f59e0b] text-xs leading-none">★</span>
                    {isZh ? '社区 Lead' : 'Lead'}
                  </span>
                </div>
                <div className="space-y-1">
                  {[
                    { label: '0 – 49', widthClass: 'w-7', color: '#38bdf8' },
                    { label: '50 – 99', widthClass: 'w-11', color: '#10b981' },
                    { label: '100 – 149', widthClass: 'w-16', color: '#a855f7' },
                    { label: '150+', widthClass: 'w-[5.2rem]', color: '#f59e0b' },
                  ].map((tier) => (
                    <div key={tier.label} className="flex items-center gap-2 leading-none">
                      <span className={`${tier.widthClass} h-[6px] rounded-r-full rounded-l-[2px]`} style={{ backgroundColor: tier.color }} />
                      <span className="tabular-nums">{tier.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ====================================================================
          COLLAPSIBLE AUXILIARY OBSERVATORY & PR SEARCH DRAWER
          (Never obscures the 3D stage until explicitly opened)
          ==================================================================== */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={isZh ? '开源数据观测与全量 PR 检索面板' : 'Open Source Signals & PR Explorer Drawer'}
        >
          <div
            className="flex-1"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div
            data-surface="observatory"
            className="relative w-full max-w-5xl h-full overflow-y-auto bg-[#111714] text-[#e9eee7] border-l border-white/12 shadow-2xl"
          >
            <div className="sticky top-0 z-20 flex items-center justify-between gap-4 px-5 sm:px-8 py-4 bg-[#111714]/92 backdrop-blur-md border-b border-white/10">
              <div className="font-mono text-xs text-[#b4edb5]">
                {isZh
                  ? `开源数据观测与全量 PR 检索 · 快照更新于 ${updatedText}`
                  : `Open Source Telemetry & Full PR Explorer · Snapshot ${updatedText}`}
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="cursor-pointer font-mono text-xs px-3 py-1.5 rounded-md border border-white/20 text-white hover:border-[#b4edb5] transition-colors"
              >
                {isZh ? '收起面板 (Esc) ✕' : 'Close (Esc) ✕'}
              </button>
            </div>

            <div id="open-source">
              {fullSnapshot ? (
                <Suspense
                  fallback={
                    <div className="p-10 font-mono text-xs text-slate-400">
                      {isZh ? '正在加载开源观测数据…' : 'Loading telemetry data…'}
                    </div>
                  }
                >
                  <ObservatoryDashboard
                    locale={locale}
                    snapshot={fullSnapshot}
                    curated={curated}
                  />
                </Suspense>
              ) : (
                <div className="p-10 font-mono text-xs text-slate-400">
                  {isZh ? '正在加载开源观测数据…' : 'Loading telemetry data…'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
