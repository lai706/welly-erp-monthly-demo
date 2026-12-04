/**
 * AI 交接包內容（spec/06「內容」）。calc-check 的數字見 data/docs/samples.md。
 */
import { describe, expect, it } from 'vitest'
import { computeMonthlyReport, defaultBaseDate } from '@/calc'
import { loadCalcCheck } from '@/calc/__tests__/helpers'
import { COLUMN_INDEX, cleanRecords, normalizeNumber, type ColumnName } from '@/clean'
import { loadSample } from '@/clean/__tests__/helpers'
import { buildPackage, packageFileName } from '../buildPackage'
import { assignCodes } from '../pseudonym'

const rows = loadCalcCheck()
const codes = assignCodes(rows)
const pkgAt = (baseDate: string, exact = false) =>
  buildPackage(computeMonthlyReport({ rows, pending: [] }, baseDate), codes, {
    exact,
    pendingCount: 0,
  })!

/** 取出某個【區塊】到下一個區塊或空行為止的文字 */
function section(text: string, title: string): string {
  const start = text.indexOf(`【${title}】`)
  expect(start).toBeGreaterThanOrEqual(0)
  const rest = text.slice(start + 1)
  const end = rest.search(/\n\n|\n【/)
  return text.slice(start, end === -1 ? undefined : start + 1 + end)
}

const PROMPT = `以下是一家螺絲五金零件製造商的月結彙總數字，已由系統算好。請依這些數字撰寫月結摘要與建議。
規則：
1. 只引用下面的數字，不要重新計算、推估，或補上沒有提供的數字。
2. 客戶一律以代號表示（例如 K01），回覆時保留代號原樣，不要猜測真實名稱。
3. 代號依營收由大到小編號，K01 為營收最大的客戶。
4. 措辭保持中性，只陳述數字呈現的事實，不使用「嚴重」「大幅」「驚人」等帶有程度判斷的形容詞。
5. 數字無法說明原因，不要推斷原因；需要提到可能原因時，寫成「待確認」的事項。
6. 若註明有資料未計入，在摘要中說明結論可能因此改變。`

const REQUEST = `【請你寫】
1. 給老闆的月結摘要，300 字以內，列出需要注意的事項，最多三件；沒有需要注意的事項時直接說明。
2. 下一步建議，每點寫明對象代號、依據的數字與建議動作。`

describe('交接包內容（calc-check，基準日 2026/11/30）', () => {
  it('完整內容（取到萬元）', () => {
    expect(pkgAt('2026-11-30')).toBe(`${PROMPT}

【期間】2026/09～2026/11，基準日 2026/11/30
【資料】所有資料都已計入
【金額】取到萬元

【全體毛利率】
9月 30.6%｜10月 25.0%（-5.6）★｜11月 12.5%（-12.5）★

【各客戶逐月毛利率】括號內為較上月變化（百分點）；★ 為毛利異常：較上月下降 ≥ 5 個百分點，或毛利率 < 0
K01：9月 25.0%｜10月 43.8%（+18.8）｜11月 30.0%（-13.8）★
K02：9月 43.8%｜10月 10.0%（-33.8）★｜11月 -50.0%（-60.0）★
K03：9月 25.0%｜10月 不適用（無法比較）｜11月 20.0%（無法比較）

【毛利異常客戶】K01、K02

【逾期帳款】共 3 張訂單，合計不到 1 萬元
K01：1 張，逾期 31 天，合計不到 1 萬元
K02：1 張，逾期 1 天，合計不到 1 萬元
K03：1 張，逾期 31 天，合計不到 1 萬元

【低於成本訂單】共 1 張，差額合計不到 1 萬元
K02：1 張，差額不到 1 萬元

${REQUEST}`)
  })

  it('[PKG-04] 取到萬元模式', () => {
    const text = pkgAt('2026-11-30')
    expect(section(text, '金額')).toBe('【金額】取到萬元')
    expect(section(text, '逾期帳款')).toContain('【逾期帳款】共 3 張訂單，合計不到 1 萬元')
    expect(section(text, '低於成本訂單')).toContain('K02：1 張，差額不到 1 萬元')
  })

  it('[PKG-05] 精確模式下只有一筆的金額仍取到萬元', () => {
    const text = pkgAt('2026-11-30', true)
    expect(section(text, '金額')).toBe('【金額】精確到元；只由一筆資料構成的金額取到萬元')
    const overdue = section(text, '逾期帳款')
    expect(overdue).toContain('【逾期帳款】共 3 張訂單，合計 2,800 元')
    expect(overdue).toContain('K01：1 張，逾期 31 天，合計不到 1 萬元')
    expect(section(text, '低於成本訂單')).toBe(
      '【低於成本訂單】共 1 張，差額合計 100 元\nK02：1 張，差額 100 元',
    )
  })

  it('[PKG-06] 逐月毛利率包含全部客戶與特殊值', () => {
    const lines = section(pkgAt('2026-11-30'), '各客戶逐月毛利率').split('\n').slice(1)
    expect(lines.map((l) => l.slice(0, 4))).toEqual(['K01：', 'K02：', 'K03：'])
    expect(lines[2]).toBe('K03：9月 25.0%｜10月 不適用（無法比較）｜11月 20.0%（無法比較）')
    expect(lines[0]).toMatch(/11月 30\.0%（-13\.8）★$/)
  })

  it('[PKG-11] 改基準日不重新編號，期間與數字跟著基準日', () => {
    const text = pkgAt('2026-10-31')
    expect(section(text, '期間')).toBe('【期間】2026/09～2026/10，基準日 2026/10/31')
    expect(section(text, '各客戶逐月毛利率')).toContain(
      'K03：9月 25.0%｜10月 不適用（無法比較）',
    )
  })

  it('沒有逾期與低於成本時寫「無」', () => {
    const text = pkgAt('2026-09-30')
    expect(section(text, '逾期帳款')).toBe('【逾期帳款】無')
    expect(section(text, '低於成本訂單')).toBe('【低於成本訂單】無')
  })

  it('基準日之前沒有資料時不產生交接包', () => {
    const report = computeMonthlyReport({ rows, pending: [] }, '2026-08-31')
    expect(buildPackage(report, codes, { exact: false, pendingCount: 0 })).toBeNull()
  })

  it('[PKG-08] 下載檔名使用基準日的年月', () => {
    expect(packageFileName('2026-11-30')).toBe('月結交接包_2026-11.txt')
  })
})

