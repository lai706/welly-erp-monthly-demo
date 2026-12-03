/**
 * spec/02「錯誤訊息」表的文字集中在這裡。
 */
import type { UploadError } from './types'

const MB = 1024 * 1024

/** 與 Windows 檔案總管相同，以 1024 × 1024 bytes 為 1 MB，取到小數一位 */
export function formatMb(bytes: number): string {
  return `${(bytes / MB).toFixed(1)} MB`
}

export const ERRORS = {
  multipleFiles: (): UploadError => ({
    code: 'multipleFiles',
    title: '一次只能上傳一份檔案',
    detail: '請只選擇一份 ERP 匯出的 CSV',
  }),
  excel: (): UploadError => ({
    code: 'excel',
    title: '目前只支援 CSV',
    detail: '請在 ERP 匯出「訂單明細」時選擇 CSV 格式',
  }),
  notCsv: (ext: string): UploadError => ({
    code: 'notCsv',
    title: '請選擇 CSV 檔',
    detail: ext ? `這份檔案是 .${ext}` : '這份檔案沒有副檔名',
  }),
  tooLarge: (bytes: number, limitMb: number): UploadError => ({
    code: 'tooLarge',
    title: '檔案太大',
    detail: `這份檔案 ${formatMb(bytes)}，上限 ${limitMb} MB`,
  }),
  empty: (): UploadError => ({ code: 'empty', title: '檔案是空的', detail: '請重新從 ERP 匯出' }),
  encoding: (): UploadError => ({
    code: 'encoding',
    title: '無法辨識檔案編碼',
    detail: '請直接上傳 ERP 匯出的原始檔，不要先用 Excel 存檔',
  }),
  unclosedQuote: (line: number): UploadError => ({
    code: 'unclosedQuote',
    title: '引號未閉合',
    detail: `第 ${line} 行的引號沒有結束，之後的資料無法判讀`,
  }),
  headerCount: (expected: number, actual: number): UploadError => ({
    code: 'headerCount',
    title: '欄位數量不符',
    detail: `應為 ${expected} 欄，這份檔案有 ${actual} 欄`,
  }),
  headerName: (col: number, expected: string, actual: string, others: number): UploadError => ({
    code: 'headerName',
    title: '欄位名稱不符',
    detail:
      `第 ${col} 欄應為「${expected}」，這份檔案是「${actual}」` +
      (others > 0 ? `；另有 ${others} 欄不符` : ''),
  }),
  noData: (): UploadError => ({
    code: 'noData',
    title: '檔案裡沒有資料',
    detail: '只有欄名列，請確認匯出的期間',
  }),
}
