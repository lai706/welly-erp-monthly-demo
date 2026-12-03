import { describe, expect, it } from 'vitest'
import { parseCsv } from '../parseCsv'

const rowsOf = (text: string) => {
  const result = parseCsv(text)
  if (!('rows' in result)) throw new Error('預期解析成功')
  return result.rows.map((r) => [r.rowNo, r.fields])
}

describe('parseCsv：行號為 CSV 實際行號（欄名列＝第 1 行）', () => {
  it('一般 CRLF 與結尾換行', () => {
    expect(rowsOf('a,b\r\n1,2\r\n3,4\r\n')).toEqual([
      [1, ['a', 'b']],
      [2, ['1', '2']],
      [3, ['3', '4']],
    ])
  })

  it('沒有結尾換行', () => {
    expect(rowsOf('a,b\n1,2')).toEqual([
      [1, ['a', 'b']],
      [2, ['1', '2']],
    ])
  })

  it('中間的空行與只有空白、逗號的行跳過，但仍計入行號', () => {
    expect(rowsOf('a,b\r\n\r\n   \r\n , \r\n1,2\r\n')).toEqual([
      [1, ['a', 'b']],
      [5, ['1', '2']],
    ])
  })

  it('開頭的空行', () => {
    expect(rowsOf('\r\n\r\na,b\r\n1,2')).toEqual([
      [3, ['a', 'b']],
      [4, ['1', '2']],
    ])
  })

  it('欄位內含換行（CRLF 與 LF）時，下一列的行號往後推', () => {
    expect(rowsOf('a,b\r\n1,"x\r\ny"\r\n2,"p\nq\nr"\r\n3,z\r\n')).toEqual([
      [1, ['a', 'b']],
      [2, ['1', 'x\r\ny']],
      [4, ['2', 'p\nq\nr']],
      [7, ['3', 'z']],
    ])
  })

  it('所有值都是字串，保留前導零與原樣空白', () => {
    expect(rowsOf('a,b\n00123, 1.50 ')).toEqual([
      [1, ['a', 'b']],
      [2, ['00123', ' 1.50 ']],
    ])
  })

  it('只用逗號分隔，不自動偵測其他分隔符', () => {
    expect(rowsOf('a;b\n1;2')).toEqual([
      [1, ['a;b']],
      [2, ['1;2']],
    ])
  })

  it('引號未閉合時回報該列的起始行號', () => {
    expect(parseCsv('a,b\r\n1,2\r\n\r\n3,"x\r\n4,5\r\n')).toEqual({ unclosedQuoteLine: 4 })
  })

  it('空字串', () => {
    expect(rowsOf('')).toEqual([])
  })
})
