/**
 * spec/02 讀檔流程 6：欄名列恰好 20 欄，每欄去除前後空白後與規格的欄名、順序完全相同。
 */
import { COLUMNS } from '@/clean'
import { ERRORS } from './messages'
import type { UploadError } from './types'

/** 欄名與順序都以「第 N 欄應為 X，這份檔案是 Y」說明，只顯示第一處 */
export function checkHeader(fields: readonly string[]): UploadError | null {
  if (fields.length !== COLUMNS.length) return ERRORS.headerCount(COLUMNS.length, fields.length)

  const mismatched = COLUMNS.flatMap((name, i) => (fields[i]!.trim() === name ? [] : [i]))
  if (mismatched.length === 0) return null
  const first = mismatched[0]!
  return ERRORS.headerName(first + 1, COLUMNS[first]!, fields[first]!.trim(), mismatched.length - 1)
}
