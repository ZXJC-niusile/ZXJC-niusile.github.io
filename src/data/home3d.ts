import type { BilingualText } from './profile';

export interface Home3DChapter {
  id: 'hero' | 'experience' | 'research' | 'projects' | 'life';
  index: string;
  organTag: BilingualText;
  anatomicalCode: string;
  title: BilingualText;
  subtitle: BilingualText;
  summary: BilingualText;
  bullets: Array<{
    label: BilingualText;
    value: BilingualText;
    href?: string;
    external?: boolean;
  }>;
  cta?: {
    label: BilingualText;
    href: string;
  };
  /**
   * Default anatomical camera orbit target (in normalized bust coordinates where y=0 is center of bust,
   * height ≈ 2.0, facing +Z). Automatically overridden if `me.glb` contains baked CameraAction / focus-* nodes.
   */
  camera: {
    pos: [number, number, number];
    lookAt: [number, number, number];
    fov: number;
  };
  /** 3D reticle anchor point in normalized bust coordinates */
  reticleAnchor: [number, number, number];
  accent: string;
}

export const HOME_3D_CHAPTERS: Home3DChapter[] = [
  {
    id: 'hero',
    index: '00',
    organTag: { zh: '全景 · 身份坐标', en: 'FULL BUST · IDENTITY' },
    anatomicalCode: 'PORTRAIT // #10',
    title: { zh: '松鹤猫院', en: '松鹤猫院' },
    subtitle: {
      zh: 'ZXJC · 计算机本科生 / 科研探索 / 开源与工程造物 / 足球与骑行',
      en: 'ZXJC · CS Undergraduate / ML Research / Open-Source Systems / Football & Cycling',
    },
    summary: {
      zh: '你好，这里是松鹤猫院（ZXJC）。向下滚动，镜头将沿着耳朵、左脑、右脑与眼睛四个视角，带你依次拆解我的经历、科研、开源项目与屏幕之外的生活。',
      en: 'Welcome to 松鹤猫院 (ZXJC). Scroll down as the camera orbits across four anatomical lenses—Ear, Left Cortex, Right Cortex, and Eyes—to unpack my background, research, open-source engineering, and life off-screen.',
    },
    bullets: [],
    camera: { pos: [0, 0.14, 3.05], lookAt: [0, 0.08, 0], fov: 35 },
    reticleAnchor: [0, 0.18, 0.45],
    accent: '#C84B31',
  },
  {
    id: 'experience',
    index: '01',
    organTag: { zh: '耳朵 · 经历与共鸣', en: 'EAR · EXPERIENCE' },
    anatomicalCode: 'FOCUS 01 // AUDITORY · TIMELINE',
    title: { zh: '经历与成长路径', en: 'Experience & Journey' },
    subtitle: {
      zh: '听见社区、实验室与真实工程问题的声音',
      en: 'Listening to research labs, open-source communities, and real systems',
    },
    summary: {
      zh: '坐标北京，北京信息科技大学（BISTU）计算机学士在读。在开源社区 Datawhale 担任多模态大模型项目 Start-MLLM 负责人，并向多个高校与工业界上游开源项目贡献代码。',
      en: 'Computer Science undergraduate at Beijing Information Science & Technology University (BISTU), Beijing. Lead of Datawhale’s Start-MLLM open-source curriculum and active contributor to academic & industry repositories.',
    },
    bullets: [
      {
        label: { zh: '学术坐标', en: 'Education' },
        value: { zh: '北京信息科技大学 (BISTU) · 计算机专业本科在读', en: 'Beijing Information Science & Technology University · CS Undergraduate' },
      },
      {
        label: { zh: '开源社区', en: 'Community' },
        value: { zh: 'Datawhale 核心贡献者 · Start-MLLM 项目负责人', en: 'Datawhale Core Contributor · Start-MLLM Project Lead' },
        href: 'https://github.com/datawhalechina/start-mllm',
        external: true,
      },
      {
        label: { zh: '个人信条', en: 'Motto' },
        value: { zh: "བཀྲ་ཤིས་བདེ་ལེགས · I've got a long way to go", en: "བཀྲ་ཤིས་བདེ་ལེགས · I've got a long way to go" },
      },
    ],
    cta: {
      label: { zh: '查看正式学术简历 (CV) →', en: 'Open Academic CV →' },
      href: '/cv/',
    },
    camera: { pos: [-1.42, 0.34, 0.92], lookAt: [-0.28, 0.28, -0.02], fov: 30 },
    reticleAnchor: [-0.36, 0.28, 0.0],
    accent: '#D97706',
  },
  {
    id: 'research',
    index: '02',
    organTag: { zh: '左脑 · 科研与理性推演', en: 'LEFT CORTEX · RESEARCH' },
    anatomicalCode: 'FOCUS 02 // LEFT HEMISPHERE · THEORY',
    title: { zh: '科研与正式发表', en: 'Research & Publications' },
    subtitle: {
      zh: '多模态表示对齐、离散图流匹配与奖励驱动仿真优化',
      en: 'Multimodal alignment, discrete graph flow matching & reward-driven simulation',
    },
    summary: {
      zh: '聚焦多模态大语言模型（MLLM）、图神经网络与离散流匹配生成（DeFoG），以及强化学习 / 奖励驱动决策优化方法。坚持公开展示经独立核验的正式发表成果。',
      en: 'Exploring Multimodal LLMs, Graph Neural Networks & Discrete Flow Matching (DeFoG), and reward-driven decision optimization. Strictly publishing verified archival research.',
    },
    bullets: [
      {
        label: { zh: '正式发表', en: 'Published' },
        value: {
          zh: 'Springer CCIS Vol. 3155 (CSC 2026) · 第三作者 · 生物仿真奖励驱动决策优化',
          en: 'Springer CCIS Vol. 3155 (CSC 2026) · 3rd Author · Reward-Driven Biological Simulation',
        },
        href: 'https://doi.org/10.1007/978-981-92-5712-6_28',
        external: true,
      },
      {
        label: { zh: '图生成复现', en: 'Graph Flow' },
        value: {
          zh: 'BUPT-GAMMA/GammaGL #257 已合并：DeFoG (ICML 2025) 官方复现',
          en: 'BUPT-GAMMA/GammaGL #257 Merged: Official DeFoG (ICML 2025) reproduction',
        },
        href: 'https://github.com/BUPT-GAMMA/GammaGL/pull/257',
        external: true,
      },
    ],
    cta: {
      label: { zh: '进入科研与论文页 →', en: 'Explore Research →' },
      href: '/research/',
    },
    camera: { pos: [-1.08, 0.72, 1.32], lookAt: [-0.2, 0.48, 0.14], fov: 28 },
    reticleAnchor: [-0.26, 0.56, 0.18],
    accent: '#1D4ED8',
  },
  {
    id: 'projects',
    index: '03',
    organTag: { zh: '右脑 · 项目与开源创造', en: 'RIGHT CORTEX · PROJECTS & OSS' },
    anatomicalCode: 'FOCUS 03 // RIGHT HEMISPHERE · SYSTEMS',
    title: { zh: '工程作品与开源贡献', en: 'Projects & Open Source' },
    subtitle: {
      zh: '全部项目开源共建 · 100 个上游已合并 PR 的真实工程证据',
      en: 'Built in the open · 100 verified merged upstream PRs across 9 repositories',
    },
    summary: {
      zh: '从多模态开源教程 Start-MLLM（257 ★）、本地确定性简历引擎 OfferGet、桌面配音工作站 DobStudio，到 11 技能科研插件 start-accept-skills；并向上游 Step-Code、MARTI、TensorLayerX、GammaGL 持续提交合并修复。',
      en: 'Creator & maintainer of OfferGet, DobStudio, start-accept-skills, SoccerStack, and Lead of Start-MLLM (257★)—alongside verified merged upstream PRs to GammaGL, Step-Code (Co-author), MARTI, and TensorLayerX.',
    },
    bullets: [
      {
        label: { zh: '精选开源', en: 'Flagship' },
        value: {
          zh: 'Start-MLLM · OfferGet · DobStudio · start-accept-skills',
          en: 'Start-MLLM · OfferGet · DobStudio · start-accept-skills',
        },
        href: '/projects/',
      },
      {
        label: { zh: '上游实证', en: 'Upstream' },
        value: {
          zh: '100 上游合并 PR · 9 个仓库 · 5 个组织（含 Step-Code #243 共同作者）',
          en: '100 Merged Upstream PRs · 9 Repos · 5 Orgs (incl. Step-Code #243 Co-author)',
        },
        href: '/open-source/',
      },
    ],
    cta: {
      label: { zh: '进入作品集与开源观测站 →', en: 'Explore Projects & OSS →' },
      href: '/projects/',
    },
    camera: { pos: [1.08, 0.72, 1.32], lookAt: [0.2, 0.48, 0.14], fov: 28 },
    reticleAnchor: [0.26, 0.56, 0.18],
    accent: '#0F766E',
  },
  {
    id: 'life',
    index: '04',
    organTag: { zh: '眼睛 · 生活与所见', en: 'EYES · LIFE & VISION' },
    anatomicalCode: 'FOCUS 04 // OPTIC · FIELD NOTES',
    title: { zh: '足球、骑行与真实节奏', en: 'Football, Cycling & Life' },
    subtitle: {
      zh: '身披蓝白 10 号球衣，在绿茵场与骑行路线上观察世界',
      en: 'Sky-blue & white #10 on the pitch, cycling routes, and candid field notes',
    },
    summary: {
      zh: '代码与论文之外，把注意力交回真实世界：热爱足球（阿根廷 10 号梅西球迷，也把足球做进了开源视觉项目 SoccerStack）、城市与郊外骑行，以及克制记录的 Now 近况。',
      en: 'Away from the terminal: passionate about football (Argentina #10 Messi fan—even turned football into the SoccerStack CV pipeline), cycling, and honest Now field notes.',
    },
    bullets: [
      {
        label: { zh: '足球热爱', en: 'Football' },
        value: {
          zh: '阿根廷 10 号蓝白间条 · 足球视觉分析开源项目 SoccerStack',
          en: 'Argentina #10 · Built SoccerStack football CV pipeline',
        },
        href: '/projects/soccerstack/',
      },
      {
        label: { zh: '田野笔记', en: 'Journal' },
        value: {
          zh: '骑行路线 / 观赛随笔 / Now 近况（坚持零虚构真实记录）',
          en: 'Cycling routes / Match notes / Now status (zero fabricated logs)',
        },
        href: '/life/',
      },
    ],
    cta: {
      label: { zh: '打开生活与近况 →', en: 'Open Life Journal →' },
      href: '/life/',
    },
    camera: { pos: [0.06, 0.36, 1.36], lookAt: [0, 0.34, 0.28], fov: 26 },
    reticleAnchor: [0, 0.35, 0.34],
    accent: '#2D6A4F',
  },
];
