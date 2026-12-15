import type { BilingualText } from './profile';

export interface InlineSegment {
  text: BilingualText;
  url?: string;
}

export interface ExperienceItem {
  id: string;
  /** Primary institution / company name */
  institution: BilingualText;
  /** Secondary lab, center, or department name */
  unit?: BilingualText;
  orgUrl?: string;
  logo?: string;
  role: BilingualText;
  period: string;
  location?: BilingualText;
  advisor?: BilingualText;
  /** Concise single-sentence academic CV summary */
  summary?: InlineSegment[];
  summaryLinks?: Array<{ label: BilingualText; url: string }>;
  bullets?: Array<{
    lead: BilingualText;
    detail: BilingualText;
    links?: Array<{ label: BilingualText; url: string }>;
  }>;
}

export interface EditorialActivityItem {
  id: string;
  organization: BilingualText;
  role: BilingualText;
  period: string;
  detail: BilingualText;
  url?: string;
}

export interface HonorItem {
  year: string;
  level: 'national' | 'regional';
  event: BilingualText;
  award: BilingualText;
}

export const RESEARCH_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'bupt-gamma',
    institution: {
      zh: '北京邮电大学',
      en: 'Beijing University of Posts and Telecommunications (BUPT)',
    },
    unit: {
      zh: 'GAMMA Lab · 图数据挖掘与机器学习实验室',
      en: 'GAMMA Lab · Graph Data Mining & Machine Learning Lab',
    },
    orgUrl: 'http://shichuan.org/',
    logo: '/images/orgs/BUPT-GAMMA.png',
    role: {
      zh: '图学习算法实习生',
      en: 'Graph Learning Algorithm Intern',
    },
    period: '2026.01 — 2026.08',
    location: { zh: '北京', en: 'Beijing' },
    summary: [
      { text: { zh: '与 ', en: 'Co-released GammaGL v0.6.0 with ' } },
      { text: { zh: '崔善元', en: 'Shanyuan Cui' }, url: 'https://github.com/CSYYYYXX' },
      {
        text: {
          zh: ' 共同发布 GammaGL v0.6.0，负责其中离散流匹配图生成模型 DeFoG 的集成。',
          en: ', responsible for integrating the discrete flow-matching graph generator DeFoG.',
        },
      },
    ],
    summaryLinks: [
      { label: { zh: 'PR #257', en: 'PR #257' }, url: 'https://github.com/BUPT-GAMMA/GammaGL/pull/257' },
      { label: { zh: 'v0.6.0', en: 'v0.6.0' }, url: 'https://github.com/BUPT-GAMMA/GammaGL/releases/tag/v0.6.0' },
    ],
  },
  {
    id: 'buaa-vrlab',
    institution: {
      zh: '北京航空航天大学',
      en: 'Beihang University',
    },
    unit: {
      zh: '虚拟现实技术与系统全国重点实验室',
      en: 'State Key Laboratory of Virtual Reality Technology and Systems',
    },
    orgUrl: 'https://vrlab.buaa.edu.cn/',
    logo: '/images/orgs/buaa-logo.svg',
    role: {
      zh: '科研实习生',
      en: 'Research Intern',
    },
    period: '2025.11 — 至今',
    location: { zh: '北京', en: 'Beijing' },
    advisor: { zh: '指导教师：李帅', en: 'Advisor: Prof. Shuai Li' },
    summary: [
      {
        text: {
          zh: '由李帅教授指导，与王晨光合作开展生物模拟多智能体决策优化研究。',
          en: 'Advised by Prof. Shuai Li, collaborating with Chenguang Wang on multi-agent decision optimization for biological simulation.',
        },
      },
    ],
  },
  {
    id: 'zju-ifrc',
    institution: {
      zh: '浙江大学滨江研究院',
      en: 'ZJU Binjiang Institute',
    },
    unit: {
      zh: '数智融合研究中心（IFRC）',
      en: 'Data-Intelligence Integration Research Center (IFRC)',
    },
    orgUrl: 'https://ifrc-zju.github.io/',
    logo: '/images/orgs/zju-logo.svg',
    role: {
      zh: '远程研究合作',
      en: 'Remote Research Collaborator',
    },
    period: '2026.01 — 至今',
    advisor: { zh: '指导教师：韩蒙', en: 'Advisor: Prof. Meng Han' },
    summary: [
      {
        text: {
          zh: '由韩蒙研究员指导，与李昱峰合作开展多模态长期记忆修正基准 AMMR-Bench 研究。',
          en: 'Advised by Prof. Meng Han, collaborating with Yufeng Li on AMMR-Bench for multimodal long-term memory revision.',
        },
      },
    ],
    summaryLinks: [
      {
        label: { zh: 'OpenReview', en: 'OpenReview' },
        url: 'https://openreview.net/forum?id=rEcjpz94qa',
      },
    ],
  },
];

