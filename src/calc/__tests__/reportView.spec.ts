/**
 * 月結報表畫面的顯示邏輯（spec/05）。數字取自 calc-check.csv（data/docs/samples.md）。
 */
import Big from 'big.js'
import { describe, expect, it } from 'vitest'
import { cleanRecords } from '@/clean'
import { loadSample } from '@/clean/__tests__/helpers'
import { formatQty } from '../format'
import { computeMonthlyReport } from '../report'
import {
  baseDateNotice,
  belowCostView,
  dataRangeLine,
  marginCells,
  monthLabel,
  nextSort,
  onlyAnomalies,
  overdueView,
  reportCards,
  sortCustomers,
  totalColumnLabel,
  type MarginSort,
} from '../reportView'
import { loadCalcCheck, row } from './helpers'

const rows = loadCalcCheck()
const reportAt = (baseDate: string) => computeMonthlyReport({ rows, pending: [] }, baseDate)
const report = reportAt('2026-11-30')
const names = (list: { displayName: string }[]) => list.map((c) => c.displayName)

const A = '甲測試五金行'
const B = '乙測試機械有限公司'
const C = '丙測試建材行'

describe('摘要卡', () => {
  it('[RPT-01] 摘要卡顯示三類問題的數量', () => {
    expect(reportCards(report)).toEqual({
      margin: { value: '2 家異常', note: null },
      overdue: { value: '3 筆', note: 'NT$ 2,800' },
      below: { value: '1 筆', note: '差額 NT$ 100' },
    })
  })

  it('沒有問題時顯示無異常與 0 筆，不附金額', () => {
    const r = computeMonthlyReport(
      { rows: [row({ orderDate: '2026-09-01', dueDate: '2026-12-31' })], pending: [] },
      '2026-09-30',
    )
    expect(reportCards(r)).toEqual({
      margin: { value: '無異常', note: null },
      overdue: { value: '0 筆', note: null },
      below: { value: '0 筆', note: null },
    })
  })
})

describe('毛利率表', () => {
  it('[RPT-02] 每格顯示毛利率與變化，第一個月不顯示變化', () => {
    const a = report.customers.find((c) => c.displayName === A)!
    const cells = marginCells(a)
    expect(cells[0]).toEqual({ month: '2026-09', rate: '25.0%', change: null, anomaly: false })
    expect(cells[2]).toEqual({ month: '2026-11', rate: '30.0%', change: '-13.8', anomaly: true })
  })

  it('[RPT-03] 無交易、不適用與無法比較分開顯示', () => {
    const c = report.customers.find((x) => x.displayName === C)!
    const cells = marginCells(c)
    expect(cells[1]!.rate).toBe('不適用')
    expect(cells[2]!.change).toBe('無法比較')

    const gap = computeMonthlyReport(
      {
        rows: [row({ orderDate: '2026-09-01' }), row({ orderDate: '2026-11-01' })],
        pending: [],
      },
      '2026-11-30',
    )
    expect(marginCells(gap.customers[0]!)[1]!.rate).toBe('—')
  })

  it('[RPT-04] 期間合計的欄名寫出期間', () => {
    expect(totalColumnLabel(report.months)).toBe('9～11 月合計')
    expect(totalColumnLabel(['2026-11', '2026-12', '2027-01'])).toBe('2026/11～2027/01 合計')
    expect(totalColumnLabel(['2026-12'])).toBe('12 月合計')
    expect(monthLabel('2026-09')).toBe('2026/09')
  })

  it('[RPT-05] 預設排序為異常客戶優先，其次依期間收入', () => {
    // 甲收入 4300、乙 2800，兩家都有異常；丙沒有異常
    expect(names(sortCustomers(report.customers, null))).toEqual([A, B, C])
  })

  it('預設排序：收入相同時依客戶名稱', () => {
    const r = computeMonthlyReport(
      {
        rows: [
          row({ taxId: '22222222', customerName: '乙', amount: '10' }),
          row({ taxId: '11111111', customerName: '甲', amount: '10' }),
          row({ taxId: '33333333', customerName: '丙', amount: '20' }),
        ],
        pending: [],
      },
      '2026-09-30',
    )
    expect(names(sortCustomers(r.customers, null))).toEqual(['丙', '乙', '甲'])
  })

  it('[RPT-06] 點欄名排序，無數值的格子排在最後', () => {
    const desc: MarginSort = { key: '2026-10', dir: 'desc' }
    const asc: MarginSort = { key: '2026-10', dir: 'asc' }
    // 10 月：甲 43.8、乙 10.0、丙 不適用
    expect(names(sortCustomers(report.customers, desc))).toEqual([A, B, C])
    expect(names(sortCustomers(report.customers, asc))).toEqual([B, A, C])
    // 期間合計：甲 29.1、乙 25.0、丙 23.1
    expect(names(sortCustomers(report.customers, { key: 'total', dir: 'asc' }))).toEqual([C, B, A])
    expect(names(sortCustomers(report.customers, { key: 'name', dir: 'asc' }))).toEqual(
      [A, B, C].sort((x, y) => x.localeCompare(y, 'zh-TW')),
    )
  })

  it('[RPT-06] 欄名排序循環：數值欄高→低→預設，客戶欄升冪→降冪→預設', () => {
    const first = nextSort(null, '2026-10')
    expect(first).toEqual({ key: '2026-10', dir: 'desc' })
    const second = nextSort(first, '2026-10')
    expect(second).toEqual({ key: '2026-10', dir: 'asc' })
    expect(nextSort(second, '2026-10')).toBeNull()
    expect(nextSort(second, 'total')).toEqual({ key: 'total', dir: 'desc' })
    expect(nextSort(null, 'name')).toEqual({ key: 'name', dir: 'asc' })
    expect(nextSort({ key: 'name', dir: 'asc' }, 'name')).toEqual({ key: 'name', dir: 'desc' })
    expect(nextSort({ key: 'name', dir: 'desc' }, 'name')).toBeNull()
  })

  it('[RPT-07] 只看異常', () => {
    expect(names(onlyAnomalies(report.customers))).toEqual([A, B])
  })
})

