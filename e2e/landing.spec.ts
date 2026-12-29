import {expect, test} from '@playwright/test';
import {
  expectHeaderControlsWithinViewport,
  expectNoHorizontalOverflow,
  expectNoSeriousA11yViolations,
  trackUnexpectedErrors,
} from './helpers';

const FAQ_LIGHT_BG = 'rgb(247, 245, 239)';
const FAQ_DARK_BG = 'rgb(16, 35, 40)';

test('loads /landing cleanly without runtime errors or mentor requests', async ({
  page,
}) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  let mentorRequests = 0;

  await page.route('**/api/mentor', async (route) => {
    mentorRequests += 1;
    await route.abort();
  });

  await page.goto('/landing');
  await expect(page.locator('.fm-landing')).toBeVisible();
  await expect(page.getByRole('heading', {level: 1})).toBeVisible();
  await expect(page.locator('.fm-flow-card')).toHaveCount(5);
  await expect(page.locator('#faq')).toBeVisible();

  runtimeErrors.expectNoErrors();
  expect(mentorRequests).toBe(0);
});

test('keeps language and theme toggles independent from workspace storage', async ({
  page,
}) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await page.addInitScript(() => {
    window.localStorage.setItem('finmentor_language', 'en');
    window.localStorage.setItem('finmentor_theme', 'dark');
  });

  await page.goto('/landing');
  const landing = page.locator('.fm-landing');
  const faq = page.locator('#faq');
  const themeButton = page.getByRole('button', {
    name: 'Switch between dark and light theme',
  });

  await expect(landing).toHaveAttribute('data-landing-theme', 'dark');
  await expect(faq).toHaveClass(/fm-landing-light/);
  await expect
    .poll(() => faq.evaluate((el) => getComputedStyle(el).backgroundColor))
    .toBe(FAQ_LIGHT_BG);
  expect(
    await page.evaluate(() => ({
      keys: Object.keys(window.localStorage).sort(),
      workspaceLanguage: window.localStorage.getItem('finmentor_language'),
      workspaceTheme: window.localStorage.getItem('finmentor_theme'),
      landingLanguage: window.localStorage.getItem(
        'finmentor_landing_language',
      ),
      landingTheme: window.localStorage.getItem('finmentor_landing_theme'),
    })),
  ).toEqual({
    keys: ['finmentor_language', 'finmentor_theme'],
    workspaceLanguage: 'en',
    workspaceTheme: 'dark',
    landingLanguage: null,
    landingTheme: null,
  });

  await themeButton.click();
  await expect(landing).toHaveAttribute('data-landing-theme', 'light');
  await expect(landing).toHaveClass(/fm-landing--light/);
  await expect(themeButton).toHaveAttribute('aria-pressed', 'true');
  await expect(themeButton.locator('svg')).toHaveClass(/lucide-moon/);
  await expect(faq).toHaveClass(/fm-landing-dark/);
  await expect
    .poll(() => faq.evaluate((el) => getComputedStyle(el).backgroundColor))
    .toBe(FAQ_DARK_BG);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(
    await page.evaluate(() => ({
      keys: Object.keys(window.localStorage).sort(),
      workspaceLanguage: window.localStorage.getItem('finmentor_language'),
      workspaceTheme: window.localStorage.getItem('finmentor_theme'),
      landingLanguage: window.localStorage.getItem(
        'finmentor_landing_language',
      ),
      landingTheme: window.localStorage.getItem('finmentor_landing_theme'),
    })),
  ).toEqual({
    keys: [
      'finmentor_landing_theme',
      'finmentor_language',
      'finmentor_theme',
    ],
    workspaceLanguage: 'en',
    workspaceTheme: 'dark',
    landingLanguage: null,
    landingTheme: 'light',
  });

  await page
    .getByRole('group', {name: 'Language'})
    .getByRole('button', {name: 'ES', exact: true})
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(landing).toHaveAttribute('data-landing-theme', 'light');
  await expect(themeButton).toHaveCount(0);
  const spanishThemeButton = page.getByRole('button', {
    name: 'Cambiar entre tema oscuro y claro',
  });
  await expect(spanishThemeButton).toHaveAttribute('aria-pressed', 'true');
  expect(
    await page.evaluate(() => ({
      keys: Object.keys(window.localStorage).sort(),
      workspaceLanguage: window.localStorage.getItem('finmentor_language'),
      workspaceTheme: window.localStorage.getItem('finmentor_theme'),
      landingLanguage: window.localStorage.getItem(
        'finmentor_landing_language',
      ),
      landingTheme: window.localStorage.getItem('finmentor_landing_theme'),
    })),
  ).toEqual({
    keys: [
      'finmentor_landing_language',
      'finmentor_landing_theme',
      'finmentor_language',
      'finmentor_theme',
    ],
    workspaceLanguage: 'en',
    workspaceTheme: 'dark',
    landingLanguage: 'es',
    landingTheme: 'light',
  });

  await page.reload();
  await expect(landing).toHaveAttribute('data-landing-theme', 'light');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(
    page.getByRole('button', {name: 'Cambiar entre tema oscuro y claro'}),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect
    .poll(() => page.locator('#faq').evaluate((el) => getComputedStyle(el).backgroundColor))
    .toBe(FAQ_DARK_BG);

  await page
    .getByRole('group', {name: 'Idioma'})
    .getByRole('button', {name: 'EN', exact: true})
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(landing).toHaveAttribute('data-landing-theme', 'light');

  await page
    .getByRole('button', {name: 'Switch between dark and light theme'})
    .click();
  await expect(landing).toHaveAttribute('data-landing-theme', 'dark');
  await expect(landing).not.toHaveClass(/fm-landing--light/);
  await expect(page.locator('#faq')).toHaveClass(/fm-landing-light/);
  await expect
    .poll(() =>
      page.locator('#faq').evaluate((el) => getComputedStyle(el).backgroundColor),
    )
    .toBe(FAQ_LIGHT_BG);
  expect(
    await page.evaluate(() => ({
      workspaceLanguage: window.localStorage.getItem('finmentor_language'),
      workspaceTheme: window.localStorage.getItem('finmentor_theme'),
      landingLanguage: window.localStorage.getItem(
        'finmentor_landing_language',
      ),
      landingTheme: window.localStorage.getItem('finmentor_landing_theme'),
    })),
  ).toEqual({
    workspaceLanguage: 'en',
    workspaceTheme: 'dark',
    landingLanguage: 'en',
    landingTheme: 'dark',
  });

  runtimeErrors.expectNoErrors();
});

