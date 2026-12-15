import type { BilingualText } from './profile';

export interface Home3DHotspot {
  id: 'experience' | 'research' | 'projects' | 'life';
  organLabel: BilingualText;
  pageLabel: BilingualText;
  href: string;
  anchor3D: [number, number, number];
  accent: string;
}

export interface SocialStickerAnchor {
  id: string;
  platform: string;
  label: BilingualText;
  href: string;
  anchor3D: [number, number, number];
}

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
  camera: {
    pos: [number, number, number];
    lookAt: [number, number, number];
    fov: number;
  };
  reticleAnchor: [number, number, number];
  accent: string;
}

/**
 * Clickable white pulsing hotspot circles directly anchored on the 3D bust organs.
 * Clicking any organ hotspot jumps directly to its corresponding full page.
 */
export const ORGAN_HOTSPOTS: Home3DHotspot[] = [
  {
    id: 'experience',
    organLabel: { zh: '耳朵 · 经历', en: 'Ear · Experience' },
    pageLabel: { zh: '直达学术简历 CV', en: 'Open Academic CV' },
    href: '/en/cv/',
    anchor3D: [-0.37, 0.31, 0.02],
    accent: '#D97706',
  },
  {
    id: 'research',
    organLabel: { zh: '左脑 · 科研', en: 'Left Brain · Research' },
    pageLabel: { zh: '直达科研与论文', en: 'Open Research' },
    href: '/research/',
    anchor3D: [-0.15, 0.56, 0.14],
    accent: '#2563EB',
  },
  {
    id: 'projects',
    organLabel: { zh: '右脑 · 项目与开源', en: 'Right Brain · Projects & OSS' },
    pageLabel: { zh: '直达项目作品集', en: 'Open Projects' },
    href: '/projects/',
    anchor3D: [0.15, 0.56, 0.14],
    accent: '#0F766E',
  },
  {
    id: 'life',
    organLabel: { zh: '眼睛 · 生活', en: 'Eyes · Life' },
    pageLabel: { zh: '直达生活与近况', en: 'Open Life Journal' },
    href: '/life/',
    anchor3D: [0.125, 0.37, 0.38],
    accent: '#2D6A4F',
  },
];

/**
 * Reserved decorative social sticker anchors (e.g. Douyin, Bilibili, YouTube).
 * Leave empty until accounts are launched; adding an entry automatically renders a clickable sticker hotspot.
 */
export const SOCIAL_STICKERS: SocialStickerAnchor[] = [];

