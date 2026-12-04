import { expect, test } from '@playwright/test'
import {
  drop,
  expectCheckStep,
  expectUploadError,
  sample,
  stepButton,
  textFile,
  upload,
} from './helpers'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test.describe('畫面框架（spec/01）', () => {
  test('[UI-01] 首頁直接顯示上傳區塊與一句話說明', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      '拖放 ERP 訂單明細 CSV，在瀏覽器內產生月結報表與 AI 交接包',
    )
    await expect(stepButton(page, '上傳檔案')).toHaveAttribute('aria-current', 'step')
    for (const label of ['檢查資料', '月結報表', 'AI 交接包', '貼回還原']) {
      await expect(stepButton(page, label)).toBeDisabled()
    }
  })

  test('[UI-02] 上傳成功後自動進入檢查資料', async ({ page }) => {
    await upload(page, sample('main/erp-orders.csv'))
    await expectCheckStep(page)
    await expect(stepButton(page, '上傳檔案').locator('.pi-check')).toBeVisible()
    await stepButton(page, '上傳檔案').click()
    await expect(page.getByTestId('current-file')).toBeVisible()
  })

  test('[UI-04] 清除資料需要在頁面內確認', async ({ page }) => {
    await upload(page, sample('main/erp-orders.csv'))
    await expectCheckStep(page)
    await page.getByRole('button', { name: '清除資料' }).click()
    const dialog = page.getByRole('dialog', { name: '清除資料' })
    await expect(dialog).toContainText('清除這份檔案的所有資料，回到第一步？')
    await dialog.getByRole('button', { name: '清除' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByTestId('current-file')).toHaveCount(0)
    await expect(page.getByRole('button', { name: '清除資料' })).toHaveCount(0)
    await expect(stepButton(page, '檢查資料')).toBeDisabled()
  })

  test('[UI-07] 計入報表 0 列時鎖住第 3～5 步，有計入的檔案則全部開放', async ({ page }) => {
    // 每一列的備註都含未加引號的逗號（21 欄），全部列為待處理
    const header = sample('main/erp-orders.csv')
      .buffer.toString('utf8')
      .replace(/^﻿/, '')
      .split(/\r?\n/)[0]!
    const row =
      '2026/10/01,ER0001,E001,錯誤示範五金行,24681357,張示範,03-24681357,buyer@sample-e.example,桃園市範例區扳手路 8 號,業務丙,HB-M6020-ZN,六角螺栓,1000,支,0.5,0.35,500,2026/11/30,,急件,請先出貨'
    await upload(page, textFile('all-pending.csv', [header, row, row].join('\n')))
    await expectCheckStep(page)
    await expect(page.getByTestId('card-included')).toContainText('0 列')
    await expect(page.getByTestId('no-rows')).toContainText('無法產生報表')
    for (const label of ['月結報表', 'AI 交接包', '貼回還原']) {
      await expect(stepButton(page, label)).toBeDisabled()
    }
    await expect(page.getByRole('button', { name: '下一步：看報表' })).toBeDisabled()

    await page.getByRole('button', { name: '清除資料' }).click()
    await page
      .getByRole('dialog', { name: '清除資料' })
      .getByRole('button', { name: '清除' })
      .click()
    await upload(page, sample('main/erp-orders.csv'))
    await expectCheckStep(page)
    await expect(page.getByTestId('no-rows')).toHaveCount(0)
    for (const label of ['月結報表', 'AI 交接包', '貼回還原']) {
      await expect(stepButton(page, label)).toBeEnabled()
    }
    await page.getByRole('button', { name: '下一步：看報表' }).click()
    await expect(stepButton(page, '月結報表')).toHaveAttribute('aria-current', 'step')
  })
})

