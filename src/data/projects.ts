import type { BilingualText } from './profile';

export type ProjectTier = 'featured' | 'other' | 'archive';

export type ProjectDiagramType =
  | 'start-mllm'
  | 'offerget'
  | 'dobstudio'
  | 'start-accept-skills'
  | 'soccerstack'
  | 'judopro-backend'
  | 'matrix-archive';

export interface ProjectEntry {
  slug: string;
  tier: ProjectTier;
  index: string;
  name: string;
  tagline: BilingualText;
  role: BilingualText;
  period: string;
  status: BilingualText;
  repoFullName?: string;
  githubUrl?: string;
  docsUrl?: string;
  demoUrl?: string;
  license?: string;
  primaryTech: string[];
  accentColor: string;
  diagramType: ProjectDiagramType;
  /** Authentic verified images from the repository (never fake mock UI screenshots) */
  authenticImages?: Array<{
    src: string;
    caption: BilingualText;
    sourceNote: string;
  }>;
  overview: BilingualText;
  problem: BilingualText;
  solution: BilingualText;
  highlights: Array<{
    title: BilingualText;
    detail: BilingualText;
  }>;
  architectureStages: Array<{
    step: string;
    label: BilingualText;
    tech: string;
  }>;
  featuredOnHome?: boolean;
}

