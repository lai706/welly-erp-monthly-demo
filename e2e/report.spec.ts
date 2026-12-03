import { expect, test, type Page } from '@playwright/test'
import { expectCheckStep, sample, textFile, upload, type UploadFile } from './helpers'

const HEADER =
  '單據日期,訂單單號,客戶代號,客戶名稱,統一編號,聯絡人,聯絡電話,Email,送貨地址,業務員,品號,品名,數量,單位,單價,單位成本,未稅金額,帳款到期日,收款日期,備註'

/** 組一列測試資料；未指定的欄位給中性值 */
function line(f: {
  date: string
  orderNo: string
  taxId?: string
  product?: string
  qty: string
  price: string
  cost: string
  amount: string
  due: string
  paid?: string
}) {
  return [
    f.date,
    f.orderNo,
    'T001',
    '甲測試五金行',
    f.taxId ?? '12345678',
    '王測試',
    '02-12345678',
    'buyer@test-a.example',
    '臺北市測試區螺旋路 1 號',
    '業務甲',
    'CK-BOLT',
    f.product ?? '測試螺栓',
    f.qty,
    '支',
    f.price,
    f.cost,
    f.amount,
    f.due,
    f.paid ?? '',
    '',
  ].join(',')
}

const csv = (name: string, ...rows: string[]) => textFile(name, [HEADER, ...rows].join('\n'))

async function openReport(page: Page, file: UploadFile) {
  await page.goto('/')
  await upload(page, file)
  await expectCheckStep(page)
  await page.getByRole('button', { name: '下一步：看報表' }).click()
  await expect(page.getByRole('heading', { name: '月結報表' })).toBeVisible()
}

const calcCheck = sample('variant/calc-check.csv')
const A = '甲測試五金行'
const B = '乙測試機械有限公司'
const C = '丙測試建材行'

function marginRow(page: Page, name: string) {
  return page
    .getByTestId('margin-table')
    .locator('tbody tr')
    .filter({ has: page.getByRole('cell', { name, exact: true }) })
}

async function customerOrder(page: Page) {
  return page.getByTestId('margin-table').locator('tbody tr td:first-child').allInnerTexts()
}

