export type Locale = 'zh' | 'en';

export interface NavItem {
  id: 'projects' | 'research' | 'life' | 'cv';
  href: { zh: string; en: string };
  label: { zh: string; en: string };
  shortLabel: { zh: string; en: string };
  index: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'projects',
    href: { zh: '/projects/', en: '/en/projects/' },
    label: { zh: '项目与开源', en: 'Projects' },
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
    id: 'life',
    href: { zh: '/life/', en: '/en/life/' },
    label: { zh: '生活', en: 'Life' },
    shortLabel: { zh: '生活', en: 'Life' },
    index: '03',
  },
  {
    id: 'cv',
    href: { zh: '/en/cv/', en: '/en/cv/' },
    label: { zh: '个人简历', en: 'CV' },
    shortLabel: { zh: 'CV', en: 'CV' },
    index: '04',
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
    switchLangAria: 'Switch to English',
    navAria: '主导航',
    homeAria: '返回松鹤猫院首页',
    sourceCode: 'GitHub 仓库',
    documentation: '在线文档',
    liveDemo: '在线体验',
    backToProjects: '返回全部项目',
  },
  en: {
    brand: '松鹤猫院',
    handle: 'ZXJC',
    skipToContent: 'Skip to content',
    menuOpen: 'Open navigation menu',
    switchLangAria: '切换至简体中文',
    navAria: 'Primary navigation',
    homeAria: 'Return to 松鹤猫院 Home',
    sourceCode: 'GitHub Repository',
    documentation: 'Documentation',
    liveDemo: 'Live Experiment',
    backToProjects: 'All projects',
  },
} as const;
