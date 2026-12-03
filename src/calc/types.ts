/**
 * 計算模組的輸入：清洗後的資料（清洗規則見 data/docs/erp-format.md §3）。
 * 日期一律為 `YYYY-MM-DD`；數字為已正規化的十進位字串，由計算層建立 `Big`。
 */
export interface CleanRow {
  /** CSV 實際行號，欄名列為第 1 行 */
  rowNo: number
  orderDate: string
  orderNo: string
  customerCode: string
  customerName: string
  taxId: string
  /** 品名，只供低於成本表顯示 */
  productName: string
  qty: string
  /** 單價空白時為 null，顯示時以未稅金額 ÷ 數量回推；不參與計算 */
  unitPrice: string | null
  unitCost: string
  amount: string
  dueDate: string
  /** 空白代表未收 */
  paidDate: string | null
}

/** 待處理列的一個問題（spec/03） */
export interface Issue {
  /** 欄名；欄位數不符時為「整列」 */
  field: string
  /** 原始值，可能為空白 */
  raw: string
  reason: string
}

/** 待處理列：整列不計入任何計算；計算模組只用到列號與單號（逾期附註） */
export interface PendingRow {
  rowNo: number
  /** 原始字串（去除前後空白），可能為空白；欄位數不符時一律空白 */
  orderNo: string
  /** 原始字串（去除前後空白），供待處理表顯示 */
  customerName: string
  /** 依欄位在 CSV 中的順序排列 */
  issues: Issue[]
}

export interface CalcInput {
  rows: readonly CleanRow[]
  pending: readonly PendingRow[]
}
