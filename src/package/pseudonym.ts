/**
 * 假名代號（spec/06「假名代號」）：同一統編一個代號，依整份檔案的收入由大到小編號。
 * 只在上傳時產生；改基準日或金額模式都不重新編號，第 5 步還原也用同一份對照表。
 */
import Big from 'big.js'
import { byFrequency, type CleanRow } from '@/calc'

export interface CodeEntry {
  code: string
  /** 與報表的客戶顯示名稱相同：多種寫法以「 / 」串接，全部空白時改用客戶代號 */
  name: string
}

export interface Pseudonyms {
  byTaxId: ReadonlyMap<string, string>
  /** 依代號排序 */
  list: readonly CodeEntry[]
}

/** rows 為整份檔案計入報表的列，不受基準日影響 */
export function assignCodes(rows: readonly CleanRow[]): Pseudonyms {
  const groups = new Map<string, CleanRow[]>()
  for (const r of rows) {
    const list = groups.get(r.taxId)
    if (list) list.push(r)
    else groups.set(r.taxId, [r])
  }
  const companies = [...groups].map(([taxId, list]) => {
    const names = byFrequency(list.map((r) => r.customerName))
    const fallback = byFrequency(list.map((r) => r.customerCode))
    return {
      taxId,
      name: (names.length > 0 ? names : fallback).join(' / '),
      revenue: list.reduce((sum, r) => sum.plus(r.amount), new Big(0)),
    }
  })
  companies.sort(
    (a, b) => b.revenue.cmp(a.revenue) || (a.taxId < b.taxId ? -1 : a.taxId > b.taxId ? 1 : 0),
  )
  const width = Math.max(2, String(companies.length).length)
  const list = companies.map((c, i) => ({
    taxId: c.taxId,
    code: `K${String(i + 1).padStart(width, '0')}`,
    name: c.name,
  }))
  return {
    byTaxId: new Map(list.map((c) => [c.taxId, c.code])),
    list: list.map(({ code, name }) => ({ code, name })),
  }
}
