export type Locale = 'zh' | 'en';

export interface NavItem {
  id: 'projects' | 'research' | 'open-source' | 'writing' | 'life' | 'cv';
  href: { zh: string; en: string };
  label: { zh: string; en: string };
  shortLabel: { zh: string; en: string };
  index: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'projects',
    href: { zh: '/projects/', en: '/en/projects/' },
    label: { zh: '项目', en: 'Projects' },
    shortLabel: { zh: '项目', en: 'Projects' },
    index: '01',
  },
  {
    id: 'research',
    href: { zh: '/research/', en: '/en/research/' },
    label: { zh: '科研', en: 'Research' },
    shortLabel: { zh: '科研', en: 'Research' },
    index: '02',
  },
  {
    id: 'open-source',
    href: { zh: '/open-source/', en: '/en/open-source/' },
    label: { zh: '开源', en: 'Open Source' },
    shortLabel: { zh: '开源', en: 'OSS' },
    index: '03',
  },
  {
    id: 'writing',
    href: { zh: '/writing/', en: '/en/writing/' },
    label: { zh: '文章', en: 'Writing' },
    shortLabel: { zh: '文章', en: 'Writing' },
    index: '04',
  },
  {
    id: 'life',
    href: { zh: '/life/', en: '/en/life/' },
    label: { zh: '生活', en: 'Life' },
    shortLabel: { zh: '生活', en: 'Life' },
    index: '05',
  },
  {
    id: 'cv',
    href: { zh: '/cv/', en: '/en/cv/' },
    label: { zh: '学术简历', en: 'Academic CV' },
    shortLabel: { zh: 'CV', en: 'CV' },
    index: '06',
  },
];

export function getLocaleFromPath(pathname: string): Locale {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'zh';
}

export function getAlternateUrl(pathname: string, target: Locale): string {
  let clean = pathname || '/';
  if (!clean.startsWith('/')) clean = '/' + clean;
  if (!clean.endsWith('/')) clean = clean + '/';

  const isEn = clean === '/en/' || clean.startsWith('/en/');
  const stripped = isEn ? clean.replace(/^\/en/, '') || '/' : clean;

  if (target === 'zh') {
    return stripped === '/' ? '/home/' : stripped;
  }
  return stripped === '/' ? '/en/' : `/en${stripped}`;
}

export function localizePath(path: string, locale: Locale): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const withSlash = normalized.endsWith('/') ? normalized : `${normalized}/`;
  if (locale === 'zh') return withSlash;
  return withSlash === '/' ? '/en/' : `/en${withSlash}`;
}

export const UI_STRINGS = {
  zh: {
    brand: '松鹤猫院',
    handle: 'ZXJC',
    skipToContent: '跳至正文',
    menuOpen: '打开导航菜单',
    menuClose: '关闭导航菜单',
    switchLangLabel: 'EN',
    switchLangAria: 'Switch to English',
    navAria: '主导航',
    homeAria: '返回松鹤猫院首页',
    footerTagline: '松鹤猫院 · ZXJC — 科研、软件工程、开源贡献与个人田野笔记。',
    footerBuiltWith: '静态构建部署于 GitHub Pages · 数据源自公开可核验记录',
    footerRights: '内容与代码按各自开源协议或版权声明发布。',
    viewAll: '查看全部',
    readDetails: '进入详情',
    sourceCode: 'GitHub 仓库',
    documentation: '在线文档',
    liveDemo: '在线体验',
    backToProjects: '返回全部项目',
    backToWriting: '返回文章目录',
    printCv: '打印 / 导出 PDF',
    copyBibtex: '复制 BibTeX',
    copied: '已复制',
    copyCode: '复制代码',
    readingTimeUnit: '分钟阅读',
    tableOfContents: '目录导览',
    untranslatedNotice:
      '提示：本文当前仅提供简体中文原文，尚未完成人工英文翻译。',
    searchPlaceholder: '搜索文章标题、正文或标签...',
    noResults: '未找到匹配内容。',
  },
  en: {
    brand: '松鹤猫院',
    handle: 'ZXJC',
    skipToContent: 'Skip to content',
    menuOpen: 'Open navigation menu',
    menuClose: 'Close navigation menu',
    switchLangLabel: '中文',
    switchLangAria: '切换至简体中文',
    navAria: 'Primary navigation',
    homeAria: 'Return to 松鹤猫院 Home',
    footerTagline:
      '松鹤猫院 · ZXJC — Research, software engineering, open-source records, and personal field notes.',
    footerBuiltWith:
      'Statically built for GitHub Pages · Grounded strictly in verifiable public records',
    footerRights: 'Content and source code governed by their respective licenses.',
    viewAll: 'Explore all',
    readDetails: 'Inspect case study',
    sourceCode: 'GitHub Repository',
    documentation: 'Documentation',
    liveDemo: 'Live Experiment',
    backToProjects: 'All projects',
    backToWriting: 'All writing',
    printCv: 'Print / Save PDF',
    copyBibtex: 'Copy BibTeX',
    copied: 'Copied',
    copyCode: 'Copy',
    readingTimeUnit: 'min read',
    tableOfContents: 'On this page',
    untranslatedNotice:
      'Translation note: This piece is currently published in Simplified Chinese only; a human-reviewed English translation is not yet available.',
    searchPlaceholder: 'Search titles, prose, or tags...',
    noResults: 'No matching entries found.',
  },
} as const;
