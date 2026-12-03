import { endOfMonth } from './dates'
import type { CleanRow } from './types'

/** 預設基準日：最晚有效單據日期所在月份的月底；沒有有效列時為 null（CALC-01～03） */
export function defaultBaseDate(rows: readonly CleanRow[]): string | null {
  let latest: string | null = null
  for (const r of rows) if (latest === null || r.orderDate > latest) latest = r.orderDate
  return latest === null ? null : endOfMonth(latest)
}

/** 只納入單據日期不晚於基準日的列（CALC-04） */
export function inScope(rows: readonly CleanRow[], baseDate: string): CleanRow[] {
  return rows.filter((r) => r.orderDate <= baseDate)
}
