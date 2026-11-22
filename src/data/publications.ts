import type { BilingualText } from './profile';

export interface PublicationAuthor {
  name: string;
  isSelf?: boolean;
  affiliation?: string;
}

export interface PublicationEntry {
  id: string;
  /**
   * CRITICAL EDITORIAL POLICY:
   * Only entries with `published: true` (formally published with verified archival record / DOI)
   * are rendered on the public Research page and Academic CV.
   * Program-listed or forthcoming entries MUST remain `published: false` until formal DOI verification.
   */
  published: boolean;
  status: 'published' | 'program-listed' | 'preprint';
  title: string;
  authors: PublicationAuthor[];
  authorPosition: BilingualText;
  venue: string;
  venueShort: string;
  series?: string;
  volume?: string;
  pages?: string;
  publisher: string;
  year: number;
  publishedOnlineDate?: string;
  printYear?: number;
  isbn?: string[];
  doi?: string;
  doiUrl?: string;
  programUrl?: string;
  paperId?: string;
  pdfUrl?: string;
  codeUrl?: string;
  contribution: BilingualText;
  summary: BilingualText;
  abstractNote?: BilingualText;
  abstractOfficial?: string;
  keywords: string[];
  bibtex?: string;
  verificationSource: string;
}

export const PUBLICATIONS: PublicationEntry[] = [
  {
    id: 'ccis-2026-biological-simulation',
    published: true,
    status: 'published',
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
    venue:
      'Communications in Computer and Information Science (CCIS), Vol. 3155 — Intelligent Simulation (38th China Simulation Conference, CSC 2026)',
    venueShort: 'Springer CCIS · Vol. 3155 (CSC 2026)',
    series: 'Communications in Computer and Information Science',
    volume: '3155',
    pages: '438–452',
    publisher: 'Springer Nature Singapore',
    year: 2026,
    publishedOnlineDate: '2026-10-08',
    printYear: 2027,
    isbn: ['978-981-92-5711-9', '978-981-92-5712-6'],
    doi: '10.1007/978-981-92-5712-6_28',
    doiUrl: 'https://doi.org/10.1007/978-981-92-5712-6_28',
    contribution: {
      zh: '负责核心代码架构设计、关键对比与消融实验执行，以及实验结果的可视化呈现。',
      en: 'Core code design, key experimental evaluation, and result visualization.',
    },
    summary: {
      zh: '发表于 Springer Nature《Communications in Computer and Information Science》第 3155 卷（第 38 届中国仿真大会 CSC 2026 论文集，第 438–452 页）。论文研究面向生物仿真场景的奖励驱动决策优化方法。',
      en: 'Published in Springer Nature Communications in Computer and Information Science (CCIS), Vol. 3155 (Intelligent Simulation / 38th China Simulation Conference, pp. 438–452). Investigates a reward-driven decision optimization method for biological simulation.',
    },
    abstractNote: {
      zh: '注：完整出版商摘要请通过上方正式 Springer DOI 链接查阅（公开书目接口未提供全文摘要，本站不擅自改写或虚构摘要原文）。',
      en: 'Note: For the verbatim publisher abstract and full text, please consult the official Springer DOI record above (public bibliographic APIs do not expose the full abstract verbatim, and we do not fabricate abstract prose).',
    },
    keywords: ['Biological Simulation', 'Reward-Driven Optimization', 'Decision Optimization', 'Springer CCIS'],
    bibtex: `@incollection{wang2026reward,
  author    = {Wang, Chenguang and Xia, Qing and Zhaxi, Jiancuo and Li, Shuai},
  title     = {A Reward-Driven Decision Optimization Method for Biological Simulation},
  booktitle = {Intelligent Simulation},
  series    = {Communications in Computer and Information Science},
  volume    = {3155},
  pages     = {438--452},
  year      = {2026},
  publisher = {Springer Nature Singapore},
  isbn      = {978-981-92-5712-6},
  doi       = {10.1007/978-981-92-5712-6_28}
}`,
    verificationSource: 'Crossref REST API & Springer Nature DOI 10.1007/978-981-92-5712-6_28',
  },
  {
    /**
     * CANDIDATE ENTRY — HELD OUT OF PUBLIC PAGES PENDING FORMAL IEEE XPLORE PUBLICATION / DOI
     * Verified present on official IEEE SMC 2026 technical program (Paper TuA16.47),
     * but no formal IEEE Xplore archival DOI was indexed at audit time (2026-11-20).
     * To publish publicly once IEEE Xplore indexes the proceedings:
     * 1. Fill in verified `doi`, `doiUrl`, `pages`, and `bibtex`.
     * 2. Change `status` to `'published'` and `published` to `true`.
     */
    id: 'ieee-smc-2026-llmpafl',
    published: false,
    status: 'program-listed',
    title: 'Large Language Model Prompt Augmentation-Based Statement-Level Software Fault Localization',
    authors: [
      { name: 'Zhanqi Cui', affiliation: 'Beijing Information Science and Technology University' },
      { name: 'Jiale Zhang', affiliation: 'Beijing Information Science and Technology University' },
      { name: 'Weili Xu', affiliation: 'Beijing Information Science and Technology University' },
      { name: 'Jiancuo Zhaxi', isSelf: true, affiliation: 'Beijing Information Science and Technology University' },
      { name: 'Jingjing Chen', affiliation: 'Beijing Information Science and Technology University' },
    ],
    authorPosition: {
      zh: '第四作者',
      en: '4th Author',
    },
    venue: 'IEEE International Conference on Systems, Man, and Cybernetics (IEEE SMC 2026)',
    venueShort: 'IEEE SMC 2026 · Paper TuA16.47',
    publisher: 'IEEE',
    year: 2026,
    paperId: 'TuA16.47',
    programUrl: 'https://conf.papercept.net/conferences/conferences/SMC26/program/SMC26_ContentListWeb_3.html',
    contribution: {
      zh: '第四作者（待正式出版后补充具体贡献条目）。',
      en: '4th Author (contribution details to be finalized upon formal archival publication).',
    },
    summary: {
      zh: '已列入 IEEE SMC 2026 官方会议日程（论文编号 TuA16.47），提出基于大模型提示增强的语句级软件缺陷定位方法 LLMPAFL。当前等待 IEEE Xplore 正式出版记录与 DOI 核验，暂不在公开已发表列表中展示。',
      en: 'Listed in the official IEEE SMC 2026 technical program (Paper TuA16.47), proposing LLMPAFL for prompt-augmented statement-level fault localization. Held as a candidate entry pending formal IEEE Xplore archival publication and DOI verification.',
    },
    abstractOfficial:
      'During the development and maintenance of software systems, the introduction of faults is inevitable, posing significant threats to software reliability and security. To address semantic limitations of spectrum-, mutation-, and learning-to-rank-based fault localization, this paper proposes LLMPAFL, a large language model prompt augmentation-based statement-level software fault localization approach combining deep-learning suspiciousness scoring, method-level context selection, and multi-source structured prompt reasoning (bug reports, stack traces, suspicious scores).',
    keywords: ['Quality and Reliability Engineering', 'Deep Learning', 'Systems Safety and Security', 'Software Fault Localization', 'LLM'],
    verificationSource: 'Official PaperCept SMC 2026 Program (SMC26_ContentListWeb_3.html), formal IEEE Xplore DOI pending',
  },
];

export const PUBLISHED_PUBLICATIONS = PUBLICATIONS.filter((p) => p.published);
