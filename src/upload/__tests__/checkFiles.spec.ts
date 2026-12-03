import { describe, expect, it } from 'vitest'
import { checkFiles, MAX_BYTES } from '../checkFiles'

const file = (name: string, size = 1000) => ({ name, size })

describe('checkFiles', () => {
  it.each(['orders.csv', 'ORDERS.CSV', 'a.b.Csv'])('%s 可通過', (name) => {
    expect(checkFiles([file(name)])).toBeNull()
  })

  it('[UP-10] 一次多份檔案時不檢查任何一份', () => {
    expect(checkFiles([file('a.csv'), file('b.csv')])).toEqual({
      code: 'multipleFiles',
      title: '一次只能上傳一份檔案',
      detail: '請只選擇一份 ERP 匯出的 CSV',
    })
  })

  it('沒有選到檔案時不顯示錯誤', () => {
    expect(checkFiles([])).toBeNull()
  })

  it.each(['orders.xlsx', 'orders.XLS'])('[UP-09] %s 顯示目前只支援 CSV', (name) => {
    expect(checkFiles([file(name)])).toEqual({
      code: 'excel',
      title: '目前只支援 CSV',
      detail: '請在 ERP 匯出「訂單明細」時選擇 CSV 格式',
    })
  })

  it('[UP-09] 其他副檔名指出實際副檔名', () => {
    expect(checkFiles([file('report.pdf')])).toEqual({
      code: 'notCsv',
      title: '請選擇 CSV 檔',
      detail: '這份檔案是 .pdf',
    })
  })

  it('沒有副檔名', () => {
    expect(checkFiles([file('orders')])?.detail).toBe('這份檔案沒有副檔名')
  })

  it('[UP-11] 上限為 10 × 1024 × 1024 bytes', () => {
    expect(MAX_BYTES).toBe(10 * 1024 * 1024)
    expect(checkFiles([file('a.csv', MAX_BYTES)])).toBeNull()
    expect(checkFiles([file('a.csv', Math.round(10.1 * 1024 * 1024))])).toEqual({
      code: 'tooLarge',
      title: '檔案太大',
      detail: '這份檔案 10.1 MB，上限 10 MB',
    })
  })

  it('[UP-04] 0 bytes', () => {
    expect(checkFiles([file('a.csv', 0)])).toEqual({
      code: 'empty',
      title: '檔案是空的',
      detail: '請重新從 ERP 匯出',
    })
  })

  it('副檔名先於大小檢查', () => {
    expect(checkFiles([file('a.pdf', 0)])?.code).toBe('notCsv')
  })
})
