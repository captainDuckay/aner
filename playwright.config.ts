import { Project, defineConfig } from '@playwright/test';

const port = 4173;
const liveUrl = process.env['E2E_URL'];
const chromium: Project = { name: 'chromium', use: { browserName: 'chromium' } };
const webkit: Project = { name: 'webkit', use: { browserName: 'webkit' } };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: process.env['CI'] ? '100%' : undefined,
  forbidOnly: !!process.env['CI'],
  timeout: 15_000,
  expect: { timeout: 4_000 },
  reporter: process.env['CI'] ? [['github'], ['list']] : 'list',
  use: {
    baseURL: liveUrl ?? `http://127.0.0.1:${port}/`,
    locale: 'en-GB',
    trace: 'retain-on-failure',
  },
  projects: liveUrl ? [chromium] : [chromium, webkit],
  webServer: liveUrl
    ? undefined
    : {
        command: 'node e2e/serve.mjs',
        env: { PORT: `${port}` },
        port,
        reuseExistingServer: !process.env['CI'],
      },
});
