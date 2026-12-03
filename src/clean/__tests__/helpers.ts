import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { readCsv } from '@/upload'
import { COLUMN_INDEX } from '../columns'
import type { ParsedRecord } from '../types'

/** 以正式讀檔流程（spec/02）讀取 `data/samples/` 下的示範檔，回傳不含欄名列、帶 CSV 行號的資料列 */
export function loadSample(path: string): ParsedRecord[] {
  // jsdom 環境的 import.meta.url 不是 file:，改以 vitest root（專案根目錄）為準
  const result = readCsv(new Uint8Array(readFileSync(resolve(process.cwd(), 'data/samples', path))))
  if (!result.ok) throw new Error(`${path} 無法讀取：${result.error.title}`)
  return result.records
}

export function loadManifest(): {
  dirty: Record<string, Record<string, unknown>>
} {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'data/samples/main/manifest.json'), 'utf8'),
  ) as { dirty: Record<string, Record<string, unknown>> }
}

const BASE_FIELDS = [
  '2026/10/01',
  'SO0001',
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
  '',
]

/** 建立一列原始資料；以欄名覆寫指定欄位 */
export function record(rowNo: number, overrides: Record<string, string> = {}): ParsedRecord {
  const fields = [...BASE_FIELDS]
  for (const [name, value] of Object.entries(overrides)) {
    const index = COLUMN_INDEX[name as keyof typeof COLUMN_INDEX]
    if (index === undefined) throw new Error(`沒有這個欄位：${name}`)
    fields[index] = value
  }
  return { rowNo, fields }
}
