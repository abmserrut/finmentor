import {expect, test, type Locator} from '@playwright/test';
import {
  enterDemoWorkspace,
  expectHeaderControlsWithinViewport,
  expectNoHorizontalOverflow,
  expectNoSeriousA11yViolations,
  navigateToTab,
  openPrivacyVault,
  openSettingsArea,
  openTutorToolsTab,
  readTutorNotesFromIndexedDb,
  trackUnexpectedErrors,
} from './helpers';

interface GuidedSetupMetrics {
  justifyContent: string;
  textAlign: string;
  height: number;
  minHeight: number;
  borderTopWidth: number;
  borderTopColor: string;
  backgroundColor: string;
  color: string;
  containerBackgroundColor: string;
  iconAriaHidden: string | null;
  iconWidth: number;
  className: string;
}

function parseCssRgb(color: string): [number, number, number] {
  const rgbMatch = color.match(
    /rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i,
  );
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  const srgbMatch = color.match(
    /color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i,
  );
  if (srgbMatch) {
    return [
      Number(srgbMatch[1]) * 255,
      Number(srgbMatch[2]) * 255,
      Number(srgbMatch[3]) * 255,
    ];
  }
  throw new Error(`Unsupported CSS color: ${color}`);
}

function contrastRatio(foreground: string, background: string): number {
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.04045
      ? scaled / 12.92
      : Math.pow((scaled + 0.055) / 1.055, 2.4);
  };
  const luminance = (color: string) => {
    const [r, g, b] = parseCssRgb(color);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  };
  const first = luminance(foreground);
  const second = luminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

async function readGuidedSetupMetrics(button: Locator): Promise<GuidedSetupMetrics> {
  return button.evaluate((element) => {
    const style = window.getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const icon = element.querySelector('svg');
    let containerBackgroundColor = '';
    let ancestor = element.parentElement;
    while (ancestor) {
      const background = window.getComputedStyle(ancestor).backgroundColor;
      if (
        background &&
        background !== 'transparent' &&
        !/^rgba\([^)]*,\s*0\)$/.test(background)
      ) {
        containerBackgroundColor = background;
        break;
      }
      ancestor = ancestor.parentElement;
    }
    return {
      justifyContent: style.justifyContent,
      textAlign: style.textAlign,
      height: rect.height,
      minHeight: Number.parseFloat(style.minHeight),
      borderTopWidth: Number.parseFloat(style.borderTopWidth),
      borderTopColor: style.borderTopColor,
      backgroundColor: style.backgroundColor,
      color: style.color,
      containerBackgroundColor,
      iconAriaHidden: icon ? icon.getAttribute('aria-hidden') : null,
      iconWidth: icon ? icon.getBoundingClientRect().width : 0,
      className: typeof element.className === 'string' ? element.className : '',
    };
  });
}

function guidedSetupBorderContrast(metrics: GuidedSetupMetrics): number {
  return Math.max(
    contrastRatio(metrics.borderTopColor, metrics.backgroundColor),
    metrics.containerBackgroundColor
      ? contrastRatio(metrics.borderTopColor, metrics.containerBackgroundColor)
      : 0,
  );
}

async function expectGuidedSetupReadable(
  button: Locator,
  expectedMinHeight: number,
): Promise<void> {
  await expect
    .poll(async () => {
      const metrics = await readGuidedSetupMetrics(button);
      return contrastRatio(metrics.color, metrics.backgroundColor);
    }, {message: 'Guided setup text contrast should settle above 4.5:1'})
    .toBeGreaterThanOrEqual(4.5);
  await expect
    .poll(async () => guidedSetupBorderContrast(await readGuidedSetupMetrics(button)), {
      message: 'Guided setup border contrast should settle above 3:1',
    })
    .toBeGreaterThanOrEqual(3);

  const metrics = await readGuidedSetupMetrics(button);
  expect(['flex-start', 'flow-start', 'start']).toContain(metrics.justifyContent);
  expect(metrics.textAlign).toBe('left');
  expect(metrics.className).toContain('justify-start');
  expect(metrics.className).toContain('text-left');
  expect(metrics.height).toBeGreaterThanOrEqual(expectedMinHeight);
  expect(metrics.minHeight).toBeGreaterThanOrEqual(expectedMinHeight);
  expect(metrics.iconAriaHidden).toBe('true');
  expect(metrics.iconWidth).toBeGreaterThanOrEqual(14);
  expect(metrics.borderTopWidth).toBeGreaterThanOrEqual(1);
  expect(metrics.borderTopColor).not.toMatch(/rgba\([^)]*,\s*0\)|transparent/i);
  expect(metrics.className).toContain('focus-visible:outline-2');
  expect(metrics.className).toContain('focus-visible:outline-offset-2');
}

