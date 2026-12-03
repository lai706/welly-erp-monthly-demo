/**
 * 讀檔模組入口（spec/02）：檔案檢查 → 解碼 → 解析 → 欄名列檢查，輸出交給 `cleanRecords`。
 * `File` 轉成位元組（`await file.arrayBuffer()`）由畫面層負責，這裡都是純函式。
 */
export { checkFiles, MAX_BYTES } from './checkFiles'
export { formatMb } from './messages'
export { readCsv } from './readCsv'
export type { Encoding, ReadResult, UploadError, UploadErrorCode } from './types'
