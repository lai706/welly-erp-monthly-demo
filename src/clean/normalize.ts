/**
 * 欄位值的正規化（erp-format.md §3）：純函式，只轉換格式，不判斷是否必填。
 */

export type DateResult =
  | { ok: true; value: string; roc: boolean }
  | { ok: false; reason: '無法辨識的日期格式' | '日期不存在' }

export type NumberResult =
  { ok: true; value: string; fullwidth: boolean; thousands: boolean } | { ok: false }

/** 年份 2～3 位數為民國年；分隔符號為 `/` 或 `-`，前後一致；月、日可為 1 位數 */
const DATE = /^(\d{2,4})([/-])(\d{1,2})\2(\d{1,2})$/
const ROC_OFFSET = 1911
/** 轉換後的年份須落在民國元年～2099，例如 `0115/07/03`、`1026/07/03` 視為無法辨識 */
const MIN_YEAR = 1912
const MAX_YEAR = 2099

const pad = (n: number): string => String(n).padStart(2, '0')

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeap(year) ? 29 : 28
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

/** `115/7/3`、`2026-7-3` → `2026-07-03` */
export function normalizeDate(raw: string): DateResult {
  const match = DATE.exec(raw.trim())
  if (!match) return { ok: false, reason: '無法辨識的日期格式' }
  const [, y, , m, d] = match
  const roc = y!.length < 4
  const year = Number(y) + (roc ? ROC_OFFSET : 0)
  if (year < MIN_YEAR || year > MAX_YEAR) return { ok: false, reason: '無法辨識的日期格式' }
  const month = Number(m)
  const day = Number(d)
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return { ok: false, reason: '日期不存在' }
  }
  return { ok: true, value: `${year}-${pad(month)}-${pad(day)}`, roc }
}

/** 全形數字、全形負號、全形小數點與逗號 */
const FULLWIDTH = /[０-９－．，]/g
const DECIMAL = /^-?\d+(\.\d+)?$/
const WITH_THOUSANDS = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/

/** `１２０` → `120`、`－５` → `-5`、`1,200` → `1200`；轉換後仍不是數字時失敗 */
export function normalizeNumber(raw: string): NumberResult {
  const trimmed = raw.trim()
  const halfwidth = trimmed.replace(FULLWIDTH, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  )
  const fullwidth = halfwidth !== trimmed
  const thousands = halfwidth.includes(',')
  if (thousands && !WITH_THOUSANDS.test(halfwidth)) return { ok: false }
  const value = halfwidth.replace(/,/g, '')
  if (!DECIMAL.test(value)) return { ok: false }
  return { ok: true, value, fullwidth, thousands }
}
