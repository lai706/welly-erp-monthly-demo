/**
 * 髒資料的字串轉換（mock-data.md §3）。只改輸出字串，不改乾淨的訂單模型。
 */
import { COL } from './csv'
import { formatDash, formatRoc } from './dates'

const DATE_COLUMNS = [COL.單據日期, COL.帳款到期日, COL.收款日期] as const

function westernToIso(value: string): string {
  return value.replaceAll('/', '-')
}

/** D2：該列所有日期欄改成民國年 `115/10/03` */
export function rocDates(record: string[]): void {
  for (const col of DATE_COLUMNS) {
    if (record[col]) record[col] = formatRoc(westernToIso(record[col]))
  }
}

/** D2：該列所有日期欄改成 `2026-10-3` */
export function dashDates(record: string[]): void {
  for (const col of DATE_COLUMNS) {
    if (record[col]) record[col] = formatDash(westernToIso(record[col]))
  }
}

/** D3：半形數字與負號轉全形，例如 `-120` → `－１２０` */
export function toFullwidth(value: string): string {
  return value.replace(/[0-9-]/g, (ch) =>
    ch === '-' ? '－' : String.fromCharCode(ch.charCodeAt(0) + 0xfee0),
  )
}

/** D3：整數部分加千分位，例如 `-12000` → `-12,000` */
export function withThousands(value: string): string {
  const [int = '', frac] = value.split('.')
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return frac === undefined ? grouped : `${grouped}.${frac}`
}
