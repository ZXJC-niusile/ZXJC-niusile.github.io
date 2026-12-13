import { test, expect } from '@playwright/test';

const CORE_ROUTES = [
  '/',
  '/home/',
  '/projects/',
  '/projects/start-mllm/',
  '/projects/offerget/',
  '/projects/dobstudio/',
  '/research/',
  '/open-source/',
  '/writing/',
  '/writing/welcome-to-datawhale/',
  '/life/',
  '/cv/',
  '/en/',
  '/en/home/',
  '/en/projects/',
  '/en/projects/offerget/',
  '/en/research/',
  '/en/open-source/',
  '/en/writing/',
  '/en/writing/welcome-to-datawhale/',
  '/en/life/',
  '/en/cv/',
];

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'mobile', width: 390, height: 844 },
];

test.describe('Site Integrity, Restored Smoke/Matrix Landing, Particles & Responsive QA', () => {
  test('all core ZH and EN routes load cleanly without errors, banned legacy phrases, or overflow', async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const routesToCheck =
        vp.name === 'desktop'
          ? CORE_ROUTES
          : ['/', '/home/', '/projects/', '/projects/offerget/', '/research/', '/open-source/', '/writing/', '/life/', '/cv/', '/en/'];

      for (const route of routesToCheck) {
        const pageErrors = [];
        const consoleErrors = [];
        const failedRequests = [];

        const onPageError = (err) => pageErrors.push(err.message);
        const onConsole = (msg) => {
          if (msg.type() === 'error') consoleErrors.push(msg.text());
        };
        const onResponse = (res) => {
          if (res.status() >= 400 && res.url().startsWith('http://127.0.0.1:4321')) {
            failedRequests.push(`${res.status()} ${res.url()}`);
          }
        };

        page.on('pageerror', onPageError);
        page.on('console', onConsole);
        page.on('response', onResponse);

        const res = await page.goto(route, { waitUntil: 'load' });
        await page.waitForTimeout(150);
        expect(res?.status(), `HTTP status on ${route}`).toBe(200);

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Horizontal overflow on ${route} (${vp.name})`).toBeLessThanOrEqual(2);

        const bodyText = await page.locator('body').innerText();
        expect(bodyText, `Legacy banned title on ${route}`).not.toContain('无径之巅');
        expect(bodyText, `Legacy banned subtitle on ${route}`).not.toContain('冰湖回响');

        if (vp.name === 'desktop') {
          await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
          await expect(page.locator('link[rel="alternate"][hreflang="zh-CN"]')).toHaveCount(1);
          await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);
          await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
        }

        expect(pageErrors, `Page errors on ${route} (${vp.name})`).toEqual([]);
        expect(failedRequests, `Failed local assets on ${route} (${vp.name})`).toEqual([]);
        const localConsoleErrors = consoleErrors.filter((m) => m.includes('127.0.0.1'));
        expect(localConsoleErrors, `Local console errors on ${route}`).toEqual([]);

        page.off('pageerror', onPageError);
        page.off('console', onConsole);
        page.off('response', onResponse);
      }
    }
  });

  test('Restored Colorful Smoke + Matrix Digital Rain landing page works on / and links into all sections', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/', { waitUntil: 'networkidle' });

    // Stage 1: Colorful Smoke WebGL fluid canvas + PRESS START (Matrix iframe stays lazy-unmounted)
    await expect(page.locator('#background')).toBeVisible();
    await expect(page.locator('#matrixBg')).not.toHaveAttribute('src', /\/matrix\//);
    await expect(page.locator('.content-title')).toContainText('松鹤猫院');
    await expect(page.locator('.landing-topbar')).toHaveCount(0);

    // Trigger curtain transition into Stage 2 Matrix Digital Rain portal
    await page.locator('.enter').click();
    await page.waitForTimeout(1300);

    await expect(page.locator('#background')).toHaveCount(0);
    await expect(page.locator('#matrixBg')).toHaveAttribute('src', /\/matrix\/\?skipIntro=true&fps=40/);
    await expect(page.locator('#matrixBg')).toBeVisible();
    await expect(page.locator('#card .card-inner')).toHaveClass(/in/);
    await expect(page.locator('#card a[href="/home/"]')).toBeVisible();
    await expect(page.locator('#card a[href="/projects/"]')).toBeVisible();
    await expect(page.locator('#card a[href="/open-source/"]')).toBeVisible();
    await expect(page.locator('#card a[href="/cv/"]')).toBeVisible();
  });

  test('Restored Three.js GPGPU particle ring overlay mounts on content pages and stays off Academic CV', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of ['/home/', '/projects/', '/open-source/', '/writing/', '/life/']) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const particleCanvas = page.locator('#particles-container canvas');
      await expect(particleCanvas, `Particles canvas on ${route}`).toHaveCount(1);
    }

    // Formal Academic CV (/cv/) must stay clean without particle overlay
    await page.goto('/cv/', { waitUntil: 'networkidle' });
    await expect(page.locator('#particles-container')).toHaveCount(0);
  });

  test('bilingual switcher preserves current page path across sections', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/home/', { waitUntil: 'networkidle' });
    await page.locator('header a[hreflang="en"]').click();
    await expect(page).toHaveURL(/\/en\/home\/$/);

    await page.goto('/projects/offerget/', { waitUntil: 'networkidle' });
    await page.locator('header a[hreflang="en"]').click();
    await expect(page).toHaveURL(/\/en\/projects\/offerget\/$/);

    await page.goto('/en/cv/', { waitUntil: 'networkidle' });
    await page.locator('header a[hreflang="zh-CN"]').click();
    await expect(page).toHaveURL(/\/cv\/$/);
  });

  test('Studio Home renders clean editorial hero and full-site representative panorama', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/home/', { waitUntil: 'networkidle' });
    await expect(page.locator('#studio-hero-title')).toBeVisible();
    await expect(page.locator('#site-panorama')).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/projects/start-mllm/"]')).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/research/"]')).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/open-source/"]')).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/cv/"]')).toBeVisible();
  });

  test('Projects authentic SVG images load and interactive pipeline schematic switches stages', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/projects/start-mllm/', { waitUntil: 'networkidle' });
    const img = page.locator('img[src*="/projects/start-mllm/"]').first();
    await expect(img).toBeVisible();
    const naturalWidth = await img.evaluate((el) => el.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);

    await page.goto('/projects/offerget/', { waitUntil: 'networkidle' });
    const stageBtn = page.getByRole('button', { name: /STAGE 03/i });
    await stageBtn.click();
    await expect(stageBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/XeLaTeX/i).first()).toBeVisible();
  });

  test('Research strictly displays formally published Springer paper and excludes unverified SMC26 candidate', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/research/', { waitUntil: 'networkidle' });
    await expect(
      page.getByText('A Reward-Driven Decision Optimization Method for Biological Simulation')
    ).toBeVisible();
    await expect(page.locator('a[href="https://doi.org/10.1007/978-981-92-5712-6_28"]').first()).toBeVisible();

    const text = await page.locator('main').innerText();
    expect(text).not.toContain('TuA16.47');
    expect(text).not.toContain('LLMPAFL');

    await page.getByRole('button', { name: /BibTeX/i }).click();
    await expect(page.locator('pre code')).toContainText('@incollection{wang2026reward');
  });

  test('Open Source Observatory renders verified PR stats, interactive charts, and status filters', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/open-source/', { waitUntil: 'networkidle' });

    await expect(page.getByText('BUPT-GAMMA/GammaGL').first()).toBeVisible();
    await expect(page.getByText('stepfun-ai/Step-Code').first()).toBeVisible();
    await expect(page.getByText(/共同作者/).first()).toBeVisible();

    await page.getByRole('button', { name: '代码增删 (+/-)' }).click();
    await expect(page.getByText('已合并公开 PR 代码增删行数趋势')).toBeVisible();

    await page.getByRole('button', { name: '已关闭未合并' }).click();
    await expect(page.getByText(/已关闭未合并/).first()).toBeVisible();
  });

  test('Writing search, untranslated EN banner, and legacy redirects work properly', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/writing/', { waitUntil: 'networkidle' });
    await expect(page.getByText('欢迎加入 Datawhale')).toBeVisible();

    await page.goto('/en/writing/welcome-to-datawhale/', { waitUntil: 'networkidle' });
    await expect(page.getByRole('note')).toContainText('Simplified Chinese only');

    await page.goto('/blog/', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/writing\/$/);

    await page.goto('/2025/02/14/%E6%AC%A2%E8%BF%8E%E5%8A%A0%E5%85%A5Datawhale/', {
      waitUntil: 'networkidle',
    });
    await expect(page).toHaveURL(/\/writing\/welcome-to-datawhale\/$/);
  });

  test('Academic CV prints cleanly in print media mode with clickable links and hidden chrome', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto('/cv/', { waitUntil: 'networkidle' });
    await expect(page.locator('.cv-sheet a[href="https://doi.org/10.1007/978-981-92-5712-6_28"]').first()).toBeVisible();
    await expect(page.locator('.cv-sheet a[href="mailto:JiancuoZhaxi@bistu.edu.cn"]')).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('header[data-site-header]')).toBeHidden();
    await expect(page.locator('footer[data-site-footer]')).toBeHidden();
    await expect(page.locator('#cv-print-btn')).toBeHidden();
    await expect(page.locator('.cv-sheet')).toBeVisible();
  });

  test('Mobile navigation drawer opens and closes via keyboard Escape', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/home/', { waitUntil: 'networkidle' });
    const toggle = page.locator('#mobile-menu-toggle');
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.locator('#mobile-nav-drawer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-nav-drawer')).toBeHidden();
  });

  test('Reduced motion preference is respected without errors', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/home/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('松鹤猫院');
    await expect(page.locator('#particles-container canvas')).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  });
});
