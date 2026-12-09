import { defineConfig, devices } from '@playwright/test'
import 'dotenv/config'

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3000'

/**
 * The guide pages' pictures (tests/screens): real screenshots of tok-scan, taken in a demo
 * restaurant, in English, Khmer and Chinese → public/guides/. `yarn screens:guides` (local only).
 */
export default defineConfig({
     testDir: './tests/screens',
     testMatch: '*.screens.ts',
     workers: 1,
     timeout: 600_000,
     expect: { timeout: 20_000 },
     reporter: 'list',
     use: {
          baseURL,
          actionTimeout: 15_000,
          screenshot: 'only-on-failure',
          launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined },
     },
     projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
     webServer: {
          command: 'yarn dev',
          url: baseURL,
          reuseExistingServer: true,
          timeout: 240_000,
     },
})
