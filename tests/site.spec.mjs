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
  '/en/projects/offerget/',
  '/en/research/',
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
          : ['/', '/home/', '/projects/', '/projects/offerget/', '/research/', '/life/', '/cv/', '/en/'];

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

    // Stage 1: Colorful Smoke WebGL fluid canvas + PRESS START
    await expect(page.locator('#background')).toBeVisible();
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
    await expect(page.locator('#card a[href="/research/"]')).toBeVisible();
    await expect(page.locator('#card a[href="/life/"]')).toBeVisible();
    await expect(page.locator('#card a[href="/en/cv/"]')).toBeVisible();
  });

  test('Restored Three.js GPGPU particle ring overlay mounts on content pages and stays off Academic CV & Projects Studio', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of ['/home/']) {
      await page.goto(route, { waitUntil: 'networkidle' });
      const particleCanvas = page.locator('#particles-container canvas');
      await expect(particleCanvas, `Particles canvas on ${route}`).toHaveCount(1);
    }

    // Formal Academic CV (/cv/), Research Gallery (/research/), Life Collage (/life/), and Projects Studio (/projects/) stay clean without WebGL particle overlay
    for (const cleanRoute of ['/cv/', '/research/', '/life/', '/projects/']) {
      await page.goto(cleanRoute, { waitUntil: 'networkidle' });
      await expect(page.locator('#particles-container')).toHaveCount(0);
    }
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
    await expect(page.locator('#site-panorama a[href="/projects/start-mllm/"]').first()).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/research/"]').first()).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/projects/#open-source"]').first()).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/life/"]').first()).toBeVisible();
    await expect(page.locator('#site-panorama a[href="/en/cv/"]').first()).toBeVisible();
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

  test('Research Gallery displays 3 authentic papers with accurate states, real figure, filter & kinetic controls', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/research/', { waitUntil: 'networkidle' });

    // All 3 official paper links & titles
    await expect(page.locator('a[href="https://openreview.net/forum?id=rEcjpz94qa"]')).toBeVisible();
    await expect(page.locator('a[href="https://doi.org/10.1007/978-981-92-5712-6_28"]')).toBeVisible();
    await expect(page.locator('a[href="https://doi.org/10.1109/SMC63593.2026.11788984"]')).toBeVisible();

    // All 3 real paper figures load cleanly as crisp WebP
    for (const figSrc of [
      '/images/research/ammr-bench-fig2.webp',
      '/images/research/csc-2026-fig1.webp',
      '/images/research/ieee-smc-2026-fig1.webp',
    ]) {
      const figImg = page.locator(`img[src="${figSrc}"]`);
      await expect(figImg).toBeVisible();
      expect(await figImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    }

    // No pause-motion button inside Research Gallery main content (always moving)
    await expect(page.locator('main').getByRole('button', { name: /暂停动效|Pause Motion/i })).toHaveCount(0);

    // Accurate counts: Published (2), Under Review (1); no empty Reading Notes tab
    await expect(page.getByRole('button', { name: /已发表.*\(2\)/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /在投.*\(1\)/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /阅读笔记/ })).toHaveCount(0);

    // Filter switching
    await page.getByRole('button', { name: /已发表.*\(2\)/ }).click();
    await expect(page.locator('[data-rg-id]')).toHaveCount(2);
    await page.getByRole('button', { name: /在投.*\(1\)/ }).click();
    await expect(page.locator('[data-rg-id]')).toHaveCount(1);
    await page.getByRole('button', { name: /全部.*\(3\)/ }).click();
    await expect(page.locator('[data-rg-id]')).toHaveCount(3);
  });

  test('Open Source 3D Constellation renders interactive sculptures, PR foldouts, and collapsible Observatory drawer', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Direct visit to /projects/ renders 3D constellation stage and interactive org -> project -> PR hierarchy
    await page.goto('/projects/', { waitUntil: 'networkidle' });
    await expect(page.locator('#constellation-stage')).toBeVisible();
    await expect(page.locator('#constellation-stage canvas')).toHaveCount(1);

    // Click Datawhale label -> enters theater focus -> reveals start-mllm -> unfolds PR flip-cards
    await page.getByRole('button', { name: 'Datawhale', exact: true }).click();
    await expect(page.getByRole('button', { name: /Start-MLLM/i })).toBeVisible();
    await page.getByRole('button', { name: /Start-MLLM/i }).click();
    await expect(page.locator('.constellation-flip-card').first()).toBeVisible();

    // Esc steps back cleanly
    await page.keyboard.press('Escape');
    await expect(page.locator('.constellation-flip-card')).toHaveCount(0);

    // 2. /open-source/ redirects to /projects/#open-source and auto-opens Observatory drawer with fixed language share
    await page.goto('/open-source/', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/projects\/#open-source$/);

    const explorer = page.locator('#contribution-explorer');
    await expect(explorer.getByText('BUPT-GAMMA/GammaGL').first()).toBeVisible();
    await expect(explorer.getByText('stepfun-ai/Step-Code').first()).toBeVisible();
    await expect(explorer.getByText(/共同作者/).first()).toBeVisible();

    // Verify language share is NOT multiplied by 100 twice (e.g. 76.5%, never 7653%)
    const drawerText = await page.locator('[role="dialog"]').innerText();
    expect(drawerText).toMatch(/\b\d{1,2}\.\d%/);
    expect(drawerText).not.toMatch(/\b\d{3,}(?:\.\d+)?%/);

    await page.getByRole('tab', { name: '代码增删 (+/-)' }).click();
    await expect(page.getByText('已合并公开 PR 代码增删行数趋势')).toBeVisible();

    await explorer.getByRole('button', { name: '已关闭未合并' }).click();
    await expect(explorer.getByText(/已关闭未合并/).first()).toBeVisible();
  });

  test('Datawhale 3D sculpture supports free Arcball drag rotation, inertia persistence, double-click reset, and click disambiguation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/projects/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);

    const canvas = page.locator('#constellation-stage canvas');
    await expect(canvas).toBeVisible();

    // Locate Datawhale center from its floating label (sculpture sits right above the label)
    const labelBox = await page.getByRole('button', { name: 'Datawhale', exact: true }).boundingBox();
    expect(labelBox).not.toBeNull();
    const dwX = labelBox.x + labelBox.width / 2;
    const dwY = labelBox.y - 75;

    const initialQuat = await canvas.getAttribute('data-dw-quat');
    expect(initialQuat).toBeTruthy();

    // 1. Hovering Datawhale displays grab cursor
    await page.mouse.move(dwX, dwY);
    await page.waitForTimeout(100);
    const hoverCursor = await canvas.evaluate((el) => el.style.cursor);
    expect(hoverCursor).toBe('grab');

    // 2. Horizontal + vertical drag far outside sculpture rotates 3D orientation WITHOUT triggering org focus
    await page.mouse.down();
    await page.mouse.move(dwX + 260, dwY + 60, { steps: 14 });
    await page.mouse.up();
    // Wait for gentle release inertia to decay to rest
    await page.waitForTimeout(1400);

    const rotatedQuat = await canvas.getAttribute('data-dw-quat');
    expect(rotatedQuat).not.toBe(initialQuat);
    // Must NOT have triggered org focus during drag
    await expect(page.getByRole('button', { name: /Start-MLLM/i })).toHaveCount(0);

    // 3. Wait 600ms after inertia settles — automatic float must NOT reset or overwrite user's chosen orientation
    await page.waitForTimeout(600);
    const persistedQuat = await canvas.getAttribute('data-dw-quat');
    expect(persistedQuat).toBe(rotatedQuat);

    // 4. Double-click Datawhale sculpture smoothly resets back to default orientation WITHOUT triggering org focus
    await page.mouse.click(dwX, dwY);
    await page.waitForTimeout(90);
    await page.mouse.click(dwX, dwY);
    await page.waitForTimeout(1200);

    const resetQuat = await canvas.getAttribute('data-dw-quat');
    expect(resetQuat).toBe(initialQuat);
    await expect(page.getByRole('button', { name: /Start-MLLM/i })).toHaveCount(0);

    // 5. Single-click Datawhale sculpture triggers normal org focus after disambiguation window
    await page.mouse.click(dwX, dwY);
    await page.waitForTimeout(450);
    await expect(page.getByRole('button', { name: /Start-MLLM/i })).toBeVisible();
  });

  test('Academic CV prints cleanly in print media mode with clickable links and hidden chrome', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto('/cv/', { waitUntil: 'networkidle' });
    await expect(page.locator('.cv-sheet a[href="https://doi.org/10.1007/978-981-92-5712-6_28"]').first()).toBeVisible();
    await expect(page.locator('.cv-sheet a[href="mailto:jiancuozhaxi@bistu.edu.cn"]')).toBeVisible();

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('header[data-site-header]')).toBeHidden();
    await expect(page.locator('footer[data-site-footer]')).toBeHidden();
    await expect(page.locator('#cv-print-btn')).toHaveCount(0);
    await expect(page.locator('.cv-sheet')).toBeVisible();
  });

  test('CV defaults to English on first visit, persists manual preference independently, and respects direct URLs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Fresh visit from a Chinese page: in-site CV link defaults to /en/cv/
    await page.goto('/home/', { waitUntil: 'networkidle' });
    await page.evaluate(() => window.localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('header nav a[data-cv-link="true"]').click();
    await expect(page).toHaveURL(/\/en\/cv\/$/);
    await expect(page.locator('.cv-sheet')).toContainText(
      'I am interested in research on Multimodal AI and Agentic Systems, and I am also exploring Efficient AI.'
    );

    // 2. Direct URL access to /cv/ is respected without forced redirect
    await page.goto('/cv/', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/cv\/$/);
    await expect(page.locator('.cv-sheet')).toContainText(
      '我对多模态人工智能与智能体系统的研究感兴趣，同时也在学习高效人工智能（Efficient AI）。'
    );

    // 3. Manually switching to ZH on /en/cv/ saves preference = 'zh'
    await page.goto('/en/cv/', { waitUntil: 'networkidle' });
    await page.locator('header a[data-lang-switch="zh"]').first().click();
    await expect(page).toHaveURL(/\/cv\/$/);
    expect(await page.evaluate(() => window.localStorage.getItem('cv-lang-pref'))).toBe('zh');

    // 4. Subsequent in-site CV visit respects saved 'zh' preference
    await page.goto('/research/', { waitUntil: 'networkidle' });
    await page.locator('header nav a[data-cv-link="true"]').click();
    await expect(page).toHaveURL(/\/cv\/$/);

    // 5. Direct URL access to /en/cv/ still stays on /en/cv/ even when pref is 'zh'
    await page.goto('/en/cv/', { waitUntil: 'networkidle' });
    await expect(page).toHaveURL(/\/en\/cv\/$/);

    // 6. Switching language on another page (/research/) does NOT overwrite cv-lang-pref
    await page.goto('/research/', { waitUntil: 'networkidle' });
    await page.locator('header a[data-lang-switch="en"]').first().click();
    await expect(page).toHaveURL(/\/en\/research\/$/);
    expect(await page.evaluate(() => window.localStorage.getItem('cv-lang-pref'))).toBe('zh');

    // 7. Manually switching back to EN on /cv/ updates preference to 'en'
    await page.goto('/cv/', { waitUntil: 'networkidle' });
    await page.locator('header a[data-lang-switch="en"]').first().click();
    await expect(page).toHaveURL(/\/en\/cv\/$/);
    expect(await page.evaluate(() => window.localStorage.getItem('cv-lang-pref'))).toBe('en');
  });

  test('Global Header scroll state machine, brand favicons & Generative Sports Editorial Footer work cleanly', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/research/', { waitUntil: 'networkidle' });

    // 1. Brand icons & multi-size favicons (no obsolete favicon.svg)
    await expect(page.locator('link[href="/favicon.svg"]')).toHaveCount(0);
    await expect(page.locator('link[href="/favicon.ico"]')).toHaveCount(1);
    await expect(page.locator('link[href="/icons/favicon-32.png"]')).toHaveCount(1);
    await expect(page.locator('link[href="/icons/apple-touch-icon.png"]')).toHaveCount(1);

    // 2. Minimal Editorial Header: avatar visible, no numeric prefixes, no Portal pill, 4-state scroll
    const header = page.locator('[data-site-header]');
    await expect(header).toHaveAttribute('data-header-state', 'top');
    const avatarImg = header.locator('img[src="/icons/brand-avatar-256.webp"]');
    await expect(avatarImg).toBeVisible();
    expect(await avatarImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(header.locator('nav')).not.toContainText('01');
    await expect(header.getByRole('link', { name: /落地页|Portal/i })).toHaveCount(0);

    // Scroll down -> hidden, scroll up -> scrolled, scroll to top -> top
    await page.evaluate(() => window.scrollTo(0, 420));
    await page.waitForTimeout(220);
    await expect(header).toHaveAttribute('data-header-state', 'hidden');

    await page.evaluate(() => window.scrollTo(0, 260));
    await page.waitForTimeout(220);
    await expect(header).toHaveAttribute('data-header-state', 'scrolled');

    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(220);
    await expect(header).toHaveAttribute('data-header-state', 'top');

    // 3. Token-Streaming Generative Footer: reveal, Resample restarts stream cleanly, verified links only
    const footer = page.locator('[data-site-footer]');
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeVisible();

    // Wait for streaming + football dot impact to complete cleanly (~4.6s)
    await expect(footer).toHaveAttribute('data-footer-settled', 'true', { timeout: 7000 });
    await expect(footer.getByText('松', { exact: true })).toBeVisible();
    await expect(footer.getByText('鹤', { exact: true })).toBeVisible();
    await expect(footer.getByText('猫', { exact: true })).toBeVisible();
    await expect(footer.getByText('院', { exact: true })).toBeVisible();
    await expect(footer.getByText(/I've/)).toBeVisible();

    // Verified real links only; zero debug headers or Astro bloat
    await expect(footer.locator('a[href="https://github.com/ZXJC-niusile"]')).toBeVisible();
    await expect(footer.locator('a[href*="scholar.google.com"]')).toBeVisible();
    await expect(footer.locator('a[href="mailto:jiancuozhaxi@bistu.edu.cn"]')).toBeVisible();
    await expect(footer.locator('a[href="mailto:2632590648@qq.com"]')).toBeVisible();
    await expect(footer).not.toContainText('Built with Astro');
    await expect(footer).not.toContainText('NEXT-TOKEN');
    await expect(footer).not.toContainText('AGENTIC RL ROLLOUT');

    // Resample restarts the live token stream (settled resets to false)
    await footer.getByRole('button', { name: /Resample|重新采样/i }).click();
    await expect(footer).toHaveAttribute('data-footer-settled', 'false');
  });

  test('Life page renders 39-photo Messi & Argentina irregular collage with kinetic Loading... centerpiece', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/life/', { waitUntil: 'networkidle' });

    await expect(page.locator('[data-life-collage]')).toBeVisible();
    await expect(page.locator('[data-life-photo]')).toHaveCount(39);
    await expect(page.getByRole('heading', { name: 'Loading...' })).toBeVisible();

    // Verify first batch of eager photos loaded cleanly
    const firstImg = page.locator('[data-life-photo="messi-01"] img');
    await expect(firstImg).toBeVisible();
    expect(await firstImg.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);

    // Zero horizontal overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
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
    await expect(page.locator('#studio-hero-title')).toBeVisible();
    await expect(page.locator('#particles-container canvas')).toHaveCount(0);
    expect(errors).toEqual([]);
    await context.close();
  });
});