test('has zero horizontal overflow across ES and EN, dark and light', async ({
  page,
}) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await page.goto('/landing');
  await expect(page.locator('.fm-landing')).toBeVisible();

  await expectNoHorizontalOverflow(page);

  await page
    .getByRole('group', {name: 'Language'})
    .getByRole('button', {name: 'ES', exact: true})
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expectNoHorizontalOverflow(page);

  await page
    .getByRole('button', {name: 'Cambiar entre tema oscuro y claro'})
    .click();
  await expect(page.locator('.fm-landing')).toHaveAttribute(
    'data-landing-theme',
    'light',
  );
  await expectNoHorizontalOverflow(page);

  await page
    .getByRole('group', {name: 'Idioma'})
    .getByRole('button', {name: 'EN', exact: true})
    .click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.fm-landing')).toHaveAttribute(
    'data-landing-theme',
    'light',
  );
  await expectNoHorizontalOverflow(page);

  runtimeErrors.expectNoErrors();
});

test('shows an install action in the header and opens an honest platform guide', async ({
  page,
}, testInfo) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/landing');
  await expect(page.locator('.fm-landing')).toBeVisible();
  await expectHeaderControlsWithinViewport(page, 'header.fm-landing-header');
  await expectNoHorizontalOverflow(page);

  const header = page.locator('header.fm-landing-header');
  const installButton = header.getByRole('button', {
    name: /^(Install app|Instalar app)$/,
  });
  await expect(installButton).toBeVisible();
  await expect(installButton.locator('svg.lucide-download')).toBeVisible();
  await expect(header.locator('a[href="/app"]')).toBeVisible();
  if (testInfo.project.name === 'desktop-chromium') {
    await expect(header.getByRole('link', {name: /Try demo|Probar demo/})).toBeVisible();
  }

  await installButton.click();
  const guideDialog = page.getByRole('dialog', {
    name: /Install FinMentor|Instalar FinMentor/,
  });
  await expect(guideDialog).toBeVisible();
  await expect(guideDialog).toContainText(
    /address bar|browser menu|barra de direcciones|menú del navegador|Safari|Chrome/i,
  );
  await expect(guideDialog).toContainText(
    /saved on this device|guardado en este equipo/i,
  );
  await expectNoSeriousA11yViolations(page, 'landing install guide');
  await page.keyboard.press('Escape');
  await expect(guideDialog).toBeHidden();

  await page
    .getByRole('button', {name: 'Switch between dark and light theme'})
    .click();
  await expect(page.locator('.fm-landing')).toHaveAttribute(
    'data-landing-theme',
    'light',
  );
  await installButton.click();
  await expect(guideDialog).toBeVisible();
  await expectNoSeriousA11yViolations(page, 'landing install guide light');
  await page.keyboard.press('Escape');
  await expect(guideDialog).toBeHidden();

  await page
    .getByRole('group', {name: 'Language'})
    .getByRole('button', {name: 'ES', exact: true})
    .click();
  const spanishInstallButton = header.getByRole('button', {name: 'Instalar app'});
  await expect(spanishInstallButton).toBeVisible();
  await expect(header.locator('a[href="/app"]')).toBeVisible();
  await expectHeaderControlsWithinViewport(page, 'header.fm-landing-header');
  await expectNoHorizontalOverflow(page);

  await spanishInstallButton.click();
  const spanishGuideDialog = page.getByRole('dialog', {
    name: 'Instalar FinMentor',
  });
  await expect(spanishGuideDialog).toBeVisible();
  await expect(spanishGuideDialog).toContainText(
    /barra de direcciones|menú del navegador|Safari|Chrome/i,
  );
  await page.keyboard.press('Escape');
  await expect(spanishGuideDialog).toBeHidden();

  runtimeErrors.expectNoErrors();
});

