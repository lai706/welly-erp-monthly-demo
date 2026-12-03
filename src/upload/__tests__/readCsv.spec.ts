import { describe, expect, it } from 'vitest'
import { cleanRecords, COLUMNS } from '@/clean'
import { readCsv, type ReadResult } from '..'
import { sampleBytes } from './helpers'

const read = (path: string) => readCsv(sampleBytes(path))
const utf8 = (s: string) => new TextEncoder().encode(s)

function ok(result: ReadResult) {
  if (!result.ok) throw new Error(`預期成功：${result.error.title}`)
  return result
}

describe('readCsv', () => {
  it('[UP-01] main：UTF-8 含 BOM，records 不含欄名列，行號從 2 開始', () => {
    const result = ok(read('main/erp-orders.csv'))
    expect(result.encoding).toBe('UTF-8（含 BOM）')
    expect(result.records[0]!.rowNo).toBe(2)
    expect(result.records[0]!.fields).toHaveLength(20)
    expect(result.records.length).toBeGreaterThanOrEqual(300)
  })

  it('[UP-02] Big5 檔可讀', () => {
    const result = ok(read('variant/erp-orders-big5.csv'))
    expect(result.encoding).toBe('Big5')
    expect(cleanRecords(result.records).pending).toEqual([])
  })

  it('[UP-03] 兩種編碼都無法解碼時拒收', () => {
    expect(read('errors/encoding-invalid.csv')).toEqual({
      ok: false,
      error: {
        code: 'encoding',
        title: '無法辨識檔案編碼',
        detail: '請直接上傳 ERP 匯出的原始檔，不要先用 Excel 存檔',
      },
    })
  })

  it('[UP-04] 空檔與只有欄名列', () => {
    expect(read('errors/empty.csv')).toMatchObject({ ok: false, error: { title: '檔案是空的' } })
    expect(read('errors/header-only.csv')).toEqual({
      ok: false,
      error: { code: 'noData', title: '檔案裡沒有資料', detail: '只有欄名列，請確認匯出的期間' },
    })
  })

  it('只有空行的檔案視為空檔', () => {
    expect(readCsv(utf8('\r\n \r\n'))).toMatchObject({ ok: false, error: { code: 'empty' } })
  })

  it('[UP-05] 欄名不符', () => {
    expect(read('errors/header-wrong-name.csv')).toMatchObject({
      ok: false,
      error: { title: '欄位名稱不符', detail: '第 3 欄應為「客戶代號」，這份檔案是「客戶編號」' },
    })
  })

  it('[UP-06] 欄位順序不符', () => {
    expect(read('errors/header-wrong-order.csv')).toMatchObject({
      ok: false,
      error: { detail: '第 15 欄應為「單價」，這份檔案是「單位成本」；另有 1 欄不符' },
    })
  })

  it('引號未閉合時整份拒收並指出行號', () => {
    const text = [COLUMNS.join(','), 'a,"b', 'c'].join('\r\n')
    expect(readCsv(utf8(text))).toEqual({
      ok: false,
      error: {
        code: 'unclosedQuote',
        title: '引號未閉合',
        detail: '第 2 行的引號沒有結束，之後的資料無法判讀',
      },
    })
  })

  it('[UP-08] 欄位數不符的列照樣交給清洗，只有該列待處理', () => {
    const result = cleanRecords(ok(read('errors/row-field-count.csv')).records)
    expect(result.pending).toEqual([
      {
        rowNo: 3,
        orderNo: '',
        customerName: '',
        issues: [{ field: '整列', raw: '', reason: '欄位數不符：應為 20 欄，這列有 21 欄' }],
      },
    ])
    expect(result.rows.map((r) => r.rowNo)).toEqual([2, 4])
  })

  it('空行與跨行欄位後的行號交給清洗後仍正確', () => {
    const row = (orderNo: string, remark: string) =>
      [
        '2026/10/01',
        orderNo,
        'T001',
        '甲測試五金行',
        '12345678',
        '王測試',
        '02-12345678',
        'a@sample.example',
        '測試市測試路 1 號',
        '業務甲',
        'P-001',
        '測試螺絲',
        '10',
        '支',
        '5',
        '3',
        '50',
        '2026/11/30',
        '',
        remark,
      ].join(',')
    const text = [COLUMNS.join(','), row('SO1', '"第一行\r\n第二行"'), '', row('SO2', '')].join(
      '\r\n',
    )
    const records = ok(readCsv(utf8(text))).records
    expect(records.map((r) => r.rowNo)).toEqual([2, 5])
    expect(cleanRecords(records).rows.map((r) => r.rowNo)).toEqual([2, 5])
  })
})
