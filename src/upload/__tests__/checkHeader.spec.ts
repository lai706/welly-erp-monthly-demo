import { describe, expect, it } from 'vitest'
import { COLUMNS } from '@/clean'
import { checkHeader } from '../checkHeader'

const header = (): string[] => [...COLUMNS]

describe('checkHeader', () => {
  it('完全相同', () => {
    expect(checkHeader(header())).toBeNull()
  })

  it('[UP-07] 前後空白不影響比對', () => {
    const fields = header()
    fields[0] = ' 單據日期 '
    fields[19] = '備註\t'
    expect(checkHeader(fields)).toBeNull()
  })

  it.each([19, 21])('欄名列為 %i 欄', (n) => {
    const fields = n < 20 ? header().slice(0, n) : [...header(), '多的']
    expect(checkHeader(fields)).toEqual({
      code: 'headerCount',
      title: '欄位數量不符',
      detail: `應為 20 欄，這份檔案有 ${n} 欄`,
    })
  })

  it('[UP-05] 欄名不符時指出第一處', () => {
    const fields = header()
    fields[2] = '客戶編號'
    expect(checkHeader(fields)).toEqual({
      code: 'headerName',
      title: '欄位名稱不符',
      detail: '第 3 欄應為「客戶代號」，這份檔案是「客戶編號」',
    })
  })

  it('[UP-06] 順序不符時只顯示第一處，另有幾欄不符', () => {
    const fields = header()
    ;[fields[14], fields[15]] = [fields[15]!, fields[14]!]
    expect(checkHeader(fields)?.detail).toBe(
      '第 15 欄應為「單價」，這份檔案是「單位成本」；另有 1 欄不符',
    )
  })

  it('不分大小寫以外的差異都算不符（例如 email 小寫）', () => {
    const fields = header()
    fields[7] = 'email'
    expect(checkHeader(fields)?.code).toBe('headerName')
  })
})
