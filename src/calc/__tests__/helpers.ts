import { cleanRecords } from '@/clean'
import { loadSample } from '@/clean/__tests__/helpers'
import type { CleanRow } from '../types'

let nextRowNo = 2

/** 建立一列清洗後的有效資料；未指定的欄位給中性預設值 */
export function row(overrides: Partial<CleanRow> = {}): CleanRow {
  return {
    rowNo: nextRowNo++,
    orderDate: '2026-09-01',
    orderNo: `SO${nextRowNo}`,
    customerCode: 'T001',
    customerName: '甲測試五金行',
    taxId: '12345678',
    productName: '測試螺絲',
    qty: '1',
    unitPrice: '1',
    unitCost: '1',
    amount: '1',
    dueDate: '2026-12-31',
    paidDate: null,
    ...overrides,
  }
}

/** 讀取 calc-check.csv，經清洗模組轉成計算輸入；這份檔案全部是有效資料 */
export function loadCalcCheck(): CleanRow[] {
  const result = cleanRecords(loadSample('variant/calc-check.csv'))
  if (result.pending.length > 0) throw new Error('calc-check.csv 不應有待處理列')
  return result.rows
}
