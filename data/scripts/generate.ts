/**
 * 重新產生 data/samples/ 的所有示範檔：`npm run gen:data`
 * 固定亂數種子，重跑結果完全一致。
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildAll } from './build'

const samplesDir = fileURLToPath(new URL('../samples/', import.meta.url))

for (const file of buildAll()) {
  const target = join(samplesDir, file.path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, file.bytes)
  console.log(`已產生 data/samples/${file.path}（${file.bytes.length} bytes）`)
}
