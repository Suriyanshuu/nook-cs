import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: process.env.CI ? 'github' : 'list',
  // Every test starts with Module 1 skipped (course order, README §8), so Module 2 lessons are open.
  // PW_BASE_URL runs the suite against an already running server (e.g. `wrangler pages dev`) instead of Vite.
  use: { baseURL: process.env.PW_BASE_URL ?? 'http://127.0.0.1:5179', ...devices['Pixel 7'], storageState: 'e2e/start-state.json' },
  // The API is not needed: every learner feature works without it, which these tests also prove.
  webServer: process.env.PW_BASE_URL ? undefined : { command: 'npx vite --port 5179 --strictPort --host 127.0.0.1', url: 'http://127.0.0.1:5179', reuseExistingServer: !process.env.CI },
})
