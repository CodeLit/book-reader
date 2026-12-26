import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  use: { baseURL: 'http://127.0.0.1:5198', locale: 'en-US' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'webkit', use: devices['Desktop Safari'], grep: /phone/ }
  ],
  webServer: { command: 'bun demo/serve.ts', url: 'http://127.0.0.1:5198', reuseExistingServer: !process.env.CI }
})