export const PROJECTS: ProjectEntry[] = [
  {
    slug: 'start-mllm',
    tier: 'featured',
    index: '01',
    name: 'Start-MLLM',
    tagline: {
      zh: '从零开始系统构建多模态大模型知识与工程实践体系的开源教程',
      en: 'Zero-to-hero open-source Multimodal LLM curriculum, code examples, and offline CI validation pipeline',
    },
    role: {
      zh: '项目负责人 (Lead) · Datawhale 开源社区',
      en: 'Project Lead · Datawhale Open-Source Community',
    },
    period: '2026',
    status: {
      zh: '开源维护中 · 85 次上游合并 PR',
      en: 'Active · 85 Merged Upstream PRs',
    },
    repoFullName: 'datawhalechina/start-mllm',
    githubUrl: 'https://github.com/datawhalechina/start-mllm',
    docsUrl: 'https://datawhalechina.github.io/start-mllm/#/',
    primaryTech: ['Python', 'PyTorch', 'CLIP / ViT', 'VLM SFT', 'Docsify', 'GitHub Actions CI'],
    accentColor: '#1D4ED8',
    diagramType: 'start-mllm',
    authenticImages: [
      {
        src: '/projects/start-mllm/readme-learning-roadmap.svg',
        caption: {
          zh: 'Start-MLLM 官方学习路线总览图（源自项目仓库）',
          en: 'Official Start-MLLM learning roadmap diagram (from repository)',
        },
        sourceNote: 'datawhalechina/start-mllm/docs/images/readme-learning-roadmap.svg',
      },
      {
        src: '/projects/start-mllm/ch3-vlm-architectures.svg',
        caption: {
          zh: '第三章视觉语言模型主流架构演化图（源自项目仓库）',
          en: 'Chapter 3 VLM architecture diagram (from repository)',
        },
        sourceNote: 'datawhalechina/start-mllm/docs/images/ch3-vlm-architectures.svg',
      },
      {
        src: '/projects/start-mllm/ch9-agent-workflow.svg',
        caption: {
          zh: '第九章多模态 Agent 工具调用流程架构图（源自项目仓库）',
          en: 'Chapter 9 Multimodal Agent tool-calling workflow (from repository)',
        },
        sourceNote: 'datawhalechina/start-mllm/docs/images/ch9-agent-workflow.svg',
      },
    ],
    overview: {
      zh: 'Start-MLLM 是面向具备 Python 基础的中文学习者的开源多模态大模型教程，围绕“图像 + 文本输入、文本输出”的生成式视觉语言模型主线，从张量基础与视觉编码器出发，贯穿跨模态连接、SFT 数据与训练、评测部署与多模态 Agent 应用。',
      en: 'Start-MLLM is an open-source Multimodal Large Language Model curriculum built for learners with Python fundamentals. Centered on generative Vision-Language Models, it spans tensor mechanics, vision encoders, cross-modal alignment, SFT training & data validation, evaluation, serving, and multimodal agent workflows.',
    },
    problem: {
      zh: '多模态大模型学习资料往往呈碎片化分布：论文公式与工程代码脱节、示例代码缺少输入校验与离线测试、概念边界与显存/Token 估算缺乏严谨推导，导致初学者难以建立完整的系统心智模型。',
      en: 'Learning resources for Multimodal LLMs are frequently fragmented—disconnecting mathematical intuition from runnable code, lacking offline validation tests, and blurring evaluation/memory boundaries.',
    },
    solution: {
      zh: '作为项目负责人设计整体十章基础篇与核心主线架构，撰写并校准跨章节数学与显存推导案例，修复训练/评测/CLIP/Agent 示例代码边界问题，并建立跨平台离线 CI 校验流水线，保证文档锚点、相对路径与脚本接口持续可靠。',
      en: 'Designed the full foundation-to-deployment learning architecture, authored worked tensor/KV-cache/alignment examples, hardened training, evaluation, and agent demo code paths, and introduced cross-platform offline CI verification for links, manifests, and scripts.',
    },
    highlights: [
      {
        title: { zh: '端到端系统课程设计', en: 'End-to-End Curriculum Architecture' },
        detail: {
          zh: '覆盖基础篇（00–09）至视觉表示、跨模态对齐、SFT 微调、评测基准与 Agent 工具链。',
          en: 'Covers foundational modules (00–09) through visual representation, cross-modal connectors, SFT, benchmarking, and multimodal agents.',
        },
      },
      {
        title: { zh: '严谨的工程与离线 CI 保障', en: 'Offline CI & Reproducibility Safeguards' },
        detail: {
          zh: '建立离线测试入口、跨平台锚点检查、严格 SFT manifest 校验与输入防覆写保护。',
          en: 'Implements offline test suites, cross-platform link checks, strict SFT data validation, and input-overwrite guards.',
        },
      },
      {
        title: { zh: '原始文献溯源校准', en: 'Primary-Source Grounding' },
        detail: {
          zh: '逐项核对 VLM 架构、权重协议、KV Cache 显存估算与评测边界，确保概念陈述可追溯。',
          en: 'Cross-checked VLM comparison tables, weight licenses, KV-cache estimates, and benchmark boundaries against primary papers.',
        },
      },
    ],
    architectureStages: [
      { step: '01', label: { zh: '基础篇 00–09', en: 'Foundations 00–09' }, tech: 'NumPy · PyTorch · Transformer' },
      { step: '02', label: { zh: '视觉与对齐', en: 'Vision & Alignment' }, tech: 'ViT · Patch Token · CLIP' },
      { step: '03', label: { zh: '训练与微调', en: 'SFT & Training' }, tech: 'Assistant Mask · Manifest Check' },
      { step: '04', label: { zh: '评测与 Agent', en: 'Eval & Agents' }, tech: 'Hit Rate · Tool Call · Offline CI' },
    ],
    featuredOnHome: true,
  },
  {
    slug: 'offerget',
    tier: 'featured',
    index: '02',
    name: 'OfferGet',
    tagline: {
      zh: '基于事实证据链的简历与学术 CV 制作 Skill 及本地确定性 Python 工具链',
      en: 'Evidence-grounded resume & academic CV Skill plus deterministic local Python CLI toolchain',
    },
    role: {
      zh: '独立作者与维护者',
      en: 'Creator & Maintainer',
    },
    period: '2026',
    status: {
      zh: '持续迭代 · 96 次合并 PR',
      en: 'Active · 96 Merged PRs',
    },
    repoFullName: 'ZXJC-niusile/OfferGet',
    githubUrl: 'https://github.com/ZXJC-niusile/OfferGet',
    primaryTech: ['Python', 'Agent SKILL.md', 'XeLaTeX', 'Typst', 'Chromium PDF', 'JSON Schema'],
    accentColor: '#C84B31',
    diagramType: 'offerget',
    overview: {
      zh: 'OfferGet 将面向 AI Coding Agent 的声明式技能规范（SKILL.md）与完全本地运行的确定性 Python CLI 结合，用于整理经历素材、核查事实依据与隐私边界，并编译输出出版级中文/英文简历与学术 CV。',
      en: 'OfferGet pairs an agent-native Skill specification (SKILL.md) with a fully local deterministic Python CLI toolchain to organize career evidence, enforce fact/privacy boundaries, and render publication-grade resumes and academic CVs without uploading personal materials.',
    },
    problem: {
      zh: '通用大模型生成简历时容易编造指标、混淆项目归属，且排版往往在分页与中英混排处失控；同时，许多在线简历服务要求上传敏感个人履历数据。',
      en: 'Generic LLM resume workflows frequently hallucinate metrics, blur project ownership, break pagination on CJK/Latin layouts, and force sensitive career data onto third-party cloud tools.',
    },
    solution: {
      zh: '收敛架构为“证据库 + 规则校验 + 确定性排版渲染”三层本地闭环：所有 CLI 命令离线执行，不调用付费 API；内置事实溯源、隐私边界校验、学术排版 QA，并支持 XeLaTeX、Typst 与浏览器 PDF 三引擎无缝降级渲染。',
      en: 'Converged the system into a three-layer local pipeline—Evidence Store → Fact/Privacy Audit → Deterministic Rendering—running 100% offline with built-in academic typography QA and multi-backend output across XeLaTeX, Typst, and headless Chromium PDF.',
    },
    highlights: [
      {
        title: { zh: '零数据外泄的纯本地执行', en: '100% Local & Privacy-Preserving' },
        detail: {
          zh: '全部素材解析、校验与渲染均在本地完成，不上传个人履历，不绑定外部付费模型接口。',
          en: 'Material parsing, auditing, and rendering run entirely on-device with zero external uploads or paid API lock-in.',
        },
      },
      {
        title: { zh: '多引擎出版级排版与 QA', en: 'Multi-Engine Publication Rendering & QA' },
        detail: {
          zh: '支持 academic-latex (XeLaTeX)、academic-typst 与统一 HTML/Browser 渲染回退及自动化版面检查。',
          en: 'Supports native XeLaTeX and Typst compilers with automatic fallback to shared browser PDF rendering and layout verification.',
        },
      },
      {
        title: { zh: '证据驱动的 Agent 协作协议', en: 'Evidence-Grounded Agent Skill' },
        detail: {
          zh: '通过 SKILL.md 与双语工作流文档约束 AI 仅改写已核实事实，杜绝虚构经历。',
          en: 'Constrains coding agents through SKILL.md and bilingual workflows so every claim traces back to verified source evidence.',
        },
      },
    ],
    architectureStages: [
      { step: '01', label: { zh: '素材归档', en: 'Material Intake' }, tech: 'Markdown · DOCX · BibTeX' },
      { step: '02', label: { zh: '事实与隐私校验', en: 'Fact & Privacy Gate' }, tech: 'Deterministic Audit Rules' },
      { step: '03', label: { zh: '多引擎编译', en: 'Multi-Backend Render' }, tech: 'XeLaTeX · Typst · Chromium' },
      { step: '04', label: { zh: '版面质量检查', en: 'Typography QA' }, tech: 'Page Fit · Overflow Check' },
    ],
    featuredOnHome: true,
  },
  {
    slug: 'dobstudio',
    tier: 'featured',
    index: '03',
    name: 'DobStudio',
    tagline: {
      zh: '集离线语音识别、双语字幕精修、声音克隆配音与伴奏混音于一体的桌面工作站',
      en: 'Windows desktop workstation for offline ASR, bilingual subtitle editing, voice-cloning dubbing, and stem mixing',
    },
    role: {
      zh: '独立作者与维护者',
      en: 'Creator & Maintainer',
    },
    period: '2026',
    status: {
      zh: 'v2.0.0-beta · 14 次合并 PR',
      en: 'v2.0.0-beta · 14 Merged PRs',
    },
    repoFullName: 'ZXJC-niusile/DobStudio',
    githubUrl: 'https://github.com/ZXJC-niusile/DobStudio',
    license: 'MIT',
    primaryTech: ['TypeScript', 'Electron', 'Python', 'whisper.cpp', 'CosyVoice / XTTS', 'Demucs', 'FFmpeg'],
    accentColor: '#0F766E',
    diagramType: 'dobstudio',
    overview: {
      zh: 'DobStudio（Windows 桌面端）将长视频翻译配音拆解为可按需组合的模块化流水线：既可零 GPU 依赖运行纯离线字幕转写与压制，也可接入 CosyVoice / XTTS 声音克隆与 Demucs 伴奏分离完成完整多轨配音成片交付。',
      en: 'DobStudio is a modular Windows Electron desktop studio for automated video localization. Users can run zero-GPU offline transcription & hard-subbing, or enable CosyVoice/XTTS voice cloning with Demucs vocal/accompaniment separation and audio ducking.',
    },
    problem: {
      zh: '开源视频配音脚本通常依赖臃肿的全局 Python 环境、缺乏可视化的毫秒级字幕精修能力，并且在长任务中断或失败时缺少可靠的状态隔离与断点恢复。',
      en: 'Open-source dubbing scripts typically require monolithic GPU environments, lack millisecond-accurate bilingual subtitle editing, and fail brittlely without safe cancellation or task state isolation.',
    },
    solution: {
      zh: '采用 Electron + TypeScript 前端调度核心与高度解耦的按需 Python 推理引擎：内置 whisper.cpp 离线转写、多模型翻译预设、单队列互斥任务调度器与不可变任务快照，支持原画幅 / 16:9 / 9:16 交付及自动伴奏降鸭混音。',
      en: 'Architected a decoupled Electron/TypeScript control plane paired with optional Python inference engines—featuring whisper.cpp offline ASR, virtualized subtitle editing, single-queue exclusive job snapshots with safe cancellation, and multi-aspect FFmpeg delivery.',
    },
    highlights: [
      {
        title: { zh: '按需解耦的推理依赖', en: 'Modular Zero-GPU / GPU Modes' },
        detail: {
          zh: '纯字幕转写与烧录完全无需安装 Python 或 GPU 依赖；克隆与分离引擎按需独立配置。',
          en: 'Subtitle transcription and burn-in run with zero Python/GPU overhead; cloning and separation engines opt-in cleanly.',
        },
      },
      {
        title: { zh: '双克隆引擎与智能混音', en: 'Dual Voice Cloning & Audio Ducking' },
        detail: {
          zh: '支持 CosyVoice 与 XTTS 声音克隆，配合 Demucs 伴奏分离与自动降鸭（Audio Ducking）。',
          en: 'Integrates CosyVoice and XTTS voice cloning alongside Demucs stem separation and automated background ducking.',
        },
      },
      {
        title: { zh: '安全任务沙箱与断点持久化', en: 'Immutable Task Snapshots & Safe Cancellation' },
        detail: {
          zh: '单队列互斥执行、不可变任务快照与跨安装版/便携版统一持久化。',
          en: 'Mutex job queuing, immutable task state snapshots, clean mid-run cancellation, and unified userData persistence.',
        },
      },
    ],
    architectureStages: [
      { step: '01', label: { zh: '导入与离线转写', en: 'Ingest & ASR' }, tech: 'yt-dlp · FFmpeg · whisper.cpp' },
      { step: '02', label: { zh: '双语字幕精修', en: 'Subtitle Studio' }, tech: 'LLM Presets · SRT · Timeline' },
      { step: '03', label: { zh: '克隆与伴奏分离', en: 'Clone & Stems' }, tech: 'CosyVoice · XTTS · Demucs' },
      { step: '04', label: { zh: '混音与成片交付', en: 'Mix & Export' }, tech: 'Audio Ducking · 16:9 / 9:16' },
    ],
    featuredOnHome: true,
  },
  {
    slug: 'start-accept-skills',
    tier: 'featured',
    index: '04',
    name: 'start-accept-skills',
    tagline: {
      zh: '面向计算机科研全流程的 11 个证据驱动型协同 Codex 技能插件集',
      en: 'Evidence-grounded computer science research workflow: 11 collaborative Codex skills with bilingual guides',
    },
    role: {
      zh: '独立作者与维护者',
      en: 'Creator & Maintainer',
    },
    period: '2026',
    status: {
      zh: '开源发布 · MIT 协议',
      en: 'Open Source · MIT License',
    },
    repoFullName: 'ZXJC-niusile/start-accept-skills',
    githubUrl: 'https://github.com/ZXJC-niusile/start-accept-skills',
    license: 'MIT',
    primaryTech: ['Python', 'Codex Plugin', 'Workflow State Validation', 'LaTeX / Markdown', 'Scientific Review'],
    accentColor: '#7C3AED',
    diagramType: 'start-accept-skills',
    overview: {
      zh: 'start-accept-skills 是一套专为计算机科研设计的开源技能插件：由 1 个流程协调技能（sa-workflow）与 10 个专项技能组成，覆盖文献精读、选题论证、实验设计、代码审计、结果分析、论文写作、绘图制表、模拟审稿、复审核验到投稿前检查。',
      en: 'start-accept-skills is an MIT-licensed Codex plugin suite of 1 orchestrator skill (sa-workflow) and 10 domain research skills spanning literature reading, topic selection, experimental design, code auditing, analysis, writing, figure production, review, revision verification, and submission checks.',
    },
    problem: {
      zh: '使用通用 AI 辅助科研时，常面临上下文跨阶段断裂、论文结论缺乏原文定位、代码与实验设计偏离以及审稿修改漏项等系统性风险。',
      en: 'Ad-hoc AI assistance in CS research suffers from broken stage handoffs, untraceable literature claims, code-to-method drift, and unverified rebuttal revisions.',
    },
    solution: {
      zh: '将完整科研生命周期抽象为带状态校验和产物交接协议的模块化技能网络：每个结论要求可追溯至原文或实验记录，支持从任意环节独立切入或通过 sa-workflow 编排跨阶段推进。',
      en: 'Modeled the CS research lifecycle as a modular skill graph with explicit handoff artifacts and state validation scripts, enforcing source-traceable claims while letting researchers invoke single skills or full end-to-end orchestration.',
    },
    highlights: [
      {
        title: { zh: '1 + 10 模块化科研技能矩阵', en: '1 + 10 Modular Research Skill Matrix' },
        detail: {
          zh: '涵盖方法、系统、Benchmark 与理论类研究，支持按需单独调用或全流程协同。',
          en: 'Supports methods, systems, benchmark, and theory research—usable standalone or orchestrated via sa-workflow.',
        },
      },
      {
        title: { zh: '跨阶段交接与状态校验脚本', en: 'Artifact Handoffs & State Validation' },
        detail: {
          zh: '通过共享脚本和结构化交接契约验证上下文完整性，降低长周期科研漂移。',
          en: 'Shared validation scripts verify stage handoff artifacts and prevent silent drift across long research cycles.',
        },
      },
      {
        title: { zh: '中英双语文档与插件化安装', en: 'Bilingual Guides & Native Plugin Packaging' },
        detail: {
          zh: '提供完整中英双语说明，支持通过 Codex plugin marketplace 一键注册与验证。',
          en: 'Ships with complete Chinese/English guides and clean Codex plugin marketplace packaging.',
        },
      },
    ],
    architectureStages: [
      { step: '01', label: { zh: '文献与选题', en: 'Reading & Topic' }, tech: 'sa-paper-reading · sa-topic-selection' },
      { step: '02', label: { zh: '设计与审计', en: 'Design & Code Audit' }, tech: 'sa-research-design · sa-code-audit' },
      { step: '03', label: { zh: '分析与写作绘图', en: 'Analysis & Figures' }, tech: 'sa-experiment-analysis · sa-paper-writing' },
      { step: '04', label: { zh: '审稿与投稿核验', en: 'Review & Submission' }, tech: 'sa-scientific-review · sa-submission-check' },
    ],
    featuredOnHome: true,
  },
  {
    slug: 'soccerstack',
    tier: 'other',
    index: '05',
    name: 'SoccerStack',
    tagline: {
      zh: '面向足球比赛视频的检测、多目标跟踪与球衣号码识别一站式视觉分析流水线',
      en: 'End-to-end football video analysis pipeline: Co-DETR detection, ByteTrack tracking, and PARSeq/ZZPM jersey OCR',
    },
    role: {
      zh: '独立作者与维护者',
      en: 'Creator & Maintainer',
    },
    period: '2026',
    status: {
      zh: '开源发布 · MIT 协议',
      en: 'Open Source · MIT License',
    },
    repoFullName: 'ZXJC-niusile/SoccerStack',
    githubUrl: 'https://github.com/ZXJC-niusile/SoccerStack',
    license: 'MIT',
    primaryTech: ['Python', 'Co-DETR (Swin-L)', 'ByteTrack', 'PARSeq / ZZPM', 'ViTPose ONNX', 'Shell'],
    accentColor: '#2D6A4F',
    diagramType: 'soccerstack',
    overview: {
      zh: 'SoccerStack 将我热爱的足球与计算机视觉工程结合，打通了足球视频中的球员目标检测（Co-DETR + Swin-L）、跨帧稳定跟踪（ByteTrack）以及双路径球衣号码识别（SoccerNet 微调 PARSeq 或基于 ViTPose + MMOCR 的 ZZPM 流水线）。',
      en: 'SoccerStack brings together computer vision engineering and a personal passion for football: unifying Co-DETR (Swin-L) player detection, ByteTrack multi-object tracking, and switchable jersey-number recognition via SoccerNet-tuned PARSeq or ViTPose + MMOCR (ZZPM).',
    },
    problem: {
      zh: '足球转播与业余比赛画面存在远景小目标、频繁遮挡与运动模糊，单一检测或通用 OCR 模型难以在连续轨迹上稳定输出球员编号结构化数据。',
      en: 'Football match footage suffers from distant small targets, dense player occlusions, and motion blur, causing standalone detectors or generic OCR models to fail on continuous player identity extraction.',
    },
    solution: {
      zh: '设计可配置的多阶段视频处理流水线：以 Co-DETR 提供高召回球员框，通过 ByteTrack 维持轨迹 ID 连续性，并支持在轻量 PARSeq 与姿态引导 ZZPM（ViTPose + SVTR/SATRN/NRTR ONNX）两种识别后端间灵活切换。',
      en: 'Built a configurable multi-stage pipeline coupling high-recall Co-DETR detection with ByteTrack tracklets and pluggable jersey OCR backends (PARSeq default or pose-guided ZZPM ONNX ensemble), complete with CPU/clip fast verification flags.',
    },
    highlights: [
      {
        title: { zh: '检测-跟踪-号码识别解耦流水线', en: 'Decoupled Detect → Track → OCR Pipeline' },
        detail: {
          zh: '通过统一 CLI 与环境变量驱动整条视觉处理链路，支持快速片段验证模式。',
          en: 'Unified CLI and environment config with fast clip verification (`--clip_seconds`, `--ocr_cpu`).',
        },
      },
      {
        title: { zh: '双识别器后端切换', en: 'Dual Jersey OCR Backends' },
        detail: {
          zh: '默认集成 SoccerNet 微调 PARSeq，同时兼容 ViTPose + MMOCR ONNX 的 ZZPM 路径。',
          en: 'Defaults to SoccerNet-finetuned PARSeq while supporting pose-guided ZZPM ONNX recognition.',
        },
      },
    ],
    architectureStages: [
      { step: '01', label: { zh: '球员目标检测', en: 'Player Detection' }, tech: 'Co-DINO + Swin-L' },
      { step: '02', label: { zh: '跨帧轨迹跟踪', en: 'Multi-Object Tracking' }, tech: 'ByteTrack' },
      { step: '03', label: { zh: '球衣号码识别', en: 'Jersey Recognition' }, tech: 'PARSeq / ZZPM (ViTPose)' },
      { step: '04', label: { zh: '结构化输出', en: 'Structured Rendering' }, tech: 'Annotated Video & Tracks' },
    ],
  },
  {
    slug: 'judopro-backend',
    tier: 'other',
    index: '06',
    name: 'JudoPro-Backend',
    tagline: {
      zh: '基于 Spring Boot + Apache Lucene + 多模态 AI 的柔道运动员检索与技战术分析后端系统',
      en: 'Spring Boot + Apache Lucene + Multimodal AI backend for judo athlete retrieval and technical-tactical analysis',
    },
    role: {
      zh: '后端核心开发 · 大学生创新创业训练计划（大创）',
      en: 'Core Backend Developer · Undergraduate Innovation Training Program',
    },
    period: '2025 – 2026',
    status: {
      zh: '已开源 · 学术训练工程',
      en: 'Open Source · Academic Innovation Project',
    },
    repoFullName: 'ZXJC-niusile/JudoPro-Backend',
    githubUrl: 'https://github.com/ZXJC-niusile/JudoPro-Backend',
    primaryTech: ['Java 11', 'Spring Boot 2.7', 'Apache Lucene 8.11', 'HanLP', 'MySQL 8', 'WebMagic', 'Volcengine MLLM'],
    accentColor: '#334155',
    diagramType: 'judopro-backend',
    overview: {
      zh: '面向国际柔道联合会（IJF）公开赛事数据构建的后端工程，集成 WebMagic 定向采集、Apache Lucene + HanLP 多维布尔混合检索引擎，以及“火山引擎多模态大模型 + Python 骨骼关键点视觉微服务”双引擎技战术分析。',
      en: 'Backend architecture for an undergraduate innovation project targeting public IJF judo data—combining WebMagic priority crawling, Apache Lucene + HanLP multi-dimensional search, and a dual-engine AI tactical analysis pipeline (Volcengine MLLM + Python pose microservice).',
    },
    problem: {
      zh: '柔道运动员公开档案分散、查询维度复杂（年龄组别、国际公斤级、大洲与数值区间），且传统数据库查询无法直接提供比赛视频的攻防技战术与姿态反馈。',
      en: 'Public IJF athlete profiles span complex categorical and numeric filters while lacking integrated video pose and tactical analysis capabilities.',
    },
    solution: {
      zh: '在 Spring Boot 服务中构建 Lucene 8.11 倒排索引与编辑距离模糊容错排序，通过 WebMagic 队列采集数据，并通过二进制流对接 Python 视觉微服务与多模态大模型生成技战术分析报告。',
      en: 'Implemented an Apache Lucene 8.11 + HanLP inverted index with fuzzy edit-distance ranking inside Spring Boot, fed by WebMagic schedulers and connected via binary streams to Python pose analysis and multimodal LLM tactical reporting.',
    },
    highlights: [
      {
        title: { zh: '多维混合倒排检索', en: 'Multi-Dimensional Lucene Search' },
        detail: {
          zh: '支持公斤级、大洲/国家、数值区间布尔组合与模糊容错混合排序。',
          en: 'Supports weight class, region, numeric range boolean queries, and fuzzy edit-distance hybrid ranking.',
        },
      },
      {
        title: { zh: '双引擎 AI 技战术分析', en: 'Dual-Engine AI Tactical Pipeline' },
        detail: {
          zh: '结合多模态大模型投技/寝技语义诊断与 Python 骨骼关键点标注微服务。',
          en: 'Combines multimodal LLM throw/groundwork tactical reports with binary-streamed Python pose keypoint overlays.',
        },
      },
    ],
    architectureStages: [
      { step: '01', label: { zh: '定向数据采集', en: 'IJF Data Crawler' }, tech: 'WebMagic Priority Queue' },
      { step: '02', label: { zh: '多维倒排检索', en: 'Hybrid Search Engine' }, tech: 'Lucene 8.11 · HanLP · MySQL' },
      { step: '03', label: { zh: '双引擎 AI 分析', en: 'Dual AI Analysis' }, tech: 'Volcengine MLLM · Pose Service' },
      { step: '04', label: { zh: '认证与媒体管理', en: 'Auth & Media API' }, tech: 'Spring Boot · BCrypt' },
    ],
  },
  {
    slug: 'matrix-webgl-archive',
    tier: 'archive',
    index: 'A1',
    name: 'Matrix MSDF WebGL Rain (Legacy Archive)',
    tagline: {
      zh: '原个人主页中保留的独立 WebGL / regl 多通道数字雨实验画布',
      en: 'Standalone multi-pass regl / GLSL MSDF digital-rain experiment preserved from the legacy homepage',
    },
    role: {
      zh: '旧站视觉实验归档',
      en: 'Archived Legacy WebGL Experiment',
    },
    period: '2026',
    status: {
      zh: '历史归档 · 可独立访问',
      en: 'Archived · Standalone Route',
    },
    demoUrl: '/matrix/?skipIntro=true',
    primaryTech: ['WebGL', 'regl', 'GLSL Shaders', 'MSDF Atlas', 'Bloom Pass'],
    accentColor: '#15803D',
    diagramType: 'matrix-archive',
    overview: {
      zh: '重构前的个人主页曾集成基于 Rezmason Matrix 的 regl 多通道 GLSL 着色器（雨滴模拟、MSDF 字符采样、高通与模糊泛光通道）。本次重构将其从全站主题中剥离，保留为可随时独立体验的 `/matrix/` 历史图形实验作品。',
      en: 'The legacy homepage integrated a multi-pass regl GLSL digital rain canvas (raindrop simulation, MSDF glyph atlas, and bloom post-processing). In this redesign it is decoupled from the site identity and preserved cleanly as a standalone `/matrix/` archival experiment.',
    },
    problem: {
      zh: '将高负载黑底荧光绿 Matrix iframe 绑定为整站主界面会遮蔽专业科研与工程内容，并导致低性能设备帧率下降。',
      en: 'Using a full-screen glowing green Matrix iframe as the primary site identity clashed with editorial research/engineering clarity and burdened low-power GPUs.',
    },
    solution: {
      zh: '将原 `/matrix/` 完整静态归档为按需访问的独立实验路由，新首页则改用更克制且贴合研究方向的原创轻量 GLSL 计算晶格着色器。',
      en: 'Preserved `/matrix/` verbatim as an opt-in archived interactive route while authoring a restrained, research-aligned GLSL computational lattice canvas for the new homepage.',
    },
    highlights: [
      {
        title: { zh: '多通道 GLSL 着色器归档', en: 'Multi-Pass GLSL Pipeline Preserved' },
        detail: {
          zh: '完整保留 rainPass、bloomPass、palettePass 与 SwiftShader 硬件加速检测提示。',
          en: 'Retains rainPass, bloomPass, palettePass shaders and software-rendering detection.',
        },
      },
    ],
    architectureStages: [
      { step: '01', label: { zh: '字符集纹理', en: 'MSDF Glyph Atlas' }, tech: 'matrixcode_msdf.png' },
      { step: '02', label: { zh: '雨滴状态通道', en: 'Rain Simulation Pass' }, tech: 'rainPass.frag.glsl' },
      { step: '03', label: { zh: '泛光后处理', en: 'Bloom Post-Process' }, tech: 'highPass · blur · combine' },
      { step: '04', label: { zh: '色板映射输出', en: 'Palette Output' }, tech: 'palettePass.frag.glsl' },
    ],
  },
];

export const FEATURED_PROJECTS = PROJECTS.filter((p) => p.tier === 'featured');
export const OTHER_PROJECTS = PROJECTS.filter((p) => p.tier === 'other');
export const ARCHIVE_PROJECTS = PROJECTS.filter((p) => p.tier === 'archive');
export const HOME_PROJECTS = PROJECTS.filter((p) => p.featuredOnHome);
