import Big from 'big.js'
import type { CleanRow } from './types'

export interface BelowCostRow {
  rowNo: number
  orderNo: string
  taxId: string
  amount: Big
  /** 數量 × 單位成本 */
  cost: Big
  /** 成本 − 未稅金額 */
  shortfall: Big
}

/** 逐列判定：數量 > 0 且 未稅金額 < 數量 × 單位成本；退貨列不判定（CALC-17、18） */
export function findBelowCost(rows: readonly CleanRow[]): BelowCostRow[] {
  return rows.flatMap((r) => {
    const qty = new Big(r.qty)
    if (qty.lte(0)) return []
    const amount = new Big(r.amount)
    const cost = qty.times(r.unitCost)
    if (!amount.lt(cost)) return []
    return [
      {
        rowNo: r.rowNo,
        orderNo: r.orderNo,
        taxId: r.taxId,
        amount,
        cost,
        shortfall: cost.minus(amount),
      },
    ]
  })
}
