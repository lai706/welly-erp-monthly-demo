import { describe, expect, it } from 'vitest'
import { normalizeDate, normalizeNumber } from '../normalize'

describe('normalizeDate', () => {
  it.each([
    ['2026/07/03', '2026-07-03', false],
    ['2026-07-03', '2026-07-03', false],
    ['2026/7/3', '2026-07-03', false],
    ['2026-7-3', '2026-07-03', false],
    ['115/07/03', '2026-07-03', true],
    ['115/7/3', '2026-07-03', true],
    ['99/12/31', '2010-12-31', true],
    [' 2026/11/30 ', '2026-11-30', false],
    ['2028/02/29', '2028-02-29', false],
  ])('%s → %s', (raw, value, roc) => {
    expect(normalizeDate(raw)).toEqual({ ok: true, value, roc })
  })

  it.each(['2026/02/30', '2026/11/31', '2026/13/05', '2026/00/10', '2026/01/00', '2027/02/29'])(
    '%s：日期不存在',
    (raw) => {
      expect(normalizeDate(raw)).toEqual({ ok: false, reason: '日期不存在' })
    },
  )

  it.each([
    'abc',
    '0115/07/03',
    '1026/07/03',
    '2100/01/01',
    '00/01/01',
    '2026.07.03',
    '2026/07-03',
    '20260703',
    '2026/07',
    '1/07/03',
    '２０２６/07/03',
  ])('%s：無法辨識的日期格式', (raw) => {
    expect(normalizeDate(raw)).toEqual({ ok: false, reason: '無法辨識的日期格式' })
  })
})

describe('normalizeNumber', () => {
  it.each([
    ['120', '120', false, false],
    ['-5', '-5', false, false],
    ['0.35', '0.35', false, false],
    [' 48.6 ', '48.6', false, false],
    ['１２０', '120', true, false],
    ['－５', '-5', true, false],
    ['１２．５', '12.5', true, false],
    ['1,200', '1200', false, true],
    ['-1,234,567.5', '-1234567.5', false, true],
    ['１，２００', '1200', true, true],
  ])('%s → %s', (raw, value, fullwidth, thousands) => {
    expect(normalizeNumber(raw)).toEqual({ ok: true, value, fullwidth, thousands })
  })

  it.each(['10箱', 'abc', '1,20', '12,3456', '1.2.3', '--5', '.5', '5.', '1 000'])(
    '%s：不是數字',
    (raw) => {
      expect(normalizeNumber(raw)).toEqual({ ok: false })
    },
  )
})