test('shows pending install status until appinstalled and offers clear steps after timeout', async ({
  page,
}, testInfo) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/landing');
  await expect(page.locator('.fm-landing')).toBeVisible();

  const header = page.locator('header.fm-landing-header');
  const installButton = header.getByRole('button', {name: 'Install app'});
  await expect(installButton).toBeVisible();

  await page.clock.install();
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt');
    Object.defineProperties(event, {
      prompt: {value: () => Promise.resolve()},
      userChoice: {
        value: Promise.resolve({outcome: 'accepted', platform: 'web'}),
      },
    });
    window.dispatchEvent(event);
  });

  await installButton.click();

  const pending = header.getByRole('status', {name: 'Installing...'});
  await expect(pending).toBeVisible();
  await expect(pending.locator('svg')).toBeVisible();
  await expect(pending.locator('svg.lucide-check')).toHaveCount(0);
  await expect(header.locator('svg.lucide-check')).toHaveCount(0);
  if (testInfo.project.name === 'desktop-chromium') {
    await expect(pending).toContainText('Installing...');
  }

  await page.clock.runFor(12000);

  const unconfirmedButton = header.getByRole('button', {
    name: 'Not installed? See steps',
  });
  await expect(unconfirmedButton).toBeVisible();
  await expect(header.getByRole('status')).toHaveCount(0);
  await expect(header.locator('svg.lucide-check')).toHaveCount(0);
  await expect(unconfirmedButton.locator('svg')).toBeVisible();

  await unconfirmedButton.click();
  const guideDialog = page.getByRole('dialog', {name: 'Install FinMentor'});
  await expect(guideDialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(guideDialog).toBeHidden();

  await page.evaluate(() => {
    window.dispatchEvent(new Event('appinstalled'));
  });
  const installedStatus = header.getByRole('status', {name: 'Installed'});
  await expect(installedStatus).toBeVisible();
  await expect(installedStatus.locator('svg.lucide-check')).toBeVisible();

  runtimeErrors.expectNoErrors();
});

