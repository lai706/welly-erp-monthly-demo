import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { expectCheckStep, expectUploadError, sample, stepButton, upload } from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

function dialog(page: Page) {
  return page.getByRole('dialog', { name: '範例檔' })
}

test.describe('範例檔視窗（spec/01）', () => {
  test('[UI-03] 從第 1 步的連結開啟，「使用」直接載入並進入第 2 步', async ({ page }) => {
    await page.getByRole('button', { name: '沒有檔案？使用範例檔' }).click()
    await expect(dialog(page)).toContainText('全部為虛構測試資料')
    await dialog(page).getByRole('button', { name: '使用 erp-orders.csv' }).click()
    await expect(dialog(page)).toBeHidden()
    await expectCheckStep(page)
    await expect(page.getByTestId('file-info')).toContainText('erp-orders.csv')
  })

  test('[UI-03] 從頂部列開啟並下載，內容與原檔相同', async ({ page }) => {
    await page.getByRole('banner').getByRole('button', { name: '範例檔' }).click()
    const downloading = page.waitForEvent('download')
    await dialog(page).getByRole('button', { name: '下載 calc-check.csv' }).click()
    const file = await downloading
    expect(file.suggestedFilename()).toBe('calc-check.csv')
    const saved = readFileSync(await file.path())
    expect(saved.equals(sample('variant/calc-check.csv').buffer)).toBe(true)
    await expect(dialog(page)).toBeVisible()
  })

  test('[UI-03] 錯誤示範預設收合，展開後可使用', async ({ page }) => {
    await page.getByRole('button', { name: '沒有檔案？使用範例檔' }).click()
    const toggle = dialog(page).getByRole('button', { name: /錯誤示範/ })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(dialog(page).getByRole('button', { name: '使用 empty.csv' })).toBeHidden()
    await toggle.click()
    await dialog(page).getByRole('button', { name: '使用 empty.csv' }).click()
    await expectUploadError(page, '檔案是空的')
  })

  test('[UI-03] Big5 範例檔以原始編碼載入', async ({ page }) => {
    await page.getByRole('button', { name: '沒有檔案？使用範例檔' }).click()
    await dialog(page).getByRole('button', { name: '使用 erp-orders-big5.csv' }).click()
    await expectCheckStep(page)
    await expect(page.getByTestId('file-info')).toContainText('Big5')
  })

  test('[UI-05] 已有資料時使用範例檔，回到第 1 步確認換檔', async ({ page }) => {
    await upload(page, sample('main/erp-orders.csv'))
    await expectCheckStep(page)
    await stepButton(page, '月結報表').click()
    await page.getByRole('banner').getByRole('button', { name: '範例檔' }).click()
    await dialog(page).getByRole('button', { name: '使用 erp-orders-b.csv' }).click()
    await expect(page.getByTestId('replace-confirm')).toContainText(
      '換成新檔案？目前的報表與交接包會清除。',
    )
    await page.getByRole('button', { name: '換檔' }).click()
    await expectCheckStep(page)
    await expect(page.getByTestId('file-info')).toContainText('erp-orders-b.csv')
  })
})
