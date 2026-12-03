import { inScope } from './baseDate'
import { findBelowCost, type BelowCostRow } from './belowCost'
import { monthRange, yearMonth } from './dates'
import { computeMargin, type CustomerMargin, type MarginRow } from './margin'
import { computeOverdue, type OverdueResult } from './overdue'
import type { CalcInput } from './types'

export interface MonthlyReport {
  baseDate: string
  /** 報表期間：最早有效單據月份到基準日所在月份（`YYYY-MM`） */
  months: string[]
  customers: CustomerMargin[]
  total: MarginRow
  overdue: OverdueResult
  belowCost: BelowCostRow[]
}

/** 依基準日計算整份月結；只依賴輸入與基準日，不使用系統日期（CALC-28） */
export function computeMonthlyReport(input: CalcInput, baseDate: string): MonthlyReport {
  const rows = inScope(input.rows, baseDate)
  let earliest: string | null = null
  for (const r of rows) if (earliest === null || r.orderDate < earliest) earliest = r.orderDate
  const months = earliest === null ? [] : monthRange(yearMonth(earliest), yearMonth(baseDate))
  const { customers, total } = computeMargin(rows, months)
  return {
    baseDate,
    months,
    customers,
    total,
    overdue: computeOverdue(rows, input.pending, baseDate),
    belowCost: findBelowCost(rows),
  }
}
