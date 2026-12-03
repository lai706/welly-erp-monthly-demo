/**
 * 範例檔的內容以 `?inline` 打包成各自的 JS chunk，開視窗按「使用」或「下載」時才載入。
 * 不用 fetch：網站的 CSP 為 `connect-src 'none'`；也不用 `?raw`：Big5 與無效編碼的檔案會被當成 UTF-8 而失真。
 */
export { SAMPLE_GROUPS, type SampleFile, type SampleGroup } from './catalog'

const PREFIX = '/data/samples/'

const loaders = import.meta.glob<string>('/data/samples/**/*.csv', {
  query: '?inline',
  import: 'default',
})

/** 可載入的範例檔路徑（相對於 `data/samples/`） */
export function samplePaths(): string[] {
  return Object.keys(loaders).map((key) => key.slice(PREFIX.length))
}

/** Vite 對非 SVG 檔案的 `?inline` 一律輸出 base64 data URL */
export function dataUrlToBytes(url: string): Uint8Array<ArrayBuffer> {
  const match = /^data:[^,]*;base64,(.*)$/s.exec(url)
  if (!match) throw new Error('不是 base64 data URL')
  const binary = atob(match[1] ?? '')
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

/** 載入範例檔，回傳與使用者選檔相同的 File，走同一套讀檔流程 */
export async function loadSample(path: string): Promise<File> {
  const loader = loaders[PREFIX + path]
  if (!loader) throw new Error(`沒有這份範例檔：${path}`)
  const bytes = dataUrlToBytes(await loader())
  return new File([bytes], path.split('/').pop() ?? path, { type: 'text/csv' })
}
