import { test, expect } from '@playwright/test';

const CORE_ROUTES = [
  '/',
  '/home/',
  '/projects/',
  '/projects/start-mllm/',
  '/projects/offerget/',
  '/projects/dobstudio/',
  '/research/',
  '/life/',
  '/cv/',
  '/en/',
  '/en/home/',
  '/en/projects/',
  '/en/research/',
  '/en/life/',
  '/en/cv/',
];

test.describe('Core Site Behavior', () => {
  test('1. routes, local assets, metadata & landing portal load without runtime errors', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    for (const route of CORE_ROUTES) {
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
      expect(res?.status(), `HTTP status on ${route}`).toBe(200);
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
      await expect(page.locator('link[rel="alternate"][hreflang="zh-CN"]')).toHaveCount(1);
      await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveCount(1);

      expect(pageErrors, `Page errors on ${route}`).toEqual([]);
      expect(failedRequests, `Failed local assets on ${route}`).toEqual([]);
      expect(
        consoleErrors.filter((m) => m.includes('127.0.0.1')),
        `Local console errors on ${route}`
      ).toEqual([]);

      page.off('pageerror', onPageError);
      page.off('console', onConsole);
      page.off('response', onResponse);
    }

    // Verify landing portal transitions from smoke intro to Matrix rain and disposes smoke canvas
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('#background')).toBeVisible();
    await page.locator('.enter').click();
    await expect(page.locator('#background')).toHaveCount(0);
    await expect(page.locator('#matrixBg')).toHaveAttribute('src', /\/matrix\/\?skipIntro=true/);
    await expect(page.locator('#card a[href="/home/"]')).toBeVisible();
    await expect(page.locator('#card a[href="/en/cv/"]')).toBeVisible();
  });

  test('2. bilingual switcher preserves path and CV language preference stays independent', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    await page.goto('/home/', { waitUntil: 'load' });
    await page.evaluate(() => window.localStorage.clear());
    await page.reload({ waitUntil: 'load' });

    // First in-site CV click from Chinese page defaults to /en/cv/
    await page.locator('header nav a[data-cv-link="true"]').click();
    await expect(page).toHaveURL(/\/en\/cv\/$/);

    // Manual switch on CV saves 'zh' preference
    await page.locator('header a[data-lang-switch="zh"]').first().click();
    await expect(page).toHaveURL(/\/cv\/$/);
    expect(await page.evaluate(() => window.localStorage.getItem('cv-lang-pref'))).toBe('zh');

    // Subsequent in-site CV click respects saved 'zh' preference
    await page.goto('/research/', { waitUntil: 'load' });
    await page.locator('header nav a[data-cv-link="true"]').click();
    await expect(page).toHaveURL(/\/cv\/$/);

    // Direct URL to /en/cv/ is respected without forced redirect
    await page.goto('/en/cv/', { waitUntil: 'load' });
    await expect(page).toHaveURL(/\/en\/cv\/$/);

    // Switching language on non-CV route preserves path and does not overwrite cv-lang-pref
    await page.goto('/projects/offerget/', { waitUntil: 'load' });
    await page.locator('header a[hreflang="en"]').click();
    await expect(page).toHaveURL(/\/en\/projects\/offerget\/$/);
    expect(await page.evaluate(() => window.localStorage.getItem('cv-lang-pref'))).toBe('zh');
  });

  test('3. desktop and mobile responsive layouts avoid overflow and skip WebGL on mobile Projects', async ({
    page,
  }) => {
    const routes = ['/home/', '/projects/', '/research/', '/life/', '/cv/'];

    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of routes) {
        await page.goto(route, { waitUntil: 'load' });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Overflow on ${route} @ ${vp.width}px`).toBeLessThanOrEqual(2);
      }
    }

    // Mobile Projects renders accessible list without mounting WebGL canvas
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/projects/', { waitUntil: 'load' });
    await expect(page.locator('#constellation-stage canvas')).toHaveCount(0);

    // Life renders 39 photos and first-screen photo loads cleanly
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/life/', { waitUntil: 'load' });
    await expect(page.locator('[data-life-photo]')).toHaveCount(39);
    const firstImg = page.locator('[data-life-photo="messi-01"] img');
    await expect(firstImg).toBeVisible();
    await expect
      .poll(() => firstImg.evaluate((el) => el.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('4. Open Source constellation supports org selection, project expansion, Escape, and Observatory PR search', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/projects/', { waitUntil: 'load' });
    await expect(page.locator('#constellation-stage canvas')).toHaveCount(1);

    await page.getByRole('button', { name: 'Datawhale', exact: true }).click();
    await expect(page.getByRole('button', { name: /Start-MLLM/i })).toBeVisible();
    await page.getByRole('button', { name: /Start-MLLM/i }).click();
    await expect(page.locator('.constellation-flip-card').first()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('.constellation-flip-card')).toHaveCount(0);

    // /open-source/ deep-link opens lazy-loaded Observatory drawer with PR explorer
    await page.goto('/open-source/', { waitUntil: 'load' });
    await expect(page).toHaveURL(/\/projects\/#open-source$/);

    const explorer = page.locator('#contribution-explorer');
    await expect(explorer.getByText('BUPT-GAMMA/GammaGL').first()).toBeVisible();
    await expect(explorer.getByText('stepfun-ai/Step-Code').first()).toBeVisible();

    await page.getByRole('tab', { name: '代码增删 (+/-)' }).click();
    await expect(page.getByText('已合并公开 PR 代码增删行数趋势')).toBeVisible();
  });

  test('5. Research gallery displays authentic papers, figures, links, and working filters', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/research/', { waitUntil: 'load' });

    await expect(page.locator('a[href="https://openreview.net/forum?id=rEcjpz94qa"]')).toBeVisible();
    await expect(page.locator('a[href="https://doi.org/10.1007/978-981-92-5712-6_28"]')).toBeVisible();
    await expect(page.locator('a[href="https://doi.org/10.1109/SMC63593.2026.11788984"]')).toBeVisible();

    for (const figSrc of [
      '/images/research/ammr-bench-fig2.webp',
      '/images/research/csc-2026-fig1.webp',
      '/images/research/ieee-smc-2026-fig1.webp',
    ]) {
      const figImg = page.locator(`img[src="${figSrc}"]`);
      await expect(figImg).toBeVisible();
      await expect
        .poll(() => figImg.evaluate((el) => el.naturalWidth))
        .toBeGreaterThan(0);
    }

    await page.getByRole('button', { name: /已发表.*\(2\)/ }).click();
    await expect(page.locator('[data-rg-id]')).toHaveCount(2);
    await page.getByRole('button', { name: /在投.*\(1\)/ }).click();
    await expect(page.locator('[data-rg-id]')).toHaveCount(1);
    await page.getByRole('button', { name: /全部.*\(3\)/ }).click();
    await expect(page.locator('[data-rg-id]')).toHaveCount(3);
  });

  test('6. Academic CV prints cleanly with links visible and chrome hidden', async ({ page }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto('/cv/', { waitUntil: 'load' });

    await expect(
      page.locator('.cv-sheet a[href="https://doi.org/10.1007/978-981-92-5712-6_28"]').first()
    ).toBeVisible();
    await expect(page.locator('.cv-sheet a[href="mailto:jiancuozhaxi@bistu.edu.cn"]')).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('header[data-site-header]')).toBeHidden();
    await expect(page.locator('footer[data-site-footer]')).toBeHidden();
    await expect(page.locator('.cv-sheet')).toBeVisible();
  });

  test('7. Generative Footer hydrates on scroll, settles with verified links, and supports Resample', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/research/', { waitUntil: 'load' });

    const footer = page.locator('[data-site-footer]');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeVisible();
    await expect(footer).toHaveAttribute('data-footer-settled', 'true', { timeout: 10_000 });

    await expect(footer.locator('a[href="https://github.com/ZXJC-niusile"]')).toBeVisible();
    await expect(footer.locator('a[href*="scholar.google.com"]')).toBeVisible();
    await expect(footer.locator('a[href="mailto:jiancuozhaxi@bistu.edu.cn"]')).toBeVisible();
    await expect(footer.locator('a[href="mailto:2632590648@qq.com"]')).toBeVisible();

    await footer.getByRole('button', { name: /Resample|重新采样/i }).click();
    await expect(footer).toHaveAttribute('data-footer-settled', 'false');
  });

  test('8. keyboard navigation and prefers-reduced-motion work cleanly', async ({ browser }) => {
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.goto('/home/', { waitUntil: 'load' });
    await mobilePage.locator('#mobile-menu-toggle').click();
    await expect(mobilePage.locator('#mobile-nav-drawer')).toBeVisible();
    await mobilePage.keyboard.press('Escape');
    await expect(mobilePage.locator('#mobile-nav-drawer')).toBeHidden();
    await mobileCtx.close();

    const reducedCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const reducedPage = await reducedCtx.newPage();
    const errors = [];
    reducedPage.on('pageerror', (e) => errors.push(e.message));
    for (const route of ['/home/', '/research/', '/life/']) {
      await reducedPage.goto(route, { waitUntil: 'load' });
    }
    await expect(reducedPage.locator('#particles-container canvas')).toHaveCount(0);
    expect(errors).toEqual([]);
    await reducedCtx.close();
  });
});
