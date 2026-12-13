import type { BilingualText } from './profile';

export interface ExperienceItem {
  id: string;
  org: BilingualText;
  orgUrl?: string;
  role: BilingualText;
  period: string;
  location?: BilingualText;
  advisor?: BilingualText;
  bullets: Array<{
    lead: BilingualText;
    detail: BilingualText;
    links?: Array<{ label: BilingualText; url: string }>;
  }>;
}

export interface CampusActivityItem {
  id: string;
  title: BilingualText;
  role: BilingualText;
  period: string;
  detail: BilingualText;
  url?: string;
}

export interface HonorItem {
  year: string;
  level: 'national' | 'regional';
  title: BilingualText;
}

export const RESEARCH_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'bupt-gamma',
    org: { zh: '北京邮电大学 · GAMMA Lab', en: 'BUPT · GAMMA Lab' },
    orgUrl: 'https://github.com/BUPT-GAMMA',
    role: {
      zh: '图学习算法实习生｜图数据挖掘与机器学习实验室',
      en: 'Graph Learning Algorithm Intern · Graph Data Mining & ML Lab',
    },
    period: '2026.01 — 2026.08',
    location: { zh: '北京', en: 'Beijing' },
    advisor: { zh: '指导教师：石川', en: 'Advisor: Prof. Chuan Shi' },
    bullets: [
      {
        lead: { zh: 'DeFoG 模型实现与框架集成：', en: 'DeFoG Implementation & Integration: ' },
        detail: {
          zh: '主导 ICML 2025 离散流匹配图生成模型 DeFoG 在 GammaGL 中的完整移植，PR #257 随 GammaGL v0.6.0 正式发布（官方合入 13 提交、30 文件；开发累计 55 次提交、2.18 万行 Python 代码）。',
          en: 'Led the full migration of ICML 2025 discrete flow-matching graph generator DeFoG into GammaGL (PR #257 released in v0.6.0; 55 dev commits, 21.8k LOC Python).',
        },
        links: [
          { label: { zh: 'PR #257', en: 'PR #257' }, url: 'https://github.com/BUPT-GAMMA/GammaGL/pull/257' },
          { label: { zh: 'v0.6.0', en: 'v0.6.0' }, url: 'https://github.com/BUPT-GAMMA/GammaGL/releases/tag/v0.6.0' },
        ],
      },
      {
        lead: { zh: '多数据集基准复现与性能优化：', en: 'Benchmark Reproduction & Optimization: ' },
        detail: {
          zh: '构建覆盖 8 个数据集的统一训练评测流水线，Planar / Tree / QM9 三随机种子 Valid 分别达到 98.7±0.8%、98.3±2.4%、98.20±1.41%（QM9 FCD 0.2672，最优 0.1033）；抽离 FCD 为独立 CPU 子进程，消除 3 处 GPU→CPU 同步。',
          en: 'Built an 8-dataset benchmark pipeline achieving 98.7% / 98.3% / 98.2% validity on Planar / Tree / QM9 (FCD 0.2672, best 0.1033); isolated FCD to CPU subprocesses and eliminated 3 GPU→CPU sync bottlenecks.',
        },
      },
      {
        lead: { zh: 'TensorLayerX 上游贡献：', en: 'TensorLayerX Upstream Patch: ' },
        detail: {
          zh: '修复 PyTorch 2.6/2.7 中 Module._named_members 参数兼容性问题，补丁已合入官方主干。',
          en: 'Fixed PyTorch 2.6/2.7 Module._named_members compatibility upstream in TensorLayerX.',
        },
        links: [
          {
            label: { zh: '上游提交', en: 'Commit' },
            url: 'https://github.com/tensorlayer/TensorLayerX/commit/e0bcfee556ed6e430011f0b8f8dd1e8f455c5532',
          },
        ],
      },
    ],
  },
  {
    id: 'buaa-vrlab',
    org: {
      zh: '北京航空航天大学 · 虚拟现实技术与系统全国重点实验室',
      en: 'Beihang University · State Key Lab of VR Technology & Systems',
    },
    orgUrl: 'https://vrlab.buaa.edu.cn/',
    role: {
      zh: '科研实习生｜生物模拟多智能体决策优化（CSC 2026 第三作者）',
      en: 'Research Intern · Multi-Agent Decision Optimization for Biological Simulation',
    },
    period: '2025.11 — 至今',
    location: { zh: '北京', en: 'Beijing' },
    advisor: { zh: '指导教师：李帅', en: 'Advisor: Prof. Shuai Li' },
    bullets: [
      {
        lead: { zh: '任务迁移与离线 MAD+DPO 架构：', en: 'Task Migration & Offline MAD+DPO: ' },
        detail: {
          zh: '将 MARTI 框架迁移至单细胞 RNA 测序细胞类型注释（Qwen3-1.7B，15 类），设计四级生物学层级奖励函数与双智能体三轮辩论机制，基于 DeepSpeed ZeRO-2 重构离线 MAD+DPO 训练评估架构。',
          en: 'Migrated MARTI to single-cell RNA-seq annotation (Qwen3-1.7B, 15 cell types), designing a 4-level biological reward and 3-round dual-agent debate with offline DeepSpeed ZeRO-2 MAD+DPO.',
        },
      },
      {
        lead: { zh: '五折对照验证与上游补丁：', en: '5-Fold Validation & Upstream Fix: ' },
        detail: {
          zh: '完成 SFT / Single-DPO / MAD+DPO 共 15 组对照实验，Macro F1 从 61.53% 提升至 63.53%（Accuracy 60.58% → 62.06%）；修复清华 C3I MARTI 框架过期包导入缺陷并合入主干。',
          en: 'Ran 15 controlled runs across 5 folds, boosting Macro F1 from 61.53% to 63.53%; merged upstream import fix into TsinghuaC3I/MARTI.',
        },
        links: [
          {
            label: { zh: 'MARTI 上游合并', en: 'MARTI Commit' },
            url: 'https://github.com/TsinghuaC3I/MARTI/commit/a2fe2c7b9ec46cf24769c90575c51d847f41d04e',
          },
        ],
      },
    ],
  },
  {
    id: 'zju-ifrc',
    org: {
      zh: '浙江大学滨江研究院 · 数智融合研究中心（IFRC）',
      en: 'ZJU Binjiang Institute · IFRC',
    },
    orgUrl: 'https://ifrc-zju.github.io/',
    role: {
      zh: '远程研究合作｜多模态长期记忆修正基准 AMMR-Bench（共同第一作者）',
      en: 'Remote Research Collaborator · AMMR-Bench (Co-First Author)',
    },
    period: '2026.01 — 至今',
    bullets: [
      {
        lead: { zh: '记忆协议与基准评测系统：', en: 'Memory Protocol & Evaluation Harness: ' },
        detail: {
          zh: '将多模态长期记忆形式化为证据账本与生效断言分离的 M=(E, C)，定义四类授权事务并主导 788 个核心用例的统一评测系统研发。',
          en: 'Formalized multimodal memory as M=(E, C) separating evidence ledger from active claims, and built the unified evaluation harness for 788 core cases.',
        },
      },
      {
        lead: { zh: '跨框架大规模评测与诊断：', en: 'Cross-Framework Evaluation & Diagnosis: ' },
        detail: {
          zh: '接入 Mem0、A-MEM、M3-Agent、WorldMM 四框架，在 Kimi K2.6 与 Qwen3.8-27B 上完成 6,280 个有效评测单元，揭示多模态记忆撤回成功率仅 4.91% 的核心鲁棒性瓶颈。',
          en: 'Evaluated Mem0, A-MEM, M3-Agent, and WorldMM across 6,280 evaluation units on Kimi K2.6 & Qwen3.8-27B, uncovering a 4.91% retraction accuracy bottleneck.',
        },
        links: [
          {
            label: { zh: 'OpenReview', en: 'OpenReview' },
            url: 'https://openreview.net/forum?id=rEcjpz94qa',
          },
        ],
      },
    ],
  },
];

