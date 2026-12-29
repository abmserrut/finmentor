import {expect, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

interface UnexpectedErrorTracker {
  errors: string[];
  expectNoErrors: () => void;
}

export function trackUnexpectedErrors(page: Page): UnexpectedErrorTracker {
  const errors: string[] = [];

  page.on('pageerror', (error) => {
    errors.push(`pageerror: ${error.message}`);
  });
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(`console.error: ${message.text()}`);
    }
  });

  return {
    errors,
    expectNoErrors: () => {
      expect(
        errors,
        `Unexpected runtime errors:\n${errors.join('\n') || 'none'}`,
      ).toEqual([]);
    },
  };
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  await expect.poll(
    async () => {
      const report = await page.evaluate(() => {
        const documentElement = document.documentElement;
        const viewportWidth = documentElement.clientWidth;
        const visibleDialogs = Array.from(
          document.querySelectorAll<HTMLElement>('[role="dialog"]'),
        ).filter((dialog) => {
          const style = window.getComputedStyle(dialog);
          const rect = dialog.getBoundingClientRect();
          const hiddenFromUsers =
            dialog.getAttribute('aria-hidden') === 'true' ||
            dialog.hasAttribute('inert') ||
            dialog.closest('[inert], [aria-hidden="true"]') !== null;
          return (
            !hiddenFromUsers &&
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            Number.parseFloat(style.opacity) > 0 &&
            rect.width > 0 &&
            rect.height > 0
          );
        });
        const overflowingDialogs = visibleDialogs
          .map((dialog) => {
            const rect = dialog.getBoundingClientRect();
            return {
              label: dialog.getAttribute('aria-label') ?? dialog.getAttribute('aria-labelledby') ?? 'dialog',
              left: Math.round(rect.left * 100) / 100,
              right: Math.round(rect.right * 100) / 100,
            };
          })
          .filter((dialog) => dialog.left < -1 || dialog.right > viewportWidth + 1);

        return {
          documentOverflow: documentElement.scrollWidth > viewportWidth + 1,
          scrollWidth: documentElement.scrollWidth,
          clientWidth: viewportWidth,
          overflowingDialogs,
        };
      });

      const hasOverflow = report.documentOverflow || report.overflowingDialogs.length > 0;
      return hasOverflow ? JSON.stringify(report) : 'ok';
    },
    {message: `Horizontal overflow detected on ${page.url()}`},
  ).toBe('ok');
}

export async function expectHeaderControlsWithinViewport(
  page: Page,
  headerSelector: string,
): Promise<void> {
  await expect
    .poll(
      async () =>
        page.evaluate((selector) => {
          const header = document.querySelector<HTMLElement>(selector);
          if (!header) return 'missing header';
          const viewportWidth = document.documentElement.clientWidth;
          const overflowingControls = Array.from(
            header.querySelectorAll<HTMLElement>('a, button'),
          )
            .filter((element) => {
              const style = window.getComputedStyle(element);
              const rect = element.getBoundingClientRect();
              const hiddenFromUsers =
                style.display === 'none' ||
                style.visibility === 'hidden' ||
                Number.parseFloat(style.opacity) === 0 ||
                element.closest('[inert], [aria-hidden="true"]') !== null;
              return !hiddenFromUsers && rect.width > 0 && rect.height > 0;
            })
            .map((element) => {
              const rect = element.getBoundingClientRect();
              return {
                label:
                  element.getAttribute('aria-label') ??
                  element.textContent?.trim().slice(0, 40) ??
                  element.tagName,
                left: Math.round(rect.left * 100) / 100,
                right: Math.round(rect.right * 100) / 100,
              };
            })
            .filter((control) => control.left < -1 || control.right > viewportWidth + 1);

          const headerRect = header.getBoundingClientRect();
          const headerOverflow =
            headerRect.left < -1 || headerRect.right > viewportWidth + 1;

          return overflowingControls.length > 0 || headerOverflow
            ? JSON.stringify({
                viewportWidth,
                header: {
                  left: Math.round(headerRect.left * 100) / 100,
                  right: Math.round(headerRect.right * 100) / 100,
                },
                overflowingControls,
              })
            : 'ok';
        }, headerSelector),
      {message: `Header controls overflow the viewport for ${headerSelector}`},
    )
    .toBe('ok');
}

