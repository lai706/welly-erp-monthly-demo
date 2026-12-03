/** ERP「訂單明細」匯出的 20 欄（brief §3），順序固定 */
export const COLUMNS = [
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

export type ColumnName = (typeof COLUMNS)[number]

/** 欄位索引，例如 `COLUMN_INDEX.統一編號 === 4` */
export const COLUMN_INDEX = Object.fromEntries(COLUMNS.map((name, i) => [name, i])) as Record<
  ColumnName,
  number
>

/** 欄位數不符時的問題欄位 */
export const WHOLE_ROW = '整列'
