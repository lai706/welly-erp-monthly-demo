/**
 * 日期工具：內部一律用 `YYYY-MM-DD` 字串，以 UTC 運算避免時區影響。不使用系統日期。
 */

export interface YearMonth {
  year: number
  month: number
}

const pad = (n: number): string => String(n).padStart(2, '0')

export function toIso(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`
}

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number)
  return [y!, m!, d!]
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function endOfMonth(iso: string): string {
  const [y, m] = parts(iso)
  return toIso(y, m, daysInMonth(y, m))
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = parts(iso)
  const date = new Date(Date.UTC(y, m - 1, d + days))
  return toIso(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate())
}

/** b − a 的天數 */
export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = parts(a)
  const [by, bm, bd] = parts(b)
  return (Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000
}

/** 0 = 星期日 */
export function weekday(iso: string): number {
  const [y, m, d] = parts(iso)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** 帳款到期日：單據日期所在月份的月底加上付款天數 */
export function dueDate(orderDate: string, termDays: number): string {
  return addDays(endOfMonth(orderDate), termDays)
}

/** `2026/07/03` */
export function formatWestern(iso: string): string {
  return iso.replaceAll('-', '/')
}

/** 民國年 `115/07/03` */
export function formatRoc(iso: string): string {
  const [y, m, d] = parts(iso)
  return `${y - 1911}/${pad(m)}/${pad(d)}`
}

/** 破折號、不補零 `2026-10-3` */
export function formatDash(iso: string): string {
  const [y, m, d] = parts(iso)
  return `${y}-${m}-${d}`
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}
