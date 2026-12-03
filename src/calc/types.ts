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
  qty: string
  /** 單價空白時為 null，顯示時以未稅金額 ÷ 數量回推；不參與計算 */
  unitPrice: string | null
  unitCost: string
  amount: string
  dueDate: string
  /** 空白代表未收 */
  paidDate: string | null
}

/** 待處理列：整列不計入任何計算，只保留逾期附註需要的單號 */
export interface PendingRow {
  rowNo: number
  /** 原始字串，可能為空白 */
  orderNo: string
  reason: string
}

export interface CalcInput {
  rows: readonly CleanRow[]
  pending: readonly PendingRow[]
}