export const HOME_3D_CHAPTERS: Home3DChapter[] = [
  {
    id: 'hero',
    index: '00',
    organTag: { zh: '全景 · 透明脑壳与 10 号球衣', en: 'FULL BUST · TRANSLUCENT CRANIUM' },
    anatomicalCode: 'PORTRAIT // #10 · CLICK WHITE DOTS',
    title: { zh: '松鹤猫院', en: '松鹤猫院' },
    subtitle: {
      zh: 'ZXJC · 点击模型上的白色小圆点直达各板块，或向下滚动沿轴体漫游',
      en: 'ZXJC · Click any white pulsing organ dot to jump directly, or scroll along the timeline',
    },
    summary: {
      zh: '透明颅顶内承载左右脑（左脑科研、右脑项目与开源），耳朵记录成长经历，眼睛收藏足球与骑行生活。',
      en: 'Inside the translucent cranium sit Left Brain (Research) and Right Brain (Projects & Open Source), paired with Ear (Experience) and Eyes (Football, Cycling & Life).',
    },
    bullets: [],
    camera: { pos: [0, 0.16, 3.05], lookAt: [0, 0.12, 0], fov: 35 },
    reticleAnchor: [0, 0.22, 0.42],
    accent: '#C84B31',
  },
  {
    id: 'experience',
    index: '01',
    organTag: { zh: '耳朵 · 经历与共鸣', en: 'EAR · EXPERIENCE' },
    anatomicalCode: 'AXIS 01 // EAR · TIMELINE',
    title: { zh: '经历与成长轨迹', en: 'Experience & Journey' },
    subtitle: {
      zh: '听见高校实验室、开源社区与真实工程现场的声音',
      en: 'Listening to research labs, open-source communities, and real systems',
    },
    summary: {
      zh: '坐标北京，北京信息科技大学（BISTU）计算机学士在读。在 Datawhale 开源社区担任多模态大模型教程 Start-MLLM 负责人，并向 BUPT-GAMMA、TsinghuaC3I、StepFun 与 TensorLayerX 等上游仓库提交合并代码。',
      en: 'Computer Science undergraduate at Beijing Information Science & Technology University (BISTU), Beijing. Lead of Datawhale’s Start-MLLM curriculum and contributor across BUPT-GAMMA, TsinghuaC3I, StepFun, and TensorLayerX.',
    },
    bullets: [
      {
        label: { zh: '学历背景', en: 'Education' },
        value: { zh: '北京信息科技大学 (BISTU) · 计算机专业本科在读', en: 'Beijing Information Science & Technology University · CS Undergraduate' },
      },
      {
        label: { zh: '社区角色', en: 'Community' },
        value: { zh: 'Datawhale Start-MLLM 项目负责人（85 上游合并 PR）', en: 'Datawhale Start-MLLM Project Lead (85 Merged Upstream PRs)' },
        href: 'https://github.com/datawhalechina/start-mllm',
        external: true,
      },
      {
        label: { zh: '个人问候', en: 'Greeting' },
        value: { zh: "བཀྲ་ཤིས་བདེ་ལེགས · I've got a long way to go", en: "བཀྲ་ཤིས་བདེ་ལེགས · I've got a long way to go" },
      },
    ],
    cta: {
      label: { zh: '查看正式学术简历 (CV) →', en: 'Open Academic CV →' },
      href: '/en/cv/',
    },
    camera: { pos: [-1.42, 0.34, 0.96], lookAt: [-0.28, 0.3, -0.02], fov: 30 },
    reticleAnchor: [-0.37, 0.31, 0.02],
    accent: '#D97706',
  },
  {
    id: 'research',
    index: '02',
    organTag: { zh: '左脑 · 科研与理性推演', en: 'LEFT BRAIN · RESEARCH' },
    anatomicalCode: 'AXIS 02 // LEFT HEMISPHERE · THEORY',
    title: { zh: '科研与正式发表', en: 'Research & Publications' },
    subtitle: {
      zh: 'Multimodal AI · Agentic Systems · Efficient AI',
      en: 'Multimodal AI · Agentic Systems · Efficient AI',
    },
    summary: {
      zh: '聚焦 Multimodal AI、Agentic Systems 与 Efficient AI。坚持严格的学术核验准则，公开页面仅展示已完成正式发表并具备 DOI 的成果。',
      en: 'Focusing on Multimodal AI, Agentic Systems, and Efficient AI. Strictly publishing verified archival works with DOIs.',
    },
    bullets: [
      {
        label: { zh: '研究方向', en: 'Research Focus' },
        value: {
          zh: 'Multimodal AI · Agentic Systems · Efficient AI',
          en: 'Multimodal AI · Agentic Systems · Efficient AI',
        },
      },
      {
        label: { zh: '正式发表论文', en: 'Published Paper' },
        value: {
          zh: 'Springer CCIS Vol. 3155 (CSC 2026) · 第三作者 · DOI 10.1007/978-981-92-5712-6_28',
          en: 'Springer CCIS Vol. 3155 (CSC 2026) · 3rd Author · DOI 10.1007/978-981-92-5712-6_28',
        },
        href: 'https://doi.org/10.1007/978-981-92-5712-6_28',
        external: true,
      },
      {
        label: { zh: '图生成复现', en: 'Graph Diffusion' },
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
    camera: { pos: [-1.06, 0.84, 1.32], lookAt: [-0.15, 0.54, 0.08], fov: 28 },
    reticleAnchor: [-0.15, 0.56, 0.14],
    accent: '#2563EB',
  },
  {
    id: 'projects',
    index: '03',
    organTag: { zh: '右脑 · 项目与开源创造', en: 'RIGHT BRAIN · PROJECTS & OSS' },
    anatomicalCode: 'AXIS 03 // RIGHT HEMISPHERE · SYSTEMS',
    title: { zh: '开源项目与工程创造', en: 'Projects & Open Source' },
    subtitle: {
      zh: '透视右脑：全部开源交付 · 100 个上游已合并 PR 实证',
      en: 'Inside the Right Hemisphere: Built in the open · 100 verified merged upstream PRs',
    },
    summary: {
      zh: '主导与独立开发 Start-MLLM（257 ★）、OfferGet 本地简历/CV 工具链、DobStudio 桌面配音工作站与 start-accept-skills 科研技能插件，并持续为 Step-Code、MARTI、TensorLayerX 等开源生态贡献修复。',
      en: 'Creator & maintainer of OfferGet, DobStudio, start-accept-skills, SoccerStack, and Lead of Start-MLLM (257★)—plus merged upstream PRs across Step-Code (Co-author), MARTI, GammaGL, and TensorLayerX.',
    },
    bullets: [
      {
        label: { zh: '自研与负责项目', en: 'Core Projects' },
        value: {
          zh: 'Start-MLLM · OfferGet · DobStudio · start-accept-skills',
          en: 'Start-MLLM · OfferGet · DobStudio · start-accept-skills',
        },
        href: '/projects/',
      },
      {
        label: { zh: '上游开源档案', en: 'Upstream OSS' },
        value: {
          zh: '100 上游合并 PR · 9 个仓库 · 5 个开源组织（含 Step-Code #243 共同作者）',
          en: '100 Merged Upstream PRs · 9 Repos · 5 Orgs (incl. Step-Code #243 Co-author)',
        },
        href: '/projects/#open-source',
      },
    ],
    cta: {
      label: { zh: '进入作品集与开源观测站 →', en: 'Explore Projects & OSS →' },
      href: '/projects/',
    },
    camera: { pos: [1.06, 0.84, 1.32], lookAt: [0.15, 0.54, 0.08], fov: 28 },
    reticleAnchor: [0.15, 0.56, 0.14],
    accent: '#0F766E',
  },
  {
    id: 'life',
    index: '04',
    organTag: { zh: '眼睛 · 生活与所见', en: 'EYES · LIFE & VISION' },
    anatomicalCode: 'AXIS 04 // OPTIC · FIELD NOTES',
    title: { zh: '足球、骑行与屏幕之外', en: 'Football, Cycling & Life' },
    subtitle: {
      zh: '身披阿根廷 10 号蓝白间条，在绿茵场与骑行路线上观察世界',
      en: 'Argentina #10 on the pitch, cycling routes, and candid field notes',
    },
    summary: {
      zh: '代码与实验之外，我把目光留给绿茵场（阿根廷 10 号梅西球迷，也把足球写成了 SoccerStack 视觉分析流水线）、骑行路线以及真实不虚构的 Now 近况。',
      en: 'Away from code: football (Argentina #10 Messi fan—even turned football into the SoccerStack CV pipeline), cycling routes, and an honest Now field journal.',
    },
    bullets: [
      {
        label: { zh: '绿茵与视觉', en: 'Football' },
        value: {
          zh: '阿根廷 10 号球衣 · 足球比赛结构化视觉分析 SoccerStack',
          en: 'Argentina #10 · SoccerStack football CV pipeline',
        },
        href: '/projects/soccerstack/',
      },
      {
        label: { zh: '田野笔记', en: 'Field Notes' },
        value: {
          zh: '足球观赛 / 骑行路线 / 当下近况',
          en: 'Match reflections / Cycling routes / Now',
        },
        href: '/life/',
      },
    ],
    cta: {
      label: { zh: '打开生活与近况 →', en: 'Open Life Journal →' },
      href: '/life/',
    },
    camera: { pos: [0.06, 0.38, 1.34], lookAt: [0, 0.36, 0.28], fov: 26 },
    reticleAnchor: [0.125, 0.37, 0.38],
    accent: '#2D6A4F',
  },
];
