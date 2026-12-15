import type { BilingualText } from './profile';

export interface NowItem {
  category: BilingualText;
  title: BilingualText;
  detail: BilingualText;
  href?: string;
}

export const LIFE_DATA = {
  nowLastUpdated: '2026-12',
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
        zh: '在绿茵场与城市骑行路线里切换思维节奏，记录球场瞬间与路上的风景。',
        en: 'Resetting perspective on the pitch and on two wheels—capturing match moments and weekend rides.',
      },
    },
  ] as NowItem[],
};
