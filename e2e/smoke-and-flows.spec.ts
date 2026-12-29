import {expect, test} from '@playwright/test';
import {
  enterDemoWorkspace,
  expectNoHorizontalOverflow,
  expectNoSeriousA11yViolations,
  navigateToTab,
  openPrivacyVault,
  openSettingsArea,
  openTutorToolsTab,
  readTutorNotesFromIndexedDb,
  trackUnexpectedErrors,
} from './helpers';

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