const TUTOR_MOCK_RESPONSE = {
  answer: 'Un fondo de emergencia cubre gastos inesperados sin convertirse en deuda nueva.',
  mathHighlight: '',
  keyTakeaways: ['Orientacion educativa solamente.', 'Revisa tu presupuesto mensual.'],
  warningFlag: 'cloud_provider_unavailable',
  source: 'gemini_api',
  citations: [
    {
      id: 'savings-guide',
      title: 'Guía de fondo de emergencia',
      version: '1.0.0',
      effectiveDate: '2026-01-01',
      sourceTitle: 'FinMentor',
    },
  ],
};

test('enters the workspace cleanly from the launcher without runtime errors', async ({page}) => {
  const runtimeErrors = trackUnexpectedErrors(page);

  await enterDemoWorkspace(page);
  await expectNoHorizontalOverflow(page);

  runtimeErrors.expectNoErrors();
});

test('navigates from Learn to Tutor and prefills a question without auto-sending', async ({page}) => {
  let mentorRequests = 0;
  await page.route('**/api/mentor', async (route) => {
    mentorRequests += 1;
    await route.abort();
  });

  await enterDemoWorkspace(page);
  await navigateToTab(page, /Tutor/);
  await page.getByRole('button', {name: /Aprende y glosario|Learn and glossary/}).click();
  await expect(page.getByRole('heading', {name: /^Aprende$|^Learn$/})).toBeVisible();

  await page.getByRole('button', {name: 'Preguntar al Tutor', exact: true}).first().click();
  const tutorDrawer = page.getByRole('dialog', {name: /^Tutor$/});
  await expect(tutorDrawer).toBeVisible();
  await expect(page.locator('#tutor-drawer-input')).not.toHaveValue('');
  await expect(
    tutorDrawer.getByRole('button', {name: /Enviar pregunta|Send question/}),
  ).toBeEnabled();
  await expect(page.getByText(/Guía guardada en tu equipo|Built-in offline guide/)).toHaveCount(0);
  expect(mentorRequests).toBe(0);

  await tutorDrawer.getByRole('button', {name: /Abrir en espacio Tutor|Open Tutor workspace/}).click();
  await expect(page.getByRole('heading', {name: /Espacio Tutor|Tutor workspace/})).toBeVisible();

  const workspaceQuestion = page.locator('#tutor-workspace-question');
  await expect(workspaceQuestion).toHaveValue(/\S/);
  await expect(
    page
      .getByRole('region', {name: /Conversación con el Tutor|Tutor conversation/})
      .getByText(
        /¿Qué te gustaría conseguir primero con tu dinero\?|What would you like to sort out first with your money\?/,
      ),
  ).toBeVisible();
  expect(mentorRequests).toBe(0);
});