test('shows honest Android Chrome guidance instead of webpage download steps', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-360', 'Android Chrome guidance check');
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/landing');
  await expect(page.locator('.fm-landing')).toBeVisible();

  const header = page.locator('header.fm-landing-header');
  await header.getByRole('button', {name: 'Install app'}).click();
  const englishGuide = page.getByRole('dialog', {name: 'Install FinMentor'});
  await expect(englishGuide).toBeVisible();
  await expect(englishGuide).toContainText(/Open this page directly in Chrome/i);
  await expect(englishGuide).toContainText(/Google Search app tab/i);
  await expect(englishGuide).toContainText(/three-dot menu/i);
  await expect(englishGuide).toContainText(/"Install app" or "Add to Home screen"/);
  await expect(englishGuide).toContainText(
    /Do not tap the top download arrow \("Download webpage"\)/i,
  );
  await expect(englishGuide).toContainText(/\.mhtml/);
  await expect(englishGuide).toContainText(/does not install FinMentor/i);
  await expect(englishGuide).toContainText(/app drawer/i);
  await page.keyboard.press('Escape');
  await expect(englishGuide).toBeHidden();

  await page
    .getByRole('group', {name: 'Language'})
    .getByRole('button', {name: 'ES', exact: true})
    .click();
  const spanishButton = header.getByRole('button', {name: 'Instalar app'});
  await expect(spanishButton).toBeVisible();
  await spanishButton.click();
  const spanishGuide = page.getByRole('dialog', {name: 'Instalar FinMentor'});
  await expect(spanishGuide).toBeVisible();
  await expect(spanishGuide).toContainText(/directamente en Chrome/i);
  await expect(spanishGuide).toContainText(/app de Google/i);
  await expect(spanishGuide).toContainText(/menú de tres puntos/i);
  await expect(spanishGuide).toContainText(
    /"Instalar app" o "Agregar a pantalla de inicio"/,
  );
  await expect(spanishGuide).toContainText(
    /flecha de descarga de arriba \("Descargar página"\)/i,
  );
  await expect(spanishGuide).toContainText(/\.mhtml/);
  await expect(spanishGuide).toContainText(/no instala FinMentor/i);
  await expect(spanishGuide).toContainText(/cajón de apps/i);
  await page.keyboard.press('Escape');
  await expect(spanishGuide).toBeHidden();
});

test.describe('reduced motion', () => {
  test.use({reducedMotion: 'reduce'});

  test('settles all five live flows and the pipeline immediately', async ({
    page,
  }) => {
    const runtimeErrors = trackUnexpectedErrors(page);
    await page.goto('/landing');

    const cards = page.locator('.fm-flow-card');
    await expect(cards).toHaveCount(5);
    await expect
      .poll(() =>
        cards.evaluateAll((nodes) =>
          nodes.filter((node) => node.classList.contains('fm-flow-settled'))
            .length,
        ),
      )
      .toBe(5);

    const paycheck = page.locator('#flows article', {
      has: page.locator('#paycheck-flow-title'),
    });
    await expect(paycheck).toContainText('$1,535.77');
    await expect
      .poll(() =>
        page
          .locator('.fm-paycheck-progress')
          .evaluate((el) => getComputedStyle(el).animationName),
      )
      .toBe('none');

    const importFlow = page.locator('#flows article', {
      has: page.locator('#import-flow-title'),
    });
    await expect(importFlow).toHaveClass(/fm-flow-settled/);
    await expect
      .poll(() =>
        page
          .locator('.fm-import-redacted')
          .evaluate((el) => getComputedStyle(el).visibility),
      )
      .toBe('visible');
    expect(
      await page
        .locator('.fm-import-original')
        .evaluate((el) => getComputedStyle(el).visibility),
    ).toBe('hidden');
    expect(
      await page
        .locator('.fm-import-stamp')
        .evaluate((el) => getComputedStyle(el).visibility),
    ).toBe('visible');

    const tutorFlow = page.locator('#flows article', {
      has: page.locator('#tutor-flow-title'),
    });
    await expect(tutorFlow).toHaveClass(/fm-flow-settled/);
    expect(
      await page
        .locator('.fm-tutor-thinking')
        .evaluate((el) => getComputedStyle(el).visibility),
    ).toBe('hidden');
    expect(
      await page
        .locator('.fm-tutor-question')
        .evaluate((el) => getComputedStyle(el).clipPath),
    ).toBe('none');

    const debtFlow = page.locator('#flows article', {
      has: page.locator('#debt-flow-title'),
    });
    await expect(debtFlow).toHaveClass(/fm-flow-settled/);
    await expect(debtFlow).toContainText('$1,499.80');
    await expect(debtFlow).toContainText('30 months');
    await expect
      .poll(() =>
        page
          .locator('.fm-debt-beam')
          .evaluate((el) => getComputedStyle(el).opacity),
      )
      .toBe('0');

    const envelopesFlow = page.locator('#flows article', {
      has: page.locator('#envelopes-flow-title'),
    });
    await expect(envelopesFlow).toHaveClass(/fm-flow-settled/);
    await expect(envelopesFlow).toContainText('61.7%');
    await expect(envelopesFlow).toContainText('$1,150.00');
    await expect
      .poll(() =>
        page
          .locator('.fm-envelope-bar')
          .first()
          .evaluate((el) => getComputedStyle(el).animationName),
      )
      .toBe('none');

    const pipeline = page.getByRole('group', {
      name: /Data path: your data, exact engine, budget, Tutor, decision/,
    });
    await expect(pipeline).toHaveClass(/fm-flow-settled/);
    await expect(pipeline.locator('.fm-pipeline-node')).toHaveCount(5);
    await expect
      .poll(() =>
        pipeline
          .locator('.fm-pipeline-beam')
          .evaluate((el) => getComputedStyle(el).animationName),
      )
      .toBe('none');
    expect(
      await pipeline
        .locator('.fm-pipeline-beam')
        .evaluate((el) => getComputedStyle(el).opacity),
    ).toBe('1');

    runtimeErrors.expectNoErrors();
  });
});

