import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SAMPLE_GROUPS, dataUrlToBytes, loadSample, samplePaths } from '..'

const ROOT = resolve(process.cwd(), 'data/samples')

/** 磁碟上 data/samples 的所有 CSV，例如 `main/erp-orders.csv` */
function csvOnDisk(): string[] {
  return readdirSync(ROOT, { recursive: true, encoding: 'utf8' })
    .filter((p) => p.endsWith('.csv'))
    .map((p) => p.split('\\').join('/'))
    .sort()
}

describe('範例檔', () => {
  it('[UI-03] 清單涵蓋 data/samples 的所有 CSV，且每份都能載入', () => {
    const listed = SAMPLE_GROUPS.flatMap((g) => g.files.map((f) => f.path)).sort()
    expect(listed).toEqual(csvOnDisk())
    expect(samplePaths().sort()).toEqual(csvOnDisk())
  })

  it('[UI-03] 依主要示範、其他格式、錯誤示範分組，每份都有說明', () => {
    expect(SAMPLE_GROUPS.map((g) => g.label)).toEqual(['主要示範', '其他格式', '錯誤示範'])
    for (const g of SAMPLE_GROUPS) for (const f of g.files) expect(f.note).not.toBe('')
  })

  it('[UI-03] 載入的內容與磁碟檔案逐 byte 相同（含 Big5、無效編碼、空檔）', async () => {
    for (const path of csvOnDisk()) {
      const file = await loadSample(path)
      expect(file.name).toBe(path.split('/').pop())
      const bytes = new Uint8Array(await file.arrayBuffer())
      expect({ path, bytes }).toEqual({
        path,
        bytes: new Uint8Array(readFileSync(resolve(ROOT, path))),
      })
    }
  })

  it('不在清單裡的路徑拒絕載入', async () => {
    await expect(loadSample('main/manifest.json')).rejects.toThrow('沒有這份範例檔')
  })

  it('dataUrlToBytes 解碼 base64 data URL', () => {
    expect([...dataUrlToBytes('data:text/csv;base64,/wBB')]).toEqual([0xff, 0x00, 0x41])
    expect(dataUrlToBytes('data:text/csv;base64,')).toHaveLength(0)
    expect(() => dataUrlToBytes('data:text/csv,abc')).toThrow('不是 base64 data URL')
  })
})
