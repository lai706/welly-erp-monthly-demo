// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { toCsv } from '../lib/csv'
import { dueDate, formatDash, formatRoc } from '../lib/dates'
import { toFullwidth, withThousands } from '../lib/dirty'
import { createRng } from '../lib/rng'
import { invalidTaxId, isValidTaxId } from '../lib/taxid'

describe('統編檢查碼', () => {
  it('總和被 5 整除為有效，第 7 碼為 7 時總和＋1 也算有效', () => {
    expect(isValidTaxId('10000004')).toBe(true)
    expect(isValidTaxId('00000070')).toBe(true)
    expect(isValidTaxId('00000074')).toBe(true)
    expect(isValidTaxId('12345678')).toBe(false)
    expect(isValidTaxId('1234567')).toBe(false)
  })

  it('invalidTaxId 產生 8 碼且檢查碼無效；指定時以 0 開頭', () => {
    const rng = createRng(1)
    for (let i = 0; i < 200; i++) {
      const id = invalidTaxId(rng, { leadingZero: i % 2 === 0 })
      expect(id).toMatch(/^\d{8}$/)
      expect(isValidTaxId(id)).toBe(false)
      expect(id.startsWith('0')).toBe(i % 2 === 0)
    }
  })
})

describe('日期', () => {
  it('到期日為單據月底加上天數', () => {
    expect(dueDate('2026-09-12', 30)).toBe('2026-10-30')
    expect(dueDate('2026-10-03', 30)).toBe('2026-11-30')
    expect(dueDate('2026-11-05', 60)).toBe('2027-01-29')
  })

  it('民國年與破折號格式', () => {
    expect(formatRoc('2026-10-03')).toBe('115/10/03')
    expect(formatDash('2026-10-03')).toBe('2026-10-3')
  })
})

describe('字串轉換', () => {
  it('全形數字與負號', () => {
    expect(toFullwidth('120')).toBe('１２０')
    expect(toFullwidth('-5')).toBe('－５')
  })

  it('千分位', () => {
    expect(withThousands('1200')).toBe('1,200')
    expect(withThousands('-1234567')).toBe('-1,234,567')
    expect(withThousands('999')).toBe('999')
  })

  it('CSV 含逗號或引號時加上引號，換行為 CRLF', () => {
    expect(toCsv([['a,b', 'x"y', 'c']], { header: ['h1', 'h2', 'h3'] })).toBe(
      'h1,h2,h3\r\n"a,b","x""y",c\r\n',
    )
    expect(toCsv([], { header: ['h'], bom: true })).toBe(String.fromCharCode(0xfeff) + 'h\r\n')
  })
})

describe('亂數', () => {
  it('同一個種子產生同一串數字', () => {
    const a = createRng(42)
    const b = createRng(42)
    expect(Array.from({ length: 5 }, () => a.next())).toEqual(
      Array.from({ length: 5 }, () => b.next()),
    )
  })
})
