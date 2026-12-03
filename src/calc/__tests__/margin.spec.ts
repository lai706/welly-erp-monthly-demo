import { describe, expect, it } from 'vitest'
import { computeMargin, figuresOf } from '../margin'
import { row } from './helpers'

const A = { customerCode: 'T001', customerName: '甲測試五金行', taxId: '12345678' }

describe('收入、成本、毛利率', () => {
  it('[CALC-06] 收入、成本與毛利率', () => {
    const f = figuresOf([
      row({ ...A, qty: '1000', unitCost: '1.5', amount: '2000' }),
      row({ ...A, qty: '500', unitCost: '1.5', amount: '1000' }),
    ])
    expect(f.revenue.toString()).toBe('3000')
    expect(f.cost.toString()).toBe('2250')
    expect(f.profit.toString()).toBe('750')
    expect(f.rateDisplay).toBe('25.0')
  })

  it('[CALC-07] 退貨負數列沖減收入與成本，毛利率四捨五入到小數一位', () => {
    const f = figuresOf([
      row({ ...A, qty: '400', unitCost: '1.5', amount: '1000' }),
      row({ ...A, qty: '-100', unitCost: '1.5', amount: '-200' }),
    ])
    expect(f.revenue.toString()).toBe('800')
    expect(f.cost.toString()).toBe('450')
    expect(f.rate?.toString()).toBe('43.75')
    expect(f.rateDisplay).toBe('43.8')
  })

  it('[CALC-08] 收入為零時毛利率為不適用', () => {
    const f = figuresOf([
      row({ qty: '50', unitCost: '8', amount: '500' }),
      row({ qty: '-50', unitCost: '8', amount: '-500' }),
    ])
    expect(f.revenue.toString()).toBe('0')
    expect(f.rate).toBeNull()
    expect(f.rateDisplay).toBeNull()
  })

  it('[CALC-09] 收入為負時毛利率為不適用', () => {
    const f = figuresOf([row({ qty: '-100', unitCost: '2', amount: '-300' })])
    expect(f.revenue.toString()).toBe('-300')
    expect(f.cost.toString()).toBe('-200')
    expect(f.rate).toBeNull()
  })

  it('[CALC-10] 同統編不同客戶代號視為同一客戶', () => {
    const { customers } = computeMargin(
      [
        row({ taxId: '12345678', customerCode: 'C001', customerName: '甲公司', amount: '100' }),
        row({ taxId: '12345678', customerCode: 'C099', customerName: '甲公司', amount: '200' }),
      ],
      ['2026-09'],
    )
    expect(customers).toHaveLength(1)
    expect(customers[0]!.codes).toEqual(['C001', 'C099'])
    expect(customers[0]!.total.revenue.toString()).toBe('300')
  })

  it('統編以字串完全相同判定，7 碼與 8 碼視為不同客戶', () => {
    const { customers } = computeMargin(
      [row({ taxId: '01234567' }), row({ taxId: '1234567' })],
      ['2026-09'],
    )
    expect(customers.map((c) => c.taxId)).toEqual(['01234567', '1234567'])
  })

  it('名稱以「 / 」串接，依出現次數由多到少、次數相同依首次出現；空白略過', () => {
    const { customers } = computeMargin(
      [
        row({ customerName: '鈞澄精密（股）公司', customerCode: 'C2' }),
        row({ customerName: '鈞澄精密工業有限公司', customerCode: 'C1' }),
        row({ customerName: '鈞澄精密工業有限公司', customerCode: 'C1' }),
        row({ customerName: '', customerCode: 'C1' }),
      ],
      ['2026-09'],
    )
    expect(customers[0]!.names).toEqual(['鈞澄精密工業有限公司', '鈞澄精密（股）公司'])
    expect(customers[0]!.displayName).toBe('鈞澄精密工業有限公司 / 鈞澄精密（股）公司')
    expect(customers[0]!.codes).toEqual(['C1', 'C2'])
  })

  it('名稱全部空白時改顯示客戶代號', () => {
    const { customers } = computeMargin(
      [
        row({ customerName: '', customerCode: 'C7' }),
        row({ customerName: ' ', customerCode: 'C8' }),
      ],
      ['2026-09'],
    )
    expect(customers[0]!.displayName).toBe('C7 / C8')
  })
})