test.describe('上傳與讀檔（spec/02）', () => {
  test('[UP-01] 上傳 UTF-8 含 BOM 的檔案', async ({ page }) => {
    await upload(page, sample('main/erp-orders.csv'))
    await expectCheckStep(page)
    await expect(page.getByTestId('file-info')).toContainText('UTF-8（含 BOM）')
  })

  test('[UP-02] 上傳 Big5 檔案', async ({ page }) => {
    await upload(page, sample('variant/erp-orders-big5.csv'))
    await expectCheckStep(page)
    await expect(page.getByTestId('file-info')).toContainText('Big5')
  })

  test('[UP-03] 兩種編碼都無法解碼時拒收', async ({ page }) => {
    await upload(page, sample('errors/encoding-invalid.csv'))
    await expectUploadError(page, '無法辨識檔案編碼')
  })

  test('[UP-04] 空檔與只有欄名列的檔案拒收', async ({ page }) => {
    await upload(page, sample('errors/empty.csv'))
    await expectUploadError(page, '檔案是空的')
    await upload(page, sample('errors/header-only.csv'))
    await expectUploadError(page, '檔案裡沒有資料')
  })

  test('[UP-05] 欄名不符時指出第一處不符的欄位', async ({ page }) => {
    await upload(page, sample('errors/header-wrong-name.csv'))
    await expectUploadError(page, '欄位名稱不符', '第 3 欄應為「客戶代號」，這份檔案是「客戶編號」')
  })

  test('[UP-06] 欄位順序不符時指出第一處不符的欄位', async ({ page }) => {
    await upload(page, sample('errors/header-wrong-order.csv'))
    await expectUploadError(page, '第 15 欄應為「單價」，這份檔案是「單位成本」', '另有 1 欄不符')
  })

  test('[UP-07] 欄名前後的空白不影響比對', async ({ page }) => {
    const text = sample('variant/erp-orders-b.csv').buffer.toString('utf8')
    await upload(page, textFile('spaced.csv', text.replace('單據日期', ' 單據日期 ')))
    await expectCheckStep(page)
  })

  test('[UP-08] 某一列欄位數不符時只有該列待處理', async ({ page }) => {
    await upload(page, sample('errors/row-field-count.csv'))
    await expectCheckStep(page)
    await expect(page.getByRole('table')).toContainText('欄位數不符：應為 20 欄，這列有 21 欄')
    await expect(page.getByTestId('card-pending')).toContainText('1 列')
  })

  test('[UP-09] 非 CSV 檔案拒收，拖放也一樣', async ({ page }) => {
    await drop(page, textFile('orders.xlsx', 'x'))
    await expectUploadError(page, '目前只支援 CSV')
    await drop(page, textFile('report.pdf', 'x'))
    await expectUploadError(page, '請選擇 CSV 檔', '這份檔案是 .pdf')
  })

  test('[UP-10] 一次拖放多份檔案', async ({ page }) => {
    await drop(page, sample('main/erp-orders.csv'), sample('variant/erp-orders-b.csv'))
    await expectUploadError(page, '一次只能上傳一份檔案')
  })

  test('[UP-11] 超過 10 MB 拒收', async ({ page }) => {
    const size = Math.round(10.1 * 1024 * 1024)
    await upload(page, { name: 'big.csv', mimeType: 'text/csv', buffer: Buffer.alloc(size, 0x41) })
    await expectUploadError(page, '檔案太大', '這份檔案 10.1 MB，上限 10 MB')
  })

  test('[UP-12] 已有資料時換檔案需要確認', async ({ page }) => {
    await upload(page, sample('main/erp-orders.csv'))
    await page.getByRole('button', { name: '下一步：看報表' }).click()
    await stepButton(page, '上傳檔案').click()
    const current = page.getByTestId('current-file')
    await expect(current).toContainText('erp-orders.csv')
    await expect(current.getByRole('button', { name: '繼續' })).toBeVisible()

    await upload(page, sample('variant/erp-orders-b.csv'))
    const confirm = page.getByTestId('replace-confirm')
    await expect(confirm).toContainText('換成新檔案？目前的報表與交接包會清除。')
    await confirm.getByRole('button', { name: '換檔' }).click()
    await expectCheckStep(page)
    await expect(page.getByTestId('file-info')).toContainText('erp-orders-b.csv')
  })
})

test('[UI-06] 第 5 步「換一份檔案」確認後清空資料回到第 1 步', async ({ page }) => {
  await upload(page, sample('main/erp-orders.csv'))
  await expectCheckStep(page)
  await stepButton(page, '貼回還原').click()
  await page.getByLabel('AI 的回覆').fill('K01 需要追蹤')
  await page.getByRole('button', { name: '換一份檔案' }).click()
  const dialog = page.getByRole('dialog', { name: '清除資料' })
  await expect(dialog).toContainText('清除這份檔案的所有資料，回到第一步？')
  await dialog.getByRole('button', { name: '清除' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByTestId('current-file')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '清除資料' })).toHaveCount(0)
  await expect(stepButton(page, '貼回還原')).toBeDisabled()
})
