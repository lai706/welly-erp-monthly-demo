/**
 * AI 交接包（spec/06「內容」）：只含假名代號、彙總指標與提示文字。
 * 數字全部取自月結報表，顯示一律走 `src/calc/format.ts`，與報表畫面一致。
 */
import Big from 'big.js'
import { hasAnomaly, marginCells, monthLabel, formatDate, type MarginRow } from '@/calc'
import type { MonthlyReport } from '@/calc'
import { packageAmount } from './amount'
import type { Pseudonyms } from './pseudonym'

export interface PackageOptions {
  /** true：金額精確到元（畫面預設）；false：取到萬元 */
  exact: boolean
  /** 待處理列數，未計入任何數字 */
  pendingCount: number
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

const MARGIN_LEGEND =
  '括號內為較上月變化（百分點）；★ 為毛利異常：較上月下降 ≥ 5 個百分點，或毛利率 < 0'

/** `9月 25.0%｜10月 不適用（無法比較）｜11月 20.0%（-5.0）★`；第一個月不寫變化 */
function marginLine(row: MarginRow): string {
  return marginCells(row)
    .map((c) => {
      const change = c.change === null ? '' : `（${c.change}）`
      return `${Number(c.month.slice(5))}月 ${c.rate}${change}${c.anomaly ? '★' : ''}`
    })
    .join('｜')
}

/** 「合計約 49 萬元」「合計 2,800 元」：數字開頭時補空格 */
const joined = (label: string, amount: string) =>
  /^\d/.test(amount) ? `${label} ${amount}` : `${label}${amount}`

interface Group {
  code: string
  count: number
  amount: Big
  maxDays: number
}

/** 依代號彙總；金額由大到小，同額依代號 */
function groupByCode<T>(
  items: readonly T[],
  codeOf: (item: T) => string,
  keyOf: (item: T) => string,
  amountOf: (item: T) => Big,
  daysOf: (item: T) => number = () => 0,
): Group[] {
  const groups = new Map<string, { keys: Set<string>; amount: Big; maxDays: number }>()
  for (const item of items) {
    const code = codeOf(item)
    const g = groups.get(code) ?? { keys: new Set(), amount: new Big(0), maxDays: 0 }
    g.keys.add(keyOf(item))
    g.amount = g.amount.plus(amountOf(item))
    g.maxDays = Math.max(g.maxDays, daysOf(item))
    groups.set(code, g)
  }
  return [...groups]
    .map(([code, g]) => ({ code, count: g.keys.size, amount: g.amount, maxDays: g.maxDays }))
    .sort((a, b) => b.amount.cmp(a.amount) || a.code.localeCompare(b.code))
}

/** 報表沒有任何月份（基準日早於最早單據日期）時回傳 null */
export function buildPackage(
  report: MonthlyReport,
  codes: Pseudonyms,
  { exact, pendingCount }: PackageOptions,
): string | null {
  const first = report.months[0]
  const last = report.months[report.months.length - 1]
  if (!first || !last) return null
  const codeOf = (taxId: string) => codes.byTaxId.get(taxId) ?? '?'

  const customers = report.customers
    .map((c) => ({ code: codeOf(c.taxId), row: c }))
    .sort((a, b) => a.code.localeCompare(b.code))
  const anomalies = customers.filter((c) => hasAnomaly(c.row)).map((c) => c.code)

  const { orders } = report.overdue
  const overdueGroups = groupByCode(
    orders,
    (o) => codeOf(o.taxId),
    (o) => o.orderNo,
    (o) => o.amount,
    (o) => o.days,
  )
  // 逾期金額由訂單構成：只有 1 張時等於該訂單的原始金額
  const overdueAmount = (v: Big, count: number) => packageAmount(v, { exact, single: count === 1 })
  const overdue =
    orders.length === 0
      ? '【逾期帳款】無'
      : [
          `【逾期帳款】共 ${orders.length} 張訂單，${joined('合計', overdueAmount(report.overdue.total, orders.length))}`,
          ...overdueGroups.map(
            (g) =>
              `${g.code}：${g.count} 張，${g.count > 1 ? '最長逾期' : '逾期'} ${g.maxDays} 天，${joined('合計', overdueAmount(g.amount, g.count))}`,
          ),
        ].join('\n')

  const below = report.belowCost
  const belowGroups = groupByCode(
    below,
    (b) => codeOf(b.taxId),
    (b) => b.orderNo,
    (b) => b.shortfall,
  )
  // 差額是計算結果，不等於任何原始欄位值，精確模式一律到元
  const shortfall = (v: Big) => packageAmount(v, { exact, single: false })
  const belowOrders = new Set(below.map((b) => b.orderNo)).size
  const belowTotal = below.reduce((sum, b) => sum.plus(b.shortfall), new Big(0))
  const belowCost =
    below.length === 0
      ? '【低於成本訂單】無'
      : [
          `【低於成本訂單】共 ${belowOrders} 張，${joined('差額合計', shortfall(belowTotal))}`,
          ...belowGroups.map(
            (g) => `${g.code}：${g.count} 張，${joined('差額', shortfall(g.amount))}`,
          ),
        ].join('\n')

  return [
    PROMPT,
    [
      `【期間】${monthLabel(first)}～${monthLabel(last)}，基準日 ${formatDate(report.baseDate)}`,
      `【資料】${pendingCount > 0 ? `另有 ${pendingCount} 列資料有問題，未計入以下數字` : '所有資料都已計入'}`,
      `【金額】${exact ? '精確到元；只由一筆資料構成的金額取到萬元' : '取到萬元'}`,
    ].join('\n'),
    `【全體毛利率】\n${marginLine(report.total)}`,
    [
      `【各客戶逐月毛利率】${MARGIN_LEGEND}`,
      ...customers.map((c) => `${c.code}：${marginLine(c.row)}`),
    ].join('\n'),
    `【毛利異常客戶】${anomalies.length > 0 ? anomalies.join('、') : '無'}`,
    overdue,
    belowCost,
    REQUEST,
  ].join('\n\n')
}

/** `月結交接包_2026-11.txt`（基準日的年月） */
export function packageFileName(baseDate: string): string {
  return `月結交接包_${baseDate.slice(0, 7)}.txt`
}
