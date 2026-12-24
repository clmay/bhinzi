import { defineConfig, devices } from '@playwright/test';

const port = 4199;

// Runs against the real build, offline copy and all, in the engines people have: Chrome, Safari, and Firefox.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 20_000,
  use: { baseURL: `http://localhost:${port}`, locale: 'en-US', trace: 'on-first-retry', actionTimeout: 5_000 },
  projects: [
    { name: 'android', use: devices['Pixel 7'] },
    { name: 'iphone', use: devices['iPhone 15'] },
    { name: 'firefox', use: devices['Desktop Firefox'], testIgnore: /accessibility|layout/ },
  ],
  webServer: { command: `bash e2e/serve.sh ${port} ${port + 1}`, port, reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
