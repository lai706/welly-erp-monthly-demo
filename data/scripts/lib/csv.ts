/** ERP「訂單明細」匯出的 20 欄（brief §3），順序固定 */
export const HEADER = [
  '單據日期',
  '訂單單號',
  '客戶代號',
  '客戶名稱',
  '統一編號',
  '聯絡人',
  '聯絡電話',
  'Email',
  '送貨地址',
  '業務員',
  '品號',
  '品名',
  '數量',
  '單位',
  '單價',
  '單位成本',
  '未稅金額',
  '帳款到期日',
  '收款日期',
  '備註',
] as const

export type Column = (typeof HEADER)[number]

/** 欄位索引，例如 `COL.統一編號 === 4` */
export const COL = Object.fromEntries(HEADER.map((name, i) => [name, i])) as Record<Column, number>

export interface CsvOptions {
  bom?: boolean
  header?: readonly string[]
}

const EOL = '\r\n'
const BOM = String.fromCharCode(0xfeff)

function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}

/** 序列化成 CSV 字串（CRLF，模擬 Windows 上的 ERP 匯出） */
export function toCsv(rows: readonly (readonly string[])[], options: CsvOptions = {}): string {
  const header = options.header ?? HEADER
  const lines = [header, ...rows].map((row) => row.map(quote).join(','))
  return (options.bom ? BOM : '') + lines.join(EOL) + EOL
}

export function utf8(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}
