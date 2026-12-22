import {expect, test} from '@playwright/test';
import {
  enterDemoWorkspace,
  expectNoHorizontalOverflow,
  expectNoSeriousA11yViolations,
  navigateToTab,
  openTutorToolsTab,
  readTutorNotesFromIndexedDb,
  trackUnexpectedErrors,
} from './helpers';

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
  await navigateToTab(page, /Aprende|Aprender|Learn/);
  await expect(page.getByRole('heading', {name: /^Aprende$|^Learn$/})).toBeVisible();

  await page.getByRole('button', {name: 'Preguntar al Tutor', exact: true}).first().click();
  const tutorDrawer = page.getByRole('dialog', {name: /Tutor FinMentor|FinMentor Tutor/});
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
    page.getByText(/Tus preguntas y respuestas aparecerán aquí|Your questions and answers will appear here/),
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

test('keeps core tabs accessible and free of horizontal overflow', async ({page}) => {
  await enterDemoWorkspace(page);

  const screens = [
    {
      name: 'overview',
      tab: /Inicio|Resumen|Overview|Home/,
      heading: /Resumen de tu dinero y bienestar|Your cashflow & balanced buckets/,
    },
    {
      name: 'ledger',
      tab: /Movimientos|Gastos|Activity/,
      heading: /Importar o descargar tus movimientos|Import or download your activity/,
    },
    {
      name: 'learn',
      tab: /Aprende|Aprender|Learn/,
      heading: /^Aprende$|^Learn$/,
    },
    {
      name: 'tutor',
      tab: /Tutor/,
      heading: /Espacio Tutor|Tutor workspace/,
    },
    {
      name: 'profile',
      tab: /Mi perfil|Perfil|Profile/,
      heading: /Mi perfil y ajustes|My profile and settings/,
    },
  ];

  for (const screen of screens) {
    await navigateToTab(page, screen.tab);
    await expect(page.getByRole('heading', {name: screen.heading})).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectNoSeriousA11yViolations(page, `${screen.name} tab`);
  }

  const profileSections = [
    {name: 'profile account', tab: /^Cuenta$|^Account$/},
    {name: 'profile preferences', tab: /^Preferencias$|^Preferences$/},
    {name: 'profile about', tab: /^Acerca y comentarios$|^About and feedback$/},
  ];

  for (const section of profileSections) {
    const profileTab = page.getByRole('tab', {name: section.tab});
    await expect(profileTab).toBeVisible();
    await profileTab.click();
    await expect(profileTab).toHaveAttribute('aria-selected', 'true');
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
  await expect(page.getByText(/Guía disponible sin conexión|Guide available offline/)).toBeVisible();

  const questionInput = page.locator('#tutor-workspace-question');
  await questionInput.fill('¿Qué es un fondo de emergencia?');
  await page.getByRole('button', {name: /^Preguntar$|^Ask$/}).click();

  const conversation = page.getByRole('region', {
    name: /Conversación con el Tutor|Tutor conversation/,
  });
  await expect(
    conversation.getByText('¿Qué es un fondo de emergencia?', {exact: true}),
  ).toBeVisible();
  await expect(conversation.getByText(/^Guía sin conexión$|^Offline guide$/)).toBeVisible();
  expect(mentorRequests).toBe(0);
});

test('keeps Privacy vault and expanded media attachments accessible without overflow', async ({page}) => {
  await enterDemoWorkspace(page);
  await navigateToTab(page, /Mi perfil|Perfil|Profile/);
  await expect(
    page.getByRole('heading', {name: /Mi perfil y ajustes|My profile and settings/}),
  ).toBeVisible();

  const accountTab = page.getByRole('tab', {name: /^Cuenta$|^Account$/});
  await accountTab.click();
  await expect(accountTab).toHaveAttribute('aria-selected', 'true');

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

  const preferencesTab = page.getByRole('tab', {name: /^Preferencias$|^Preferences$/});
  await preferencesTab.click();
  await expect(preferencesTab).toHaveAttribute('aria-selected', 'true');

  const privacyButton = page
    .getByRole('tabpanel', {name: /^Preferencias$|^Preferences$/})
    .getByRole('button', {name: /^Privacidad y datos$|^Privacy and data$/});
  await expect(privacyButton).toBeVisible();
  await privacyButton.click();
  await expect(
    page.getByRole('heading', {name: /Privacidad y tus datos|Privacy & your data/}),
  ).toBeVisible();
  await expect(
    page.getByLabel(/Seleccionar archivo de respaldo|Select backup file/),
  ).toBeAttached();
  await expectNoHorizontalOverflow(page);
  await expectNoSeriousA11yViolations(page, 'privacy vault');
});
