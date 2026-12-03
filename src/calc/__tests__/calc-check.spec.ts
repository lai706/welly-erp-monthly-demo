/**
 * 驗收：calc-check.csv 的預期數字（data/docs/samples.md §calc-check）。
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultBaseDate } from '../baseDate'
import {
  formatAmount,
  formatChange,
  formatRate,
  formatUnitPrice,
  impliedUnitPrice,
} from '../format'
import type { MonthCell, PeriodFigures } from '../margin'
import { computeMonthlyReport, type MonthlyReport } from '../report'
import { loadCalcCheck } from './helpers'

const rows = loadCalcCheck()
const reportAt = (baseDate: string) => computeMonthlyReport({ rows, pending: [] }, baseDate)

const fig = (f: PeriodFigures | null) =>
  f ? `${formatAmount(f.revenue)}／${formatAmount(f.cost)}／${formatRate(f.rate)}` : '—'

/** 依 samples.md 表格的樣子輸出：客戶 → [各月…, 合計] */
function table(report: MonthlyReport): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const c of report.customers) {
    out[c.displayName] = [...c.months.map((m) => fig(m.figures)), fig(c.total)]
  }
  out['全體'] = [...report.total.months.map((m) => fig(m.figures)), fig(report.total.total)]
  return out
}

const changes = (months: MonthCell[]) => months.map((m) => formatChange(m.change))

function anomalies(report: MonthlyReport): string[] {
  const rowsOf = [
    ...report.customers.map((c) => [c.displayName, c.months] as const),
    ['全體', report.total.months] as const,
  ]
  return rowsOf.flatMap(([name, months]) =>
    months.filter((m) => m.anomaly).map((m) => `${name} ${m.month}`),
  )
}

describe('calc-check 驗收（預設基準日 2026/11/30）', () => {
  const report = reportAt(defaultBaseDate(rows)!)

  it('基準日與月份', () => {
    expect(report.baseDate).toBe('2026-11-30')
    expect(report.defaultBaseDate).toBe('2026-11-30')
    expect(report.months).toEqual(['2026-09', '2026-10', '2026-11'])
    expect(report.dataRange).toEqual({ earliest: '2026-09-05', latest: '2026-11-30' })
    expect(report.excluded).toBeNull()
  })

  it('收入／成本／毛利率', () => {
    expect(table(report)).toEqual({
      甲測試五金行: [
        '3,000／2,250／25.0%',
        '800／450／43.8%',
        '500／350／30.0%',
        '4,300／3,050／29.1%',
      ],
      乙測試機械有限公司: [
        '1,600／900／43.8%',
        '1,000／900／10.0%',
        '200／300／-50.0%',
        '2,800／2,100／25.0%',
      ],
      丙測試建材行: ['800／600／25.0%', '0／0／不適用', '500／400／20.0%', '1,300／1,000／23.1%'],
      全體: [
        '5,400／3,750／30.6%',
        '1,800／1,350／25.0%',
        '1,200／1,050／12.5%',
        '8,400／6,150／26.8%',
      ],
    })
  })

  it('逐月變化', () => {
    const [a, b, c] = report.customers
    expect(changes(a!.months)).toEqual(['無法比較', '+18.8', '-13.8'])
    expect(changes(b!.months)).toEqual(['無法比較', '-33.8', '-60.0'])
    expect(changes(c!.months)).toEqual(['無法比較', '無法比較', '無法比較'])
    expect(changes(report.total.months)).toEqual(['無法比較', '-5.6', '-12.5'])
  })

  it('毛利異常', () => {
    expect(anomalies(report)).toEqual([
      '甲測試五金行 2026-11',
      '乙測試機械有限公司 2026-10',
      '乙測試機械有限公司 2026-11',
      '全體 2026-10',
      '全體 2026-11',
    ])
  })

  it('逾期', () => {
    expect(report.overdue.orders.map((o) => [o.orderNo, formatAmount(o.amount), o.days])).toEqual([
      ['CK0002', '1,000', 31],
      ['CK0010', '800', 31],
      ['CK0006', '1,000', 1],
    ])
    expect(formatAmount(report.overdue.total)).toBe('2,800')
  })

  it('低於成本', () => {
    expect(report.belowCost.map((b) => [b.orderNo, formatAmount(b.shortfall)])).toEqual([
      ['CK0009', '100'],
    ])
  })

  it('回推單價', () => {
    const implied = rows
      .filter((r) => r.unitPrice === null)
      .map((r) => [r.orderNo, formatUnitPrice(impliedUnitPrice(r.amount, r.qty)!)])
    expect(implied).toEqual([
      ['CK0007', '6.00'],
      ['CK0008', '3.33'],
    ])
  })
})

describe('calc-check 驗收（基準日改為 2026/10/31）', () => {
  const report = reportAt('2026-10-31')

  it('[RPT-10] 11/01～11/30 的 3 列不計入，資料區間不受基準日影響', () => {
    expect(report.excluded).toEqual({ count: 3, from: '2026-11-01', to: '2026-11-30' })
    expect(report.dataRange).toEqual({ earliest: '2026-09-05', latest: '2026-11-30' })
    expect(report.defaultBaseDate).toBe('2026-11-30')
  })

  it('只有 9、10 月，全體 7200／5100／29.2%', () => {
    expect(report.months).toEqual(['2026-09', '2026-10'])
    expect(fig(report.total.total)).toBe('7,200／5,100／29.2%')
  })

  it('逾期為 CK0002、CK0010 各 1 天，合計 1800 元', () => {
    expect(report.overdue.orders.map((o) => [o.orderNo, o.days])).toEqual([
      ['CK0002', 1],
      ['CK0010', 1],
    ])
    expect(formatAmount(report.overdue.total)).toBe('1,800')
  })

  it('毛利異常只有乙 10 月，沒有低於成本', () => {
    expect(anomalies(report)).toEqual(['乙測試機械有限公司 2026-10', '全體 2026-10'])
    expect(report.belowCost).toEqual([])
  })
})

describe('系統日期', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('[CALC-28] 計算結果不受系統日期影響', () => {
    const snapshot = () => {
      const report = reportAt('2026-11-30')
      return { table: table(report), overdue: report.overdue.orders.map((o) => o.days) }
    }
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2020-01-01T00:00:00Z'))
    const early = snapshot()
    vi.setSystemTime(new Date('2030-06-15T12:00:00Z'))
    const late = snapshot()
    expect(late).toEqual(early)
  })
})