export const INTERNSHIP_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'knq-tech',
    org: { zh: '北京麒纪科技有限公司（KNQ Technology）', en: 'KNQ Technology (Beijing)' },
    orgUrl: 'https://www.knqtech.com.cn/',
    role: {
      zh: '视觉体育算法实习生｜多模态自动配音与青训比赛视觉分析',
      en: 'Computer Vision & Sports Algorithm Intern',
    },
    period: '2026.01 — 2026.04',
    location: { zh: '北京', en: 'Beijing' },
    bullets: [
      {
        lead: { zh: '多模态自动配音系统（OmniDub → DobStudio）：', en: 'Multimodal Auto-Dubbing (OmniDub → DobStudio): ' },
        detail: {
          zh: '独立交付 OmniDub 七阶段多 GPU 自动配音管线（多语种转译、说话人分离、零样本声音克隆与音视频合成），服务蒲公英 FC 青训基地及乒乓球、篮球、赛马解说；实习后以开源项目 DobStudio 延续为 Windows 桌面工作站（v2.0.0-beta）。',
          en: 'Delivered the 7-stage multi-GPU OmniDub pipeline serving Dandelion FC youth training and multi-sport commentary; evolved post-internship into open-source desktop studio DobStudio v2.0.0-beta.',
        },
        links: [
          { label: { zh: 'DobStudio', en: 'DobStudio' }, url: 'https://github.com/ZXJC-niusile/DobStudio' },
        ],
      },
      {
        lead: { zh: '多 GPU 调度与 DAG 增量容灾：', en: 'Multi-GPU Scheduling & Incremental DAG: ' },
        detail: {
          zh: '设计显存感知动态调度（1–8 Workers）与基于步骤指纹的 DAG 增量重算体系，结合 TTS 时序漂移恢复与多级降级机制保障长视频批处理稳定性。',
          en: 'Designed VRAM-aware dynamic scheduling (1–8 workers), step-fingerprint DAG incremental recomputation, and multi-tier fallback for long-form batch video processing.',
        },
      },
      {
        lead: { zh: 'SoccerStack · 37 路青训赛场视觉感知：', en: 'SoccerStack · 37-Camera Pitch Vision: ' },
        detail: {
          zh: '独立构建 Co-DETR (Swin-L) + ByteTrack + PARSeq 协同感知管线，设计 HSV 两遍自适应队色聚类与多专家轨迹级球衣号码仲裁算法，为球员追踪与战术分析提供结构化数据。',
          en: 'Built a Co-DETR (Swin-L) + ByteTrack + PARSeq perception pipeline with adaptive two-pass HSV team-color clustering and track-level jersey number arbitration across 37 cameras.',
        },
        links: [
          { label: { zh: 'SoccerStack', en: 'SoccerStack' }, url: 'https://github.com/ZXJC-niusile/SoccerStack' },
        ],
      },
    ],
  },
];

