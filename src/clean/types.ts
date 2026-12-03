import type { CleanRow, PendingRow } from '@/calc'

/** 讀檔後的一列：CSV 實際行號（欄名列為第 1 行）與原始欄位字串 */
export interface ParsedRecord {
  rowNo: number
  fields: string[]
}

export type FixKind = '民國年轉西元' | '全形數字轉半形' | '去除千分位' | '單價回推'

/** 依類別統計的格式修正；範例取第一個實例 */
export interface FixSummary {
  kind: FixKind
  rowCount: number
  example: { before: string; after: string }
}

/** 統一編號格式警告，以公司（統編字串）為單位 */
export interface TaxIdWarning {
  taxId: string
  /** 名稱以「 / 」串接；全部空白時改用客戶代號 */
  customerName: string
  message: string
  rowCount: number
}

/** 統一編號相同但有多種名稱寫法或多個客戶代號的公司 */
export interface CompanyMerge {
  taxId: string
  /** 依出現次數由多到少 */
  names: string[]
  codes: string[]
}

export interface CleanResult {
  /** 資料列數（不含欄名列） */
  totalRows: number
  /** 計入報表的列（正常、自動修正、警告） */
  rows: CleanRow[]
  /** 依列號排序 */
  pending: PendingRow[]
  warnings: TaxIdWarning[]
  /** 只列有發生的類別，固定順序 */
  fixes: FixSummary[]
  /** 有任一格式修正的列數；同一公司合併不計入 */
  fixedRowCount: number
  merges: CompanyMerge[]
  /** 待處理列中能解析成數字的未稅金額合計（十進位字串） */
  excludedAmount: string
  /** 計入報表的列的單據日期區間 */
  dateRange: { earliest: string; latest: string } | null
}
