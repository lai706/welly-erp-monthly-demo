import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** 讀取 `data/samples/` 下的示範檔原始位元組（jsdom 環境以 vitest root 為準） */
export function sampleBytes(path: string): Uint8Array {
  return new Uint8Array(readFileSync(resolve(process.cwd(), 'data/samples', path)))
}
