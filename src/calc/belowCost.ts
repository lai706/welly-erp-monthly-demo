import Big from 'big.js'
import { impliedUnitPrice } from './format'
import type { CleanRow } from './types'

export interface BelowCostRow {
  rowNo: number
  orderNo: string
  orderDate: string
  taxId: string
  productName: string
  qty: Big
  /** 原始單價；空白時為回推單價（未稅金額 ÷ 數量），只供顯示（CALC-19） */
  unitPrice: Big
  unitPriceImplied: boolean
  unitCost: Big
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
    const unitCost = new Big(r.unitCost)
    const cost = qty.times(unitCost)
    if (!amount.lt(cost)) return []
    return [
      {
        rowNo: r.rowNo,
        orderNo: r.orderNo,
        orderDate: r.orderDate,
        taxId: r.taxId,
        productName: r.productName,
        qty,
        // qty > 0，回推必定可算
        unitPrice: r.unitPrice === null ? impliedUnitPrice(r.amount, r.qty)! : new Big(r.unitPrice),
        unitPriceImplied: r.unitPrice === null,
        unitCost,
        amount,
        cost,
        shortfall: cost.minus(amount),
      },
    ]
  })
}