export async function expectNoSeriousA11yViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({page})
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  const violations = results.violations
    .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      helpUrl: violation.helpUrl,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        html: node.html,
        failureSummary: node.failureSummary,
      })),
    }));

  expect(
    violations,
    `${label}: critical or serious accessibility violations found:\n${JSON.stringify(violations, null, 2)}`,
  ).toEqual([]);
}

export async function enterDemoWorkspace(page: Page): Promise<void> {
  await page.goto('/app');
  const demoProfile = page.getByRole('button', {
    name: /Ana · Asalariada quincenal|Ana · Semi-monthly earner/,
  });
  await expect(demoProfile).toBeVisible();
  await demoProfile.click();

  await expect(
    page.getByRole('heading', {
      name: /Resumen de tu dinero y bienestar|Your income & monthly spending plan/,
    }),
  ).toBeVisible();
}

export async function navigateToTab(page: Page, labelRegex: RegExp): Promise<void> {
  const desktopNavigation = page.getByRole('navigation', {
    name: /Navegación principal|Main navigation/,
  });
  const mobileNavigation = page.getByRole('navigation', {
    name: /Navegación móvil|Mobile navigation/,
  });
  const navigation = (await desktopNavigation.isVisible().catch(() => false))
    ? desktopNavigation
    : mobileNavigation;

  await expect(navigation).toBeVisible();
  const destination = navigation.getByRole('button', {name: labelRegex});
  await expect(destination).toBeVisible();
  await destination.click();
}

export async function openSettingsArea(page: Page): Promise<void> {
  const desktopNavigation = page.getByRole('navigation', {
    name: /Navegación principal|Main navigation/,
  });
  if (await desktopNavigation.isVisible().catch(() => false)) {
    const settingsCard = page.getByRole('button', {name: /Ajustes de |Settings for /});
    await expect(settingsCard).toBeVisible();
    await settingsCard.click();
  } else {
    await navigateToTab(page, /^Ajustes$|^Settings$/);
  }
  await expect(
    page.getByRole('tablist', {name: /Secciones de ajustes|Settings sections/}),
  ).toBeVisible();
}

export async function openPrivacyVault(page: Page): Promise<void> {
  await openSettingsArea(page);
  const privacyTab = page.getByRole('tab', {name: /^Privacidad$|^Privacy$/});
  await expect(privacyTab).toBeVisible();
  await privacyTab.click();
  await expect(privacyTab).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('heading', {name: /Privacidad y tus datos|Privacy & your data/}),
  ).toBeVisible();
}

export async function openTutorToolsTab(page: Page): Promise<void> {
  const toolsToggle = page.getByRole('button', {name: /^(Herramientas|Tools)$/});
  await expect(toolsToggle).toBeVisible();
  await expect(toolsToggle).toHaveAttribute('aria-expanded', 'false');
  await toolsToggle.click();
  await expect(toolsToggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#tutor-tools-panel')).toBeVisible();
}

export interface StoredTutorNote {
  id: string;
  title: string;
  body: string;
  kind: 'note' | 'plan';
  createdAtIso: string;
  updatedAtIso?: string;
  pinned?: boolean;
}

export async function readTutorNotesFromIndexedDb(page: Page): Promise<StoredTutorNote[]> {
  return page.evaluate(() => {
    return new Promise<StoredTutorNote[]>((resolve, reject) => {
      const request = indexedDB.open('finmentor_notes_v1', 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('notes')) {
          request.result.createObjectStore('notes', {keyPath: 'id'});
        }
      };
      request.onerror = () => {
        reject(request.error ?? new Error('Could not open the Tutor notes database.'));
      };
      request.onsuccess = () => {
        const database = request.result;
        const transaction = database.transaction('notes', 'readonly');
        const getAllRequest = transaction.objectStore('notes').getAll();
        getAllRequest.onsuccess = () => {
          resolve(getAllRequest.result as StoredTutorNote[]);
        };
        getAllRequest.onerror = () => {
          reject(getAllRequest.error ?? new Error('Could not read Tutor notes.'));
        };
        transaction.oncomplete = () => {
          database.close();
        };
      };
    });
  });
}