test('creates, searches, pins, persists across reload, and deletes Tutor notes', async ({page}) => {
  await enterDemoWorkspace(page);
  await navigateToTab(page, /Tutor/);
  await expect(page.getByRole('heading', {name: /Espacio Tutor|Tutor workspace/})).toBeVisible();
  await openTutorToolsTab(page);

  await page.getByRole('button', {name: 'Nueva', exact: true}).click();
  const library = page.getByRole('dialog', {
    name: /Nueva nota o plan|New note or plan|Biblioteca de notas y planes|Notes and plans library/,
  });
  await expect(library.getByRole('heading', {name: /Nueva nota o plan|New note or plan/})).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await library.getByLabel('Título', {exact: true}).fill('Plan de situación');
  await library
    .getByLabel('Contenido', {exact: true})
    .fill('Revisar gastos fijos y separar un fondo de emergencia.');
  await library.getByRole('button', {name: 'Guardar', exact: true}).click();
  await expect(library.getByRole('heading', {name: 'Plan de situación'})).toBeVisible();

  await library.getByRole('button', {name: 'Cerrar', exact: true}).click();
  await expect(library).toBeHidden();
  await page.getByRole('button', {name: 'Ver todas', exact: true}).click();

  const reopenedLibrary = page.getByRole('dialog', {
    name: /Biblioteca de notas y planes|Notes and plans library/,
  });
  await expect(reopenedLibrary).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await reopenedLibrary
    .getByPlaceholder(/Buscar por título o contenido|Search by title or content/)
    .fill('situacion');
  const noteCard = reopenedLibrary
    .getByRole('listitem')
    .filter({hasText: 'Plan de situación'});
  await expect(noteCard).toHaveCount(1);
  await noteCard.getByRole('button', {name: 'Fijar', exact: true}).click();
  await expect(noteCard.getByRole('button', {name: 'Desfijar', exact: true})).toBeVisible();
  await expect(noteCard.getByText('Fijada', {exact: true})).toBeVisible();

  await expect
    .poll(async () => {
      const notes = await readTutorNotesFromIndexedDb(page);
      const saved = notes.find((note) => note.title === 'Plan de situación');
      return saved ? {exists: true, pinned: saved.pinned === true} : {exists: false, pinned: false};
    })
    .toEqual({exists: true, pinned: true});

  await page.reload();
  await expect(page.getByRole('heading', {name: /Espacio Tutor|Tutor workspace/})).toBeVisible();
  await openTutorToolsTab(page);

  const savedNoteCard = page
    .getByRole('listitem')
    .filter({has: page.getByRole('heading', {name: 'Plan de situación'})});
  await expect(savedNoteCard).toHaveCount(1);
  await expect(savedNoteCard.locator('svg[aria-label="Fijada"]')).toBeVisible();

  await expect
    .poll(async () => {
      const notes = await readTutorNotesFromIndexedDb(page);
      const saved = notes.find((note) => note.title === 'Plan de situación');
      return saved ? {exists: true, pinned: saved.pinned === true} : {exists: false, pinned: false};
    })
    .toEqual({exists: true, pinned: true});

  await page.getByRole('button', {name: 'Ver todas', exact: true}).click();
  const persistedLibrary = page.getByRole('dialog', {
    name: /Biblioteca de notas y planes|Notes and plans library/,
  });
  const persistedCard = persistedLibrary
    .getByRole('listitem')
    .filter({hasText: 'Plan de situación'});
  await persistedCard.getByRole('button', {name: 'Eliminar', exact: true}).click();
  await persistedCard.getByRole('button', {name: 'Confirmar', exact: true}).click();
  await expect(persistedLibrary.getByRole('heading', {name: 'Plan de situación'})).toBeHidden();

  await expect
    .poll(async () => {
      const notes = await readTutorNotesFromIndexedDb(page);
      return notes.some((note) => note.title === 'Plan de situación');
    })
    .toBe(false);
});