export const CAMPUS_ACTIVITIES: CampusActivityItem[] = [
  {
    id: 'start-mllm-lead',
    title: { zh: 'Datawhale · start-mllm 多模态大模型中文教程', en: 'Datawhale · start-mllm Curriculum' },
    role: { zh: '项目经理', en: 'Project Manager' },
    period: '2026.04 — 至今',
    detail: {
      zh: '主导多模态教程与 PyTorch 从零实现（MiniViT / MiniCLIP / MiniLLaVA），官方上游累计合并 85 个 PR。',
      en: 'Leading the Chinese MLLM tutorial & from-scratch PyTorch implementations (MiniViT / MiniCLIP / MiniLLaVA); 85 merged upstream PRs.',
    },
    url: 'https://github.com/datawhalechina/start-mllm',
  },
  {
    id: 'judopro',
    title: { zh: 'JudoPro · 柔道运动员多模态检索与技战术分析系统', en: 'JudoPro · Multimodal Judo Analytics' },
    role: { zh: '大创项目负责人', en: 'Project Lead' },
    period: '2025.03 — 2025.12',
    detail: {
      zh: '基于 Spring Boot + Lucene + HanLP 与 YOLO11-pose（1,725 张关键点标注），已在成都市柔道协会完成测试应用。',
      en: 'Spring Boot + Lucene + HanLP backend with YOLO11-pose (1,725 labeled frames), pilot-tested with Chengdu Judo Association.',
    },
    url: 'https://github.com/ZXJC-niusile/JudoPro-Backend',
  },
  {
    id: 'oss-ta',
    title: { zh: '《开源软件开发》课程', en: 'Open-Source Software Development Course' },
    role: { zh: '教学助理', en: 'Teaching Assistant' },
    period: '2025 — 2026',
    detail: {
      zh: '连续两年担任助教，负责课程实践讲授、Bistu-OSSDT-2025 组织仓库管理、作业评审及学生开源项目指导。',
      en: 'Two-year TA leading hands-on labs, Bistu-OSSDT-2025 organization management, grading, and student open-source mentorship.',
    },
    url: 'https://github.com/Bistu-OSSDT-2025',
  },
  {
    id: 'iflab-makerspace',
    title: { zh: 'ifLab 网络创新实践联盟 & 北信科创客空间', en: 'ifLab Alliance & BISTU Makerspace' },
    role: { zh: '联合主席 / 联合负责人', en: 'Co-Chair / Co-Lead' },
    period: '2025 学年',
    detail: {
      zh: '负责技术交流组织、新人培养、创客设备维护与学生创新项目及学科竞赛技术支持。',
      en: 'Organized technical workshops, newcomer mentorship, makerspace operations, and student competition incubation.',
    },
    url: 'https://www.iflab.org/',
  },
  {
    id: 'football-captain',
    title: { zh: '计算机学院足球队 · VibeFriends 999Club', en: 'CS Football Team · VibeFriends 999Club' },
    role: { zh: '队长 / 社区成员', en: 'Captain / Member' },
    period: '2025 学年 — 至今',
    detail: {
      zh: '带队参加校内三球联赛获足球项目亚军；同时为 VibeFriends · 999Club 社区成员。',
      en: 'Led the CS football team to Runner-Up in the university league; member of VibeFriends · 999Club.',
    },
    url: 'https://vibefriends.com/999',
  },
];

