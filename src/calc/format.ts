/**
 * 顯示規則（spec/04「顯示規則」）：所有顯示值都經過這裡，四捨五入一律 `Big.roundHalfUp`。
 */
import Big from 'big.js'

export const NOT_APPLICABLE = '不適用'
export const NO_TRANSACTION = '—'
export const NOT_COMPARABLE = '無法比較'
export const TOTAL_ROUNDING_NOTE = '金額已四捨五入到元，合計與明細加總可能有幾元差異。'

export type Change = { kind: 'value'; value: Big } | { kind: 'not-comparable' }

/** 四捨五入到 dp 位並轉成字串；結果為零時不帶負號 */
function fixed(value: Big, dp: number): string {
  const rounded = value.round(dp, Big.roundHalfUp)
  return (rounded.eq(0) ? new Big(0) : rounded).toFixed(dp)
}

function withThousands(text: string): string {
  const negative = text.startsWith('-')
  const digits = negative ? text.slice(1) : text
  return (negative ? '-' : '') + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** 毛利率、逐月變化的顯示值（小數一位），毛利異常以此判定 */
export function roundRate(rate: Big): Big {
  return new Big(fixed(rate, 1))
}

/** 金額：整數元，千分位 */
export function formatAmount(value: Big): string {
  return withThousands(fixed(value, 0))
}

/** 數量：原值，整數部分加千分位 */
export function formatQty(value: Big): string {
  const [int, frac] = value.toFixed().split('.')
  return withThousands(int!) + (frac ? `.${frac}` : '')
}

/** 單價、單位成本：小數 2 位 */
export function formatUnitPrice(value: Big): string {
  return withThousands(fixed(value, 2))
}

/** 毛利率（百分比，小數一位）；null 為不適用 */
export function formatRate(rate: Big | null): string {
  return rate === null ? NOT_APPLICABLE : `${fixed(rate, 1)}%`
}

/** 逐月變化（百分點，小數一位，正數帶 +） */
export function formatChange(change: Change): string {
  if (change.kind === 'not-comparable') return NOT_COMPARABLE
  const text = fixed(change.value, 1)
  return change.value.gt(0) ? `+${text}` : text
}

/** 回推單價＝未稅金額 ÷ 數量，只供顯示；數量為 0 時無法回推 */
export function impliedUnitPrice(amount: string, qty: string): Big | null {
  const q = new Big(qty)
  return q.eq(0) ? null : new Big(amount).div(q)
}

/** 日期：清洗後的 `YYYY-MM-DD` 改以斜線顯示，與 ERP 匯出格式一致 */
export function formatDate(iso: string): string {
  return iso.replace(/-/g, '/')
}