test('builds and saves a guided plan locally with Local-Only on', async ({page}) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  let mentorRequests = 0;
  await page.route('**/api/mentor', async (route) => {
    mentorRequests += 1;
    await route.abort();
  });

  await enterDemoWorkspace(page);
  await openPrivacyVault(page);
  const localOnlySwitch = page.getByRole('switch', {name: /Solo en este equipo|Local-Only/});
  await localOnlySwitch.click();
  await expect(localOnlySwitch).toHaveAttribute('aria-checked', 'true');

  await navigateToTab(page, /Tutor/);
  const conversation = page.getByRole('region', {
    name: /Conversación con el Tutor|Tutor conversation/,
  });
  await expect(
    conversation.getByText(
      /¿Qué te gustaría conseguir primero con tu dinero\?|What would you like to sort out first with your money\?/,
    ),
  ).toBeVisible();
  await expect(
    conversation.getByRole('button', {name: /Organizar mi presupuesto|Organize my monthly budget/}),
  ).toBeVisible();
  await expect(
    conversation.getByRole('button', {name: /Bajar mis deudas|Lower my debt/}),
  ).toBeVisible();
  await expect(
    conversation.getByRole('button', {name: /Armar un colchón de ahorro|Build a safety cushion/}),
  ).toBeVisible();
  await expect(
    conversation.getByRole('button', {name: /Entender un gasto o meta|Understand an expense or goal/}),
  ).toBeVisible();

  await conversation
    .getByRole('button', {name: /Armar mi plan paso a paso|Build my plan step by step/})
    .click();
  await expect(
    conversation.getByRole('heading', {name: /¿Cuánto recibes neto|How much do you take home/}),
  ).toBeVisible();
  await conversation.getByLabel(/Pago neto|Take-home pay/).fill('800');
  await conversation.getByRole('button', {name: /Continuar|Continue/}).click();
  await conversation.getByRole('button', {name: /Saltar por ahora|Skip for now/}).click();
  await conversation.getByRole('button', {name: /^Sin deudas$|^No debt$/}).click();
  await conversation.getByRole('button', {name: /Tengo \$0|I have \$0/}).click();

  await expect(
    conversation.getByRole('heading', {name: /Tu plan sencillo|Your simple plan/}),
  ).toBeVisible();
  await expect(conversation.getByText(/No indicado|Not provided/).first()).toBeVisible();
  await expect(conversation.getByText('$0.00', {exact: true})).toBeVisible();
  await expect(conversation.getByText(/Un próximo paso|One next step/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'guided plan summary');

  await conversation.getByRole('button', {name: /Atrás|Back/}).click();
  await expect(
    conversation.getByRole('heading', {name: /¿Cuánto tienes ahorrado|How much do you have in savings/}),
  ).toBeVisible();
  await conversation.getByRole('button', {name: /Continuar|Continue/}).click();
  await conversation
    .getByRole('button', {name: /Guardar en Mi plan|Save to My plan/})
    .click();
  await expect(
    conversation.getByText(/Guardado en Mi plan|Saved to My plan/).first(),
  ).toBeVisible();
  await conversation.getByRole('button', {name: /Abrir Mi plan|Open My plan/}).click();
  await expect(
    page.getByRole('heading', {name: /Resumen de tu dinero y bienestar|Your income & monthly spending plan/}),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  expect(mentorRequests).toBe(0);
  runtimeErrors.expectNoErrors();
});

test('keeps core tabs accessible and free of horizontal overflow', async ({page}) => {
  await enterDemoWorkspace(page);

  const coreScreens = [
    {
      name: 'overview',
      tab: /Mi plan|^Plan$/,
      heading: /Resumen de tu dinero y bienestar|Your income & monthly spending plan/,
    },
    {
      name: 'ledger',
      tab: /Movimientos|Gastos|Activity/,
      heading: /Importar o descargar tus movimientos|Import or download your activity/,
    },
    {
      name: 'simulator',
      tab: /Simulador|Simular|Simulator|Sim/,
      heading: /Simulador "Qué pasa si" en tiempo real|Real-time "what-if" simulator/,
    },
    {
      name: 'tutor',
      tab: /Tutor/,
      heading: /Espacio Tutor|Tutor workspace/,
    },
  ];

  for (const screen of coreScreens) {
    await navigateToTab(page, screen.tab);
    await expect(page.getByRole('heading', {name: screen.heading})).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectNoSeriousA11yViolations(page, `${screen.name} tab`);
  }

  await page.getByRole('button', {name: /Aprende y glosario|Learn and glossary/}).click();
  await expect(page.getByRole('heading', {name: /^Aprende$|^Learn$/})).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'learn tab');

  await openSettingsArea(page);
  await expect(
    page.getByRole('link', {name: /Página pública|Public overview/}),
  ).toBeVisible();
  const settingsSections = [
    {
      name: 'settings profile',
      tab: /^Perfil$|^Profile$/,
      heading: /Mi perfil y ajustes|My profile and settings/,
    },
    {
      name: 'settings privacy',
      tab: /^Privacidad$|^Privacy$/,
      heading: /Privacidad y tus datos|Privacy & your data/,
    },
    {
      name: 'settings about',
      tab: /^Acerca de$|^About & plans$/,
      heading: /Por qué existe FinMentor|Why we built FinMentor/,
    },
  ];

  for (const section of settingsSections) {
    const settingsTab = page.getByRole('tab', {name: section.tab});
    await expect(settingsTab).toBeVisible();
    await settingsTab.click();
    await expect(settingsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', {name: section.heading})).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectNoSeriousA11yViolations(page, section.name);
  }
});

test('blocks network calls to /api/mentor while Local-Only is enabled', async ({page}) => {
  let mentorRequests = 0;
  await page.route('**/api/mentor', async (route) => {
    mentorRequests += 1;
    await route.abort();
  });

  await enterDemoWorkspace(page);
  await navigateToTab(page, /Tutor/);
  await expect(
    page.getByText(/Guía disponible sin conexión|Guide available offline/),
  ).toHaveCount(0);

  await openPrivacyVault(page);
  const localOnlySwitch = page.getByRole('switch', {name: /Solo en este equipo|Local-Only/});
  await expect(localOnlySwitch).toBeVisible();
  await expect(localOnlySwitch).toHaveAttribute('aria-checked', 'false');
  await localOnlySwitch.click();
  await expect(localOnlySwitch).toHaveAttribute('aria-checked', 'true');
  await expect(
    page.getByText(
      /Ayuda en línea en pausa mientras Solo local está activo\.|Online help paused while Local-Only is on\./,
    ),
  ).toBeVisible();
  await expect(
    page.getByRole('switch', {name: /Tutor en línea|Online tutor/}),
  ).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByText(/En pausa por Solo local\.|Paused by Local-Only\./)).toBeVisible();

  await navigateToTab(page, /Tutor/);
  await expect(page.locator('#main-content').getByText(/Guía disponible sin conexión|Guide available offline/)).toBeVisible();

  const questionInput = page.locator('#tutor-workspace-question');
  await questionInput.fill('¿Qué es un fondo de emergencia?');
  await page.getByRole('button', {name: /Enviar pregunta|Send question/}).click();

  const conversation = page.getByRole('region', {
    name: /Conversación con el Tutor|Tutor conversation/,
  });
  await expect(
    conversation.getByText('¿Qué es un fondo de emergencia?', {exact: true}),
  ).toBeVisible();
  await expect(conversation.getByText(/^Guía sin conexión$|^Offline guide$/)).toBeVisible();
  expect(mentorRequests).toBe(0);
});

