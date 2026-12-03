/**
 * spec/02 讀檔流程 1～3：份數、副檔名、大小。讀取內容前就能判斷，選檔、拖放、範例檔每條路徑都要呼叫。
 */
import { ERRORS } from './messages'
import type { UploadError } from './types'

const LIMIT_MB = 10
export const MAX_BYTES = LIMIT_MB * 1024 * 1024

/** 以副檔名為準，不看 MIME（Windows 上 CSV 常被標成 application/vnd.ms-excel） */
function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

/** 沒有選到檔案時回傳 null，由畫面忽略 */
export function checkFiles(files: readonly { name: string; size: number }[]): UploadError | null {
  if (files.length === 0) return null
  if (files.length > 1) return ERRORS.multipleFiles()

  const { name, size } = files[0]!
  const ext = extensionOf(name)
  if (ext === 'xlsx' || ext === 'xls') return ERRORS.excel()
  if (ext !== 'csv') return ERRORS.notCsv(ext)

  if (size > MAX_BYTES) return ERRORS.tooLarge(size, LIMIT_MB)
  if (size === 0) return ERRORS.empty()
  return null
}
