/**
 * 月結報表畫面（spec/05）的顯示文字與排序，由 `MonthlyReport` 推導。
 */
import Big from 'big.js'
import { diffDays } from './dates'
import {
  NO_TRANSACTION,
  formatAmount,
  formatChange,
  formatDate,
  formatQty,
  formatRate,
  formatUnitPrice,
} from './format'
import type { CustomerMargin, MarginRow } from './margin'
import type { MonthlyReport } from './report'

/** 基準日晚於最晚單據日期超過這個天數才提示 */
const LATE_DAYS = 7

export type ReportTab = 'margin' | 'overdue' | 'below'

export interface ReportCard {
  value: string
  note: string | null
}

export function reportCards(report: MonthlyReport): Record<ReportTab, ReportCard> {
  const anomalies = onlyAnomalies(report.customers).length
  const overdue = report.overdue.orders.length
  const below = report.belowCost.length
  return {
    margin: { value: anomalies > 0 ? `${anomalies} 家異常` : '無異常', note: null },
    overdue: {
      value: `${overdue} 筆`,
      note: overdue > 0 ? `NT$ ${formatAmount(report.overdue.total)}` : null,
    },
    below: {
      value: `${below} 筆`,
      note: below > 0 ? `差額 NT$ ${formatAmount(sumShortfall(report))}` : null,
    },
  }
}

function sumShortfall(report: MonthlyReport): Big {
  return report.belowCost.reduce((sum, b) => sum.plus(b.shortfall), new Big(0))
}

// ---- 基準日 ----

export function dataRangeLine(report: MonthlyReport): string | null {
  const r = report.dataRange
  return r ? `資料區間 ${formatDate(r.earliest)}～${formatDate(r.latest)}` : null
}

export interface BaseDateNotice {
  /** empty：基準日早於最早單據日期，不顯示摘要卡與表格 */
  kind: 'late' | 'early' | 'empty'
  title: string
  detail: string
  /** 基準日不是預設值時才提供「恢復預設基準日」 */
  canReset: boolean
}

/** `2026-11-01` → `11/01` */
const monthDay = (iso: string) => formatDate(iso).slice(5)

export function baseDateNotice(report: MonthlyReport): BaseDateNotice | null {
  const range = report.dataRange
  if (!range) return null
  const base = report.baseDate
  const canReset = base !== report.defaultBaseDate
  if (base < range.earliest) {
    return {
      kind: 'empty',
      title: `基準日 ${formatDate(base)} 之前沒有資料`,
      detail: `資料從 ${formatDate(range.earliest)} 開始`,
      canReset,
    }
  }
  if (report.excluded) {
    const { from, to, count } = report.excluded
    return {
      kind: 'early',
      title: '基準日早於最晚單據日期',
      detail: `${monthDay(from)}～${monthDay(to)} 的 ${count} 列不計入報表。`,
      canReset,
    }
  }
  const late = diffDays(range.latest, base)
  if (late > LATE_DAYS) {
    return {
      kind: 'late',
      title: `基準日比最晚單據日期晚了 ${late} 天`,
      detail: '尚未到期的帳款可能被算成逾期。',
      canReset,
    }
  }
  return null
}

// ---- 毛利率表 ----

/** `2026-09` → `2026/09` */
export function monthLabel(ym: string): string {
  return ym.replace('-', '/')
}

/** 同一年為「9～11 月合計」，跨年為「2026/11～2027/01 合計」 */
export function totalColumnLabel(months: readonly string[]): string {
  const first = months[0]
  const last = months[months.length - 1]
  if (!first || !last) return '合計'
  const m = (ym: string) => Number(ym.slice(5))
  if (first === last) return `${m(first)} 月合計`
  if (first.slice(0, 4) === last.slice(0, 4)) return `${m(first)}～${m(last)} 月合計`
  return `${monthLabel(first)}～${monthLabel(last)} 合計`
}

export interface MarginCellView {
  month: string
  rate: string
  /** 第一個月為 null（不顯示變化） */
  change: string | null
  anomaly: boolean
}

export function marginCells(row: MarginRow): MarginCellView[] {
  return row.months.map((cell, i) => ({
    month: cell.month,
    rate: cell.figures ? formatRate(cell.figures.rate) : NO_TRANSACTION,
    change: i === 0 ? null : formatChange(cell.change),
    anomaly: cell.anomaly,
  }))
}

export function totalRate(row: MarginRow): string {
  return formatRate(row.total.rate)
}

export const hasAnomaly = (row: MarginRow): boolean => row.months.some((m) => m.anomaly)

export function onlyAnomalies(customers: readonly CustomerMargin[]): CustomerMargin[] {
  return customers.filter(hasAnomaly)
}

