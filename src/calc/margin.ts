/**
 * 收入、成本、毛利率與逐月毛利異常（CALC-06～16、29）。客戶以統一編號為單位彙總。
 */
import Big from 'big.js'
import { prevMonth, yearMonth } from './dates'
import { roundRate, type Change } from './format'
import type { CleanRow } from './types'

/** 毛利異常門檻：較前月下降達 5.0 個百分點 */
const DROP_THRESHOLD = new Big(-5)

export interface PeriodFigures {
  revenue: Big
  cost: Big
  profit: Big
  /** 毛利率（百分比，未四捨五入）；收入 ≤ 0 時為 null（不適用） */
  rate: Big | null
  /** 顯示用毛利率，小數一位，例如 `43.8`；不適用時為 null */
  rateDisplay: string | null
}

export interface MonthCell {
  /** `YYYY-MM` */
  month: string
  /** 該月無交易時為 null（顯示「—」，與「不適用」不同） */
  figures: PeriodFigures | null
  change: Change
  anomaly: boolean
}

export interface MarginRow {
  months: MonthCell[]
  total: PeriodFigures
}

export interface CustomerMargin extends MarginRow {
  taxId: string
  names: string[]
  codes: string[]
  /** 名稱以「 / 」串接；名稱全部空白時改用客戶代號 */
  displayName: string
}

export interface MarginResult {
  customers: CustomerMargin[]
  total: MarginRow
}

export function figuresOf(rows: readonly CleanRow[]): PeriodFigures {
  let revenue = new Big(0)
  let cost = new Big(0)
  for (const r of rows) {
    revenue = revenue.plus(r.amount)
    cost = cost.plus(new Big(r.qty).times(r.unitCost))
  }
  const profit = revenue.minus(cost)
  const rate = revenue.gt(0) ? profit.div(revenue).times(100) : null
  return { revenue, cost, profit, rate, rateDisplay: rate && roundRate(rate).toFixed(1) }
}

function marginRow(rows: readonly CleanRow[], months: readonly string[]): MarginRow {
  const byMonth = groupBy(rows, (r) => yearMonth(r.orderDate))
  const displayed = new Map<string, Big | null>()
  const cells = months.map((month): MonthCell => {
    const monthRows = byMonth.get(month)
    const figures = monthRows ? figuresOf(monthRows) : null
    const current = figures?.rate ? roundRate(figures.rate) : null
    displayed.set(month, current)
    const previous = displayed.get(prevMonth(month)) ?? null
    const change: Change =
      current && previous
        ? { kind: 'value', value: current.minus(previous) }
        : { kind: 'not-comparable' }
    const anomaly =
      current !== null &&
      (current.lt(0) || (change.kind === 'value' && change.value.lte(DROP_THRESHOLD)))
    return { month, figures, change, anomaly }
  })
  return { months: cells, total: figuresOf(rows) }
}

/** 依出現次數由多到少，次數相同依第一次出現的順序；空白略過 */
export function byFrequency(values: readonly string[]): string[] {
  const counts = new Map<string, number>()
  for (const v of values.map((s) => s.trim())) {
    if (v !== '') counts.set(v, (counts.get(v) ?? 0) + 1)
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([v]) => v)
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const item of items) {
    const k = key(item)
    const list = map.get(k)
    if (list) list.push(item)
    else map.set(k, [item])
  }
  return map
}

/** months 為報表期間的每個月份（`YYYY-MM`），由呼叫端依基準日決定 */
export function computeMargin(rows: readonly CleanRow[], months: readonly string[]): MarginResult {
  const customers = [...groupBy(rows, (r) => r.taxId)].map(([taxId, list]): CustomerMargin => {
    const names = byFrequency(list.map((r) => r.customerName))
    const codes = byFrequency(list.map((r) => r.customerCode))
    return {
      taxId,
      names,
      codes,
      displayName: (names.length > 0 ? names : codes).join(' / '),
      ...marginRow(list, months),
    }
  })
  return { customers, total: marginRow(rows, months) }
}
