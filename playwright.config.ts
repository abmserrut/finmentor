import {env} from 'node:process';
import {defineConfig, devices} from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(env.CI),
  retries: env.CI ? 1 : 0,
  reporter: [['list'], ['html', {open: 'never'}]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
    locale: 'es-PA',
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: {width: 1280, height: 800},
      },
    },
    {
      name: 'mobile-360',
      use: {
        ...devices['Pixel 7'],
        viewport: {width: 360, height: 800},
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: 'npm run build && PORT=4173 NODE_ENV=production node dist-server/server.js',
    url: 'http://127.0.0.1:4173/api/health',
    reuseExistingServer: !env.CI,
    timeout: 120_000,
  },
});
