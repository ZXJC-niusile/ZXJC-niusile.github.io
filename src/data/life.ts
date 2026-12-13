import type { BilingualText } from './profile';

export interface NowItem {
  category: BilingualText;
  title: BilingualText;
  detail: BilingualText;
  href?: string;
}

export interface FootballEntry {
  id: string;
  date: string;
  title: BilingualText;
  matchOrSubject: string;
  summary: BilingualText;
  tags: string[];
  image?: string;
  imageAlt?: BilingualText;
}

export interface CyclingEntry {
  id: string;
  date: string;
  title: BilingualText;
  route: BilingualText;
  distanceKm?: number;
  elevationM?: number;
  duration?: string;
  summary: BilingualText;
  gpxFile?: string;
  image?: string;
  imageAlt?: BilingualText;
}

export interface FieldNote {
  id: string;
  date: string;
  topic: 'football' | 'cycling' | 'reading' | 'life';
  title: BilingualText;
  body: BilingualText;
}

/**
 * LIFE & NOW DATA — STRICT ANTI-FABRICATION POLICY
 * Only record authentic personal focus areas, matches, rides, and photos supplied by ZXJC.
 * Empty arrays (`footballEntries`, `cyclingEntries`) render thoughtfully crafted empty/living
 * journal states rather than fake rides, fake distances, or invented match diaries.
 */
export const LIFE_DATA = {
  nowLastUpdated: '2026-11',
  nowIntro: {
    zh: '一份保持克制的近况快照：记录当前正在打磨的项目、研究兴趣与屏幕之外的日常坐标。不追求高频打卡，只在有真实进展时更新。',
    en: 'A low-noise snapshot of what currently occupies my desk and weekends. Updated only when something genuinely shifts.',
  },
  nowItems: [
    {
      category: { zh: '正在构建', en: 'Building' },
      title: { zh: '确定性科研与个人工程工具链', en: 'Deterministic Research & Developer Toolchains' },
      detail: {
        zh: '持续迭代 OfferGet 本地简历/CV 引擎、DobStudio 桌面配音工作站与 start-accept-skills 科研技能插件，并完成个人站点「松鹤猫院」的全面重构。',
        en: 'Refining OfferGet, DobStudio (v2.0 beta), and start-accept-skills while rebuilding 松鹤猫院 as a long-term personal studio.',
      },
      href: '/projects/',
    },
    {
      category: { zh: '研究与开源', en: 'Exploring' },
      title: { zh: '多模态大模型与图生成实践', en: 'Multimodal LLMs & Graph Generation' },
      detail: {
        zh: '维护 Datawhale Start-MLLM 多模态课程体系，继续关注多模态表示对齐、离散图流匹配以及大模型辅助软件工程。',
        en: 'Maintaining Datawhale Start-MLLM and continuing exploration across multimodal alignment, discrete flow matching, and LLM-assisted engineering.',
      },
      href: '/projects/#open-source',
    },
    {
      category: { zh: '屏幕之外', en: 'Off-Screen' },
      title: { zh: '足球与骑行', en: 'Football & Cycling' },
      detail: {
        zh: '在绿茵场与城市骑行路线里切换思维节奏；这一栏已为未来的观赛随笔、骑行照片与 GPX 轨迹留好结构，等待真实记录逐条填满。',
        en: 'Resetting perspective on the pitch and on two wheels. Structured slots for match notes, ride photography, and GPX tracks are ready for real entries.',
      },
    },
  ] as NowItem[],

  // Add real match notes here when ready — NEVER fabricate match dates or experiences.
  footballEntries: [] as FootballEntry[],

  // Add real cycling logs / GPX tracks here when ready — NEVER fabricate distances or rides.
  cyclingEntries: [] as CyclingEntry[],

  // Personal field notes / short essays
  fieldNotes: [] as FieldNote[],
};
