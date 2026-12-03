import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Papa from 'papaparse'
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
    qty: '1',
    unitPrice: '1',
    unitCost: '1',
    amount: '1',
    dueDate: '2026-12-31',
    paidDate: null,
    ...overrides,
  }
}

const toIso = (value: string): string | null =>
  value === ''
    ? null
    : value
        .split('/')
        .map((part, i) => (i === 0 ? part : part.padStart(2, '0')))
        .join('-')

/**
 * 讀取 calc-check.csv。這份檔案全部是乾淨資料，只需把日期轉成 ISO；
 * 不是清洗模組，清洗完成後改用正式流程。
 */
export function loadCalcCheck(): CleanRow[] {
  // jsdom 環境的 import.meta.url 不是 file:，改以 vitest root（專案根目錄）為準
  const path = resolve(process.cwd(), 'data/samples/variant/calc-check.csv')
  const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
  const { data } = Papa.parse<string[]>(text, { skipEmptyLines: true })
  return data.slice(1).map((cols, i) => {
    const c = (index: number): string => cols[index] ?? ''
    return {
      rowNo: i + 2,
      orderDate: toIso(c(0))!,
      orderNo: c(1),
      customerCode: c(2),
      customerName: c(3),
      taxId: c(4),
      qty: c(12),
      unitPrice: c(14) === '' ? null : c(14),
      unitCost: c(15),
      amount: c(16),
      dueDate: toIso(c(17))!,
      paidDate: toIso(c(18)),
    }
  })
}
