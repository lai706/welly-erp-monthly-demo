import type { CleanRow, PendingRow } from './types'

export const INCONSISTENT_ORDER_REASON = '同一訂單的帳款到期日或收款日期不一致'

/**
 * 同一訂單單號的明細應有相同的帳款到期日與收款日期；不一致時整單列為待處理，
 * 不猜測哪一列才正確（CALC-26，erp-format.md §3）。供清洗流程呼叫。
 */
export function splitInconsistentOrders(rows: readonly CleanRow[]): {
  rows: CleanRow[]
  pending: PendingRow[]
} {
  const first = new Map<string, CleanRow>()
  const bad = new Set<string>()
  for (const r of rows) {
    const f = first.get(r.orderNo)
    if (!f) first.set(r.orderNo, r)
    else if (f.dueDate !== r.dueDate || f.paidDate !== r.paidDate) bad.add(r.orderNo)
  }
  return {
    rows: rows.filter((r) => !bad.has(r.orderNo)),
    pending: rows
      .filter((r) => bad.has(r.orderNo))
      .map((r) => ({ rowNo: r.rowNo, orderNo: r.orderNo, reason: INCONSISTENT_ORDER_REASON })),
  }
}
