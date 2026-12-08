import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './smoke',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'cd ../server && pnpm run start:dev',
      url: 'http://localhost:3000/api/v1/status',
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: 'pnpm run dev',
      url: 'http://localhost:5173/admin/login',
      reuseExistingServer: true,
      timeout: 15_000,
    },
  ],
})
