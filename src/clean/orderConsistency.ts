import type { Issue } from '@/calc'
import { COLUMN_INDEX } from './columns'
import type { RowDraft } from './cleanRow'

const CHECKS = [
  { field: '帳款到期日', value: (d: RowDraft) => d.dueDate },
  { field: '收款日期', value: (d: RowDraft) => d.paidDate },
] as const

/**
 * 同一訂單單號的明細應有相同的帳款到期日與收款日期（逾期以單號彙總，spec/04）。
 * 不一致時該單號每一列都加上欄位專屬的問題，不猜測哪一列才正確（CALC-26、CLEAN-09）。
 * 只比對日期能解析的列（含因其他原因已待處理的列）；比對的是正規化後的日期，
 * 所以民國年與西元年寫法不同但日期相同時視為一致。單號空白的列已是待處理，不比對。
 *
 * @returns 列號 → 要追加的問題
 */
export function orderConsistencyIssues(drafts: readonly RowDraft[]): Map<number, Issue[]> {
  const result = new Map<number, Issue[]>()
  for (const { field, value } of CHECKS) {
    const byOrder = new Map<string, RowDraft[]>()
    for (const d of drafts) {
      if (d.fields === null || d.orderNo === '' || value(d) === undefined) continue
      const list = byOrder.get(d.orderNo)
      if (list) list.push(d)
      else byOrder.set(d.orderNo, [d])
    }
    for (const list of byOrder.values()) {
      if (new Set(list.map(value)).size <= 1) continue
      for (const d of list) {
        const issue: Issue = {
          field,
          raw: d.fields![COLUMN_INDEX[field]]!.trim(),
          reason: `同一訂單的${field}不一致`,
        }
        result.set(d.rowNo, [...(result.get(d.rowNo) ?? []), issue])
      }
    }
  }
  return result
}