export const INTERNSHIP_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'knq-tech',
    institution: {
      zh: '北京麒纪科技有限公司',
      en: 'KNQ Technology',
    },
    unit: {
      zh: 'KNQ Technology · 视觉与多模态算法',
      en: 'Computer Vision & Multimodal Algorithms',
    },
    orgUrl: 'https://www.knqtech.com.cn/',
    logo: '/images/orgs/knq-logo.png',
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

export const OPEN_SOURCE_ROLES: EditorialActivityItem[] = [
  {
    id: 'start-mllm-lead',
    organization: {
      zh: 'Datawhale · start-mllm 多模态大模型中文教程',
      en: 'Datawhale · start-mllm Multimodal LLM Curriculum',
    },
    role: { zh: '项目经理', en: 'Project Manager' },
    period: '2026.04 — 至今',
    detail: {
      zh: '主导多模态教程与 PyTorch 从零实现（MiniViT / MiniCLIP / MiniLLaVA），官方上游累计合并 85 个 PR。',
      en: 'Leading the Chinese MLLM tutorial & from-scratch PyTorch implementations (MiniViT / MiniCLIP / MiniLLaVA); 85 merged upstream PRs.',
    },
    url: 'https://github.com/datawhalechina/start-mllm',
  },
];

export const CAMPUS_EXPERIENCES: EditorialActivityItem[] = [
  {
    id: 'oss-ta',
    organization: {
      zh: '《开源软件开发》课程',
      en: 'Open-Source Software Development Course',
    },
    role: { zh: '教学助理', en: 'Teaching Assistant' },
    period: '2025、2026',
    detail: {
      zh: '2025 年负责课程三项实践教学（Hexo 博客部署讲授答疑、开源项目分析报告评审及 Bistu-OSSDT-2025 组织管理与小组指导）；2026 年继续协助开源项目建设实践。',
      en: '2025: led all three course labs (Hexo blog deployment, open-source project report review, and Bistu-OSSDT-2025 org management & team mentoring); 2026: assisted with the open-source project building lab.',
    },
    url: 'https://github.com/Bistu-OSSDT-2025',
  },
  {
    id: 'iflab',
    organization: {
      zh: 'ifLab 网络创新实践联盟',
      en: 'ifLab Network Innovation Alliance',
    },
    role: { zh: '联合主席', en: 'Co-Chair' },
    period: '2025 学年',
    detail: {
      zh: '负责技术交流组织、新人培养与学生创新项目及学科竞赛技术支持。',
      en: 'Organized technical workshops, newcomer mentorship, and student competition incubation.',
    },
    url: 'https://www.iflab.org/',
  },
  {
    id: 'football-captain',
    organization: {
      zh: '计算机学院足球队',
      en: 'School of Computer Science Football Team',
    },
    role: { zh: '队长', en: 'Captain' },
    period: '2025 学年 — 至今',
    detail: {
      zh: '带队参加校内三球联赛获足球项目亚军。',
      en: 'Led the CS football team to Runner-Up in the university league.',
    },
  },
];

export const HONORS_LIST: HonorItem[] = [
  {
    year: '2026',
    level: 'national',
    event: {
      zh: '“挑战杯”全国大学生课外学术科技作品竞赛主体赛',
      en: 'Challenge Cup National College Academic Science & Tech Contest',
    },
    award: { zh: '全国二等奖', en: 'National 2nd Prize' },
  },
  {
    year: '2026',
    level: 'regional',
    event: {
      zh: '“青创北京”首都大学生创业计划竞赛',
      en: '“Qingchuang Beijing” Capital College Entrepreneurship Competition',
    },
    award: { zh: '特等奖', en: 'Grand Prize' },
  },
  {
    year: '2026',
    level: 'regional',
    event: {
      zh: '中国高校计算机大赛·网络技术挑战赛',
      en: 'CCCC Network Technology Challenge',
    },
    award: { zh: '华北赛区二等奖', en: 'North China Regional 2nd Prize' },
  },
  {
    year: '2026',
    level: 'regional',
    event: {
      zh: '中国大学生计算机设计大赛',
      en: 'Chinese Collegiate Computing Competition',
    },
    award: { zh: '北京市级赛三等奖', en: 'Beijing 3rd Prize' },
  },
  {
    year: '2025',
    level: 'national',
    event: {
      zh: '中国国际大学生创新大赛',
      en: 'China International College Students’ Innovation Competition',
    },
    award: { zh: '国家级铜奖', en: 'National Bronze Award' },
  },
  {
    year: '2025',
    level: 'national',
    event: {
      zh: 'CAAI 全国人工智能应用场景创新挑战赛',
      en: 'CAAI National AI Application Scenario Innovation Challenge',
    },
    award: { zh: '全国二等奖', en: 'National 2nd Prize' },
  },
];