describe('逐月毛利率與毛利異常', () => {
  /** 以收入 100、成本 = 100 − 毛利率 建一列 */
  const monthRow = (month: string, rate: string, extra: Partial<Parameters<typeof row>[0]> = {}) =>
    row({
      ...A,
      orderDate: `${month}-10`,
      qty: '1',
      amount: '100',
      unitCost: String(100 - Number(rate)),
      ...extra,
    })
  const monthsOf = (rows: ReturnType<typeof row>[], months: string[]) =>
    computeMargin(rows, months).customers[0]!.months

  it('[CALC-11] 某月無交易與毛利率不適用要區分', () => {
    const months = monthsOf(
      [monthRow('2026-09', '20'), monthRow('2026-11', '20')],
      ['2026-09', '2026-10', '2026-11'],
    )
    expect(months[1]!.figures).toBeNull()
    expect(months[1]!.change).toEqual({ kind: 'not-comparable' })
    expect(months[2]!.change).toEqual({ kind: 'not-comparable' })
  })

  it('[CALC-12] 逐月變化與前一個日曆月比較', () => {
    const months = monthsOf(
      [monthRow('2026-09', '43.75'), monthRow('2026-10', '10')],
      ['2026-09', '2026-10'],
    )
    expect(months[0]!.figures!.rateDisplay).toBe('43.8')
    expect(months[1]!.figures!.rateDisplay).toBe('10.0')
    expect(months[0]!.change).toEqual({ kind: 'not-comparable' })
    const change = months[1]!.change
    expect(change.kind === 'value' && change.value.toString()).toBe('-33.8')
  })

  it('[CALC-13] 前一個月無交易或不適用時無法比較', () => {
    const months = monthsOf(
      [
        row({ ...A, orderDate: '2026-10-03', qty: '50', unitCost: '8', amount: '500' }),
        row({ ...A, orderDate: '2026-10-20', qty: '-50', unitCost: '8', amount: '-500' }),
        monthRow('2026-11', '20'),
      ],
      ['2026-10', '2026-11'],
    )
    expect(months[0]!.figures!.rate).toBeNull()
    expect(months[1]!.change).toEqual({ kind: 'not-comparable' })
    expect(months[1]!.anomaly).toBe(false)
  })

  it('[CALC-14] 較前月下降 5 個百分點以上標示為毛利異常', () => {
    const months = monthsOf(
      [monthRow('2026-10', '43.75'), monthRow('2026-11', '30')],
      ['2026-10', '2026-11'],
    )
    const change = months[1]!.change
    expect(change.kind === 'value' && change.value.toString()).toBe('-13.8')
    expect(months[1]!.anomaly).toBe(true)
    expect(months[0]!.anomaly).toBe(false)
  })

  it('[CALC-15] 毛利率為負標示為毛利異常', () => {
    const months = monthsOf(
      [row({ ...A, orderDate: '2026-11-05', qty: '100', unitCost: '3', amount: '200' })],
      ['2026-11'],
    )
    expect(months[0]!.figures!.rateDisplay).toBe('-50.0')
    expect(months[0]!.anomaly).toBe(true)
  })

  it('[CALC-16] 以顯示的毛利率判定下降幅度', () => {
    const months = monthsOf(
      [monthRow('2026-10', '29.96'), monthRow('2026-11', '25.04')],
      ['2026-10', '2026-11'],
    )
    const change = months[1]!.change
    expect(change.kind === 'value' && change.value.toString()).toBe('-5')
    expect(months[1]!.anomaly).toBe(true)
  })

  it('[CALC-29] 未達門檻的下降不標示', () => {
    const months = monthsOf(
      [monthRow('2026-10', '29.9'), monthRow('2026-11', '25')],
      ['2026-10', '2026-11'],
    )
    const change = months[1]!.change
    expect(change.kind === 'value' && change.value.toString()).toBe('-4.9')
    expect(months[1]!.anomaly).toBe(false)
  })

  it('顯示為 -0.0 的毛利率不視為負數', () => {
    const months = monthsOf([monthRow('2026-11', '-0.04')], ['2026-11'])
    expect(months[0]!.figures!.rateDisplay).toBe('0.0')
    expect(months[0]!.anomaly).toBe(false)
  })

  it('全體列同樣判定毛利異常', () => {
    const { total } = computeMargin(
      [monthRow('2026-10', '25'), monthRow('2026-11', '12.5')],
      ['2026-10', '2026-11'],
    )
    expect(total.months[1]!.anomaly).toBe(true)
  })
})