describe('基準日', () => {
  it('預設基準日、資料區間沒有提示', () => {
    expect(baseDateNotice(report)).toBeNull()
    expect(dataRangeLine(report)).toBe('資料區間 2026/09/05～2026/11/30')
  })

  it('[RPT-09] 基準日晚於最晚單據日期超過 7 天時提示；預設值時不顯示恢復按鈕', () => {
    const partial = cleanRecords(loadSample('variant/erp-orders-2026-12-partial.csv'))
    const r = computeMonthlyReport(partial, '2026-12-31')
    expect(r.defaultBaseDate).toBe('2026-12-31')
    expect(baseDateNotice(r)).toEqual({
      kind: 'late',
      title: '基準日比最晚單據日期晚了 26 天',
      detail: '尚未到期的帳款可能被算成逾期。',
      canReset: false,
    })
  })

  it('晚 7 天以內不提示，超過 7 天且不是預設值時可恢復', () => {
    expect(baseDateNotice(reportAt('2026-12-07'))).toBeNull()
    expect(baseDateNotice(reportAt('2026-12-08'))).toMatchObject({ kind: 'late', canReset: true })
  })

  it('[RPT-10] 基準日早於最晚單據日期時提示不計入的列數', () => {
    expect(baseDateNotice(reportAt('2026-10-31'))).toEqual({
      kind: 'early',
      title: '基準日早於最晚單據日期',
      detail: '11/01～11/30 的 3 列不計入報表。',
      canReset: true,
    })
  })

  it('[RPT-11] 基準日早於最早單據日期時顯示空白狀態', () => {
    expect(baseDateNotice(reportAt('2026-08-31'))).toEqual({
      kind: 'empty',
      title: '基準日 2026/08/31 之前沒有資料',
      detail: '資料從 2026/09/05 開始',
      canReset: true,
    })
  })
})

describe('逾期帳款表', () => {
  it('[RPT-12] 依逾期天數排序並附客戶名稱與合計', () => {
    const view = overdueView(report)
    expect(view.rows.map((r) => [r.orderNo, r.customer, r.dueDate, r.days, r.amount])).toEqual([
      ['CK0002', A, '2026/10/30', 31, '1,000'],
      ['CK0010', C, '2026/10/30', 31, '800'],
      ['CK0006', B, '2026/11/29', 1, '1,000'],
    ])
    expect(view.rows.map((r) => Math.round(r.bar))).toEqual([100, 100, 3])
    expect(view.totalLabel).toBe('合計 3 筆')
    expect(view.total).toBe('2,800')
  })

  it('[RPT-13] 部分明細待處理的訂單列出列號與原因', () => {
    const r = computeMonthlyReport(
      {
        rows: [row({ orderNo: 'SO0003', dueDate: '2026-10-31', amount: '100' })],
        pending: [
          {
            rowNo: 7,
            orderNo: 'SO0003',
            customerName: '',
            issues: [
              { field: '統一編號', raw: '', reason: '統一編號空白' },
              { field: '數量', raw: 'x', reason: '不是數字' },
            ],
          },
        ],
      },
      '2026-11-30',
    )
    expect(overdueView(r).rows[0]!.pending).toEqual([
      { rowNo: 7, reasons: '統一編號空白、數量：不是數字' },
    ])
  })
})

describe('低於成本表', () => {
  it('[RPT-14] 顯示單價、單位成本到小數 2 位，差額為負數', () => {
    const view = belowCostView(report)
    expect(view.rows).toEqual([
      {
        rowNo: 10,
        orderNo: 'CK0009',
        orderDate: '2026/11/05',
        customer: B,
        productName: '測試螺帽',
        qty: '100',
        unitPrice: '2.00',
        unitPriceImplied: false,
        unitCost: '3.00',
        diff: '-100',
      },
    ])
    expect(view.totalLabel).toBe('合計 1 筆')
    expect(view.total).toBe('-100')
  })

  it('[RPT-15] 單價空白時顯示回推單價並標示', () => {
    const r = computeMonthlyReport(
      {
        rows: [row({ qty: '10000', unitPrice: null, unitCost: '0.4', amount: '3500' })],
        pending: [],
      },
      '2026-09-30',
    )
    expect(belowCostView(r).rows[0]).toMatchObject({
      qty: '10,000',
      unitPrice: '0.35',
      unitPriceImplied: true,
    })
  })

  it('依差額由大到小排序', () => {
    const r = computeMonthlyReport(
      {
        rows: [
          row({ orderNo: 'S1', qty: '10', unitCost: '1', amount: '9' }),
          row({ orderNo: 'S2', qty: '10', unitCost: '1', amount: '5' }),
        ],
        pending: [],
      },
      '2026-09-30',
    )
    expect(belowCostView(r).rows.map((x) => x.orderNo)).toEqual(['S2', 'S1'])
    expect(belowCostView(r).total).toBe('-6')
  })
})

describe('數量顯示', () => {
  it('整數加千分位，小數部分不加', () => {
    expect(formatQty(new Big('12345.6789'))).toBe('12,345.6789')
    expect(formatQty(new Big('-1000'))).toBe('-1,000')
  })
})
