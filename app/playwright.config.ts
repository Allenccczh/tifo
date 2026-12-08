import { defineConfig, devices } from '@playwright/test'
import { smokeBaseURL } from './smoke/helpers/base-url'

export default defineConfig({
  testDir: './smoke',
  globalSetup: './smoke/global-setup.ts',
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Serial execution: several specs log in and mutate shared seeded data
  // (forms, applications, chat), so we avoid cross-file races.
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: smokeBaseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    viewport: { width: 1440, height: 1200 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
})
