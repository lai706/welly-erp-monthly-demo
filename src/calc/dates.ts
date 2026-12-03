/**
 * 日期工具：一律使用 `YYYY-MM-DD` 字串，以 UTC 運算避免時區影響。不得使用系統日期。
 */

const pad = (n: number): string => String(n).padStart(2, '0')

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.split('-').map(Number)
  return [y!, m!, d ?? 1]
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function endOfMonth(iso: string): string {
  const [y, m] = parts(iso)
  return `${y}-${pad(m)}-${pad(daysInMonth(y, m))}`
}

/** b − a 的天數 */
export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = parts(a)
  const [by, bm, bd] = parts(b)
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000)
}

/** 往後 n 天（可為負數） */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = parts(iso)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`
}

/** `2026-09-05` → `2026-09` */
export function yearMonth(iso: string): string {
  return iso.slice(0, 7)
}

/** `2026-01` → `2025-12` */
export function prevMonth(ym: string): string {
  const [y, m] = parts(ym)
  return m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`
}

/** from～to（含）之間的每個月份 */
export function monthRange(from: string, to: string): string[] {
  const months: string[] = []
  let [y, m] = parts(from)
  const [ty, tm] = parts(to)
  while (y < ty || (y === ty && m <= tm)) {
    months.push(`${y}-${pad(m)}`)
    if (++m > 12) {
      m = 1
      y++
    }
  }
  return months
}
