import type { BilingualText } from './profile';

export interface PublicationAuthor {
  name: string;
  isSelf?: boolean;
  coFirst?: boolean;
}

export interface PublicationEntry {
  id: string;
  published: boolean;
  publicationState: 'published' | 'under-review';
  sortDate: string;
  status: BilingualText;
  title: string;
  authors: PublicationAuthor[];
  authorPosition: BilingualText;
  venue: string;
  venueShort: string;
  publisher: string;
  year: number;
  publishedOnlineDate?: string;
  submittedDate?: string;
  volume?: string;
  pages?: string;
  doi?: string;
  doiUrl?: string;
  openReviewUrl?: string;
  projectPageUrl?: string;
  pdfUrl?: string;
  codeUrl?: string;
  isbn?: string[];
  contribution: BilingualText;
  summary: BilingualText;
  abstractNote?: BilingualText;
  keywords: string[];
  bibtex: string;
}

export const PUBLICATIONS: PublicationEntry[] = [
  {
    id: 'ammr-bench-2026',
    published: false,
    publicationState: 'under-review',
    sortDate: '2026-10',
    status: {
      zh: '在投 · ACL Rolling Review (October 2026)',
      en: 'Under Review · ACL Rolling Review (October 2026)',
    },
    title: 'AMMR-Bench: Beyond Correct Answers to Evidence-Grounded Multimodal Memory Revision',
    authors: [
      { name: 'Yufeng Li', coFirst: true },
      { name: 'Jiancuo Zhaxi', isSelf: true, coFirst: true },
      { name: 'Peng Zeng' },
      { name: 'Qi Liu' },
      { name: 'Dezhang Kong' },
      { name: 'Changting Lin' },
      { name: 'Dongping Zhang' },
      { name: 'Xu Zheng' },
      { name: 'Meng Han' },
    ],
    authorPosition: {
      zh: '共同第一作者',
      en: 'Co-First Author',
    },
    venue: 'ACL Rolling Review, October 2026',
    venueShort: 'ACL ARR · Oct 2026',
    publisher: 'OpenReview',
    year: 2026,
    submittedDate: '2026-10',
    openReviewUrl: 'https://openreview.net/forum?id=rEcjpz94qa',
    contribution: {
      zh: '共同第一作者，负责基准构建、评测系统研发、跨框架实验设计与论文初稿撰写。',
      en: 'Co-first author: benchmark construction, evaluation harness engineering, cross-framework experiments, and manuscript drafting.',
    },
    summary: {
      zh: '针对多模态 Agent 即时回答正确但持久化记忆仍保留陈旧错误的问题，构建证据账本与生效断言分离的记忆协议 M=(E, C) 与 788 个核心用例，在 Mem0、A-MEM、M3-Agent、WorldMM 四框架上完成 6,280 个有效评测单元的系统评估。',
      en: 'Formalizes multimodal memory revision as an evidence-ledger and active-claim protocol M=(E, C) across 788 core cases and 6,280 evaluation units spanning Mem0, A-MEM, M3-Agent, and WorldMM.',
    },
    keywords: ['Multimodal Agent', 'Memory Revision', 'Benchmark', 'ACL ARR', 'OpenReview'],
    bibtex: `@misc{li2026ammrbench,
  author = {Li, Yufeng and Zhaxi, Jiancuo and Zeng, Peng and Liu, Qi and Kong, Dezhang and Lin, Changting and Zhang, Dongping and Zheng, Xu and Han, Meng},
  title  = {AMMR-Bench: Beyond Correct Answers to Evidence-Grounded Multimodal Memory Revision},
  year   = {2026},
  note   = {ACL ARR 2026 Oct Submission, OpenReview: rEcjpz94qa},
  url    = {https://openreview.net/forum?id=rEcjpz94qa}
}`,
  },
  {
    id: 'wang-2026-reward-driven-biological-simulation',
    published: true,
    publicationState: 'published',
    sortDate: '2026-10',
    status: {
      zh: '已正式发表 · Springer CCIS',
      en: 'Published · Springer CCIS',
    },
    title: 'A Reward-Driven Decision Optimization Method for Biological Simulation',
    authors: [
      { name: 'Chenguang Wang' },
      { name: 'Qing Xia' },
      { name: 'Jiancuo Zhaxi', isSelf: true },
      { name: 'Shuai Li' },
    ],
    authorPosition: {
      zh: '第三作者',
      en: '3rd Author',
    },
    venue: 'Intelligent Simulation (CSC 2026), Communications in Computer and Information Science (CCIS), Vol. 3155',
    venueShort: 'CSC 2026 · Springer CCIS',
    publisher: 'Springer Nature Singapore',
    year: 2026,
    publishedOnlineDate: '2026-10',
    volume: '3155',
    pages: '438–452',
    doi: '10.1007/978-981-92-5712-6_28',
    doiUrl: 'https://doi.org/10.1007/978-981-92-5712-6_28',
    contribution: {
      zh: '负责实验设计与核心代码实现、引入离线 MAD+DPO 偏好优化方法及论文实验可视化。',
      en: 'Experiment design and core implementation, offline MAD+DPO optimization, and result visualization.',
    },
    summary: {
      zh: '将多智能体辩论与四级生物学层级奖励驱动的离线 DPO 偏好优化应用于单细胞 RNA 测序细胞类型注释与生物仿真决策，五折对照实验 Macro F1 较 SFT 提升 2.00%。',
      en: 'Applies multi-agent debate and hierarchical biological reward-driven offline DPO to single-cell RNA-seq annotation and biological simulation, improving 5-fold Macro F1 by +2.00% over SFT.',
    },
    keywords: ['Biological Simulation', 'Multi-Agent Debate', 'DPO', 'Springer CCIS'],
    bibtex: `@incollection{wang2026reward,
  author    = {Wang, Chenguang and Xia, Qing and Zhaxi, Jiancuo and Li, Shuai},
  title     = {A Reward-Driven Decision Optimization Method for Biological Simulation},
  booktitle = {Intelligent Simulation},
  series    = {Communications in Computer and Information Science},
  volume    = {3155},
  pages     = {438--452},
  year      = {2027},
  publisher = {Springer Nature Singapore},
  doi       = {10.1007/978-981-92-5712-6_28}
}`,
  },
  {
    id: 'cui-2026-ieee-smc-llmpafl',
    published: true,
    publicationState: 'published',
    sortDate: '2026-09',
    status: {
      zh: '已正式发表 · IEEE SMC 2026 (CCF-C)',
      en: 'Published · IEEE SMC 2026 (CCF-C)',
    },
    title: 'Large Language Model Prompt Augmentation-Based Statement-Level Software Fault Localization',
    authors: [
      { name: 'Zhanqi Cui' },
      { name: 'Jiale Zhang' },
      { name: 'Weili Xu' },
      { name: 'Jiancuo Zhaxi', isSelf: true },
      { name: 'Jingjing Chen' },
    ],
    authorPosition: {
      zh: '第四作者',
      en: '4th Author',
    },
    venue: 'IEEE International Conference on Systems, Man, and Cybernetics (IEEE SMC 2026, CCF-C)',
    venueShort: 'IEEE SMC 2026 · CCF-C',
    publisher: 'IEEE',
    year: 2026,
    publishedOnlineDate: '2026',
    pages: '3440–3445',
    doi: '10.1109/SMC63593.2026.11788984',
    doiUrl: 'https://doi.org/10.1109/SMC63593.2026.11788984',
    contribution: {
      zh: '第四作者，负责论文初稿撰写与相关实验整理。',
      en: 'Fourth author; contributed to initial manuscript drafting and experimental documentation.',
    },
    summary: {
      zh: '提出基于大语言模型提示增强的语句级软件故障定位方法，发表于 IEEE SMC 2026（CCF-C），第 3440–3445 页。',
      en: 'Proposes a large language model prompt-augmentation approach for statement-level software fault localization, published in IEEE SMC 2026 (CCF-C), pp. 3440–3445.',
    },
    keywords: ['Fault Localization', 'LLM Prompt Augmentation', 'Software Engineering', 'IEEE SMC'],
    bibtex: `@inproceedings{cui2026llmpafl,
  author    = {Cui, Zhanqi and Zhang, Jiale and Xu, Weili and Zhaxi, Jiancuo and Chen, Jingjing},
  title     = {Large Language Model Prompt Augmentation-Based Statement-Level Software Fault Localization},
  booktitle = {2026 IEEE International Conference on Systems, Man, and Cybernetics (SMC)},
  pages     = {3440--3445},
  year      = {2026},
  publisher = {IEEE},
  doi       = {10.1109/SMC63593.2026.11788984}
}`,
  },
];

export const ALL_PUBLICATIONS = PUBLICATIONS;
export const PUBLISHED_PUBLICATIONS = PUBLICATIONS.filter(
  (p) => p.publicationState === 'published'
);
export const UNDER_REVIEW_PUBLICATIONS = PUBLICATIONS.filter(
  (p) => p.publicationState === 'under-review'
);

export function getOfficialPaperUrl(pub: PublicationEntry): string | undefined {
  return pub.doiUrl ?? pub.openReviewUrl;
}
