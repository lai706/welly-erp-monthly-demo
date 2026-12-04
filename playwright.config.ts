import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

/**
 * 測試目標：
 * - 預設：dev server（5173），開發時回饋最快
 * - `E2E_PREVIEW=1`：先建置再跑 `vite preview`（4173），套用 public/_headers 的安全標頭，模擬正式環境
 * - `E2E_BASE_URL=<網址>`：直接對已部署的網站跑（不啟動本機 server），部署後驗收用
 */
const remote = process.env.E2E_BASE_URL
const preview = !!process.env.E2E_PREVIEW
const withHeaders = preview || !!remote

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// require('dotenv').config();

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: './e2e',
  // 部署驗收需要安全標頭，dev server 沒有，只對 preview 或已部署的網站執行
  testIgnore: withHeaders ? [] : ['deploy.spec.ts'],
  /* Maximum time one test can run for. */
  timeout: 30 * 1000,
  expect: {
    /**
     * Maximum time expect() should wait for the condition to be met.
     * For example in `await expect(locator).toHaveText();`
     */
    timeout: 5000,
  },
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'list',
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Maximum time each action such as `click()` can take. Defaults to 0 (no limit). */
    actionTimeout: 0,
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: remote ?? (preview ? 'http://localhost:4173' : 'http://localhost:5173'),

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',

    /* 一律 headless；要看畫面時用 `npx playwright test --headed` */
    headless: true,
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // 會議現場螢幕可能只有 1366×768（spec/01）
        viewport: { width: 1366, height: 768 },
      },
    },
    // 以 Edge／Chrome 為準（tech-stack §2.8），只跑 chromium

    /* Test against mobile viewports. */
    // {
    //   name: 'Mobile Chrome',
    //   use: {
    //     ...devices['Pixel 5'],
    //   },
    // },
    // {
    //   name: 'Mobile Safari',
    //   use: {
    //     ...devices['iPhone 12'],
    //   },
    // },

    /* Test against branded browsers. */
    // {
    //   name: 'Microsoft Edge',
    //   use: {
    //     channel: 'msedge',
    //   },
    // },
    // {
    //   name: 'Google Chrome',
    //   use: {
    //     channel: 'chrome',
    //   },
    // },
  ],

  /* Folder for test artifacts such as screenshots, videos, traces, etc. */
  // outputDir: 'test-results/',

  /* Run your local dev server before starting the tests */
  webServer: remote
    ? undefined
    : {
        // preview 每次重新建置，避免測到舊的 dist/
        command: preview ? 'npm run build-only && npm run preview -- --strictPort' : 'npm run dev',
        port: preview ? 4173 : 5173,
        reuseExistingServer: !preview,
      },
})
