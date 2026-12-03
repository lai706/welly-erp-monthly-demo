/**
 * 檢查資料畫面（spec/03「畫面」）的顯示文字，由 `CleanResult` 推導。
 */
import Big from 'big.js'
import { formatAmount, formatDate } from '@/calc/format'
import type { CleanResult } from './types'

export type CheckTab = 'pending' | 'warning' | 'fixed'

export interface CheckCards {
  included: string
  pending: { value: string; note: string | null }
  warning: { value: string; note: string | null }
  fixed: string
}

/** 有待處理選待處理，否則有警告選警告，否則選已自動修正 */
export function defaultCheckTab(result: CleanResult): CheckTab {
  if (result.pending.length > 0) return 'pending'
  if (result.warnings.length > 0) return 'warning'
  return 'fixed'
}

export function checkCards(result: CleanResult): CheckCards {
  const pending = result.pending.length
  const warning = result.warnings.length
  return {
    included: `${result.rows.length} 列`,
    pending: {
      value: `${pending} 列`,
      note: pending > 0 ? `未計入 NT$ ${formatAmount(new Big(result.excludedAmount))}` : null,
    },
    warning: { value: `${warning} 家`, note: warning > 0 ? '照常計入' : null },
    fixed: `${result.fixedRowCount} 列`,
  }
}

/** 標題旁的小字：`檔名 · 編碼 · 總列數 · 最早～最晚有效單據日期` */
export function fileInfoLine(
  file: { name: string; encoding: string },
  result: CleanResult,
): string {
  const parts = [file.name, file.encoding, `${result.totalRows} 列`]
  if (result.dateRange) {
    parts.push(`${formatDate(result.dateRange.earliest)}～${formatDate(result.dateRange.latest)}`)
  }
  return parts.join(' · ')
}

/** 底部列提示；沒有待處理時不顯示 */
export function excludedNote(result: CleanResult): string | null {
  const n = result.pending.length
  return n > 0 ? `待處理的 ${n} 列不計入報表` : null
}
