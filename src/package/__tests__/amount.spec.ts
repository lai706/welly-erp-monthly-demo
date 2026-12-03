/**
 * 交接包的金額文字（spec/06「金額」）。
 */
import Big from 'big.js'
import { describe, expect, it } from 'vitest'
import { packageAmount, roughAmount } from '../amount'

describe('交接包金額', () => {
  it('取到萬元：四捨五入，不到 1 萬元另外寫', () => {
    expect(roughAmount(new Big('486200'))).toBe('約 49 萬元')
    expect(roughAmount(new Big('15000'))).toBe('約 2 萬元')
    expect(roughAmount(new Big('14999.99'))).toBe('約 1 萬元')
    expect(roughAmount(new Big('10000'))).toBe('約 1 萬元')
    expect(roughAmount(new Big('9999.6'))).toBe('不到 1 萬元')
    expect(roughAmount(new Big('100'))).toBe('不到 1 萬元')
  })

  it('精確模式到元；只有一筆時仍取到萬元', () => {
    const v = new Big('486200')
    expect(packageAmount(v, { exact: false, single: false })).toBe('約 49 萬元')
    expect(packageAmount(v, { exact: true, single: false })).toBe('486,200 元')
    expect(packageAmount(v, { exact: true, single: true })).toBe('約 49 萬元')
    expect(packageAmount(new Big('2799.5'), { exact: true, single: false })).toBe('2,800 元')
  })
})
