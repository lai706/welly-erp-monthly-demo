import { expect, test, type Page } from '@playwright/test'
import { expectCheckStep, sample, stepButton, upload } from './helpers'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

async function openRestore(page: Page) {
  await page.goto('/')
  await upload(page, sample('variant/calc-check.csv'))
  await expectCheckStep(page)
  await stepButton(page, '貼回還原').click()
  await expect(page.getByRole('heading', { name: '貼回還原' })).toBeVisible()
}

const replyBox = (page: Page) => page.getByLabel('AI 的回覆')
const output = (page: Page) => page.getByTestId('restore-output')

test('[RESTORE-01] 正確代號還原成客戶名稱', async ({ page }) => {
  await openRestore(page)
  await replyBox(page).fill('K01 的毛利下滑，K02 毛利轉負')
  await expect(output(page)).toHaveText('甲測試五金行 的毛利下滑，乙測試機械有限公司 毛利轉負')
  await expect(page.getByTestId('restore-summary')).toHaveText('已還原 2 處（2 家）')
})

test('[RESTORE-02] 不存在的代號標示出來，不硬還原', async ({ page }) => {
  await openRestore(page)
  await replyBox(page).fill('K01、K99、K001、K1 都要追蹤')
  await expect(output(page)).toHaveText('甲測試五金行、K99、K001、K1 都要追蹤')
  await expect(output(page).locator('.code-unknown')).toHaveText(['K99', 'K001', 'K1'])
  await expect(page.getByTestId('restore-unknown')).toHaveText('K99、K001、K1 不存在，未還原')
})

test('[RESTORE-04] HTML 標籤當文字顯示，不執行', async ({ page }) => {
  const dialogs: string[] = []
  page.on('dialog', (d) => {
    dialogs.push(d.message())
    void d.dismiss()
  })
  await openRestore(page)
  await replyBox(page).fill('<b>K01</b><script>alert(1)</script><img src=x onerror=alert(1)>')
  await expect(output(page)).toHaveText(
    '<b>甲測試五金行</b><script>alert(1)</script><img src=x onerror=alert(1)>',
  )
  await expect(output(page).locator('b, script, img')).toHaveCount(0)
  expect(dialogs).toEqual([])
})

test('[RESTORE-07] 連結與圖片不產生可點的元素，也不發出請求', async ({ page }) => {
  await openRestore(page)
  const requests: string[] = []
  page.on('request', (r) => requests.push(r.url()))
  await replyBox(page).fill('[詳見](https://example.com) ![圖](https://example.com/a.png)')
  await expect(output(page)).toHaveText('詳見 ［圖片：圖］')
  await expect(output(page).locator('a, img')).toHaveCount(0)
  expect(requests).toEqual([])
})

test('[RESTORE-08] 切換原始文字，代號仍還原', async ({ page }) => {
  await openRestore(page)
  await replyBox(page).fill('## 標題\n\n**K01** 毛利下滑')
  await expect(output(page).getByRole('heading', { name: '標題' })).toBeVisible()
  await page.getByRole('button', { name: '原始文字' }).click()
  await expect(output(page)).toHaveText('## 標題\n\n**甲測試五金行** 毛利下滑')
  await expect(output(page).getByRole('heading')).toHaveCount(0)
})

test('[RESTORE-09] 複製還原後的 Markdown 原文', async ({ page }) => {
  await openRestore(page)
  await replyBox(page).fill('| 客戶 |\n| --- |\n| K01 |\n| K99 |')
  await page.getByRole('button', { name: '複製', exact: true }).click()
  await expect(page.getByRole('button', { name: '已複製', exact: true })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    '| 客戶 |\n| --- |\n| 甲測試五金行 |\n| K99 |',
  )
})

test('[RESTORE-10] 修改基準日後仍以同一份對照還原', async ({ page }) => {
  await openRestore(page)
  await stepButton(page, 'AI 交接包').click()
  await page.getByRole('button', { name: '複製交接包' }).click()
  await stepButton(page, '月結報表').click()
  await page.getByLabel('基準日', { exact: true }).fill('2026-10-31')
  await expect(page.getByTestId('base-date-notice')).toBeVisible()
  await stepButton(page, '貼回還原').click()
  await replyBox(page).fill('K01 要追蹤')
  await expect(output(page)).toHaveText('甲測試五金行 要追蹤')
})

test('貼上範例回覆後還原並保留到換步驟回來', async ({ page }) => {
  await openRestore(page)
  await page.getByRole('button', { name: '貼上範例回覆' }).click()
  await expect(output(page).locator('table')).toBeVisible()
  await stepButton(page, 'AI 交接包').click()
  await stepButton(page, '貼回還原').click()
  await expect(replyBox(page)).toHaveValue(/## 月結摘要/)
})