test('passes axe WCAG 2.1 AA in dark and light with the inverted FAQ band', async ({
  page,
}) => {
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/landing');
  await expect(page.locator('.fm-landing')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);

  await expect(page.locator('#faq')).toHaveClass(/fm-landing-light/);
  await expectNoSeriousA11yViolations(page, 'landing dark');

  await page
    .getByRole('button', {name: 'Switch between dark and light theme'})
    .click();
  await expect(page.locator('.fm-landing')).toHaveClass(/fm-landing--light/);
  await expect(page.locator('#faq')).toHaveClass(/fm-landing-dark/);
  await expectNoSeriousA11yViolations(page, 'landing light');
});

test('switches walkthrough video poster, source, and captions track with ES | EN toggle', async ({
  page,
}) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/landing');

  const video = page.locator('#walkthrough video');
  const source = video.locator('source');
  const track = video.locator('track');

  await expect(video).toHaveAttribute('poster', '/launch/finmentor-poster.jpg');
  await expect(source).toHaveAttribute('src', '/launch/finmentor-hero-loop.mp4');
  await expect(track).toHaveAttribute('src', '/launch/finmentor-captions-en.vtt');
  await expect(track).toHaveAttribute('srclang', 'en');

  await page
    .getByRole('group', {name: 'Language'})
    .getByRole('button', {name: 'ES', exact: true})
    .click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(video).toHaveAttribute('poster', '/launch/finmentor-poster-es.jpg');
  await expect(source).toHaveAttribute('src', '/launch/finmentor-hero-loop-es.mp4');
  await expect(track).toHaveAttribute('src', '/launch/finmentor-captions-es.vtt');
  await expect(track).toHaveAttribute('srclang', 'es');

  await page
    .getByRole('group', {name: 'Idioma'})
    .getByRole('button', {name: 'EN', exact: true})
    .click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(video).toHaveAttribute('poster', '/launch/finmentor-poster.jpg');
  await expect(source).toHaveAttribute('src', '/launch/finmentor-hero-loop.mp4');
  await expect(track).toHaveAttribute('src', '/launch/finmentor-captions-en.vtt');
  await expect(track).toHaveAttribute('srclang', 'en');

  runtimeErrors.expectNoErrors();
});

