import { readFileSync } from 'node:fs'
import { expect, test, type Download, type Page } from '@playwright/test'
import { expectCheckStep, stepButton } from './helpers'

// 部署驗收（docs/deployment.md §4）：安全標頭只在 vite preview 或正式環境才會套用，
// 所以只在 `E2E_PREVIEW=1` 或 `E2E_BASE_URL=<網址>` 時執行（playwright.config.ts 的 testIgnore）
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

/**
 * 從範例檔走完第 1～5 步，每一步都用到實際功能；每到一步呼叫一次 `onStep`。
 * 回傳下載的交接包。
 */
async function runFullFlow(page: Page, onStep: (step: string) => Promise<void> = async () => {}) {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await onStep('上傳檔案')

  await page.getByRole('button', { name: '沒有檔案？使用範例檔' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '使用 erp-orders.csv' }).click()
  await expectCheckStep(page)
  await onStep('檢查資料')

  await stepButton(page, '月結報表').click()
  await expect(page.getByRole('heading', { name: '月結報表' })).toBeVisible()
  await onStep('月結報表')

  await stepButton(page, 'AI 交接包').click()
  await page.getByRole('button', { name: '複製交接包', exact: true }).click()
  await expect(page.getByRole('button', { name: '已複製', exact: true })).toBeVisible()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: '下載 .txt' }).click()
  const download: Download = await downloading
  await onStep('AI 交接包')

  await stepButton(page, '貼回還原').click()
  await page.getByRole('button', { name: '貼上範例回覆' }).click()
  await expect(page.getByTestId('restore-output')).not.toBeEmpty()
  await onStep('貼回還原')

  return download
}

test('[DEPLOY-01] 不需登入或金鑰即可走完完整流程', async ({ page }) => {
  // 每個測試都是全新的瀏覽器 context（等同無痕視窗：沒有 cookie、沒有登入狀態）
  await runFullFlow(page)
  await expect(page.getByLabel(/金鑰|API key|密碼/i)).toHaveCount(0)
})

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

test('[DEPLOY-03] 整個流程的請求都只發往網站自己的網域', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const outside: string[] = []
  page.on('request', (req) => {
    const url = new URL(req.url())
    // blob:／data: 是瀏覽器內部的資料（下載、內嵌），不經過網路
    if (url.protocol === 'blob:' || url.protocol === 'data:') return
    if (url.origin !== origin) outside.push(req.url())
  })

  await runFullFlow(page)
  expect(outside).toEqual([])
})

test('[DEPLOY-04] 資料只在單一分頁的記憶體，其他分頁與重新整理都看不到', async ({
  page,
  context,
}) => {
  await runFullFlow(page)

  // 瀏覽器端的儲存空間全部是空的
  const stored = await page.evaluate(async () => ({
    local: localStorage.length,
    session: sessionStorage.length,
    idb: (await indexedDB.databases()).length,
    cookie: document.cookie,
  }))
  expect(stored).toEqual({ local: 0, session: 0, idb: 0, cookie: '' })

  // 同一個瀏覽器開第二個分頁：回到第 1 步，沒有第一個分頁的資料
  const other = await context.newPage()
  await other.goto('/')
  await expect(other.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(stepButton(other, '檢查資料')).toBeDisabled()

  // 第一個分頁仍保有資料；重新整理後清空
  await expect(page.getByTestId('restore-output')).not.toBeEmpty()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(stepButton(page, '檢查資料')).toBeDisabled()
})

test('[DEPLOY-05] 1366×768 下每一步都沒有水平捲軸', async ({ page }) => {
  expect(page.viewportSize()).toEqual({ width: 1366, height: 768 })
  const overflow: string[] = []
  await runFullFlow(page, async (step) => {
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }))
    if (scroll > client) overflow.push(`${step}：${scroll} > ${client}`)
  })
  expect(overflow).toEqual([])
})

test('[DEPLOY-06] 下載的交接包 .txt 開頭帶 UTF-8 BOM', async ({ page }) => {
  const download = await runFullFlow(page)
  expect(download.suggestedFilename()).toMatch(/^月結交接包_\d{4}-\d{2}\.txt$/)
  const bytes = readFileSync((await download.path())!)
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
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