test('opens Privacy from the floating Tutor drawer and keeps controls interactive', async ({
  page,
}) => {
  await enterDemoWorkspace(page);
  await page.locator('#tutor-floating-trigger').click();
  const tutorDrawer = page.getByRole('dialog', {
    name: /^Tutor$/,
  });
  await expect(tutorDrawer).toBeVisible();
  await tutorDrawer.getByRole('button', {name: /^Más acciones$|^More actions$/}).click();
  await tutorDrawer.getByRole('button', {name: /^Privacidad$|^Privacy$/}).click();
  await expect(tutorDrawer).toBeHidden();
  await expect(
    page.getByRole('heading', {name: /Privacidad y tus datos|Privacy & your data/}),
  ).toBeVisible();
  await expect
    .poll(() => page.locator('#app-content').evaluate((el) => (el as HTMLElement).inert))
    .toBe(false);

  const localOnlySwitch = page.getByRole('switch', {name: /Solo en este equipo|Local-Only/});
  await expect(localOnlySwitch).toBeVisible();
  await expect(localOnlySwitch).toHaveAttribute('aria-checked', 'false');
  await localOnlySwitch.click();
  await expect(localOnlySwitch).toHaveAttribute('aria-checked', 'true');
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'privacy vault opened from tutor drawer');
});

test('renders crisp Tutor answers with collapsed sources and suggestions toggle', async ({
  page,
}) => {
  await page.route('**/api/mentor', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(TUTOR_MOCK_RESPONSE),
    });
  });

  await enterDemoWorkspace(page);
  await navigateToTab(page, /Tutor/);
  const conversation = page.getByRole('region', {
    name: /Conversación con el Tutor|Tutor conversation/,
  });
  await expect(page.locator('#tutor-workspace-suggestions')).toBeVisible();
  await expect(
    conversation.getByRole('button', {name: /^Sugerencias$|^Suggestions$/}),
  ).toHaveCount(0);

  await page.locator('#tutor-workspace-question').fill('¿Qué es un fondo de emergencia?');
  await page.getByRole('button', {name: /Enviar pregunta|Send question/}).click();
  await expect(conversation.getByText(TUTOR_MOCK_RESPONSE.answer, {exact: true})).toBeVisible();

  await expect(page.locator('#tutor-workspace-suggestions')).toHaveCount(0);
  const menuButton = page.getByRole('button', {name: /^Más acciones$|^More actions$/});
  await menuButton.click();
  const suggestionsToggle = page.getByRole('button', {
    name: /^Sugerencias$|^Suggestions$/,
  });
  await expect(suggestionsToggle).toBeVisible();
  await expect(suggestionsToggle).toHaveAttribute('aria-expanded', 'false');
  await suggestionsToggle.click();
  await expect(suggestionsToggle).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

  await expect(
    conversation.getByText('Orientacion educativa solamente.', {exact: true}),
  ).toHaveCount(0);
  await expect(
    conversation.getByText('Revisa tu presupuesto mensual.', {exact: true}),
  ).toBeVisible();
  const warningText = await conversation.getByRole('status').innerText();
  expect(warningText).toMatch(/no está configurado|not configured/i);
  expect(warningText).not.toContain('cloud_provider_unavailable');

  const sourcesToggle = conversation.getByRole('button', {name: /^Fuentes$|^Sources$/});
  await expect(sourcesToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(
    conversation.getByText(TUTOR_MOCK_RESPONSE.citations[0].title, {exact: true}),
  ).toHaveCount(0);
  await sourcesToggle.click();
  await expect(sourcesToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(
    conversation.getByText(TUTOR_MOCK_RESPONSE.citations[0].title, {exact: true}),
  ).toBeVisible();
  await expect(conversation.getByText(/Versión 1\.0\.0|Version 1\.0\.0/)).toBeVisible();
  await expect(
    conversation.getByRole('button', {name: /^Guardar nota$|^Save note$/}),
  ).toBeVisible();
  await expect(
    conversation.getByRole('button', {name: /^Guardar plan$|^Save plan$/}),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'tutor workspace answer');
});

