import { defineConfig } from '@playwright/test'
import { WORKERS } from './tests/e2e/houses.ts'

/** Started by `npm run test:e2e` (tests/e2e/run.ts), with the emulators already running. */
export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: '.e2e/results',
  fullyParallel: true,
  workers: process.env.CI ? WORKERS : Math.min(WORKERS, 4),
  forbidOnly: Boolean(process.env.CI),
  // A test that passes at the second try is reported as "flaky", not hidden.
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { outputFolder: '.e2e/report', open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    // A phone, as the app is meant for.
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: 'it-IT',
    timezoneId: 'Europe/Rome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // A button that isn't there: say so soon, not at the end of the test.
    actionTimeout: 10_000,
  },
  webServer: {
    command: 'npx vite preview --outDir .e2e/dist --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
  },
})