/** key：`name`（客戶）、`total`（期間合計）或月份 `YYYY-MM` */
export interface MarginSort {
  key: string
  dir: 'asc' | 'desc'
}

/** 數值欄：高→低→低→高→預設；客戶欄：升冪→降冪→預設 */
export function nextSort(current: MarginSort | null, key: string): MarginSort | null {
  const order: MarginSort['dir'][] = key === 'name' ? ['asc', 'desc'] : ['desc', 'asc']
  if (current?.key !== key) return { key, dir: order[0]! }
  return current.dir === order[0] ? { key, dir: order[1]! } : null
}

const byName = (a: CustomerMargin, b: CustomerMargin) =>
  a.displayName.localeCompare(b.displayName, 'zh-TW')

function defaultOrder(a: CustomerMargin, b: CustomerMargin): number {
  return (
    Number(hasAnomaly(b)) - Number(hasAnomaly(a)) ||
    b.total.revenue.cmp(a.total.revenue) ||
    byName(a, b)
  )
}

function rateOf(c: CustomerMargin, key: string): Big | null {
  if (key === 'total') return c.total.rate
  return c.months.find((m) => m.month === key)?.figures?.rate ?? null
}

/** 「—」與「不適用」不論升降冪一律排最後；同值維持預設順序 */
export function sortCustomers(
  customers: readonly CustomerMargin[],
  sort: MarginSort | null,
): CustomerMargin[] {
  const list = [...customers].sort(defaultOrder)
  if (!sort) return list
  const sign = sort.dir === 'asc' ? 1 : -1
  if (sort.key === 'name') return list.sort((a, b) => sign * byName(a, b))
  return list.sort((a, b) => {
    const ra = rateOf(a, sort.key)
    const rb = rateOf(b, sort.key)
    if (ra === null || rb === null) return Number(ra === null) - Number(rb === null)
    return sign * ra.cmp(rb)
  })
}

// ---- 逾期帳款表、低於成本表 ----

function customerNames(report: MonthlyReport): Map<string, string> {
  return new Map(report.customers.map((c) => [c.taxId, c.displayName]))
}

export interface OverdueRowView {
  orderNo: string
  customer: string
  dueDate: string
  days: number
  /** 長條長度（0～100），以最長逾期天數為 100 */
  bar: number
  amount: string
  /** 同單號的待處理明細；reasons 以「、」串接同一列的多個問題，原因沒提到欄名時前面補欄名 */
  pending: { rowNo: number; reasons: string }[]
}

export interface TableView<T> {
  rows: T[]
  totalLabel: string
  total: string
}

export function overdueView(report: MonthlyReport): TableView<OverdueRowView> {
  const names = customerNames(report)
  const { orders, total } = report.overdue
  const max = Math.max(1, ...orders.map((o) => o.days))
  return {
    rows: orders.map((o) => ({
      orderNo: o.orderNo,
      customer: names.get(o.taxId) ?? '',
      dueDate: formatDate(o.dueDate),
      days: o.days,
      bar: (o.days / max) * 100,
      amount: formatAmount(o.amount),
      pending: o.pendingLines.map((p) => ({
        rowNo: p.rowNo,
        reasons: p.issues
          .map((i) => (i.reason.includes(i.field) ? i.reason : `${i.field}：${i.reason}`))
          .join('、'),
      })),
    })),
    totalLabel: `合計 ${orders.length} 筆`,
    total: formatAmount(total),
  }
}

export interface BelowCostRowView {
  rowNo: number
  orderNo: string
  orderDate: string
  customer: string
  productName: string
  qty: string
  unitPrice: string
  unitPriceImplied: boolean
  unitCost: string
  /** 成本 − 未稅金額，以負數顯示 */
  diff: string
}

export function belowCostView(report: MonthlyReport): TableView<BelowCostRowView> {
  const names = customerNames(report)
  const rows = [...report.belowCost]
    .sort((a, b) => b.shortfall.cmp(a.shortfall) || a.rowNo - b.rowNo)
    .map((b) => ({
      rowNo: b.rowNo,
      orderNo: b.orderNo,
      orderDate: formatDate(b.orderDate),
      customer: names.get(b.taxId) ?? '',
      productName: b.productName,
      qty: formatQty(b.qty),
      unitPrice: formatUnitPrice(b.unitPrice),
      unitPriceImplied: b.unitPriceImplied,
      unitCost: formatUnitPrice(b.unitCost),
      diff: formatAmount(b.shortfall.neg()),
    }))
  return {
    rows,
    totalLabel: `合計 ${rows.length} 筆`,
    total: formatAmount(sumShortfall(report).neg()),
  }
}
