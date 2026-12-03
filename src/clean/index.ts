/**
 * 清洗模組入口（spec/03）：讀檔後的資料列 → 計算模組的輸入與檢查資料畫面所需的統計。
 */
import type { CleanRow, PendingRow } from '@/calc'
import { byColumn, cleanRow, type RowDraft } from './cleanRow'
import { orderConsistencyIssues } from './orderConsistency'
import { companyMerges, dateRange, fixSummaries, sumAmounts, taxIdWarnings } from './summarize'
import type { CleanResult, ParsedRecord } from './types'

export { checkCards, defaultCheckTab, excludedNote, fileInfoLine } from './checkView'
export type { CheckCards, CheckTab } from './checkView'
export { COLUMNS, COLUMN_INDEX, WHOLE_ROW, type ColumnName } from './columns'
export { normalizeDate, normalizeNumber } from './normalize'
export type {
  CleanResult,
  CompanyMerge,
  FixKind,
  FixSummary,
  ParsedRecord,
  TaxIdWarning,
} from './types'

/** records 不含欄名列；每一列只會落在「計入報表」或「待處理」其中之一 */
export function cleanRecords(records: readonly ParsedRecord[]): CleanResult {
  const drafts = records.map(cleanRow)
  const extra = orderConsistencyIssues(drafts)

  const rows: CleanRow[] = []
  const valid: RowDraft[] = []
  const pending: PendingRow[] = []
  const pendingDrafts: RowDraft[] = []
  for (const d of drafts) {
    const issues = [...d.issues, ...(extra.get(d.rowNo) ?? [])].sort(byColumn)
    if (issues.length === 0 && d.row) {
      rows.push(d.row)
      valid.push(d)
    } else {
      pending.push({ rowNo: d.rowNo, orderNo: d.orderNo, customerName: d.customerName, issues })
      pendingDrafts.push(d)
    }
  }
  pending.sort((a, b) => a.rowNo - b.rowNo)

  return {
    totalRows: records.length,
    rows,
    pending,
    warnings: taxIdWarnings(rows),
    fixes: fixSummaries(valid.map((d) => d.fixes)),
    fixedRowCount: valid.filter((d) => d.fixes.length > 0).length,
    merges: companyMerges(rows),
    excludedAmount: sumAmounts(pendingDrafts.map((d) => d.amount)),
    dateRange: dateRange(rows),
  }
}