test('keeps walkthrough controls compact and collapses chapters and transcript by default', async ({
  page,
}) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await page.emulateMedia({reducedMotion: 'reduce'});
  await page.goto('/landing');

  const playButton = page.getByRole('button', {name: 'Play walkthrough'});
  await expect(playButton).toBeVisible();
  await expect(playButton).toHaveAttribute('title', 'Play walkthrough');
  await expect(playButton).toHaveCSS('width', '36px');
  await expect(playButton).toHaveCSS('height', '36px');
  expect((await playButton.textContent())?.trim()).toBe('');

  const captionsButton = page.getByRole('button', {name: 'Toggle captions'});
  await expect(captionsButton).toBeVisible();
  await expect(captionsButton).toHaveAttribute('aria-pressed', 'true');
  await expect(captionsButton).toHaveText('CC');
  await captionsButton.click();
  await expect(captionsButton).toHaveAttribute('aria-pressed', 'false');

  const toggle = page.getByRole('button', {name: 'Chapters & transcript'});
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(
    page.getByRole('heading', {name: 'Captions preview'}),
  ).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const panelId = await toggle.getAttribute('aria-controls');
  expect(panelId).toBeTruthy();
  const panel = page.locator(`[id="${panelId}"]`);
  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole('heading', {name: 'Captions preview'}),
  ).toBeVisible();

  const chapter = panel.getByRole('button', {
    name: /0:06.*Pay cycles and category budgets/,
  });
  await expect(chapter).toBeVisible();
  await chapter.click();
  await expect(
    page.locator('#walkthrough').getByText('0:06 / 0:20', {exact: true}),
  ).toBeVisible();

  await page
    .getByRole('group', {name: 'Language'})
    .getByRole('button', {name: 'ES', exact: true})
    .click();
  await expect(
    page.getByRole('button', {name: 'Capítulos y transcripción'}),
  ).toBeVisible();

  runtimeErrors.expectNoErrors();
});

test('loading /app never requests the LandingPage chunk', async ({page}) => {
  const landingChunkRequests: string[] = [];
  page.on('request', (request) => {
    if (/LandingPage/i.test(request.url())) {
      landingChunkRequests.push(request.url());
    }
  });

  await page.goto('/app');
  await expect(
    page.getByRole('button', {
      name: /Ana · Asalariada quincenal|Ana · Semi-monthly earner/,
    }),
  ).toBeVisible();
  await page.waitForLoadState('networkidle');

  expect(landingChunkRequests).toEqual([]);
});

test('new visitors at / see the landing page and can navigate to /app and back', async ({page}) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await page.goto('/');

  await expect(page.getByRole('heading', {level: 1})).toBeVisible();
  await expect(page.locator('header a[href="/app"]').first()).toBeVisible();

  await page.locator('header a[href="/app"]').first().click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(
    page.getByRole('button', {
      name: /Ana · Asalariada quincenal|Ana · Semi-monthly earner/,
    }),
  ).toBeVisible();

  const backToLanding = page.locator('a[href="/landing"]').first();
  if (!(await backToLanding.isVisible())) {
    await page.getByRole('button', {name: /abrir menú|open menu|menú|menu/i}).first().click();
  }
  await page.locator('a[href="/landing"]:visible').first().click();
  await expect(page).toHaveURL(/\/landing$/);
  await expect(page.getByRole('heading', {level: 1})).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/app$/);
  runtimeErrors.expectNoErrors();
});

test('returning users with a saved workspace skip landing at / but can visit /landing', async ({page}) => {
  const landingChunkRequests: string[] = [];
  page.on('request', (request) => {
    if (/LandingPage/i.test(request.url())) {
      landingChunkRequests.push(request.url());
    }
  });
  await page.addInitScript(() => {
    window.localStorage.setItem('finmentor_has_workspace', '1');
  });

  await page.goto('/');
  await expect(
    page.getByRole('button', {
      name: /Ana · Asalariada quincenal|Ana · Semi-monthly earner/,
    }),
  ).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(landingChunkRequests).toEqual([]);

  await page.goto('/landing');
  await expect(page.getByRole('heading', {level: 1})).toBeVisible();
});

test('standalone PWA display mode opens the app directly at /', async ({page}) => {
  await page.addInitScript(() => {
    const origMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      if (query === '(display-mode: standalone)') {
        return {
          matches: true,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        } as MediaQueryList;
      }
      return origMatchMedia(query);
    };
  });

  await page.goto('/');
  await expect(
    page.getByRole('button', {
      name: /Ana · Asalariada quincenal|Ana · Semi-monthly earner/,
    }),
  ).toBeVisible();
});
