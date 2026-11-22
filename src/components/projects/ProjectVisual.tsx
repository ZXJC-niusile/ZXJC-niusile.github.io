import { useState } from 'react';
import type { ProjectEntry } from '../../data/projects';

interface Props {
  project: ProjectEntry;
  locale: 'zh' | 'en';
}

/**
 * Displays verified authentic diagrams when the repository provides them (e.g., Start-MLLM SVGs),
 * or an honest, explorable interactive engineering architecture schematic for CLI/backend/pipeline projects.
 * Strictly NEVER fakes product UI screenshots.
 */
export default function ProjectVisual({ project, locale }: Props) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [activeStageIdx, setActiveStageIdx] = useState(0);

  if (project.authenticImages && project.authenticImages.length > 0) {
    const current = project.authenticImages[activeImageIdx] ?? project.authenticImages[0];
    return (
      <div className="rounded-2xl border border-[var(--hairline-strong)] bg-[var(--surface)] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--hairline)] bg-[var(--bg-subtle)]">
          <div className="flex items-center gap-2">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: project.accentColor }}
            />
            <span className="font-mono text-[0.72rem] tracking-[0.1em] uppercase text-[var(--muted)]">
              {locale === 'zh' ? '仓库真实架构图' : 'Authentic Repository Diagram'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {project.authenticImages.map((img, idx) => (
              <button
                key={img.src}
                type="button"
                role="tab"
                aria-selected={idx === activeImageIdx}
                onClick={() => setActiveImageIdx(idx)}
                className={`cursor-pointer px-2.5 py-1 rounded-md font-mono text-[0.7rem] transition-colors ${
                  idx === activeImageIdx
                    ? 'bg-[var(--surface-dark)] text-white'
                    : 'bg-[var(--surface)] text-[var(--muted)] border border-[var(--hairline)] hover:text-[var(--ink)]'
                }`}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 md:p-8 bg-white flex items-center justify-center min-h-[280px]">
          <img
            src={current.src}
            alt={current.caption[locale]}
            className="w-full max-w-3xl h-auto object-contain"
            loading="eager"
          />
        </div>

        <div className="px-5 py-3 border-t border-[var(--hairline)] bg-[var(--bg-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--muted)]">
          <span>{current.caption[locale]}</span>
          <span className="font-mono text-[0.68rem] opacity-75">{current.sourceNote}</span>
        </div>
      </div>
    );
  }

  const activeStage = project.architectureStages[activeStageIdx] ?? project.architectureStages[0];

  return (
    <div className="rounded-2xl border border-white/12 bg-[#111318] text-[#F1F5F9] overflow-hidden shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/10 bg-white/[0.02]">
        <div className="flex items-center gap-2.5">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{ backgroundColor: project.accentColor }}
          />
          <span className="font-mono text-[0.72rem] tracking-[0.12em] uppercase text-slate-400">
            {locale === 'zh'
              ? `${project.name} · 系统架构与数据流图解`
              : `${project.name} · Interactive System Pipeline Schematic`}
          </span>
        </div>
        <span className="font-mono text-[0.68rem] text-slate-400">
          {locale === 'zh' ? '点击阶段节点查看模块栈' : 'Select stage to inspect stack'}
        </span>
      </div>

      {/* Interactive Pipeline Topology */}
      <div className="p-6 md:p-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 relative">
          {project.architectureStages.map((stage, idx) => {
            const selected = idx === activeStageIdx;
            return (
              <button
                key={stage.step}
                type="button"
                onClick={() => setActiveStageIdx(idx)}
                aria-pressed={selected}
                className={`cursor-pointer text-left p-4 rounded-xl border transition-all duration-200 ${
                  selected
                    ? 'border-white/40 bg-white/[0.08] -translate-y-0.5'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span
                    className="font-mono text-[0.72rem] px-2 py-0.5 rounded"
                    style={{
                      backgroundColor: selected ? project.accentColor : 'rgba(255,255,255,0.08)',
                      color: '#FFFFFF',
                    }}
                  >
                    STAGE {stage.step}
                  </span>
                  {idx < project.architectureStages.length - 1 && (
                    <span className="font-mono text-xs text-slate-500" aria-hidden="true">
                      →
                    </span>
                  )}
                </div>
                <div className="font-medium text-[0.98rem] text-white mb-1.5">
                  {stage.label[locale]}
                </div>
                <div className="font-mono text-[0.72rem] text-slate-400 leading-relaxed">
                  {stage.tech}
                </div>
              </button>
            );
          })}
        </div>

        {/* Focused Stage Inspector Readout */}
        {activeStage && (
          <div className="mt-5 p-4 rounded-xl border border-white/10 bg-black/35 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-mono text-[0.7rem] uppercase tracking-[0.12em] text-slate-400">
                {locale === 'zh'
                  ? `当前检视模块 · 阶段 ${activeStage.step}`
                  : `Active Module Inspector · Stage ${activeStage.step}`}
              </div>
              <div className="text-sm text-slate-200">
                <strong className="text-white">{activeStage.label[locale]}</strong> —{' '}
                <span className="font-mono text-xs text-sky-300">{activeStage.tech}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {project.primaryTech.slice(0, 4).map((tech) => (
                <span
                  key={tech}
                  className="font-mono text-[0.68rem] px-2 py-0.5 rounded border border-white/12 text-slate-300"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="px-5 py-2.5 border-t border-white/10 bg-white/[0.015] font-mono text-[0.68rem] text-slate-500 flex items-center justify-between">
        <span>
          {locale === 'zh'
            ? '注：此为基于真实仓库架构绘制的系统示意图，非伪造界面截图。'
            : 'Note: Explanatory system diagram derived from the actual repository architecture (not a fabricated UI screenshot).'}
        </span>
      </div>
    </div>
  );
}
