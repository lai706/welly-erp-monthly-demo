import Big from 'big.js'
import { diffDays } from './dates'
import type { CleanRow, PendingRow } from './types'

export interface OverdueOrder {
  orderNo: string
  taxId: string
  amount: Big
  dueDate: string
  days: number
  /** 同單號的待處理明細（依列號）：金額只計有效列，畫面需附註（CALC-27、RPT-13） */
  pendingLines: PendingRow[]
}

export interface OverdueResult {
  orders: OverdueOrder[]
  total: Big
}

/**
 * 以訂單單號彙總：合計 > 0、到基準日仍未收（收款日期空白或晚於基準日）、到期日早於基準日。
 * rows 應已依基準日篩選；同單號日期一致性已由清洗模組處理（CALC-20～27、src/clean/orderConsistency.ts）。
 */
export function computeOverdue(
  rows: readonly CleanRow[],
  pending: readonly PendingRow[],
  baseDate: string,
): OverdueResult {
  const byOrder = new Map<string, CleanRow[]>()
  for (const r of rows) {
    const list = byOrder.get(r.orderNo)
    if (list) list.push(r)
    else byOrder.set(r.orderNo, [r])
  }
  const pendingByOrder = new Map<string, PendingRow[]>()
  for (const p of [...pending].sort((a, b) => a.rowNo - b.rowNo)) {
    if (p.orderNo === '') continue
    const list = pendingByOrder.get(p.orderNo)
    if (list) list.push(p)
    else pendingByOrder.set(p.orderNo, [p])
  }

  const orders: OverdueOrder[] = []
  for (const [orderNo, lines] of byOrder) {
    const { dueDate, paidDate, taxId } = lines[0]!
    const amount = lines.reduce((sum, r) => sum.plus(r.amount), new Big(0))
    const unpaid = paidDate === null || paidDate > baseDate
    if (amount.gt(0) && unpaid && dueDate < baseDate) {
      orders.push({
        orderNo,
        taxId,
        amount,
        dueDate,
        days: diffDays(dueDate, baseDate),
        pendingLines: pendingByOrder.get(orderNo) ?? [],
      })
    }
  }
  orders.sort((a, b) => b.days - a.days || a.orderNo.localeCompare(b.orderNo))
  return { orders, total: orders.reduce((sum, o) => sum.plus(o.amount), new Big(0)) }
}
