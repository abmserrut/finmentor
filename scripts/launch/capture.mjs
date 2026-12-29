import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
import {ensureDir, getLocale} from './config.mjs';

const SELECTORS = {
  en: {
    csvLines: [
      'Date,Description,Amount,Account',
      '12/02/2026,Trader Joes groceries,-42.18,4532 9811 0021 8842',
      '12/03/2026,Student transit pass,-42.00,4532 9811 0021 8842',
      '12/05/2026,Campus coffee shop,-6.45,4532 9811 0021 8842',
      '12/07/2026,Part time paycheck,620.00,4532 9811 0021 8842',
    ],
    goals: [
      ['Emergency fund', '1500', '600'],
      ['Spring break trip', '600', '250'],
    ],
    sofiaButton: /Sofia, college student/,
    overviewHeading: /Your income & monthly spending plan/,
    breakdownHeading: /Budget breakdown/,
    envelopesHeading: /Category budgets/,
    saveBtn: /Save/,
    newGoalBtn: /New goal/,
    createGoalBtn: /Create goal/,
    goalsHeading: /Savings goals/,
    updateBtn: /Update/,
    guidedBtn: /Start guided setup/,
    commuteText: 'Essential commute (transit + occasional fuel)',
    commuteIncludes: ['Essential commute', '$42.00', 'On-demand'],
    navLabel: /Main navigation/,
    navLedger: /Activity/,
    importDisclosure: /Import file/,
    pasteToggle: 'Paste bank statement table',
    previewBtn: /^Preview$/,
    mappingRegion: 'Column Mapping Preview',
    sampleRowsText: 'Sample rows (redacted)',
    mappingHeaderText: 'Column Mapping Preview',
    navSimulator: /Simulator/,
    debtHeading: /Debt checkup/,
    debtTitle: 'Tuition card',
    addDebtBtn: /Add to simulator/,
    debtRequired: ['$1,955', '$1,308', '-34 months earlier', '$17.51', 'Debt-free in 19 months'],
    debtSectionIncludes: 'Debt checkup & hidden interest',
    avalancheLabel: 'Avalanche (highest rate)',
    snowballLabel: 'Snowball (smallest balance)',
    avalancheSavesText: 'Avalanche saves $17.51 more than Snowball.',
    debtFreeText: 'Debt-free in 19 months',
    promptCheckText: 'bi-weekly pay (26 pays per year)',
    promptRegexSource: 'bi-weekly pay \\(26 pays per year\\)',
    navTutor: /Tutor/,
    tutorHeading: /Tutor workspace/,
    toolsBtn: /^Tools$/,
    newBtn: 'New',
    titleLabel: 'Title',
    contentLabel: 'Content',
    note1Title: 'Bi-weekly paycheck map',
    note1Content:
      'Reserve $150 from each bi-weekly paycheck for groceries and transit. Keep $50 in the guilt-free fun fund and $80 for the tuition card.',
    planBtn: 'Plan',
    saveExact: 'Save',
    newNoteBtn: 'New note',
    note2Title: 'Tuition card payoff',
    note2Content:
      'Start with the 24.9% tuition card. Add $100 per month and compare Avalanche against Snowball in the simulator before choosing.',
    pinBtn: 'Pin',
    searchNotesLabel: 'Search notes and plans',
    searchQuery: 'tuition',
    settingsNavBtn: /Settings for /,
    settingsPrivacyTab: /^Privacy$/,
    privacyHeading: /Privacy & your data/,
    privacyCheck: 'never asks for bank logins',
    disclaimerCheck:
      'Educational simulations only. Not regulated financial, tax, or investment advice.',
    localOnlySwitchLabel: /Local-Only/,
  },
  es: {
    csvLines: [
      'Fecha,Descripcion,Monto,Cuenta',
      '12/02/2026,Supermercado semanal,-42.18,4532 9811 0021 8842',
      '12/03/2026,Pase de transporte,-42.00,4532 9811 0021 8842',
      '12/05/2026,Cafe del campus,-6.45,4532 9811 0021 8842',
      '12/07/2026,Pago de medio tiempo,620.00,4532 9811 0021 8842',
    ],
    goals: [
      ['Fondo de emergencia', '1500', '600'],
      ['Viaje de vacaciones', '600', '250'],
    ],
    sofiaButton: /Sofía, estudiante universitaria/,
    overviewHeading: /Resumen de tu dinero y bienestar/,
    breakdownHeading: /Desglose del presupuesto/,
    envelopesHeading: /Límites por categoría/,
    saveBtn: /Guardar/,
    newGoalBtn: /Nueva meta/,
    createGoalBtn: /Crear meta/,
    goalsHeading: /Metas de ahorro/,
    updateBtn: /Actualizar/,
    guidedBtn: /Empezar plan guiado/,
    commuteText: 'Transporte esencial (público + gasolina ocasional)',
    commuteIncludes: ['Transporte esencial', '$42.00', 'aplicación'],
    navLabel: /Navegación principal/,
    navLedger: /Movimientos/,
    importDisclosure: /Importar archivo/,
    pasteToggle: 'Pegar tabla universal',
    previewBtn: /^Vista previa$/,
    mappingRegion: 'Vista previa del mapeo de columnas',
    sampleRowsText: 'Filas de ejemplo (datos protegidos)',
    mappingHeaderText: 'Vista previa del mapeo de columnas',
    navSimulator: /Simulador/,
    debtHeading: /Radiografía de deudas/,
    debtTitle: 'Tarjeta de estudios',
    addDebtBtn: /Simular deuda/,
    debtRequired: ['$1,955', '$1,308', '-34 meses antes', '$17.51', 'Libre de deuda en 19 meses'],
    debtSectionIncludes: 'Radiografía de deudas e intereses',
    avalancheLabel: 'Avalancha (interés más alto)',
    snowballLabel: 'Bola de nieve (menor saldo)',
    avalancheSavesText: 'Avalancha ahorra $17.51 más que Bola de nieve.',
    debtFreeText: 'Libre de deuda en 19 meses',
    promptCheckText: 'pagos bisemanales (26 pagos al año)',
    promptRegexSource: 'pagos bisemanales \\(26 pagos al año\\)',
    navTutor: /Tutor/,
    tutorHeading: /Espacio Tutor/,
    toolsBtn: /^Herramientas$/,
    newBtn: 'Nueva',
    titleLabel: 'Título',
    contentLabel: 'Contenido',
    note1Title: 'Mapa de pago bisemanal',
    note1Content:
      'Aparta $150 de cada pago bisemanal para supermercado y transporte. Deja $50 para gustos sin culpa y $80 para la tarjeta de estudios.',
    planBtn: 'Plan',
    saveExact: 'Guardar',
    newNoteBtn: 'Nueva nota',
    note2Title: 'Plan de tarjeta de estudios',
    note2Content:
      'Empieza por la tarjeta de estudios al 24.9%. Suma $100 al mes y compara Avalancha frente a Bola de nieve en el simulador.',
    pinBtn: 'Fijar',
    searchNotesLabel: 'Buscar notas y planes',
    searchQuery: 'estudios',
    settingsNavBtn: /Ajustes de /,
    settingsPrivacyTab: /^Privacidad$/,
    privacyHeading: /Privacidad y tus datos/,
    privacyCheck: 'nunca te pide usuarios ni contraseñas bancarias',
    disclaimerCheck:
      'Simulaciones únicamente educativas. No sustituye asesoría financiera, fiscal o legal regulada.',
    localOnlySwitchLabel: /Solo en este equipo/,
  },
};

