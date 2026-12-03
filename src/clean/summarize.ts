import Big from 'big.js'
import { byFrequency, type CleanRow } from '@/calc'
import type { FixEvent } from './cleanRow'
import type { CompanyMerge, FixKind, FixSummary, TaxIdWarning } from './types'

const FIX_ORDER: readonly FixKind[] = ['民國年轉西元', '全形數字轉半形', '去除千分位', '單價回推']
const EIGHT_DIGITS = /^\d{8}$/
const SEVEN_DIGITS = /^\d{7}$/

function groupByTaxId(rows: readonly CleanRow[]): Map<string, CleanRow[]> {
  const map = new Map<string, CleanRow[]>()
  for (const r of rows) {
    const list = map.get(r.taxId)
    if (list) list.push(r)
    else map.set(r.taxId, [r])
  }
  return map
}

/** 名稱以「 / 」串接；全部空白時改用客戶代號（erp-format.md §3） */
function displayName(rows: readonly CleanRow[]): string {
  const names = byFrequency(rows.map((r) => r.customerName))
  return (names.length > 0 ? names : byFrequency(rows.map((r) => r.customerCode))).join(' / ')
}

/** 統編不是 8 碼數字 → 警告，以公司為單位計一次（不驗證檢查碼） */
export function taxIdWarnings(rows: readonly CleanRow[]): TaxIdWarning[] {
  return [...groupByTaxId(rows)]
    .filter(([taxId]) => !EIGHT_DIGITS.test(taxId))
    .map(([taxId, list]) => ({
      taxId,
      customerName: displayName(list),
      message: SEVEN_DIGITS.test(taxId)
        ? '統一編號只有 7 碼，可能經 Excel 存檔遺失前導零'
        : '統一編號不是 8 碼數字',
      rowCount: list.length,
    }))
}

export function companyMerges(rows: readonly CleanRow[]): CompanyMerge[] {
  return [...groupByTaxId(rows)]
    .map(([taxId, list]) => ({
      taxId,
      names: byFrequency(list.map((r) => r.customerName)),
      codes: byFrequency(list.map((r) => r.customerCode)),
    }))
    .filter((m) => m.names.length > 1 || m.codes.length > 1)
}

/** 依類別統計列數（同一列同一類別只算一次），範例取第一個實例 */
export function fixSummaries(fixesByRow: readonly (readonly FixEvent[])[]): FixSummary[] {
  const summaries = new Map<FixKind, FixSummary>()
  for (const fixes of fixesByRow) {
    for (const kind of new Set(fixes.map((f) => f.kind))) {
      const first = fixes.find((f) => f.kind === kind)!
      const s = summaries.get(kind)
      if (s) s.rowCount++
      else
        summaries.set(kind, {
          kind,
          rowCount: 1,
          example: { before: first.before, after: first.after },
        })
    }
  }
  return FIX_ORDER.flatMap((kind) => summaries.get(kind) ?? [])
}

export function sumAmounts(amounts: readonly (string | undefined)[]): string {
  return amounts.reduce((sum, a) => (a === undefined ? sum : sum.plus(a)), new Big(0)).toString()
}

export function dateRange(rows: readonly CleanRow[]): { earliest: string; latest: string } | null {
  if (rows.length === 0) return null
  let earliest = rows[0]!.orderDate
  let latest = earliest
  for (const r of rows) {
    if (r.orderDate < earliest) earliest = r.orderDate
    if (r.orderDate > latest) latest = r.orderDate
  }
  return { earliest, latest }
}
