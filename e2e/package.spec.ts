import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { expectCheckStep, sample, stepButton, upload } from './helpers'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

async function openPackage(page: Page, file = 'variant/calc-check.csv') {
  await page.goto('/')
  await upload(page, sample(file))
  await expectCheckStep(page)
  await stepButton(page, 'AI 交接包').click()
  await expect(page.getByRole('heading', { name: 'AI 交接包' })).toBeVisible()
}

const packageText = (page: Page) => page.getByTestId('package-text')
const copyButton = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

test('[PKG-07] 金額預設精確到元，切換後重新產生，複製按鈕重設', async ({ page }) => {
  await openPackage(page)
  await expect(packageText(page)).toContainText('【逾期帳款】共 3 張訂單，合計 2,800 元')
  await expect(page.getByText('只有一筆的金額仍取到萬元')).toBeVisible()

  await copyButton(page, '複製交接包').click()
  await expect(copyButton(page, '已複製')).toBeVisible()
  await expect(page.getByText('貼到公司核准的 AI 工具')).toBeVisible()

  await page.getByText('金額精確到元').click()
  await expect(packageText(page)).toContainText('【逾期帳款】共 3 張訂單，合計不到 1 萬元')
  await expect(copyButton(page, '複製交接包')).toBeVisible()
  await expect(page.getByText('目前金額取到萬元')).toBeVisible()
})

test('[PKG-07] 回到報表修改基準日後，交接包更新', async ({ page }) => {
  await openPackage(page)
  await copyButton(page, '複製交接包').click()
  await expect(copyButton(page, '已複製')).toBeVisible()

  await stepButton(page, '月結報表').click()
  await page.getByLabel('基準日', { exact: true }).fill('2026-10-31')
  await expect(page.getByTestId('base-date-notice')).toBeVisible()
  await stepButton(page, 'AI 交接包').click()

  await expect(packageText(page)).toContainText('【期間】2026/09～2026/10，基準日 2026/10/31')
  await expect(copyButton(page, '複製交接包')).toBeVisible()
})

test('[PKG-08] 複製與下載的內容和畫面一致', async ({ page }) => {
  await openPackage(page)
  const shown = await packageText(page).textContent()
  expect(shown).toContain('【期間】2026/09～2026/11，基準日 2026/11/30')

  await copyButton(page, '複製交接包').click()
  await expect(copyButton(page, '已複製')).toBeVisible()
  expect(await clipboard(page)).toBe(shown)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: '下載 .txt' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('月結交接包_2026-11.txt')
  const bytes = readFileSync((await download.path())!)
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  expect(bytes.subarray(3).toString('utf8')).toBe(shown)
})

test('[PKG-09] 代號對照只在本機顯示', async ({ page }) => {
  await openPackage(page)
  const map = page.getByTestId('code-map')
  await expect(map.getByText('甲測試五金行')).toBeHidden()

  await map.getByText('代號對照（只在本機）').click()
  for (const [code, name] of [
    ['K01', '甲測試五金行'],
    ['K02', '乙測試機械有限公司'],
    ['K03', '丙測試建材行'],
  ]) {
    await expect(map.getByRole('listitem').filter({ hasText: code })).toContainText(name)
  }

  await copyButton(page, '複製交接包').click()
  await expect(copyButton(page, '已複製')).toBeVisible()
  const copied = await clipboard(page)
  for (const name of ['甲測試五金行', '乙測試機械有限公司', '丙測試建材行', '12345678']) {
    expect(copied).not.toContain(name)
  }
})

test('[PKG-10] 註明未計入的待處理列數', async ({ page }) => {
  await openPackage(page, 'main/erp-orders.csv')
  await expect(packageText(page)).toContainText('【資料】另有 4 列資料有問題，未計入以下數字')
})
