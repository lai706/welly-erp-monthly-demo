import { describe, expect, it } from 'vitest'
import { defaultBaseDate, inScope } from '../baseDate'
import { computeMonthlyReport } from '../report'
import { loadCalcCheck, row } from './helpers'

describe('基準日與納入範圍', () => {
  it('[CALC-01] 預設基準日為最晚有效單據日期所在月份的月底', () => {
    expect(defaultBaseDate(loadCalcCheck())).toBe('2026-11-30')
  })

  it('[CALC-02] 資料只到月初時，預設基準日仍為該月月底', () => {
    const rows = ['2026-12-01', '2026-12-03', '2026-12-06'].map((orderDate) => row({ orderDate }))
    expect(defaultBaseDate(rows)).toBe('2026-12-31')
  })

  it('[CALC-03] 待處理列不參與預設基準日', () => {
    // 2026/11/31 無法解析，已列為待處理，不在有效列中
    const rows = [row({ orderDate: '2026-10-28' }), row({ orderDate: '2026-09-15' })]
    expect(defaultBaseDate(rows)).toBe('2026-10-31')
  })

  it('沒有有效列時沒有預設基準日', () => {
    expect(defaultBaseDate([])).toBeNull()
  })

  it('跨年時取最晚日期所在月份的月底', () => {
    expect(
      defaultBaseDate([row({ orderDate: '2027-02-03' }), row({ orderDate: '2026-12-31' })]),
    ).toBe('2027-02-28')
  })

  it('[CALC-04] 修改基準日後只納入單據日期不晚於基準日的列', () => {
    const rows = loadCalcCheck()
    expect(inScope(rows, '2026-10-31').every((r) => r.orderDate <= '2026-10-31')).toBe(true)

    const report = computeMonthlyReport({ rows, pending: [] }, '2026-10-31')
    expect(report.months).toEqual(['2026-09', '2026-10'])
    expect(report.total.total.revenue.toString()).toBe('7200')
    expect(report.total.total.cost.toString()).toBe('5100')
    expect(report.total.total.rateDisplay).toBe('29.2')
  })

  it('[CALC-05] 待處理列不計入任何計算', () => {
    const valid = row({
      orderNo: 'SO1',
      qty: '10',
      unitCost: '5',
      amount: '40',
      dueDate: '2026-10-01',
    })
    // 統編空白的列是待處理，只出現在 pending
    const report = computeMonthlyReport(
      { rows: [valid], pending: [{ rowNo: 99, orderNo: 'SO2', customerName: '', issues: [] }] },
      '2026-11-30',
    )
    expect(report.total.total.revenue.toString()).toBe('40')
    expect(report.overdue.orders.map((o) => o.orderNo)).toEqual(['SO1'])
    expect(report.belowCost.map((b) => b.rowNo)).toEqual([valid.rowNo])
  })
})
