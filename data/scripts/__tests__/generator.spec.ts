// @vitest-environment node
/**
 * 檢查產生器確實埋入 data/docs/mock-data.md 列出的情境與髒資料。
 * 這裡自己寫最小的解析與計算，不依賴網站的清洗程式，避免拿自己的答案驗證自己。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import Big from 'big.js'
import Papa from 'papaparse'
import { describe, expect, it } from 'vitest'
import { buildAll } from '../build'
import { COL, HEADER } from '../lib/csv'
import { isValidTaxId } from '../lib/taxid'
import type { Manifest } from '../main'

const files = buildAll()
const fileOf = (path: string): Uint8Array => files.find((f) => f.path === path)!.bytes
const decode = (bytes: Uint8Array): string =>
  new TextDecoder('utf-8', { fatal: true }).decode(bytes)

function parse(text: string): string[][] {
  return Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { skipEmptyLines: true }).data
}

const halfwidth = (s: string): string =>
  s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace('－', '-')
const num = (s: string): Big => new Big(halfwidth(s).replaceAll(',', ''))

/** 回傳 ISO 日期；無法解析或日期不存在時回傳 null */
function date(s: string): string | null {
  const m = /^(\d{2,4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(s)
  if (!m) return null
  const y = m[1]!.length < 4 ? Number(m[1]) + 1911 : Number(m[1])
  const [mo, d] = [Number(m[2]), Number(m[3])]
  const probe = new Date(Date.UTC(y, mo - 1, d))
  if (probe.getUTCMonth() !== mo - 1 || probe.getUTCDate() !== d) return null
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

const monthOf = (r: string[]): string => date(r[COL.單據日期]!)!.slice(0, 7)

const days = (from: string, to: string): number =>
  (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000

const mainBytes = fileOf('main/erp-orders.csv')
const mainText = decode(mainBytes)
const [header, ...mainRows] = parse(mainText)
const manifest = JSON.parse(decode(fileOf('main/manifest.json'))) as Manifest & {
  scenarios: Record<string, Record<string, unknown>>
  dirty: Record<string, Record<string, unknown>>
}
/** 依 CSV 行號取列（欄名為第 1 行） */
const rowAt = (lineNo: number): string[] => mainRows[lineNo - 2]!
const pending = new Set(manifest.pendingRows)
const usable = mainRows.filter((_, i) => !pending.has(i + 2))

const s1 = manifest.scenarios.S1 as { taxId: string }
const s2 = manifest.scenarios.S2 as { taxId: string; latePaidRows: number[]; unpaidRows: number[] }
const s3 = manifest.scenarios.S3 as {
  rows: number[]
  septemberRow: number[]
  customers: { taxId: string }[]
}

function isBelowCost(row: string[]): boolean {
  const qty = num(row[COL.數量]!)
  return qty.gt(0) && num(row[COL.未稅金額]!).lt(qty.times(row[COL.單位成本]!))
}

describe('決定性', () => {
  it('同一個種子跑兩次，位元組完全相同', () => {
    const again = buildAll()
    expect(again.map((f) => f.path)).toEqual(files.map((f) => f.path))
    again.forEach((f, i) =>
      expect(Buffer.from(f.bytes).equals(Buffer.from(files[i]!.bytes))).toBe(true),
    )
  })

  it('已 commit 的 data/samples/ 與重新產生的結果一致（改了產生器要重跑 npm run gen:data）', () => {
    const outdated = files
      .filter((f) => {
        const onDisk = readFileSync(
          fileURLToPath(new URL(`../../samples/${f.path}`, import.meta.url)),
        )
        return !onDisk.equals(Buffer.from(f.bytes))
      })
      .map((f) => f.path)
    expect(outdated).toEqual([])
  })
})

describe('brief §7 下限與合成規範', () => {
  it('欄名 20 欄且順序正確', () => {
    expect(header).toEqual([...HEADER])
    for (const row of mainRows) expect(row).toHaveLength(20)
  })

  it('至少 300 筆、30 個法人、3 個月', () => {
    expect(mainRows.length).toBeGreaterThanOrEqual(300)
    const taxIds = new Set(mainRows.map((r) => r[COL.統一編號]).filter(Boolean))
    expect(taxIds.size).toBeGreaterThanOrEqual(30)
    const months = new Set(usable.map((r) => date(r[COL.單據日期]!)!.slice(0, 7)))
    expect([...months].sort()).toEqual(['2026-08', '2026-09', '2026-10', '2026-11'])
  })

  it('所有 8 碼統編的檢查碼都無效', () => {
    const csvFiles = files.filter(
      (f) => f.path.endsWith('.csv') && !f.path.includes('big5') && !f.path.includes('encoding'),
    )
    const ids = csvFiles
      .flatMap((f) => parse(decode(f.bytes)).slice(1))
      .map((row) => row[COL.統一編號] ?? '')
      .filter((id) => /^\d{8}$/.test(id))
    expect(ids.length).toBeGreaterThan(300)
    expect(ids.filter(isValidTaxId)).toEqual([])
  })

  it('Email 一律是 .example 網域', () => {
    const emails = mainRows.map((r) => r[COL.Email]!).filter(Boolean)
    expect(emails.length).toBeGreaterThan(0)
    expect(emails.filter((e) => !/@[a-z-]+\.example$/.test(e))).toEqual([])
  })
})

describe('業務情境', () => {
  it('[S1] 營收第一名，月毛利率約 30%、30%、20%、12%', () => {
    const revenue = new Map<string, Big>()
    const s1Month = new Map<string, { revenue: Big; cost: Big }>()
    for (const row of usable) {
      const amount = num(row[COL.未稅金額]!)
      const id = row[COL.統一編號]!
      revenue.set(id, (revenue.get(id) ?? new Big(0)).plus(amount))
      if (id === s1.taxId) {
        const month = date(row[COL.單據日期]!)!.slice(0, 7)
        const m = s1Month.get(month) ?? { revenue: new Big(0), cost: new Big(0) }
        m.revenue = m.revenue.plus(amount)
        m.cost = m.cost.plus(num(row[COL.數量]!).times(row[COL.單位成本]!))
        s1Month.set(month, m)
      }
    }
    const ranked = [...revenue].sort((a, b) => b[1].cmp(a[1]))
    expect(ranked[0]![0]).toBe(s1.taxId)

    const margins = Object.fromEntries(
      [...s1Month].map(([month, m]) => [
        month,
        Number(m.revenue.minus(m.cost).div(m.revenue).toFixed(3)),
      ]),
    )
    expect(margins['2026-08']).toBeCloseTo(0.3, 1)
    expect(margins['2026-09']).toBeCloseTo(0.3, 1)
    expect(Math.abs(margins['2026-10']! - 0.2)).toBeLessThanOrEqual(0.01)
    expect(Math.abs(margins['2026-11']! - 0.12)).toBeLessThanOrEqual(0.01)
  })

  it('[S1] 大客戶合計約占六成營收', () => {
    const revenue = new Map<string, Big>()
    let total = new Big(0)
    for (const row of usable) {
      const amount = num(row[COL.未稅金額]!)
      total = total.plus(amount)
      revenue.set(row[COL.統一編號]!, (revenue.get(row[COL.統一編號]!) ?? new Big(0)).plus(amount))
    }
    const top5 = [...revenue.values()].sort((a, b) => b.cmp(a)).slice(0, 5)
    const share = Number(
      top5
        .reduce((a, b) => a.plus(b), new Big(0))
        .div(total)
        .toFixed(3),
    )
    expect(share).toBeGreaterThan(0.5)
    expect(share).toBeLessThan(0.7)
  })

  it('[S2] 月結 30；8 月到期後約 20 天收款，9～11 月未收；9 月帳款以 11/30 計逾期 31 天', () => {
    for (const lineNo of s2.latePaidRows) {
      const row = rowAt(lineNo)
      expect(date(row[COL.單據日期]!)!.slice(0, 7)).toBe('2026-08')
      const late = days(date(row[COL.帳款到期日]!)!, date(row[COL.收款日期]!)!)
      expect(late).toBeGreaterThanOrEqual(18)
      expect(late).toBeLessThanOrEqual(22)
    }
    const unpaid = s2.unpaidRows.map(rowAt)
    expect(unpaid.map((r) => r[COL.收款日期])).toEqual(unpaid.map(() => ''))
    expect([...new Set(unpaid.map(monthOf))].sort()).toEqual(['2026-09', '2026-10', '2026-11'])
    const sept = unpaid.filter((r) => monthOf(r) === '2026-09')
    expect(sept.map((r) => days(date(r[COL.帳款到期日]!)!, '2026-11-30'))).toEqual(
      sept.map(() => 31),
    )
    const oct = unpaid.filter((r) => monthOf(r) === '2026-10')
    expect(oct.map((r) => date(r[COL.帳款到期日]!))).toEqual(oct.map(() => '2026-11-30'))
    const s2Rows = mainRows.filter((r) => r[COL.統一編號] === s2.taxId)
    expect(s2Rows).toHaveLength(s2.latePaidRows.length + s2.unpaidRows.length)
  })

  it('一般帳款：到期日不晚於匯出日 11/30 者，都在到期日當天或之前收款', () => {
    const special = new Set([
      ...s2.latePaidRows,
      ...s2.unpaidRows,
      ...(manifest.other.smallUnpaidRows as number[]),
      ...(manifest.other.returnRows as number[]),
      ...manifest.pendingRows,
    ])
    const regular = mainRows.filter(
      (r, i) => !special.has(i + 2) && date(r[COL.帳款到期日]!)! <= '2026-11-30',
    )
    expect(regular.length).toBeGreaterThan(100)
    for (const r of regular) {
      const paid = date(r[COL.收款日期]!)
      expect(paid).not.toBeNull()
      expect(paid! <= date(r[COL.帳款到期日]!)!).toBe(true)
    }
  })

  it('以基準日 11/30 計，逾期訂單只有 S2 的 9 月帳款與 3 筆小額未收', () => {
    const overdue = new Set(
      usable
        .filter(
          (r) =>
            num(r[COL.數量]!).gt(0) &&
            date(r[COL.帳款到期日]!)! < '2026-11-30' &&
            (r[COL.收款日期] === '' || date(r[COL.收款日期]!)! > '2026-11-30'),
        )
        .map((r) => r[COL.訂單單號]),
    )
    const expected = new Set(
      [
        ...s2.unpaidRows.filter((n) => monthOf(rowAt(n)) === '2026-09'),
        ...(manifest.other.smallUnpaidRows as number[]),
      ].map((n) => rowAt(n)[COL.訂單單號]),
    )
    expect(expected.size).toBe(4)
    expect(overdue).toEqual(expected)
  })

  it('[S3] 低於成本（數量 > 0）剛好 6 筆，分布在 3 家客戶', () => {
    const below = usable.filter(isBelowCost)
    expect(below).toHaveLength(6)
    expect(s3.rows.map(rowAt)).toEqual(expect.arrayContaining(below))
    expect(new Set(below.map((r) => r[COL.統一編號]))).toEqual(
      new Set(s3.customers.map((c) => c.taxId)),
    )

    const late = below.filter((r) => date(r[COL.單據日期]!)! >= '2026-10-01')
    expect(late).toHaveLength(5)
    for (const r of late) expect(['週年慶促銷', '雙11專案價']).toContain(r[COL.備註])

    const [sept] = s3.septemberRow.map(rowAt)
    expect(date(sept![COL.單據日期]!)!.slice(0, 7)).toBe('2026-09')
    expect(sept![COL.單價]).toBe('0.30')
    expect(sept![COL.備註]).toBe('')
    const usual = mainRows.filter(
      (r) =>
        r[COL.統一編號] === sept![COL.統一編號] && r[COL.品號] === sept![COL.品號] && r !== sept,
    )
    expect(usual.length).toBeGreaterThan(0)
    for (const r of usual) expect(r[COL.單價]).toBe('3.00')
  })

  it('退貨負數列不判定為低於成本', () => {
    const returns = (manifest.other.returnRows as number[]).map(rowAt)
    expect(returns.length).toBeGreaterThan(0)
    for (const r of returns) {
      expect(num(r[COL.數量]!).lt(0)).toBe(true)
      expect(num(r[COL.未稅金額]!).lt(0)).toBe(true)
      expect(isBelowCost(r)).toBe(false)
    }
  })
})

describe('髒資料', () => {
  const rows = (id: string, key = 'rows'): string[][] =>
    (manifest.dirty[id]![key] as number[]).map(rowAt)

  it('[D1] UTF-8 with BOM', () => {
    expect(Array.from(mainBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
  })

  it('[D2] 約 20% 為民國年，少數為 2026-10-3 格式', () => {
    const roc = rows('D2', 'rocRows')
    expect(roc.length / mainRows.length).toBeGreaterThan(0.15)
    expect(roc.length / mainRows.length).toBeLessThan(0.25)
    for (const r of roc) expect(r[COL.單據日期]).toMatch(/^1\d{2}\/\d{2}\/\d{2}$/)
    const dash = rows('D2', 'dashRows')
    expect(dash.length).toBeGreaterThan(0)
    for (const r of dash) expect(r[COL.單據日期]).toMatch(/^2026-\d{1,2}-\d{1,2}$/)
  })

  it('[D3] 全形數量約 10 列，部分未稅金額帶千分位', () => {
    const fullwidth = rows('D3', 'fullwidthQtyRows')
    expect(fullwidth).toHaveLength(10)
    for (const r of fullwidth) expect(r[COL.數量]).toMatch(/^－?[０-９]+$/)
    const thousands = rows('D3', 'thousandsAmountRows')
    expect(thousands.length).toBeGreaterThan(0)
    for (const r of thousands) expect(r[COL.未稅金額]).toMatch(/^-?\d{1,3}(,\d{3})+$/)
    expect(mainText).toMatch(/"-?\d{1,3}(,\d{3})+"/)
  })

  it('[D4] 一家有兩個客戶代號，一家有兩種名稱寫法', () => {
    const d4 = manifest.dirty.D4 as {
      multipleCodes: { taxId: string; customerCodes: string[] }
      multipleNames: { taxId: string; names: string[] }
    }
    const codes = new Set(
      mainRows
        .filter((r) => r[COL.統一編號] === d4.multipleCodes.taxId)
        .map((r) => r[COL.客戶代號]),
    )
    expect(codes).toEqual(new Set(d4.multipleCodes.customerCodes))
    const names = new Set(
      mainRows
        .filter((r) => r[COL.統一編號] === d4.multipleNames.taxId)
        .map((r) => r[COL.客戶名稱]),
    )
    expect(names).toEqual(new Set(d4.multipleNames.names))
    expect(d4.multipleNames.names.some((n) => n.includes('（股）'))).toBe(true)
  })

  it('[D5] 約 8 列單價空白，數量不為 0', () => {
    const d5 = rows('D5')
    expect(d5).toHaveLength(8)
    for (const r of d5) {
      expect(r[COL.單價]).toBe('')
      expect(num(r[COL.數量]!).eq(0)).toBe(false)
    }
  })

  it('[D6] 以 0 開頭的統編在該家所有列都少了前導零', () => {
    const d6 = manifest.dirty.D6 as { originalTaxId: string; taxIdInFile: string; rows: number[] }
    expect(d6.originalTaxId.startsWith('0')).toBe(true)
    expect(d6.taxIdInFile).toHaveLength(7)
    expect(mainRows.filter((r) => r[COL.統一編號] === d6.taxIdInFile)).toHaveLength(d6.rows.length)
    expect(mainRows.some((r) => r[COL.統一編號] === d6.originalTaxId)).toBe(false)
    // 其他以 0 開頭的統編保留前導零
    const others = (manifest.other.leadingZeroTaxIds as string[]).filter(
      (id) => id !== d6.originalTaxId,
    )
    for (const id of others) expect(mainRows.some((r) => r[COL.統一編號] === id)).toBe(true)
  })

  it('[D7][D8][D10] 待處理剛好 4 列，不落在情境客戶上', () => {
    expect(rows('D7').map((r) => r[COL.統一編號])).toEqual(['', ''])
    expect(rows('D8')[0]![COL.單據日期]).toBe('2026/11/31')
    expect(date('2026/11/31')).toBeNull()
    const [d10] = rows('D10')
    expect([d10![COL.數量], d10![COL.單價], d10![COL.未稅金額]]).toEqual(['0', '', '0'])

    // 獨立判定：統編空白、日期無法解析、數量為 0 且單價空白
    const detected = mainRows.flatMap((r, i) => {
      const bad =
        r[COL.統一編號] === '' ||
        [COL.單據日期, COL.帳款到期日].some((c) => date(r[c]!) === null) ||
        (r[COL.收款日期] !== '' && date(r[COL.收款日期]!) === null) ||
        (r[COL.單價] === '' && num(r[COL.數量]!).eq(0))
      return bad ? [i + 2] : []
    })
    expect(detected).toEqual(manifest.pendingRows)
    expect(manifest.pendingRows).toHaveLength(4)

    const scenarioTaxIds = new Set([s1.taxId, s2.taxId, ...s3.customers.map((c) => c.taxId)])
    const customerCodes = new Map(mainRows.map((r) => [r[COL.客戶代號], r[COL.統一編號]]))
    for (const lineNo of manifest.pendingRows) {
      const taxId = customerCodes.get(rowAt(lineNo)[COL.客戶代號]) ?? ''
      expect(scenarioTaxIds.has(taxId)).toBe(false)
    }
  })

  it('[D9] 部分列的聯絡人、Email 空白', () => {
    expect(rows('D9', 'blankContactRows').every((r) => r[COL.聯絡人] === '')).toBe(true)
    expect(rows('D9', 'blankEmailRows').every((r) => r[COL.Email] === '')).toBe(true)
    expect(rows('D9', 'blankContactRows').length).toBeGreaterThan(0)
  })
})

describe('variant 與 errors', () => {
  it('erp-orders-b.csv：無 BOM、期間 2026/05～07、品號與主要檔不重疊', () => {
    const bytes = fileOf('variant/erp-orders-b.csv')
    expect(bytes[0]).not.toBe(0xef)
    const rows = parse(decode(bytes)).slice(1)
    const months = new Set(rows.map((r) => date(r[COL.單據日期]!)!.slice(0, 7)))
    expect([...months].sort()).toEqual(['2026-05', '2026-06', '2026-07'])
    const mainItems = new Set(mainRows.map((r) => r[COL.品號]))
    expect(rows.some((r) => mainItems.has(r[COL.品號]))).toBe(false)
    expect(rows.some((r) => r[COL.統一編號] === '' || r[COL.單價] === '')).toBe(false)
  })

  it('erp-orders-big5.csv：約 20 筆，不是合法 UTF-8，以 Big5 解碼後中文正確', () => {
    const bytes = fileOf('variant/erp-orders-big5.csv')
    expect(() => decode(bytes)).toThrow(/not valid/)
    const rows = parse(new TextDecoder('big5').decode(bytes))
    expect(rows[0]).toEqual([...HEADER])
    expect(rows.length - 1).toBeGreaterThanOrEqual(18)
    expect(rows.length - 1).toBeLessThanOrEqual(25)
  })

  it('erp-orders-2026-12-partial.csv：只有 2026/12/1～12/6，約 30 筆', () => {
    const rows = parse(decode(fileOf('variant/erp-orders-2026-12-partial.csv'))).slice(1)
    expect(rows.length).toBeGreaterThanOrEqual(28)
    expect(rows.length).toBeLessThanOrEqual(36)
    for (const r of rows) {
      const d = date(r[COL.單據日期]!)!
      expect(d >= '2026-12-01' && d <= '2026-12-06').toBe(true)
    }
  })

  it('calc-check.csv：十幾筆，欄名正確', () => {
    const rows = parse(decode(fileOf('variant/calc-check.csv')))
    expect(rows[0]).toEqual([...HEADER])
    expect(rows.length - 1).toBeGreaterThanOrEqual(10)
    expect(rows.length - 1).toBeLessThanOrEqual(19)
  })

  it('errors/：13 份，empty.csv 為 0 bytes，其餘每份 3～5 筆', () => {
    const errorFiles = files
      .filter((f) => f.path.startsWith('errors/'))
      .filter((f) => !f.path.endsWith('encoding-invalid.csv'))
    expect(errorFiles).toHaveLength(12)
    expect(fileOf('errors/empty.csv')).toHaveLength(0)
    expect(parse(decode(fileOf('errors/header-only.csv')))).toEqual([[...HEADER]])
    const outOfRange = errorFiles
      .filter((f) => !f.path.endsWith('empty.csv') && !f.path.endsWith('header-only.csv'))
      .filter((f) => {
        const count = parse(decode(f.bytes)).length - 1
        return count < 3 || count > 5
      })
      .map((f) => f.path)
    expect(outOfRange).toEqual([])
  })

  it('errors/row-field-count.csv：只有第 3 行是 21 欄，其餘 20 欄', () => {
    const rows = parse(decode(fileOf('errors/row-field-count.csv')))
    expect(rows.map((r) => r.length)).toEqual([20, 20, 21, 20])
  })

  it('errors/encoding-invalid.csv：含 0xFF，UTF-8 嚴格解碼失敗，其餘內容為 3 筆', () => {
    const bytes = fileOf('errors/encoding-invalid.csv')
    expect(bytes.filter((b) => b === 0xff)).toHaveLength(1)
    expect(() => decode(bytes)).toThrow(TypeError)
    const withoutFf = bytes.filter((b) => b !== 0xff)
    expect(parse(decode(withoutFf))).toHaveLength(4)
  })

  it('errors/ 的欄名錯誤檔確實與規格不符', () => {
    expect(parse(decode(fileOf('errors/header-wrong-name.csv')))[0]).not.toEqual([...HEADER])
    const wrongOrder = parse(decode(fileOf('errors/header-wrong-order.csv')))[0]!
    expect(wrongOrder).not.toEqual([...HEADER])
    expect([...wrongOrder].sort()).toEqual([...HEADER].sort())
  })
})
