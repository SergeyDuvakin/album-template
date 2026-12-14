import { defineConfig, devices } from '@playwright/test';

// iPhone 11 in WebKit (closest to Safari on Sergey's / Nastya's phones).
export default defineConfig({
  testDir: 'tests',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4173/', trace: 'retain-on-failure' },
  projects: [{ name: 'iphone11-webkit', use: { ...devices['iPhone 11'], browserName: 'webkit' } }],
  webServer: { command: 'npx vite preview', url: 'http://127.0.0.1:4173/', reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