const ENVELOPES = [
  ['housing_utilities', '560'],
  ['essentials_grocery', '230'],
  ['commute_essential', '60'],
  ['fun_fund', '80'],
];

function profileMeta(card) {
  return {
    label: card.label,
    x: card.x,
    y: card.y,
    width: card.width,
    height: card.height,
  };
}

async function settle(page, ms = 180) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(ms);
}

async function docBox(locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      x: Number((r.x + window.scrollX).toFixed(2)),
      y: Number((r.y + window.scrollY).toFixed(2)),
      width: Number(r.width.toFixed(2)),
      height: Number(r.height.toFixed(2)),
    };
  });
}

async function viewportBox(locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return {
      x: Number(r.x.toFixed(2)),
      y: Number(r.y.toFixed(2)),
      width: Number(r.width.toFixed(2)),
      height: Number(r.height.toFixed(2)),
    };
  });
}

export async function captureApp({baseUrl, workDir, lang = 'en', log}) {
  const locale = getLocale(lang);
  const sel = SELECTORS[locale.lang];
  const base = baseUrl.replace(/\/+$/, '');
  const screensDir = ensureDir(path.join(workDir, `screens-${locale.lang}`));
  const shot = (name) => path.join(screensDir, name);
  const meta = {lang: locale.lang};
  const runtimeErrors = [];
  let mentorRequests = 0;

  const browser = await chromium.launch({headless: true});
  try {
    async function openContext({
      width = 1440,
      height = 900,
      dpr = 1,
      isMobile = false,
      hasTouch = false,
    } = {}) {
      const context = await browser.newContext({
        viewport: {width, height},
        deviceScaleFactor: dpr,
        isMobile,
        hasTouch,
        serviceWorkers: 'block',
        locale: locale.browserLocale,
        colorScheme: 'dark',
      });
      await context.addInitScript((activeLang) => {
        window.localStorage.setItem('finmentor_language', activeLang);
        window.localStorage.setItem('finmentor_theme', 'dark');
        // Keep screenshots free of the Linux sandbox's offline-namespace indicator.
        Object.defineProperty(navigator, 'onLine', {
          configurable: true,
          get: () => true,
        });
      }, locale.lang);
      await context.route('**/api/mentor', async (route) => {
        mentorRequests += 1;
        await route.abort();
      });
      const page = await context.newPage();
      page.on('pageerror', (error) => {
        runtimeErrors.push(`pageerror: ${error.message}`);
      });
      page.on('console', (message) => {
        if (message.type() === 'error') {
          runtimeErrors.push(`console: ${message.text()}`);
        }
      });
      return {context, page};
    }

    async function enterSofia(page) {
      await page.goto(`${base}/app`, {waitUntil: 'domcontentloaded'});
      await page.getByRole('button', {name: sel.sofiaButton}).click();
      await page.getByRole('heading', {name: sel.overviewHeading}).waitFor();
      await settle(page, 220);
    }

    async function toggleDisclosure(page, nameRegex, wantOpen) {
      const button = page.getByRole('button', {name: nameRegex}).first();
      await button.waitFor();
      const expanded = (await button.getAttribute('aria-expanded')) === 'true';
      if (expanded !== wantOpen) {
        await button.click();
        await page.waitForTimeout(140);
      }
      return button;
    }

    async function setupOverview(page) {
      // Expand Category budgets disclosure to configure Sofia's limits.
      await toggleDisclosure(page, sel.envelopesHeading, true);
      for (const [category, limit] of ENVELOPES) {
        await page.selectOption('#envelope-category', category);
        await page.fill('#envelope-limit', limit);
        const envBtn = page.getByRole('button', {name: sel.envelopesHeading}).first();
        const envPanelId = await envBtn.getAttribute('aria-controls');
        await page
          .locator(`#${envPanelId}`)
          .getByRole('button', {name: sel.saveBtn})
          .click();
        await page.waitForTimeout(90);
      }
      await toggleDisclosure(page, sel.envelopesHeading, false);

      // Expand Savings goals disclosure to create Sofia's goals.
      await toggleDisclosure(page, sel.goalsHeading, true);
      const goalsBtn = page.getByRole('button', {name: sel.goalsHeading}).first();
      const goalsPanelId = await goalsBtn.getAttribute('aria-controls');
      const goalsPanel = page.locator(`#${goalsPanelId}`);
      for (const [title, target, current] of sel.goals) {
        const goalFormInput = goalsPanel.locator('#savings-goal-title');
        if (!(await goalFormInput.isVisible().catch(() => false))) {
          await goalsPanel.getByRole('button', {name: sel.newGoalBtn}).click();
          await goalFormInput.waitFor();
        }
        await goalFormInput.fill(title);
        await goalsPanel.locator('#savings-goal-target').fill(target);
        await goalsPanel.getByRole('button', {name: sel.createGoalBtn}).click();
        await page.waitForTimeout(180);
        const goalCard = goalsPanel
          .locator('div')
          .filter({hasText: title})
          .filter({has: page.locator('input[id^="goal-current-"]')})
          .first();
        if (await goalCard.count()) {
          const input = goalCard.locator('input[id^="goal-current-"]').first();
          await input.fill(current);
          await goalCard.getByRole('button', {name: sel.updateBtn}).first().click();
          await page.waitForTimeout(120);
        }
      }
      await toggleDisclosure(page, sel.goalsHeading, false);
      await page.waitForTimeout(160);
    }

    // 1. Launcher
    log(`Capturing launcher (${locale.lang})...`);
    {
      const {context, page} = await openContext();
      try {
        await page.goto(`${base}/app`, {waitUntil: 'networkidle'});
        await settle(page, 220);
        const guided = await docBox(page.getByRole('button', {name: sel.guidedBtn}));
        const launcherSize = await page.evaluate(() => ({
          width: document.documentElement.scrollWidth,
          height: document.documentElement.scrollHeight,
        }));
        const cards = await page.evaluate(() => {
          const nodes = [...document.querySelectorAll('#personas button')];
          return nodes.map((el) => {
            const r = el.getBoundingClientRect();
            return {
              text: el.innerText,
              label: el.querySelector('h3')?.textContent?.trim() ?? '',
              x: Number((r.x + window.scrollX).toFixed(2)),
              y: Number((r.y + window.scrollY).toFixed(2)),
              width: Number(r.width.toFixed(2)),
              height: Number(r.height.toFixed(2)),
            };
          });
        });
        await page.screenshot({path: shot('launcher-viewport.png')});
        await page.screenshot({path: shot('launcher-full.png'), fullPage: true});
        meta.launcher = {
          width: launcherSize.width || 1440,
          height: launcherSize.height || 1218,
          guided,
          cards: cards.map(profileMeta),
        };
      } finally {
        await context.close();
      }
    }

    // 2. My plan (calm view populated with Sofia, disclosures collapsed)
    log(`Capturing My plan (${locale.lang})...`);
    {
      const {context, page} = await openContext();
      try {
        await enterSofia(page);
        await setupOverview(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await settle(page, 220);
        const cycleSelect = await viewportBox(page.locator('#cycle-select'));
        const modeSelect = await viewportBox(page.locator('#mode-select'));
        const nextStepCard = await viewportBox(
          page.locator('section[aria-labelledby="overview-next-step-title"]').first(),
        );
        const envelopeSection = await viewportBox(
          page.getByRole('button', {name: sel.envelopesHeading}).first(),
        );
        const goalsSection = await viewportBox(
          page.getByRole('button', {name: sel.goalsHeading}).first(),
        );
        await page.screenshot({path: shot('overview-top.png')});
        await page.screenshot({path: shot('overview-full.png'), fullPage: true});

        // Expand Budget breakdown to capture the hybrid commute row cleanly.
        await toggleDisclosure(page, sel.breakdownHeading, true);
        await settle(page, 220);
        const commuteTarget = page.getByText(sel.commuteText).first();
        if (await commuteTarget.count()) {
          await commuteTarget.scrollIntoViewIfNeeded();
          await page.evaluate(() => window.scrollBy(0, -280));
        }
        await settle(page, 240);
        const commuteInfo = await page.evaluate(
          ({labelText, mustInclude}) => {
            const leaves = [...document.querySelectorAll('*')].filter(
              (el) => el.children.length === 0 && el.textContent?.trim() === labelText,
            );
            const el = leaves[0];
            if (!el) return null;
            let best = el;
            let node = el;
            for (let i = 0; i < 5 && node; i += 1) {
              node = node.parentElement;
              if (!node) break;
              const text = node.textContent ?? '';
              if (mustInclude.every((token) => text.includes(token))) {
                best = node;
                break;
              }
            }
            const r = best.getBoundingClientRect();
            return {
              x: Number(r.x.toFixed(2)),
              y: Number(r.y.toFixed(2)),
              width: Number(r.width.toFixed(2)),
              height: Number(r.height.toFixed(2)),
              scrollY: window.scrollY,
            };
          },
          {labelText: sel.commuteText, mustInclude: sel.commuteIncludes},
        );
        await page.screenshot({path: shot('overview-commute.png')});
        meta.overview = {
          width: 1440,
          height: 900,
          cycleSelect,
          modeSelect,
          nextStepCard,
          envelopeSection,
          goalsSection,
          commuteRow: commuteInfo
            ? {
                x: commuteInfo.x,
                y: commuteInfo.y,
                width: commuteInfo.width,
                height: commuteInfo.height,
              }
            : null,
        };
      } finally {
        await context.close();
      }
    }

    // 3. Activity & import mapping preview (redacted panel only)
    log(`Capturing import mapping preview (${locale.lang})...`);
    {
      const {context, page} = await openContext();
      try {
        await enterSofia(page);
        await page
          .getByRole('navigation', {name: sel.navLabel})
          .getByRole('button', {name: sel.navLedger})
          .click();
        await toggleDisclosure(page, sel.importDisclosure, true);
        await page.getByText(sel.pasteToggle).click();
        await page.fill('#ledger-pasted-csv', sel.csvLines.join('\n'));
        await page.getByRole('button', {name: sel.previewBtn}).click();
        const preview = page.locator(`[aria-label="${sel.mappingRegion}"]`);
        await preview.waitFor();
        await preview.scrollIntoViewIfNeeded();
        await page.evaluate(() => window.scrollBy(0, -100));
        await settle(page, 220);
        const info = await page.evaluate(
          ({regionLabel, sampleText, headerText}) => {
            const region = document.querySelector(`[aria-label="${regionLabel}"]`);
            if (!region) return null;
            const rr = region.getBoundingClientRect();
            const rel = (r) => ({
              x: Number((r.x - rr.x).toFixed(2)),
              y: Number((r.y - rr.y).toFixed(2)),
              width: Number(r.width.toFixed(2)),
              height: Number(r.height.toFixed(2)),
            });
            const redacted = [];
            const walker = document.createTreeWalker(region, NodeFilter.SHOW_ELEMENT);
            while (walker.nextNode()) {
              const node = walker.currentNode;
              if (
                node.children.length === 0 &&
                /\[TARJETA\]/.test(node.textContent ?? '')
              ) {
                redacted.push(node.getBoundingClientRect());
              }
            }
            let union = null;
            if (redacted.length) {
              const x = Math.min(...redacted.map((r) => r.x));
              const y = Math.min(...redacted.map((r) => r.y));
              const right = Math.max(...redacted.map((r) => r.right));
              const bottom = Math.max(...redacted.map((r) => r.bottom));
              union = {
                x: Number((x - rr.x).toFixed(2)),
                y: Number((y - rr.y).toFixed(2)),
                width: Number((right - x).toFixed(2)),
                height: Number((bottom - y).toFixed(2)),
              };
            }
            const sampleLabel = [...region.querySelectorAll('*')].find(
              (node) =>
                node.children.length === 0 && node.textContent?.trim() === sampleText,
            );
            const headerLabel = [...region.querySelectorAll('*')].find(
              (node) =>
                node.children.length === 0 && node.textContent?.trim() === headerText,
            );
            return {
              width: Number(rr.width.toFixed(2)),
              height: Number(rr.height.toFixed(2)),
              redactedUnion: union,
              sampleLabel: sampleLabel ? rel(sampleLabel.getBoundingClientRect()) : null,
              headerLabel: headerLabel ? rel(headerLabel.getBoundingClientRect()) : null,
              text: region.innerText,
            };
          },
          {
            regionLabel: sel.mappingRegion,
            sampleText: sel.sampleRowsText,
            headerText: sel.mappingHeaderText,
          },
        );
        if (!info || !info.text.includes('[TARJETA] 8842')) {
          throw new Error('Import mapping preview did not show redacted account values');
        }
        if (info.text.includes('4532 9811 0021 8842')) {
          throw new Error('Import mapping preview leaked the raw account number');
        }
        await preview.screenshot({path: shot('import-panel.png')});
        meta.import = {
          width: info.width,
          height: info.height,
          redactedUnion: info.redactedUnion,
          sampleLabel: info.sampleLabel,
          headerLabel: info.headerLabel,
        };
      } finally {
        await context.close();
      }
    }

    // 4. Simulator & debt (Avalanche and Snowball panels)
    log(`Capturing debt simulator (${locale.lang})...`);
    {
      const {context, page} = await openContext();
      try {
        await enterSofia(page);
        await page
          .getByRole('navigation', {name: sel.navLabel})
          .getByRole('button', {name: sel.navSimulator})
          .click();
        await page.getByRole('heading', {name: sel.debtHeading}).waitFor();
        await page.fill('#nd-label', sel.debtTitle);
        await page.fill('#nd-bal', '2400');
        await page.fill('#nd-apr', '24.9');
        await page.fill('#nd-min', '60');
        await page.getByRole('button', {name: sel.addDebtBtn}).click();
        await settle(page, 350);
        const section = page
          .getByRole('heading', {name: sel.debtHeading})
          .locator('xpath=ancestor::section[1]');
        await section.scrollIntoViewIfNeeded();
        await page.evaluate(() => window.scrollBy(0, -80));
        await settle(page, 260);
        const sectionText = await section.innerText();
        for (const required of sel.debtRequired) {
          if (!sectionText.includes(required)) {
            throw new Error(`Debt simulator (${locale.lang}) missing expected value: ${required}`);
          }
        }
        const avalancheBtn = page.getByRole('button', {name: sel.avalancheLabel});
        const snowballBtn = page.getByRole('button', {name: sel.snowballLabel});
        const boxes = await page.evaluate(
          ({includesText, avalLabel, snowLabel, savesText, freeText}) => {
            const sectionEl = [...document.querySelectorAll('section')].find((s) =>
              s.textContent?.includes(includesText),
            );
            if (!sectionEl) return null;
            const sr = sectionEl.getBoundingClientRect();
            const rel = (r) => ({
              x: Number((r.x - sr.x).toFixed(2)),
              y: Number((r.y - sr.y).toFixed(2)),
              width: Number(r.width.toFixed(2)),
              height: Number(r.height.toFixed(2)),
            });
            const findButton = (label) =>
              [...sectionEl.querySelectorAll('button')].find(
                (b) => b.textContent?.trim() === label,
              );
            const avalanche = findButton(avalLabel);
            const snowball = findButton(snowLabel);
            const leafRect = (text) => {
              const leaf = [...sectionEl.querySelectorAll('*')].find(
                (el) => el.children.length === 0 && el.textContent?.trim() === text,
              );
              return leaf ? rel(leaf.getBoundingClientRect()) : null;
            };
            return {
              width: Number(sr.width.toFixed(2)),
              height: Number(sr.height.toFixed(2)),
              avalancheBtn: avalanche ? rel(avalanche.getBoundingClientRect()) : null,
              snowballBtn: snowball ? rel(snowball.getBoundingClientRect()) : null,
              avalancheSaves: leafRect(savesText),
              debtFree: leafRect(freeText),
            };
          },
          {
            includesText: sel.debtSectionIncludes,
            avalLabel: sel.avalancheLabel,
            snowLabel: sel.snowballLabel,
            savesText: sel.avalancheSavesText,
            freeText: sel.debtFreeText,
          },
        );
        await section.screenshot({path: shot('debt-panel.png')});
        await snowballBtn.click();
        await settle(page, 300);
        const snowText = await section.innerText();
        if (!snowText.includes('$1,291')) {
          throw new Error('Debt simulator Snowball panel did not update to $1,291');
        }
        await section.screenshot({path: shot('debt-panel-snowball.png')});
        await avalancheBtn.click();
        await settle(page, 180);
        meta.debt = {
          width: boxes?.width ?? 1104,
          height: boxes?.height ?? 697,
          avalancheBtn: boxes?.avalancheBtn ?? null,
          snowballBtn: boxes?.snowballBtn ?? null,
          avalancheSaves: boxes?.avalancheSaves ?? null,
          debtFree: boxes?.debtFree ?? null,
        };
      } finally {
        await context.close();
      }
    }

    // 5. Tutor floating drawer
    log(`Capturing contextual Tutor drawer (${locale.lang})...`);
    {
      const {context, page} = await openContext();
      try {
        await enterSofia(page);
        await page.locator('#tutor-floating-trigger').click();
        const drawer = page.locator('#tutor-floating-drawer');
        await drawer.waitFor();
        await settle(page, 500);
        const drawerText = await drawer.innerText();
        if (!drawerText.includes(sel.promptCheckText)) {
          throw new Error(
            `Tutor drawer (${locale.lang}) is missing expected cycle copy: "${sel.promptCheckText}"`,
          );
        }
        if (/12 (payments|pagos) (per year|al año)/i.test(drawerText)) {
          throw new Error('Tutor drawer contains incorrect 12 payments per year copy');
        }
        const promptInfo = await page.evaluate((patternSource) => {
          const drawerEl = document.querySelector('#tutor-floating-drawer');
          if (!drawerEl) return null;
          const regex = new RegExp(patternSource);
          const buttons = [...drawerEl.querySelectorAll('button')].filter((b) =>
            regex.test(b.textContent ?? ''),
          );
          if (!buttons.length) return null;
          const rects = buttons.map((b) => b.getBoundingClientRect());
          const x = Math.min(...rects.map((r) => r.x));
          const y = Math.min(...rects.map((r) => r.y));
          const right = Math.max(...rects.map((r) => r.right));
          const bottom = Math.max(...rects.map((r) => r.bottom));
          return {
            box: {
              x: Number(x.toFixed(2)),
              y: Number(y.toFixed(2)),
              width: Number((right - x).toFixed(2)),
              height: Number((bottom - y).toFixed(2)),
            },
            firstText: buttons[0].innerText.replace(/\s+/g, ' ').trim(),
          };
        }, sel.promptRegexSource);
        if (!promptInfo) {
          throw new Error(`Could not locate bi-weekly Tutor prompt bubbles (${locale.lang})`);
        }
        await page.screenshot({path: shot('tutor-drawer.png')});
        await drawer.screenshot({path: shot('tutor-drawer-panel.png')});
        meta.tutor = {
          width: 1440,
          height: 900,
          promptsBox: promptInfo.box,
          firstPromptText: promptInfo.firstText,
        };
      } finally {
        await context.close();
      }
    }

    // 6. Redesigned Tutor workspace (warm 5-step guided empty state) and Notes library
    log(`Capturing Tutor workspace & Notes library (${locale.lang})...`);
    {
      const {context, page} = await openContext();
      try {
        await enterSofia(page);
        await page
          .getByRole('navigation', {name: sel.navLabel})
          .getByRole('button', {name: sel.navTutor})
          .click();
        await page.getByRole('heading', {name: sel.tutorHeading}).waitFor();
        await settle(page, 280);
        await page.screenshot({path: shot('tutor-workspace.png')});

        const toolsBtn = page.getByRole('button', {name: sel.toolsBtn});
        if ((await toolsBtn.getAttribute('aria-expanded')) !== 'true') {
          await toolsBtn.click();
          await page.locator('#tutor-tools-panel').waitFor();
          await settle(page, 180);
        }
        await page.getByRole('button', {name: sel.newBtn, exact: true}).click();
        const dialog = page.getByRole('dialog');
        await dialog.waitFor();
        await page.getByLabel(sel.titleLabel, {exact: true}).fill(sel.note1Title);
        await page.getByLabel(sel.contentLabel, {exact: true}).fill(sel.note1Content);
        await page.getByRole('button', {name: sel.planBtn, exact: true}).click();
        await page.getByRole('button', {name: sel.saveExact, exact: true}).click();
        await page.waitForTimeout(450);
        await page.getByRole('button', {name: sel.newNoteBtn, exact: true}).click();
        await page.getByLabel(sel.titleLabel, {exact: true}).fill(sel.note2Title);
        await page.getByLabel(sel.contentLabel, {exact: true}).fill(sel.note2Content);
        await page.getByRole('button', {name: sel.saveExact, exact: true}).click();
        await page.waitForTimeout(450);
        const pinButton = page.getByRole('button', {name: sel.pinBtn, exact: true}).first();
        if (await pinButton.count()) {
          await pinButton.click();
          await page.waitForTimeout(260);
        }
        await page.getByLabel(sel.searchNotesLabel).fill(sel.searchQuery);
        await page.waitForTimeout(320);
        const dialogText = await dialog.innerText();
        if (
          !dialogText.includes(sel.note2Title) ||
          !dialogText.includes(sel.note1Title)
        ) {
          throw new Error(`Notes library (${locale.lang}) is missing the saved fixtures`);
        }
        const dialogBox = await viewportBox(dialog);
        await page.screenshot({path: shot('notes-library.png')});
        await dialog.screenshot({path: shot('notes-dialog.png')});
        meta.notes = {
          width: Math.round(dialogBox.width),
          height: Math.round(dialogBox.height),
        };
      } finally {
        await context.close();
      }
    }

    // 7. Settings -> Privacy and your data (with real accessible switches)
    log(`Capturing Settings / Privacy (${locale.lang})...`);
    {
      const {context, page} = await openContext();
      try {
        await enterSofia(page);
        await page.getByRole('button', {name: sel.settingsNavBtn}).click();
        await page.getByRole('tab', {name: sel.settingsPrivacyTab}).click();
        await page.getByRole('heading', {name: sel.privacyHeading}).waitFor();
        await page.evaluate(() => window.scrollTo(0, 0));
        await settle(page, 320);
        const mainText = await page.locator('main').innerText();
        if (!mainText.includes(sel.privacyCheck)) {
          throw new Error(`Privacy view (${locale.lang}) is missing zero-bank-login copy`);
        }
        const bodyText = await page.locator('body').innerText();
        if (!bodyText.includes(sel.disclaimerCheck)) {
          throw new Error(`Privacy view (${locale.lang}) is missing the educational disclaimer`);
        }
        const localSwitch = page.getByRole('switch', {name: sel.localOnlySwitchLabel});
        await localSwitch.waitFor();
        const localRow = await localSwitch.evaluate((button) => {
          const row = button.parentElement ?? button;
          const rect = row.getBoundingClientRect();
          return {
            x: Number(rect.x.toFixed(2)),
            y: Number(rect.y.toFixed(2)),
            width: Number(rect.width.toFixed(2)),
            height: Number(rect.height.toFixed(2)),
            checked: button.getAttribute('aria-checked'),
          };
        });
        const section = page
          .getByRole('heading', {name: sel.privacyHeading})
          .locator('xpath=ancestor::section[1]');
        await page.screenshot({path: shot('privacy.png')});
        await section.screenshot({path: shot('privacy-panel.png')});
        meta.privacy = {
          width: 1440,
          height: 900,
          localOnlyRow: localRow
            ? {
                x: localRow.x,
                y: localRow.y,
                width: localRow.width,
                height: localRow.height,
              }
            : null,
          panelWidth: 1104,
          panelHeight: 468,
        };
      } finally {
        await context.close();
      }
    }

    // 8. Mobile 360px overview
    log(`Capturing 360px mobile overview (${locale.lang})...`);
    {
      const {context, page} = await openContext({
        width: 360,
        height: 800,
        dpr: 2,
        isMobile: true,
        hasTouch: true,
      });
      try {
        await enterSofia(page);
        await setupOverview(page);
        await page.evaluate(() => window.scrollTo(0, 0));
        await settle(page, 240);
        const overflow = await page.evaluate(() => ({
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
        }));
        if (overflow.scrollWidth > overflow.innerWidth + 1) {
          throw new Error(
            `Mobile overview (${locale.lang}) overflows horizontally: ${overflow.scrollWidth} > ${overflow.innerWidth}`,
          );
        }
        await page.screenshot({path: shot('mobile-overview.png')});
        meta.mobile = {
          cssWidth: 360,
          cssHeight: 800,
          width: 720,
          height: 1600,
        };
      } finally {
        await context.close();
      }
    }

    if (mentorRequests > 0) {
      throw new Error(
        `Capture attempted ${mentorRequests} /api/mentor request(s); expected zero`,
      );
    }
    if (runtimeErrors.length) {
      throw new Error(`Runtime errors during capture (${locale.lang}):\n${runtimeErrors.join('\n')}`);
    }

    meta.mentorRequests = mentorRequests;
    const screens = {
      launcherFull: shot('launcher-full.png'),
      launcherViewport: shot('launcher-viewport.png'),
      overviewTop: shot('overview-top.png'),
      overviewFull: shot('overview-full.png'),
      overviewCommute: shot('overview-commute.png'),
      importPanel: shot('import-panel.png'),
      debtPanel: shot('debt-panel.png'),
      debtPanelSnowball: shot('debt-panel-snowball.png'),
      tutorDrawer: shot('tutor-drawer.png'),
      tutorDrawerPanel: shot('tutor-drawer-panel.png'),
      tutorWorkspace: shot('tutor-workspace.png'),
      notesDialog: shot('notes-dialog.png'),
      notesLibrary: shot('notes-library.png'),
      privacy: shot('privacy.png'),
      privacyPanel: shot('privacy-panel.png'),
      mobileOverview: shot('mobile-overview.png'),
    };
    fs.writeFileSync(
      path.join(workDir, `capture-meta-${locale.lang}.json`),
      JSON.stringify(meta, null, 2),
      'utf8',
    );
    return {meta, screens, screensDir};
  } finally {
    await browser.close();
  }
}
