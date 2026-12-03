import { expect, test, type Page } from '@playwright/test'
import { expectCheckStep, sample, textFile, upload, type UploadFile } from './helpers'

async function open(page: Page, file: UploadFile) {
  await page.goto('/')
  await upload(page, file)
  await expectCheckStep(page)
}

/** 待處理表中 CSV 列號為 rowNo 的那一列 */
function pendingRow(page: Page, rowNo: number) {
  return page
    .getByRole('row')
    .filter({ has: page.getByRole('cell', { name: String(rowNo), exact: true }) })
}

test.describe('檢查資料（spec/03）', () => {
  test('[CLEAN-01] 主要示範檔的檢查結果', async ({ page }) => {
    await open(page, sample('main/erp-orders.csv'))
    await expect(page.getByTestId('file-info')).toContainText('UTF-8（含 BOM）')
    await expect(page.getByTestId('file-info')).toContainText('404 列')
    await expect(page.getByTestId('card-pending')).toContainText('4 列')
    await expect(page.getByTestId('card-pending')).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByTestId('card-warning')).toContainText('1 家')
    await expect(page.getByTestId('footer-note')).toHaveText('待處理的 4 列不計入報表')
  })

  test('[CLEAN-02] 統一編號空白列為待處理', async ({ page }) => {
    await open(page, sample('errors/taxid-blank.csv'))
    const row = pendingRow(page, 3)
    await expect(row).toContainText('ER0002')
    await expect(row).toContainText('統一編號空白')
    await expect(row.locator('code')).toHaveCount(0)
    await expect(page.getByTestId('card-pending')).toContainText('未計入 NT$ 3,000')
  })

  test('[CLEAN-03] 統一編號格式不符為警告，以公司為單位', async ({ page }) => {
    await open(page, sample('errors/taxid-format.csv'))
    await expect(page.getByTestId('card-pending')).toContainText('0 列')
    await expect(page.getByTestId('card-warning')).toContainText('2 家')
    await expect(page.getByTestId('card-warning')).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('row').filter({ hasText: '2468135' }).first()).toContainText(
      '統一編號只有 7 碼，可能經 Excel 存檔遺失前導零',
    )
    await expect(page.getByRole('row').filter({ hasText: 'A2468135' })).toContainText(
      '統一編號不是 8 碼數字',
    )
  })

  test('[CLEAN-04] 不驗證統一編號檢查碼', async ({ page }) => {
    await open(page, sample('main/erp-orders.csv'))
    await page.getByTestId('card-warning').click()
    await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(1)
    await expect(page.getByRole('table')).toContainText('只有 7 碼')
  })

  test('[CLEAN-05] 日期不存在列為待處理', async ({ page }) => {
    await open(page, sample('errors/date-invalid.csv'))
    const row = pendingRow(page, 3)
    await expect(row).toContainText('單據日期')
    await expect(row.locator('code')).toHaveText('2026/02/30')
    await expect(row).toContainText('日期不存在')
  })

  test('[CLEAN-06] 收款日期無法解析時列為待處理', async ({ page }) => {
    await open(page, sample('errors/payment-date-invalid.csv'))
    const row = pendingRow(page, 2)
    await expect(row).toContainText('收款日期')
    await expect(row.locator('code')).toHaveText('2026/13/05')
    await expect(row).toContainText('日期不存在')
  })

  test('[CLEAN-07] 數字欄位轉換後仍不是數字', async ({ page }) => {
    await open(page, sample('errors/number-invalid.csv'))
    const row = pendingRow(page, 3)
    await expect(row).toContainText('數量')
    await expect(row.locator('code')).toHaveText('10箱')
    await expect(row).toContainText('不是數字')
  })

  test('[CLEAN-08] 單價空白且數量為 0', async ({ page }) => {
    await open(page, sample('errors/price-blank-qty-zero.csv'))
    const row = pendingRow(page, 3)
    await expect(row).toContainText('單價')
    await expect(row).toContainText('單價空白且數量為 0，無法回推單價')
  })

  test('[CLEAN-09] 同一訂單的帳款到期日不一致，該單號每一列都待處理', async ({ page }) => {
    await open(page, sample('errors/order-dates-mismatch.csv'))
    const reason = '同一訂單的帳款到期日不一致'
    await expect(pendingRow(page, 2)).toContainText('ER0001')
    await expect(pendingRow(page, 2).locator('code')).toHaveText('2026/11/30')
    await expect(pendingRow(page, 2)).toContainText(reason)
    await expect(pendingRow(page, 3).locator('code')).toHaveText('2026/10/31')
    await expect(pendingRow(page, 3)).toContainText(reason)
  })

  test('[CLEAN-10] 一列有多個問題時全部列出', async ({ page }) => {
    const lines = sample('errors/date-invalid.csv').buffer.toString('utf8').split(/\r?\n/)
    const fields = lines[2]!.split(',')
    fields[12] = '10箱'
    lines[2] = fields.join(',')
    await open(page, textFile('multi.csv', lines.join('\r\n')))

    const row = pendingRow(page, 3)
    await expect(row).toHaveCount(1)
    await expect(row.locator('li')).toHaveCount(2)
    await expect(row.locator('li').nth(0)).toContainText('單據日期')
    await expect(row.locator('li').nth(1)).toContainText('數量')
  })

  test('[CLEAN-11] 自動修正列出格式修正與同一公司合併', async ({ page }) => {
    await open(page, sample('main/erp-orders.csv'))
    await page.getByTestId('card-fixed').click()
    const panel = page.getByRole('tabpanel')
    for (const kind of ['民國年轉西元', '全形數字轉半形', '去除千分位', '單價回推']) {
      await expect(panel).toContainText(kind)
    }
    await expect(panel.getByRole('row').filter({ hasText: '74208641' })).toContainText(' / ')
    await expect(panel.getByRole('row').filter({ hasText: '11221451' })).toContainText(/C003|C036/)
    await expect(panel.getByRole('row').filter({ hasText: '11221451' })).toContainText(' / ')
  })

  test('[CLEAN-12] 沒有待處理與警告時仍顯示檢查結果', async ({ page }) => {
    await open(page, sample('variant/erp-orders-b.csv'))
    await expect(page.getByText('所有資料都可以計算')).toBeVisible()
    await expect(page.getByTestId('card-fixed')).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByTestId('footer-note')).toHaveText('')
  })

  test('[CLEAN-13] Big5 檔案顯示偵測到的編碼', async ({ page }) => {
    await open(page, sample('variant/erp-orders-big5.csv'))
    await expect(page.getByTestId('file-info')).toContainText('Big5')
    await expect(page.getByText('所有資料都可以計算')).toBeVisible()
    // 第 2 步沒有顯示客戶名稱的表格；中文解碼以頁面沒有替代字元檢查，客戶名稱在報表畫面再驗
    await expect(page.locator('body')).not.toContainText('�')
  })
})