export const HONORS_LIST: HonorItem[] = [
  {
    year: '2026',
    level: 'national',
    title: {
      zh: '“挑战杯”全国大学生课外学术科技作品竞赛主体赛 · 全国二等奖',
      en: 'Challenge Cup National College Academic Science & Tech Contest · National 2nd Prize',
    },
  },
  {
    year: '2025',
    level: 'national',
    title: {
      zh: '中国国际大学生创新大赛 · 国家级铜奖',
      en: 'China International College Students’ Innovation Competition · National Bronze Award',
    },
  },
  {
    year: '2025',
    level: 'national',
    title: {
      zh: 'CAAI 全国人工智能应用场景创新挑战赛 · 全国二等奖',
      en: 'CAAI National AI Application Scenario Innovation Challenge · National 2nd Prize',
    },
  },
  {
    year: '2026',
    level: 'regional',
    title: {
      zh: '中国高校计算机大赛·网络技术挑战赛 · 华北赛区二等奖',
      en: 'CCCC Network Technology Challenge · North China Regional 2nd Prize',
    },
  },
  {
    year: '2026',
    level: 'regional',
    title: {
      zh: '“青创北京”首都大学生创业计划竞赛 · 特等奖',
      en: '“Qingchuang Beijing” Capital College Entrepreneurship Competition · Grand Prize',
    },
  },
  {
    year: '2026',
    level: 'regional',
    title: {
      zh: '中国大学生计算机设计大赛 · 北京市级赛三等奖（另获校级奖项 10 余项）',
      en: 'Chinese Collegiate Computing Competition · Beijing 3rd Prize (+10 university awards)',
    },
  },
];