describe('交接包內容（main/erp-orders.csv）', () => {
  const records = loadSample('main/erp-orders.csv')
  const clean = cleanRecords(records)
  const report = computeMonthlyReport(clean, defaultBaseDate(clean.rows)!)
  const mainCodes = assignCodes(clean.rows)
  const build = (exact: boolean) =>
    buildPackage(report, mainCodes, { exact, pendingCount: clean.pending.length })!

  it('[PKG-10] 註明未計入的待處理列數', () => {
    expect(section(build(false), '資料')).toBe('【資料】另有 4 列資料有問題，未計入以下數字')
  })

  const TEXT_FIELDS: ColumnName[] = [
    '訂單單號',
    '客戶代號',
    '客戶名稱',
    '統一編號',
    '聯絡人',
    '聯絡電話',
    'Email',
    '送貨地址',
    '業務員',
    '品號',
    '品名',
    '備註',
  ]

  /** 完整數字：前後都不是數字、小數點或千分位逗號 */
  const wholeNumber = (digits: string) =>
    new RegExp(`(?<![\\d.,])${digits.replace(/[.]/g, '\\.')}(?![\\d.,]*\\d)`)

  const withThousands = (digits: string) => {
    const [int, frac] = digits.split('.')
    return int!.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac ? `.${frac}` : '')
  }

  /** 每一列的原始文字欄位值（非空）與未稅金額的兩種寫法 */
  const rawValues = records.flatMap(({ rowNo, fields }) => {
    const texts = TEXT_FIELDS.map((name) => ({
      label: `第 ${rowNo} 列 ${name}`,
      value: fields[COLUMN_INDEX[name]]?.trim() ?? '',
    })).filter((t) => t.value !== '')
    const amount = normalizeNumber(fields[COLUMN_INDEX.未稅金額] ?? '')
    // 金額為 0 不洩漏任何資訊（例如「0.0」的變化）
    const digits = amount.ok && Number(amount.value) !== 0 ? amount.value.replace(/^-/, '') : null
    const amounts = digits
      ? [digits, withThousands(digits)].map((form) => ({
          label: `第 ${rowNo} 列 未稅金額 ${form}`,
          pattern: wholeNumber(form),
        }))
      : []
    return [{ texts, amounts }]
  })
  const texts = rawValues.flatMap((r) => r.texts)
  const amounts = rawValues.flatMap((r) => r.amounts)

  for (const exact of [false, true]) {
    it(`[PKG-03] 交接包不含任何原始值（${exact ? '精確到元' : '取到萬元'}）`, () => {
      // 固定的提示文字（例如「300 字以內」）不是資料，只檢查網站算出的部分
      const text = build(exact).replace(PROMPT, '').replace(REQUEST, '')
      expect(text).toContain('【期間】')
      expect(texts.length).toBeGreaterThan(4000)
      expect(amounts.length).toBeGreaterThan(700)
      const leaked = [
        ...texts.filter((t) => text.includes(t.value)),
        ...amounts.filter((a) => a.pattern.test(text)),
      ].map((x) => x.label)
      expect(leaked).toEqual([])
      expect(text).not.toMatch(/\d\.\d{2}(?!\d)/)
    })
  }
})
