import type { BilingualText } from './profile';

export interface InlineSegment {
  text: BilingualText;
  url?: string;
}

export interface ExperienceProjectItem {
  title: BilingualText;
  description: BilingualText;
  githubUrl?: string;
}

export interface ExperienceItem {
  id: string;
  /** Primary institution / company name */
  institution: BilingualText;
  /** Secondary lab, center, or department name */
  unit?: BilingualText;
  orgUrl?: string;
  logo?: string;
  /** Apply mix-blend-multiply for non-transparent white-background raster logos */
  logoBlend?: boolean;
  role: BilingualText;
  period: BilingualText;
  location?: BilingualText;
  advisor?: BilingualText;
  advisorUrl?: BilingualText;
  /** Concise single-sentence academic CV summary */
  summary?: InlineSegment[];
  summaryLinks?: Array<{ label: BilingualText; url: string }>;
  /** Optional clarifying note before sub-projects (e.g. open-source reimplementation boundary) */
  note?: BilingualText;
  /** Structured sub-projects under an internship or experience */
  projects?: ExperienceProjectItem[];
}

export interface EditorialActivityItem {
  id: string;
  organization: BilingualText;
  role: BilingualText;
  period: BilingualText;
  detail: BilingualText;
  url?: string;
  /** Optional GitHub repo fullName for dynamic personal merged PR count lookup */
  githubRepo?: string;
  fallbackMergedPrs?: number;
}

export interface HonorItem {
  year: string;
  level: 'national' | 'regional';
  event: BilingualText;
  award: BilingualText;
}

/**
 * Research Experiences — Strictly sorted by:
 * 1. Ongoing experiences first, ordered by start date descending
 * 2. Completed experiences after ongoing ones, ordered by start date descending
 */
export const RESEARCH_EXPERIENCES: ExperienceItem[] = [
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
      en: 'Remote Research Collaboration',
    },
    period: { zh: '2026.01 — 至今', en: '2026.01 — Present' },
    advisor: { zh: '指导教师：韩蒙', en: 'Advisor: Meng Han' },
    advisorUrl: {
      zh: 'https://scholar.google.com/citations?user=TnCrl1cAAAAJ',
      en: 'https://scholar.google.com/citations?user=TnCrl1cAAAAJ',
    },
    summary: [
      {
        text: {
          zh: '与李昱峰合作开展多模态长期记忆修正基准 AMMR-Bench 研究。',
          en: 'Collaborating with Yufeng Li on AMMR-Bench, a benchmark for multimodal long-term memory revision.',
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
    period: { zh: '2025.11 — 至今', en: '2025.11 — Present' },
    location: { zh: '北京', en: 'Beijing' },
    advisor: { zh: '指导教师：李帅', en: 'Advisor: Prof. Shuai Li' },
    advisorUrl: {
      zh: 'https://shi.buaa.edu.cn/lishuai/zh_CN/index.htm',
      en: 'https://shi.buaa.edu.cn/lishuai/en/index.htm',
    },
    summary: [
      {
        text: {
          zh: '与王晨光合作开展生物模拟多智能体决策优化研究。',
          en: 'Collaborating with Chenguang Wang on multi-agent decision optimization for biological simulation.',
        },
      },
    ],
  },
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
    logo: '/images/orgs/bupt-logo.svg',
    role: {
      zh: '图学习算法实习生',
      en: 'Graph Learning Algorithm Intern',
    },
    period: { zh: '2026.01 — 2026.08', en: '2026.01 — 2026.08' },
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
];

export const INTERNSHIP_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'knq-tech',
    institution: {
      zh: '北京麒纪科技有限公司（KNQ Technology）',
      en: 'KNQ Technology',
    },
    orgUrl: 'https://www.knqtech.com.cn/',
    logo: '/images/orgs/knq-logo.png',
    role: {
      zh: '视觉体育算法实习生',
      en: 'Computer Vision & Sports Algorithm Intern',
    },
    period: { zh: '2026.01 — 2026.04', en: 'Jan 2026 – Apr 2026' },
    location: { zh: '北京', en: 'Beijing, China' },
    note: {
      zh: '以下开源项目基于实习期间的技术积累，在剔除企业内部代码、业务数据及专有资源后独立重构。',
      en: 'The following open-source projects were independently reimplemented based on technical experience gained during the internship, excluding proprietary code, internal business data, and confidential resources.',
    },
    projects: [
      {
        title: {
          zh: 'DobStudio · 多模态自动配音系统',
          en: 'OmniDub / DobStudio · Multimodal Automated Dubbing',
        },
        description: {
          zh: '独立开发并交付多 GPU 自动配音系统，实现多语种转译、零样本声音克隆及长视频音画同步。',
          en: 'Independently developed and delivered a multi-GPU dubbing system featuring multilingual translation, zero-shot voice cloning, and long-form audiovisual synchronization.',
        },
        githubUrl: 'https://github.com/ZXJC-niusile/DobStudio',
      },
      {
        title: {
          zh: 'SoccerStack · 足球视觉感知系统',
          en: 'SoccerStack · Football Video Perception',
        },
        description: {
          zh: '基于 Co-DETR、ByteTrack 与 PARSeq 构建球员检测与追踪管线，设计自适应队色聚类及轨迹级球衣号码识别算法，支持青训比赛数据分析。',
          en: 'Developed a player detection and tracking pipeline using Co-DETR, ByteTrack, and PARSeq, with adaptive team-color clustering and track-level jersey number recognition for youth football match analysis.',
        },
        githubUrl: 'https://github.com/ZXJC-niusile/SoccerStack',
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
    period: { zh: '2026.04 — 至今', en: '2026.04 — Present' },
    detail: {
      zh: '主导多模态教程与 PyTorch 从零实现（MiniViT / MiniCLIP / MiniLLaVA），官方上游累计合并 {PR_COUNT} 个 PR。',
      en: 'Leading the Chinese MLLM tutorial & from-scratch PyTorch implementations (MiniViT / MiniCLIP / MiniLLaVA); {PR_COUNT} merged upstream PRs.',
    },
    url: 'https://github.com/datawhalechina/start-mllm',
    githubRepo: 'datawhalechina/start-mllm',
    fallbackMergedPrs: 85,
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
    period: { zh: '2025、2026', en: '2025, 2026' },
    detail: {
      zh: '2025 年全面负责课程三个实践阶段的教学、评审与项目指导；2026 年仅为第三阶段的开源项目建设提供建议性指导。',
      en: 'Led all three practical stages of the course in 2025; provided advisory guidance only for the third stage of open-source project development in 2026.',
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
    period: { zh: '2025 学年', en: '2025' },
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
    period: { zh: '2025 学年 — 至今', en: '2025 — Present' },
    detail: {
      zh: '带队参加校内三球联赛获足球项目亚军。',
      en: 'Led the CS football team to Runner-Up in the university league.',
    },
  },
];

/**
 * Honors & Awards — Strictly sorted by:
 * 1. National-level awards first, ordered by year descending
 * 2. Regional & municipal awards next, ordered by year descending
 */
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
      zh: '中国高校计算机大赛 · 网络技术挑战赛',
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
];
