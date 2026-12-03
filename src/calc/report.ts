import { defaultBaseDate, inScope } from './baseDate'
import { findBelowCost, type BelowCostRow } from './belowCost'
import { addDays, monthRange, yearMonth } from './dates'
import { computeMargin, type CustomerMargin, type MarginRow } from './margin'
import { computeOverdue, type OverdueResult } from './overdue'
import type { CalcInput, CleanRow } from './types'

export interface DateRange {
  earliest: string
  latest: string
}

export interface MonthlyReport {
  baseDate: string
  /** 預設基準日；沒有有效列時為 null */
  defaultBaseDate: string | null
  /** 全部有效列的單據日期區間，不受基準日影響 */
  dataRange: DateRange | null
  /** 單據日期晚於基準日、不計入報表的列：from 為基準日隔天，to 為最晚單據日期 */
  excluded: { count: number; from: string; to: string } | null
  /** 報表期間：最早有效單據月份到基準日所在月份（`YYYY-MM`） */
  months: string[]
  customers: CustomerMargin[]
  total: MarginRow
  overdue: OverdueResult
  belowCost: BelowCostRow[]
}

function dateRange(rows: readonly CleanRow[]): DateRange | null {
  let range: DateRange | null = null
  for (const { orderDate: d } of rows) {
    if (!range) range = { earliest: d, latest: d }
    else if (d < range.earliest) range.earliest = d
    else if (d > range.latest) range.latest = d
  }
  return range
}

/** 依基準日計算整份月結；只依賴輸入與基準日，不使用系統日期（CALC-28） */
export function computeMonthlyReport(input: CalcInput, baseDate: string): MonthlyReport {
  const all = dateRange(input.rows)
  const rows = inScope(input.rows, baseDate)
  const excludedCount = input.rows.length - rows.length
  const earliest = dateRange(rows)?.earliest ?? null
  const months = earliest === null ? [] : monthRange(yearMonth(earliest), yearMonth(baseDate))
  const { customers, total } = computeMargin(rows, months)
  return {
    baseDate,
    defaultBaseDate: defaultBaseDate(input.rows),
    dataRange: all,
    excluded:
      all && excludedCount > 0
        ? { count: excludedCount, from: addDays(baseDate, 1), to: all.latest }
        : null,
    months,
    customers,
    total,
    overdue: computeOverdue(rows, input.pending, baseDate),
    belowCost: findBelowCost(rows),
  }
}
