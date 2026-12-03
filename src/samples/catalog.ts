/**
 * 範例檔視窗的清單（spec/01）。說明文字依 data/docs/samples.md，檔案本身由 data/scripts 產生。
 * 測試會比對 data/samples 的實際檔案，新增或刪除檔案時要同步更新這裡。
 */
export interface SampleFile {
  /** 相對於 `data/samples/` 的路徑 */
  path: string
  note: string
}

export interface SampleGroup {
  label: string
  files: readonly SampleFile[]
}

export const SAMPLE_GROUPS: readonly SampleGroup[] = [
  {
    label: '主要示範',
    files: [{ path: 'main/erp-orders.csv', note: '2026/08～11，約 400 列，含髒資料與業務異常' }],
  },
  {
    label: '其他格式',
    files: [
      { path: 'variant/erp-orders-b.csv', note: '2026/05～07，不同客戶與品項，沒有待處理' },
      { path: 'variant/erp-orders-big5.csv', note: 'Big5 編碼' },
      { path: 'variant/erp-orders-2026-12-partial.csv', note: '只有 2026/12/1～12/5，單一月份' },
      { path: 'variant/calc-check.csv', note: '十幾筆，可用計算機驗算' },
    ],
  },
  {
    label: '錯誤示範',
    files: [
      { path: 'errors/empty.csv', note: '空白檔案' },
      { path: 'errors/header-only.csv', note: '只有欄名列' },
      { path: 'errors/header-wrong-name.csv', note: '欄名不符' },
      { path: 'errors/header-wrong-order.csv', note: '欄位順序不符' },
      { path: 'errors/encoding-invalid.csv', note: '無法辨識的編碼' },
      { path: 'errors/row-field-count.csv', note: '備註含逗號，欄位數不符' },
      { path: 'errors/taxid-blank.csv', note: '統一編號空白' },
      { path: 'errors/taxid-format.csv', note: '統一編號 7 碼、含英文字母' },
      { path: 'errors/date-invalid.csv', note: '單據日期無法解析' },
      { path: 'errors/payment-date-invalid.csv', note: '收款日期無法解析' },
      { path: 'errors/number-invalid.csv', note: '數字欄位不是數字' },
      { path: 'errors/order-dates-mismatch.csv', note: '同一訂單的到期日不一致' },
      { path: 'errors/price-blank-qty-zero.csv', note: '單價空白且數量為 0' },
    ],
  },
]
