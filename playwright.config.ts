import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  expect: { timeout: 15000 },
  reporter: 'list',
  use: {
    baseURL: process.env.VALLEY_URL || 'http://127.0.0.1:5173',
    viewport: { width: 1366, height: 768 },
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    launchOptions: { args: ['--enable-gpu'] },
    screenshot: 'only-on-failure',
  },
  webServer: process.env.VALLEY_URL
    ? undefined
    : {
        command: 'npm run dev -- --port 5173 --strictPort',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: true,
      },
});