test.describe('月結報表（spec/05）', () => {
  test('[RPT-01] 摘要卡顯示三類問題的數量', async ({ page }) => {
    await openReport(page, calcCheck)
    await expect(page.getByTestId('card-margin')).toContainText('2 家異常')
    await expect(page.getByTestId('card-margin')).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByTestId('card-overdue')).toContainText('3 筆')
    await expect(page.getByTestId('card-overdue')).toContainText('NT$ 2,800')
    await expect(page.getByTestId('card-below')).toContainText('1 筆')
    await expect(page.getByTestId('card-below')).toContainText('差額 NT$ 100')
  })

  test('[RPT-02] 毛利率表每格顯示毛利率與變化', async ({ page }) => {
    await openReport(page, calcCheck)
    const cells = marginRow(page, A).locator('td')
    await expect(cells.nth(3)).toContainText('30.0%')
    await expect(cells.nth(3)).toContainText('-13.8')
    await expect(cells.nth(3)).toHaveClass(/bad/)
    await expect(cells.nth(1)).toHaveText('25.0%')
  })

  test('[RPT-03] 無交易、不適用與無法比較分開顯示', async ({ page }) => {
    await openReport(page, calcCheck)
    const cells = marginRow(page, C).locator('td')
    await expect(cells.nth(2)).toContainText('不適用')
    await expect(cells.nth(3)).toContainText('無法比較')
  })

  test('[RPT-04] 期間合計以加總後的收入與成本計算', async ({ page }) => {
    await openReport(page, calcCheck)
    await expect(page.getByTestId('margin-table').locator('th').last()).toHaveText('9～11 月合計')
    await expect(marginRow(page, A).locator('td').last()).toHaveText('29.1%')
  })

  test('[RPT-05] 預設排序為異常客戶優先，全體固定在第一列', async ({ page }) => {
    await openReport(page, calcCheck)
    expect(await customerOrder(page)).toEqual(['全體', A, B, C])
  })

  test('[RPT-06] 點欄名排序，無數值的格子排在最後', async ({ page }) => {
    await openReport(page, calcCheck)
    const head = page.getByRole('button', { name: '2026/10' })
    await head.click()
    await head.click()
    expect(await customerOrder(page)).toEqual(['全體', B, A, C])
    await expect(page.getByRole('columnheader', { name: '2026/10' })).toHaveAttribute(
      'aria-sort',
      'ascending',
    )
    await head.click()
    expect(await customerOrder(page)).toEqual(['全體', A, B, C])
  })

  test('[RPT-07] 只看異常', async ({ page }) => {
    await openReport(page, calcCheck)
    await page.getByText('只看異常').click()
    expect(await customerOrder(page)).toEqual(['全體', A, B])
  })

  test('[RPT-08] 只有一個月份時提示無法比較趨勢', async ({ page }) => {
    await openReport(page, sample('variant/erp-orders-2026-12-partial.csv'))
    const heads = page.getByTestId('margin-table').locator('th')
    await expect(heads).toHaveCount(3)
    await expect(heads.nth(1)).toHaveText('2026/12')
    await expect(page.getByTestId('single-month')).toHaveText('只有一個月份，無法比較趨勢。')
    await expect(page.getByRole('alert').filter({ hasText: '錯誤' })).toHaveCount(0)
  })

  test('[RPT-09] 基準日晚於最晚單據日期超過 7 天時提示', async ({ page }) => {
    await openReport(page, sample('variant/erp-orders-2026-12-partial.csv'))
    await expect(page.getByLabel('基準日')).toHaveValue('2026-12-31')
    const notice = page.getByTestId('base-date-notice')
    await expect(notice).toContainText('基準日比最晚單據日期晚了 26 天')
    // 已經是預設值，不提供恢復按鈕
    await expect(notice.getByRole('button', { name: '恢復預設基準日' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '恢復預設', exact: true })).toHaveCount(0)
  })

  test('[RPT-10] 基準日早於最晚單據日期時提示不計入的列數', async ({ page }) => {
    await openReport(page, calcCheck)
    await page.getByLabel('基準日').fill('2026-10-31')
    await expect(page.getByTestId('base-date-notice')).toContainText(
      '11/01～11/30 的 3 列不計入報表。',
    )
    const heads = page.getByTestId('margin-table').locator('th')
    await expect(heads).toHaveCount(4)
    await expect(heads.nth(1)).toHaveText('2026/09')
    await expect(heads.nth(2)).toHaveText('2026/10')
    await expect(page.getByTestId('card-overdue')).toContainText('2 筆')
    await expect(page.getByTestId('card-overdue')).toContainText('NT$ 1,800')
    await page.getByRole('button', { name: '恢復預設', exact: true }).click()
    await expect(page.getByLabel('基準日')).toHaveValue('2026-11-30')
    await expect(page.getByTestId('base-date-notice')).toHaveCount(0)
  })

  test('[RPT-11] 基準日早於最早單據日期時顯示空白狀態', async ({ page }) => {
    await openReport(page, calcCheck)
    await page.getByLabel('基準日').fill('2026-08-31')
    const empty = page.getByTestId('report-empty')
    await expect(empty).toContainText('基準日 2026/08/31 之前沒有資料')
    await expect(page.getByRole('tablist', { name: '月結報表' })).toHaveCount(0)
    await empty.getByRole('button', { name: '恢復預設基準日' }).click()
    await expect(page.getByTestId('card-margin')).toBeVisible()
  })

  test('[RPT-12] 逾期帳款依逾期天數排序並顯示合計', async ({ page }) => {
    await openReport(page, calcCheck)
    await page.getByTestId('card-overdue').click()
    const rows = page.getByTestId('overdue-table').locator('tbody tr')
    await expect(rows).toHaveCount(4)
    await expect(rows.nth(0)).toContainText('CK0002')
    await expect(rows.nth(0)).toContainText('31 天')
    await expect(rows.nth(1)).toContainText('CK0010')
    await expect(rows.nth(1)).toContainText('31 天')
    await expect(rows.nth(2)).toContainText('CK0006')
    await expect(rows.nth(2)).toContainText('1 天')
    await expect(rows.nth(3)).toContainText('合計 3 筆')
    await expect(rows.nth(3)).toContainText('2,800')
    await expect(page.getByText('金額已四捨五入到元')).toBeVisible()
  })

  test('[RPT-13] 部分明細待處理的逾期訂單可展開查看原因', async ({ page }) => {
    const file = csv(
      'pending-lines.csv',
      line({
        date: '2026/10/01',
        orderNo: 'SO0001',
        qty: '10',
        price: '10',
        cost: '5',
        amount: '100',
        due: '2026/12/31',
      }),
      line({
        date: '2026/10/02',
        orderNo: 'SO0003',
        qty: '10',
        price: '10',
        cost: '5',
        amount: '100',
        due: '2026/10/15',
      }),
      line({
        date: '2026/10/02',
        orderNo: 'SO0003',
        taxId: '',
        qty: '10',
        price: '10',
        cost: '5',
        amount: '100',
        due: '2026/10/15',
      }),
    )
    await openReport(page, file)
    await page.getByTestId('card-overdue').click()
    const tag = page.getByRole('button', { name: /1 列未計入/ })
    await expect(tag).toBeVisible()
    await tag.click()
    const detail = page.locator('tr.pend-detail')
    await expect(detail).toContainText('第 4 列')
    await expect(detail).toContainText('統一編號空白')
    await detail.getByRole('button', { name: '到「檢查資料」查看' }).click()
    await expectCheckStep(page)
    await expect(page.getByTestId('card-pending')).toHaveAttribute('aria-selected', 'true')
    const row = page.locator('tr.hl')
    await expect(row).toHaveCount(1)
    await expect(row).toContainText('SO0003')
  })

  test('[RPT-14] 低於成本表顯示單價與單位成本', async ({ page }) => {
    await openReport(page, calcCheck)
    await page.getByTestId('card-below').click()
    const rows = page.getByTestId('below-table').locator('tbody tr')
    await expect(rows).toHaveCount(2)
    await expect(rows.nth(0)).toContainText('CK0009')
    await expect(rows.nth(0)).toContainText('2.00')
    await expect(rows.nth(0)).toContainText('3.00')
    await expect(rows.nth(0).locator('td').last()).toHaveText('-100')
    await expect(rows.nth(1)).toContainText('合計 1 筆')
  })

  test('[RPT-15] 單價空白時顯示回推單價並標示', async ({ page }) => {
    const file = csv(
      'implied.csv',
      line({
        date: '2026/10/01',
        orderNo: 'SO0001',
        qty: '10000',
        price: '',
        cost: '0.4',
        amount: '3500',
        due: '2026/12/31',
      }),
    )
    await openReport(page, file)
    await page.getByTestId('card-below').click()
    const price = page.getByTestId('below-table').locator('tbody tr').first().locator('td').nth(5)
    await expect(price).toContainText('回推')
    await expect(price).toContainText('0.35')
  })

  test('[RPT-16] 沒有資料的表格顯示空白狀態', async ({ page }) => {
    const file = csv(
      'clean.csv',
      line({
        date: '2026/10/01',
        orderNo: 'SO0001',
        qty: '10',
        price: '10',
        cost: '5',
        amount: '100',
        due: '2026/12/31',
      }),
    )
    await openReport(page, file)
    await page.getByTestId('card-overdue').click()
    await expect(page.getByText('基準日當天沒有逾期帳款')).toBeVisible()
    await page.getByTestId('card-below').click()
    await expect(page.getByText('沒有低於成本的訂單')).toBeVisible()
  })
})
