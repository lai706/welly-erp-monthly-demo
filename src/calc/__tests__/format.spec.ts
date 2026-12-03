import Big from 'big.js'
import { describe, expect, it } from 'vitest'
import {
  NOT_APPLICABLE,
  NOT_COMPARABLE,
  TOTAL_ROUNDING_NOTE,
  formatAmount,
  formatChange,
  formatDate,
  formatRate,
  formatUnitPrice,
  impliedUnitPrice,
} from '../format'
import { computeMargin } from '../margin'
import { computeMonthlyReport } from '../report'
import { row } from './helpers'

describe('顯示', () => {
  it('[CALC-30] 合計以未四捨五入的值加總，並顯示註明', () => {
    const { customers } = computeMargin(
      [
        row({ orderDate: '2026-09-10', qty: '1', unitCost: '100.4', amount: '200' }),
        row({ orderDate: '2026-10-10', qty: '1', unitCost: '100.4', amount: '200' }),
      ],
      ['2026-09', '2026-10'],
    )
    const c = customers[0]!
    expect(formatAmount(c.months[0]!.figures!.cost)).toBe('100')
    expect(formatAmount(c.months[1]!.figures!.cost)).toBe('100')
    expect(c.total.cost.toString()).toBe('200.8')
    expect(formatAmount(c.total.cost)).toBe('201')
    expect(TOTAL_ROUNDING_NOTE).toBe('金額已四捨五入到元，合計與明細加總可能有幾元差異。')
  })

  it('[CALC-31] 單價與單位成本顯示到小數 2 位', () => {
    expect(formatUnitPrice(new Big('0.35'))).toBe('0.35')
    expect(formatUnitPrice(impliedUnitPrice('1000', '300')!)).toBe('3.33')
  })

  it('[CALC-19] 回推單價只供顯示，不影響計算', () => {
    const r = row({ unitPrice: null, qty: '300', unitCost: '3', amount: '1000' })
    expect(formatUnitPrice(impliedUnitPrice(r.amount, r.qty)!)).toBe('3.33')
    const report = computeMonthlyReport({ rows: [r], pending: [] }, '2026-09-30')
    expect(report.total.total.revenue.toString()).toBe('1000')
  })

  it('數量為 0 時無法回推單價', () => {
    expect(impliedUnitPrice('0', '0')).toBeNull()
  })

  it('金額四捨五入到元並加千分位，剛好 .5 時遠離零進位', () => {
    expect(formatAmount(new Big('1234567.5'))).toBe('1,234,568')
    expect(formatAmount(new Big('-1234.5'))).toBe('-1,235')
    expect(formatAmount(new Big('-0.4'))).toBe('0')
    expect(formatAmount(new Big('999'))).toBe('999')
  })

  it('毛利率顯示小數一位，不適用時顯示「不適用」', () => {
    expect(formatRate(new Big('43.75'))).toBe('43.8%')
    expect(formatRate(new Big('-50'))).toBe('-50.0%')
    expect(formatRate(null)).toBe(NOT_APPLICABLE)
    expect(NOT_APPLICABLE).toBe('不適用')
  })

  it('逐月變化帶正負號，無法比較時顯示「無法比較」', () => {
    expect(formatChange({ kind: 'value', value: new Big('18.8') })).toBe('+18.8')
    expect(formatChange({ kind: 'value', value: new Big('-33.8') })).toBe('-33.8')
    expect(formatChange({ kind: 'value', value: new Big('0') })).toBe('0.0')
    expect(formatChange({ kind: 'not-comparable' })).toBe(NOT_COMPARABLE)
    expect(NOT_COMPARABLE).toBe('無法比較')
  })

  it('日期以斜線顯示', () => {
    expect(formatDate('2026-08-01')).toBe('2026/08/01')
  })
})
