import { expect, test, type Page } from '@playwright/test'
import { expectCheckStep, stepButton } from './helpers'

// 部署驗收（docs/deployment.md §4）：安全標頭只在 vite preview 或正式環境才會套用，
// 所以只在 `E2E_PREVIEW=1` 時執行（playwright.config.ts 的 testIgnore）
test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

/** 在頁面載入前掛上 CSP 違規監聽，違規內容存進 window.__csp */
async function watchCsp(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] }
    w.__csp = []
    document.addEventListener('securitypolicyviolation', (e) => {
      w.__csp.push(`${e.effectiveDirective} ${e.blockedURI}`)
    })
  })
  return () => page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)
}

/** 從範例檔走完第 1～5 步，每一步都用到實際功能 */
async function runFullFlow(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '沒有檔案？使用範例檔' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '使用 erp-orders.csv' }).click()
  await expectCheckStep(page)

  await stepButton(page, '月結報表').click()
  await expect(page.getByRole('heading', { name: '月結報表' })).toBeVisible()

  await stepButton(page, 'AI 交接包').click()
  await page.getByRole('button', { name: '複製交接包', exact: true }).click()
  await expect(page.getByRole('button', { name: '已複製', exact: true })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '下載 .txt' }).click()
  await download

  await stepButton(page, '貼回還原').click()
  await page.getByRole('button', { name: '貼上範例回覆' }).click()
  await expect(page.getByTestId('restore-output')).not.toBeEmpty()
}

test('[DEPLOY-02] 回應帶有安全標頭，走完流程沒有任何 CSP 違規', async ({ page }) => {
  const violations = await watchCsp(page)
  const res = await page.goto('/')
  const headers = res!.headers()
  expect(headers['content-security-policy']).toContain("connect-src 'none'")
  expect(headers['referrer-policy']).toBe('no-referrer')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['permissions-policy']).toContain('clipboard-write=(self)')

  await runFullFlow(page)
  expect(await violations()).toEqual([])
})

test('[DEPLOY-07] 分享預覽與圖示設定齊全，圖片都能取得', async ({ page, request }) => {
  await page.goto('/')
  const meta = (selector: string) => page.locator(selector).getAttribute('content')
  expect(await meta('meta[name="robots"]')).toBe('noindex')
  expect(await meta('meta[property="og:title"]')).toBe('月結報表小工具')
  expect(await meta('meta[property="og:description"]')).toBeTruthy()
  expect(await meta('meta[name="twitter:card"]')).toBe('summary_large_image')

  // 平台的抓取程式只認完整網址
  const ogImage = new URL((await meta('meta[property="og:image"]'))!)
  expect(ogImage.protocol).toBe('https:')

  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((l) => l.getAttribute('href')!))
  for (const path of [...icons, ogImage.pathname]) {
    const res = await request.get(path)
    expect(res.status(), path).toBe(200)
    expect(res.headers()['content-type'], path).toMatch(/^image\//)
  }
})
