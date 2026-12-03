/**
 * 產生全部示範檔（純函式，不寫檔）。寫檔由 generate.ts 負責；測試也用這裡的結果比對已 commit 的檔案。
 */
import { buildErrors } from './errors'
import { buildMain } from './main'
import { buildBig5, buildCalcCheck, buildPartial, buildVariantB } from './variant'

export interface OutputFile {
  /** 相對於 data/samples/ 的路徑 */
  path: string
  bytes: Uint8Array
}

export function buildAll(): OutputFile[] {
  const main = buildMain()
  return [
    { path: 'main/erp-orders.csv', bytes: main.csv },
    {
      path: 'main/manifest.json',
      bytes: new TextEncoder().encode(JSON.stringify(main.manifest, null, 2) + '\n'),
    },
    { path: 'variant/erp-orders-b.csv', bytes: buildVariantB() },
    { path: 'variant/erp-orders-big5.csv', bytes: buildBig5() },
    { path: 'variant/erp-orders-2026-12-partial.csv', bytes: buildPartial() },
    { path: 'variant/calc-check.csv', bytes: buildCalcCheck() },
    ...buildErrors().map((f) => ({ path: `errors/${f.name}`, bytes: f.bytes })),
  ]
}
