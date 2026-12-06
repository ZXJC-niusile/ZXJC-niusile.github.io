import type { BilingualText } from './profile';

export interface CuratedContribution {
  id: string;
  repo: string;
  org: string;
  prNumber?: number;
  prUrl: string;
  title: string;
  status: 'merged' | 'open' | 'closed' | 'maintained';
  authorRole: 'author' | 'co-author' | 'lead';
  category: 'feature' | 'fix' | 'docs' | 'ci-test' | 'refactor';
  date: string;
  language: string;
  summary: BilingualText;
  impact: BilingualText;
  diffHighlights: string[];
  techTags: string[];
  prCountNote?: BilingualText;
}

/**
 * Curated upstream open-source contributions strictly verified via GitHub REST API.
 * Never lists unmerged PRs as merged, and accurately distinguishes Co-authored PRs (e.g. Step-Code #243).
 */
export const CURATED_CONTRIBUTIONS: CuratedContribution[] = [
  {
    id: 'gammagl-257',
    repo: 'BUPT-GAMMA/GammaGL',
    org: 'BUPT-GAMMA',
    prNumber: 257,
    prUrl: 'https://github.com/BUPT-GAMMA/GammaGL/pull/257',
    title: 'feat(defog): Add GammaGL reproduction of DeFoG (Discrete Flow Matching for Graph Generation)',
    status: 'merged',
    authorRole: 'author',
    category: 'feature',
    date: '2026-07-05',
    language: 'Python',
    summary: {
      zh: '为北京邮电大学 GAMMA Lab 图神经网络库 GammaGL 贡献首个图扩散/离散流匹配生成模型 DeFoG（ICML 2025）的官方复现实现。',
      en: 'Contributed the official GammaGL reproduction of DeFoG (Discrete Flow Matching for Graph Generation, ICML 2025) to BUPT-GAMMA’s multi-backend GNN library.',
    },
    impact: {
      zh: '基于 CTMC 速率矩阵将连续流匹配迁移至离散图结构空间，并完成 GammaGL / TensorLayerX 后端兼容适配（30 个变更文件，已于 2026-07-05 合入主线）。',
      en: 'Ported CTMC discrete flow matching graph generation to GammaGL/TensorLayerX with full backend compatibility (30 changed files, merged 2026-07-05).',
    },
    diffHighlights: [
      '+ gammagl/models/defog.py & discrete CTMC rate matrix transition kernels',
      '+ examples/defog/ training, sampling, and graph-generation evaluation pipeline',
      '+ TensorLayerX multi-backend tensor operations & validation score alignment',
    ],
    techTags: ['Graph Generation', 'Discrete Flow Matching', 'GammaGL', 'TensorLayerX', 'PyTorch'],
  },
  {
    id: 'step-code-243',
    repo: 'stepfun-ai/Step-Code',
    org: 'stepfun-ai',
    prNumber: 243,
    prUrl: 'https://github.com/stepfun-ai/Step-Code/pull/243',
    title: 'fix(shell): discover native Git Bash on Windows instead of WSL',
    status: 'merged',
    authorRole: 'co-author',
    category: 'fix',
    date: '2026-10-12',
    language: 'TypeScript',
    summary: {
      zh: '作为共同作者（Co-authored-by: @ZXJC-niusile，基于个人提交的 Issue #136 与 fork PRs #1/#2 整合合并），修复阶跃星辰终端编程 Agent Step-Code 在 Windows 自定义 Git 安装目录下误调用 WSL Bash 与后台日志异常退出的问题。',
      en: 'Co-author (Co-authored-by: @ZXJC-niusile, consolidated from Issue #136 and fork PRs #1/#2) fixing StepFun’s terminal coding agent shell discovery on Windows to locate native Git Bash instead of inadvertently falling back to WSL.',
    },
    impact: {
      zh: '重构 Windows Shell 探测顺序与子进程 PATH 注入，修复后台命令 stdout/stderr 管道记录问题并补充跨平台单元测试，随 PR #243 合入主分支。',
      en: 'Established deterministic native Git Bash discovery order, isolated child PATH prepending, fixed Windows background stdout/stderr piping, and added targeted unit test coverage.',
    },
    diffHighlights: [
      '- Removed fallback to `where bash.exe` that resolved C:\\Windows\\System32\\bash.exe (WSL)',
      '+ Added deterministic Windows Git install lookup + lazy candidate generator',
      '+ Piped Windows background stdout/stderr into parent-owned log streams',
    ],
    techTags: ['TypeScript', 'Node.js Runtime', 'Windows Git Bash', 'CLI Agent', 'Vitest'],
  },
  {
    id: 'start-mllm-lead',
    repo: 'datawhalechina/start-mllm',
    org: 'datawhalechina',
    prUrl: 'https://github.com/datawhalechina/start-mllm',
    title: 'Project Lead: Zero-to-hero Multimodal LLM curriculum, runnable demos & offline CI',
    status: 'maintained',
    authorRole: 'lead',
    category: 'docs',
    date: '2026-10-28',
    language: 'Python',
    summary: {
      zh: '担任 Datawhale 开源多模态大模型项目 Start-MLLM 负责人，主导体系规划、基础篇与核心章节编写、SFT/CLIP/评测/Agent 示例代码修复以及跨平台离线 CI 体系建设。',
      en: 'Project Lead for Datawhale’s Start-MLLM open-source curriculum—driving architecture design, foundation & core chapters, training/eval/agent script fixes, and cross-platform offline CI.',
    },
    impact: {
      zh: '累计 85 个上游 PR 已合并，覆盖课程正文、可运行 Python 实践脚本与离线测试流水线。',
      en: '85 merged upstream pull requests spanning technical chapters, runnable PyTorch/API examples, and automated offline verification.',
    },
    diffHighlights: [
      '+ 10 foundation chapters (00–09) + core VLM architecture, SFT, eval, serving & agent modules',
      '+ fix(training/eval/clip/agent): strict SFT manifest checks & input-overwrite protection',
      '+ ci: cross-platform offline check workflow & Windows dangling-link protection',
    ],
    techTags: ['Multimodal LLM', 'PyTorch', 'Python', 'CI/CD', 'Open-Source Education'],
    prCountNote: {
      zh: '85 个上游 PR 已合并',
      en: '85 merged upstream PRs',
    },
  },
  {
    id: 'marti-21',
    repo: 'TsinghuaC3I/MARTI',
    org: 'TsinghuaC3I',
    prNumber: 21,
    prUrl: 'https://github.com/TsinghuaC3I/MARTI/pull/21',
    title: 'Fix stale openrlhf references in single-agent examples',
    status: 'merged',
    authorRole: 'author',
    category: 'fix',
    date: '2026-04-14',
    language: 'Python',
    summary: {
      zh: '向清华大学 C3I 实验室多智能体强化学习框架 MARTI 提交修复，清理单智能体异步训练示例和 Ray + vLLM 推理引擎封装中遗留的过期 openrlhf 路径与入口引用。',
      en: 'Fixed stale openrlhf CLI entrypoints, workflow paths, and Ray/vLLM worker wrapper paths in Tsinghua C3I’s multi-agent RL framework MARTI.',
    },
    impact: {
      zh: '修复 `run_train_code_async.sh` 目录切换错误与 `marti/trainer/ray/vllm_engine.py` worker 包装路径，确保单智能体异步训练脚本可直接运行。',
      en: 'Resolved broken CLI entrypoints, `cd ROOT_DIR` bug in `run_train_code_async.sh`, and worker wrapper resolution in `vllm_engine.py`.',
    },
    diffHighlights: [
      '- openrlhf CLI entrypoints & legacy worker path in vllm_engine.py',
      '+ marti/agent_workflows/... paths & MARTI Ray/vLLM worker wrapper',
      '+ Fixed `cd ROOT_DIR` invocation in run_train_code_async.sh',
    ],
    techTags: ['Ray', 'vLLM', 'Agent RL', 'Python', 'Shell'],
  },
  {
    id: 'tensorlayerx-86',
    repo: 'tensorlayer/TensorLayerX',
    org: 'tensorlayer',
    prNumber: 86,
    prUrl: 'https://github.com/tensorlayer/TensorLayerX/pull/86',
    title: 'Fix: add **kwargs to _named_members for PyTorch 2.6+ compatibility',
    status: 'merged',
    authorRole: 'author',
    category: 'fix',
    date: '2026-01-23',
    language: 'Python',
    summary: {
      zh: '定位并修复深度学习框架 TensorLayerX 在 PyTorch 2.6+ 环境下因 named_parameters 新增 remove_duplicate 参数导致的运行时崩溃。',
      en: 'Diagnosed and fixed a PyTorch 2.6+ runtime crash in TensorLayerX caused by the new remove_duplicate keyword argument in named_parameters.',
    },
    impact: {
      zh: '精准修改 PyTorch 后端 core_torch.py 中 _named_members 签名，以最小改动恢复 PyTorch 2.6+ 兼容性且不影响 TensorFlow 等其他后端。',
      en: 'Minimal, surgical fix in core_torch.py forwarding **kwargs cleanly without disturbing TensorFlow or other backends.',
    },
    diffHighlights: [
      '- def _named_members(self, get_members_fn, prefix="", recurse=True):',
      '+ def _named_members(self, get_members_fn, prefix="", recurse=True, **kwargs):',
    ],
    techTags: ['PyTorch 2.6+', 'TensorLayerX', 'Deep Learning Framework', 'Python'],
  },
  {
    id: 'easy-langent-series',
    repo: 'datawhalechina/easy-langent',
    org: 'datawhalechina',
    prNumber: 22,
    prUrl: 'https://github.com/datawhalechina/easy-langent/pulls?q=is%3Apr+author%3AZXJC-niusile+is%3Amerged',
    title: 'LCEL standardization, Chapter 2 blocking bug fixes & notebook normalization (6 merged PRs)',
    status: 'merged',
    authorRole: 'author',
    category: 'fix',
    date: '2026-03-29',
    language: 'Jupyter Notebook',
    summary: {
      zh: '向 Datawhale LLM Agent 教程 easy-langent 持续提交 6 个已合并 PR（#10, #16, #19, #20, #22, #32），修复第二章阻断性 Bug、清理隐私路径泄露、修正 LCEL 术语与统一 BASE_URL 环境变量读取。',
      en: 'Authored 6 merged PRs (#10, #16, #19, #20, #22, #32) to Datawhale’s easy-langent LLM Agent tutorial, fixing blocking Chapter 2 bugs, removing leaked local paths, and standardizing LCEL terminology & BASE_URL configuration.',
    },
    impact: {
      zh: '显著提升前置环境配置、配套 Notebook 与第三章代码示例的可复现性。',
      en: 'Improved reproducibility across setup guides, companion Jupyter notebooks, and Chapter 2–3 agent examples.',
    },
    diffHighlights: [
      '+ PR #16: Fixed blocking bugs & local privacy path leakage in Chapter 2',
      '+ PR #22: Corrected LCEL full expansion & unified BASE_URL env reading',
      '+ PR #10 / #19 / #20 / #32: Standardized terminology, README tags & notebooks',
    ],
    techTags: ['LLM Agents', 'LCEL', 'Python', 'Jupyter Notebook'],
    prCountNote: {
      zh: '6 个 PR 已合并（另有 1 个已关闭未合并）',
      en: '6 merged PRs (plus 1 closed unmerged)',
    },
  },
  {
    id: 'base-llm-and-community',
    repo: 'datawhalechina/base-llm',
    org: 'datawhalechina',
    prNumber: 59,
    prUrl: 'https://github.com/datawhalechina/base-llm/pull/59',
    title: 'NLP task table fixes, link repairs & Chapter 1–2 errata (+ hello-agents #423, hello-hexo-blog #4)',
    status: 'merged',
    authorRole: 'author',
    category: 'docs',
    date: '2026-04-10',
    language: 'Markdown',
    summary: {
      zh: '向 Datawhale 社区多个开源教程贡献合并改进：base-llm（3 个合并 PR：#54, #58, #59）、hello-agents（#423 补充 LLM API 测试代码与勘误）以及 hello-hexo-blog（#4 重构第 2、3 章教程）。',
      en: 'Contributed merged improvements across Datawhale community repositories: base-llm (3 merged PRs: #54, #58, #59), hello-agents (#423 LLM API test snippet & setup errata), and hello-hexo-blog (#4 Chapter 2–3 refactoring).',
    },
    impact: {
      zh: '覆盖 NLP 任务逻辑表校正、API 验证代码补充与教程结构整理，均已合并至上游主分支。',
      en: 'Corrected NLP taxonomy tables, added runnable API verification snippets, and refactored tutorial structure upstream.',
    },
    diffHighlights: [
      '+ datawhalechina/base-llm #54, #58, #59: NLP table logic & Chapter 1–2 errata',
      '+ datawhalechina/hello-agents #423: Fixed Extra07 numbering + added LLM API test code',
      '+ datawhalechina/hello-hexo-blog #4: Refactored Chapters 2 & 3 tutorial prose',
    ],
    techTags: ['LLM Education', 'Documentation', 'Python API', 'Open Source'],
  },
];