test('collapses suggestions and sources inside the floating Tutor drawer after the first reply', async ({
  page,
}) => {
  await page.route('**/api/mentor', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(TUTOR_MOCK_RESPONSE),
    });
  });

  await enterDemoWorkspace(page);
  await page.locator('#tutor-floating-trigger').click();
  const tutorDrawer = page.getByRole('dialog', {
    name: /^Tutor$/,
  });
  await expect(tutorDrawer).toBeVisible();
  await expect(tutorDrawer.locator('#tutor-drawer-suggestions')).toBeVisible();
  await expect(
    tutorDrawer.getByRole('button', {name: /^Sugerencias$|^Suggestions$/}),
  ).toHaveCount(0);

  await page.locator('#tutor-drawer-input').fill('¿Qué es un fondo de emergencia?');
  await tutorDrawer.getByRole('button', {name: /Enviar pregunta|Send question/}).click();
  await expect(tutorDrawer.getByText(TUTOR_MOCK_RESPONSE.answer, {exact: true})).toBeVisible();

  await expect(tutorDrawer.locator('#tutor-drawer-suggestions')).toHaveCount(0);
  const menuButton = tutorDrawer.getByRole('button', {name: /^Más acciones$|^More actions$/});
  await menuButton.click();
  const suggestionsToggle = tutorDrawer.getByRole('button', {
    name: /^Sugerencias$|^Suggestions$/,
  });
  await expect(suggestionsToggle).toHaveAttribute('aria-expanded', 'false');
  await suggestionsToggle.click();
  await expect(suggestionsToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(
    tutorDrawer.getByRole('button', {name: /^Glosario$|^Glossary$/}),
  ).toBeVisible();
  await expect(
    tutorDrawer.getByRole('button', {name: /^Privacidad$|^Privacy$/}),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

  const warningText = await tutorDrawer.getByRole('status').innerText();
  expect(warningText).toMatch(/no está configurado|not configured/i);
  expect(warningText).not.toContain('cloud_provider_unavailable');

  const sourcesToggle = tutorDrawer.getByRole('button', {name: /^Fuentes$|^Sources$/});
  await expect(sourcesToggle).toHaveAttribute('aria-expanded', 'false');
  await sourcesToggle.click();
  await expect(
    tutorDrawer.getByText(TUTOR_MOCK_RESPONSE.citations[0].title, {exact: true}),
  ).toBeVisible();
  await expect(
    tutorDrawer.getByRole('button', {name: /^Abrir en espacio Tutor$|^Open Tutor workspace$/}),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'floating tutor drawer answer');
});

test('keeps Privacy vault and expanded media attachments accessible without overflow', async ({page}) => {
  await enterDemoWorkspace(page);
  await openSettingsArea(page);
  const profileTab = page.getByRole('tab', {name: /^Perfil$|^Profile$/});
  await expect(profileTab).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('heading', {name: /Mi perfil y ajustes|My profile and settings/}),
  ).toBeVisible();

  const attachmentsToggle = page.getByRole('button', {
    name: /Mis archivos y notas de perfil|My profile files and notes/,
  });
  await expect(attachmentsToggle).toHaveAttribute('aria-expanded', 'false');
  await attachmentsToggle.click();
  await expect(attachmentsToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(
    page.locator('#media-attachments-content').getByLabel(/Agregar archivo adjunto|Add attachment file/),
  ).toBeAttached();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'profile expanded media attachments');

  const privacyTab = page.getByRole('tab', {name: /^Privacidad$|^Privacy$/});
  await privacyTab.click();
  await expect(privacyTab).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('heading', {name: /Privacidad y tus datos|Privacy & your data/}),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Respaldo futuro listo|Future backup ready|Listo para respaldo en la nube|Ready for optional cloud backup/i,
    ),
  ).toHaveCount(0);
  await expect(
    page.getByRole('switch', {name: /Solo en este equipo|Local-Only/}),
  ).toBeVisible();
  await expect(
    page.getByLabel(/Seleccionar archivo de respaldo|Select backup file/),
  ).toBeAttached();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'privacy vault');
});

