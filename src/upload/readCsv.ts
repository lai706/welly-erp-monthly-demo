/**
 * spec/02 讀檔流程 4～7：位元組 → 交給清洗模組的資料列。
 * 檔案份數、副檔名、大小（流程 1～3）在讀取內容前由 `checkFiles` 檢查。
 */
import { checkHeader } from './checkHeader'
import { decode } from './decode'
import { ERRORS } from './messages'
import { parseCsv } from './parseCsv'
import type { ReadResult, UploadError } from './types'

const fail = (error: UploadError): ReadResult => ({ ok: false, error })

/**
 * 欄位數不是 20 的資料列不在這裡處理，照原樣回傳，由清洗模組列為待處理（UP-08）。
 * 拒收時不保留任何資料。
 */
export function readCsv(bytes: Uint8Array): ReadResult {
  if (bytes.length === 0) return fail(ERRORS.empty())

  const decoded = decode(bytes)
  if (!decoded) return fail(ERRORS.encoding())

  const parsed = parseCsv(decoded.text)
  if ('unclosedQuoteLine' in parsed) return fail(ERRORS.unclosedQuote(parsed.unclosedQuoteLine))

  const [header, ...records] = parsed.rows
  if (!header) return fail(ERRORS.empty())

  const headerError = checkHeader(header.fields)
  if (headerError) return fail(headerError)

  if (records.length === 0) return fail(ERRORS.noData())
  return { ok: true, encoding: decoded.encoding, records }
}
