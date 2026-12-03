import { describe, expect, it } from 'vitest'
import { findBelowCost } from '../belowCost'
import { row } from './helpers'

describe('低於成本', () => {
  it('[CALC-17] 未稅金額低於數量乘以單位成本', () => {
    const r = row({ qty: '100', unitCost: '3', amount: '200' })
    const result = findBelowCost([r])
    expect(result).toHaveLength(1)
    expect(result[0]!.rowNo).toBe(r.rowNo)
    expect(result[0]!.cost.toString()).toBe('300')
    expect(result[0]!.shortfall.toString()).toBe('100')
  })

  it('[CALC-18] 退貨列不判定低於成本', () => {
    expect(findBelowCost([row({ qty: '-100', unitCost: '1.5', amount: '-200' })])).toEqual([])
  })

  it('未稅金額剛好等於成本不算低於成本', () => {
    expect(findBelowCost([row({ qty: '1000', unitCost: '0.35', amount: '350' })])).toEqual([])
  })

  it('以原始值判定，小數單位成本不受浮點誤差影響', () => {
    // 0.1 × 3 在浮點數為 0.30000000000000004
    expect(findBelowCost([row({ qty: '3', unitCost: '0.1', amount: '0.3' })])).toEqual([])
    expect(findBelowCost([row({ qty: '3', unitCost: '0.1', amount: '0.29' })])).toHaveLength(1)
  })

  it('[CALC-19] 附上低於成本表需要的欄位，單價空白時回推並標示', () => {
    const r = row({
      orderDate: '2026-11-05',
      productName: '測試螺帽',
      qty: '10000',
      unitPrice: null,
      unitCost: '0.38',
      amount: '3500',
    })
    const [b] = findBelowCost([r])
    expect(b).toMatchObject({
      orderDate: '2026-11-05',
      productName: '測試螺帽',
      unitPriceImplied: true,
    })
    expect(b!.qty.toString()).toBe('10000')
    expect(b!.unitPrice.toString()).toBe('0.35')
    expect(b!.unitCost.toString()).toBe('0.38')
  })

  it('單價有值時直接使用原始單價', () => {
    const [b] = findBelowCost([row({ qty: '100', unitPrice: '2', unitCost: '3', amount: '200' })])
    expect(b!.unitPrice.toString()).toBe('2')
    expect(b!.unitPriceImplied).toBe(false)
  })
})
