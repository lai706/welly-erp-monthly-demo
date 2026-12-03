import { describe, expect, it } from 'vitest'
import { decode, isBig5Bytes } from '../decode'
import { sampleBytes } from './helpers'

const bytes = (...b: number[]) => new Uint8Array(b)
const utf8 = (s: string) => new TextEncoder().encode(s)

describe('decode', () => {
  it('[UP-01] UTF-8 含 BOM：記錄 BOM，文字不含 BOM 字元', () => {
    const result = decode(sampleBytes('main/erp-orders.csv'))
    expect(result?.encoding).toBe('UTF-8（含 BOM）')
    expect(result?.text.startsWith('單據日期')).toBe(true)
  })

  it('UTF-8 無 BOM', () => {
    expect(decode(utf8('單據日期,訂單單號'))).toEqual({
      encoding: 'UTF-8',
      text: '單據日期,訂單單號',
    })
  })

  it('[UP-02] Big5：中文正確', () => {
    const result = decode(sampleBytes('variant/erp-orders-big5.csv'))
    expect(result?.encoding).toBe('Big5')
    expect(result?.text.startsWith('單據日期,訂單單號,客戶代號')).toBe(true)
  })

  it('Big5 單一中文字（「一」＝ A4 40）', () => {
    expect(decode(bytes(0x41, 0xa4, 0x40))).toEqual({ encoding: 'Big5', text: 'A一' })
  })

  it('[UP-03] 示範檔 encoding-invalid.csv 兩種編碼都無法解碼', () => {
    expect(decode(sampleBytes('errors/encoding-invalid.csv'))).toBeNull()
  })

  // Node 的 TextDecoder('big5', { fatal: true }) 遇到這些位元組會直接略過而不丟錯，要自己檢查
  it.each([
    ['0xFF', [0x41, 0xff, 0x42]],
    ['0x80', [0x41, 0x80, 0x42]],
    ['lead 後接 ASCII 控制字元', [0xa4, 0x0a]],
    ['lead 在結尾', [0x41, 0xa4]],
  ])('[UP-03] %s 視為無法解碼', (_, b) => {
    expect(decode(bytes(...b))).toBeNull()
  })
})

describe('isBig5Bytes', () => {
  it.each([
    [[0x41, 0x0d, 0x0a], true],
    [[0xa4, 0x40, 0xa4, 0xa1], true],
    [[0x81, 0x7e], true],
    [[0xfe, 0xfe], true],
    [[0xa4, 0x7f], false],
    [[0xa4, 0xa0], false],
    [[0xa4, 0xff], false],
  ])('%j → %s', (b, expected) => {
    expect(isBig5Bytes(bytes(...b))).toBe(expected)
  })
})