test('keeps Guided setup left-aligned with icon and visible surface in the desktop sidebar across themes', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Desktop sidebar check');

  await enterDemoWorkspace(page);
  const sidebar = page.locator('aside').first();
  const guidedSetup = sidebar.getByRole('button', {
    name: /Plan guiado paso a paso|Guided setup/,
  });
  await expect(guidedSetup).toBeVisible();
  await expect(guidedSetup.locator('svg.lucide-compass')).toBeVisible();

  const initialTheme = await page.locator('html').getAttribute('data-tema');
  await expectGuidedSetupReadable(guidedSetup, 42);

  await page
    .getByRole('button', {name: /Abrir opciones de perfil|Open profile options/})
    .click();
  const profileMenu = page.locator('#desktop-profile-menu');
  await expect(profileMenu).toBeVisible();
  await profileMenu.getByRole('button', {name: /^(Claro|Oscuro|Light|Dark)$/}).click();
  const expectedNextTheme = initialTheme === 'claro' ? 'oscuro' : 'claro';
  await expect(page.locator('html')).toHaveAttribute('data-tema', expectedNextTheme);
  await page.keyboard.press('Escape');
  await expect(profileMenu).toBeHidden();

  await expectGuidedSetupReadable(guidedSetup, 42);
  expect(new Set([initialTheme, expectedNextTheme])).toEqual(
    new Set(['claro', 'oscuro']),
  );

  await page.setViewportSize({width: 1280, height: 640});
  const sidebarSettings = sidebar.getByRole('button', {
    name: /Ajustes de |Settings for /,
  });
  await sidebarSettings.scrollIntoViewIfNeeded();
  await expect(sidebarSettings).toBeVisible();
  const settingsBox = await sidebarSettings.boundingBox();
  expect(settingsBox).not.toBeNull();
  expect(settingsBox!.y).toBeGreaterThanOrEqual(-1);
  expect(settingsBox!.y + settingsBox!.height).toBeLessThanOrEqual(641);
});

test('keeps Guided setup left-aligned in the mobile menu and the workspace header inside 360px', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-360', 'Mobile drawer check');

  await enterDemoWorkspace(page);
  await expectNoHorizontalOverflow(page);
  await expectHeaderControlsWithinViewport(page, '#app-content header');

  await page
    .getByRole('button', {name: /Abrir opciones de perfil|Open profile options/})
    .click();
  const mobileMenu = page.locator('#mobile-profile-menu');
  await expect(mobileMenu).toBeVisible();
  const guidedSetup = mobileMenu.getByRole('button', {
    name: /Plan guiado paso a paso|Guided setup/,
  });
  await expect(guidedSetup).toBeVisible();
  await expect(guidedSetup.locator('svg.lucide-compass')).toBeVisible();
  await expectGuidedSetupReadable(guidedSetup, 44);
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press('Escape');
  await expect(mobileMenu).toBeHidden();
});

