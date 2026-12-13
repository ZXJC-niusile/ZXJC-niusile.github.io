import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://zxjc-niusile.github.io',
  trailingSlash: 'always',
  output: 'static',
  integrations: [
    react(),
    sitemap({
      i18n: {
        defaultLocale: 'zh',
        locales: {
          zh: 'zh-CN',
          en: 'en',
        },
      },
      filter: (page) =>
        !page.includes('/matrix/') &&
        !page.endsWith('/404/') &&
        !page.endsWith('/open-source/'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
