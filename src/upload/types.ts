import type { ParsedRecord } from '@/clean'

export type UploadErrorCode =
  | 'multipleFiles'
  | 'excel'
  | 'notCsv'
  | 'tooLarge'
  | 'empty'
  | 'encoding'
  | 'unclosedQuote'
  | 'headerCount'
  | 'headerName'
  | 'noData'

/** 整份檔案拒收的原因，顯示在上傳區塊上方的紅色提示框（spec/02） */
export interface UploadError {
  code: UploadErrorCode
  title: string
  detail: string
}

export type Encoding = 'UTF-8' | 'UTF-8（含 BOM）' | 'Big5'

export type ReadResult =
  | {
      ok: true
      encoding: Encoding
      /** 不含欄名列，行號為 CSV 實際行號；直接交給 `cleanRecords` */
      records: ParsedRecord[]
    }
  | { ok: false; error: UploadError }