test('shows install app actions across workspace entry points and opens an honest guide', async ({
  page,
}, testInfo) => {
  const runtimeErrors = trackUnexpectedErrors(page);
  await enterDemoWorkspace(page);
  await expectHeaderControlsWithinViewport(page, '#app-content header');

  const main = page.locator('#main-content');
  const overviewInstall = main.getByRole('button', {
    name: /^(Instalar app|Install app)$/,
  });
  await expect(overviewInstall).toBeVisible();
  const dismissBanner = main.getByRole('button', {
    name: /Ocultar sugerencia de instalación|Dismiss install suggestion/,
  });
  await expect(dismissBanner).toBeVisible();
  await dismissBanner.click();
  await expect(overviewInstall).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      window.localStorage.getItem('finmentor_pwa_install_banner_dismissed_v1'),
    ),
  ).toBe('1');

  await page.reload();
  await expect(
    page.getByRole('heading', {
      name: /Resumen de tu dinero y bienestar|Your income & monthly spending plan/,
    }),
  ).toBeVisible();
  await expect(
    page.locator('#main-content').getByRole('button', {
      name: /^(Instalar app|Install app)$/,
    }),
  ).toHaveCount(0);

  if (testInfo.project.name === 'desktop-chromium') {
    const headerInstall = page
      .locator('#app-content header')
      .getByRole('button', {name: /Instalar aplicación|Install app/});
    await expect(headerInstall).toBeVisible();

    await page
      .getByRole('button', {name: /Abrir opciones de perfil|Open profile options/})
      .click();
    const profileMenu = page.locator('#desktop-profile-menu');
    await expect(profileMenu).toBeVisible();

    const publicSite = profileMenu.getByRole('button', {
      name: /Página pública|Public site/,
    });
    await expect(publicSite.locator('svg.lucide-external-link')).toBeVisible();
    await expect(publicSite.locator('svg.lucide-help-circle')).toHaveCount(0);

    const popoverInstall = profileMenu.getByRole('button', {
      name: /^(Instalar app|Install app)$/,
    });
    await expect(popoverInstall).toBeVisible();
    const popoverInstallBox = await popoverInstall.boundingBox();
    expect(popoverInstallBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    await popoverInstall.click();
    const guideDialog = page.getByRole('dialog', {
      name: /Instalar FinMentor|Install FinMentor/,
    });
    await expect(guideDialog).toBeVisible();
    await expect(guideDialog).toContainText(
      /barra de direcciones|menú del navegador|address bar|browser menu/i,
    );
    await page.keyboard.press('Escape');
    await expect(guideDialog).toBeHidden();
    await expect(profileMenu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(profileMenu).toBeHidden();
  } else {
    await page
      .getByRole('button', {name: /Abrir opciones de perfil|Open profile options/})
      .click();
    const mobileMenu = page.locator('#mobile-profile-menu');
    await expect(mobileMenu).toBeVisible();
    const mobileInstall = mobileMenu.getByRole('button', {
      name: /Instalar aplicación|Install app/,
    });
    await expect(mobileInstall).toBeVisible();
    const mobileInstallBox = await mobileInstall.boundingBox();
    expect(mobileInstallBox?.height ?? 0).toBeGreaterThanOrEqual(44);

    await mobileInstall.click();
    const guideDialog = page.getByRole('dialog', {
      name: /Instalar FinMentor|Install FinMentor/,
    });
    await expect(guideDialog).toBeVisible();
    await expect(guideDialog).toContainText(
      /menú del navegador|Safari|browser menu|Add to Home Screen|Agregar a pantalla de inicio/i,
    );
    await page.keyboard.press('Escape');
    await expect(guideDialog).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(mobileMenu).toBeHidden();
  }

  await openSettingsArea(page);
  const settingsMain = page.locator('#main-content');
  const settingsInstall = settingsMain.getByRole('button', {
    name: /Instalar aplicación|Install app/,
  });
  await expect(settingsInstall).toBeVisible();
  await expect(
    settingsMain.getByText(
      /Ábrela desde tu pantalla de inicio|Open it from your home screen/,
    ),
  ).toBeVisible();
  const settingsInstallBox = await settingsInstall.boundingBox();
  expect(settingsInstallBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  await settingsInstall.click();
  const settingsGuide = page.getByRole('dialog', {
    name: /Instalar FinMentor|Install FinMentor/,
  });
  await expect(settingsGuide).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press('Escape');
  await expect(settingsGuide).toBeHidden();

  runtimeErrors.expectNoErrors();
});

test('shows an honest empty debt comparison without zero-month or matching-method copy', async ({
  page,
}) => {
  await page.goto('/app');
  const robertoProfile = page.getByRole('button', {
    name: /Don Roberto, adulto mayor|Roberto, retiree and saver/,
  });
  await expect(robertoProfile).toBeVisible();
  await robertoProfile.click();
  await expect(
    page.getByRole('heading', {
      name: /Resumen de tu dinero y bienestar|Your income & monthly spending plan/,
    }),
  ).toBeVisible();

  await navigateToTab(page, /Simulador|Simular|Simulator|Sim/);
  await expect(
    page.getByRole('heading', {
      name: /Simulador "Qué pasa si" en tiempo real|Real-time "what-if" simulator/,
    }),
  ).toBeVisible();

  const main = page.locator('#main-content');
  await expect(
    main.getByText(/Aún sin deudas para comparar|No payoff comparison yet/),
  ).toBeVisible();
  await expect(
    main.getByText(
      /Agrega una deuda abajo para comparar Avalancha y Bola de nieve\.|Add a debt below to compare Avalanche and Snowball\./,
    ),
  ).toBeVisible();
  await expect(main.getByText(/-0 months earlier|-0 meses antes/)).toHaveCount(0);
  await expect(
    main.getByText(/Both methods match here|Ambos métodos coinciden aquí/),
  ).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test('shows natural Tutor quick questions in the empty state', async ({page}) => {
  await enterDemoWorkspace(page);
  await navigateToTab(page, /Tutor/);
  await expect(
    page.getByRole('heading', {name: /Espacio Tutor|Tutor workspace/}),
  ).toBeVisible();

  const emptyState = page.locator('#tutor-workspace-suggestions');
  await expect(emptyState).toBeVisible();
  await expect(emptyState).not.toContainText(
    /mi pregunta para el Tutor|my question for the Tutor/i,
  );
  await expect(emptyState).not.toContainText(
    /mi conversación anterior|my earlier conversation/i,
  );

  const quickQuestions = emptyState.getByRole('button', {
    name: /fondo de emergencia|emergency fund/i,
  });
  await expect(quickQuestions).toHaveCount(3);
  for (const text of await quickQuestions.allTextContents()) {
    expect(text).not.toMatch(
      /mi pregunta para el Tutor|my question for the Tutor/i,
    );
    expect(text).not.toMatch(/mi conversación anterior|my earlier conversation/i);
    expect(text.trim().length).toBeGreaterThan(20);
  }
});
