/**
 * 單列清洗（spec/03、erp-format.md §3）：先以純函式正規化，再以 Zod 逐列 `safeParse`，
 * 一次蒐集該列的所有問題，不在第一個錯誤停止。
 */
import Big from 'big.js'
import { z } from 'zod'
import { formatUnitPrice, impliedUnitPrice, type CleanRow, type Issue } from '@/calc'
import { COLUMNS, COLUMN_INDEX, WHOLE_ROW, type ColumnName } from './columns'
import { normalizeDate, normalizeNumber, type DateResult, type NumberResult } from './normalize'
import type { FixKind, ParsedRecord } from './types'

// 不讓 Zod 用 `new Function` 加速驗證：正式環境的 CSP 不允許 eval，
// Zod 的試探雖然會被 catch，仍會觸發 CSP 違規回報（docs/deployment.md §2）
z.config({ jitless: true })

export interface FixEvent {
  kind: FixKind
  before: string
  after: string
}

/** 單列的中間結果；同單號一致性比對後才決定是否待處理 */
export interface RowDraft {
  rowNo: number
  /** 欄位數不符時為 null，不推測任何欄位 */
  fields: readonly string[] | null
  orderNo: string
  customerName: string
  issues: Issue[]
  fixes: FixEvent[]
  /** Zod 驗證通過時的清洗結果；有問題時為 null */
  row: CleanRow | null
  /** 能解析時的帳款到期日；供單號一致性比對 */
  dueDate: string | undefined
  /** 能解析時的收款日期，空白為 null；無法解析時為 undefined */
  paidDate: string | null | undefined
  /** 能解析成數字的未稅金額；供「未計入金額」加總 */
  amount: string | undefined
}

export const REASON = {
  taxIdBlank: '統一編號空白',
  required: '必要欄位空白',
  notNumber: '不是數字',
  priceUnrecoverable: '單價空白且數量為 0，無法回推單價',
  fieldCount: (n: number) => `欄位數不符：應為 ${COLUMNS.length} 欄，這列有 ${n} 欄`,
} as const

function fail(ctx: z.RefinementCtx, message: string): never {
  ctx.addIssue({ code: 'custom', message })
  return z.NEVER
}

const text = z.string().transform((v) => v.trim())

/** 訂單單號：逾期以單號彙總，空白會把不相干的明細併成同一筆帳款 */
const requiredText = z.string().transform((v, ctx) => {
  const trimmed = v.trim()
  return trimmed === '' ? fail(ctx, REASON.required) : trimmed
})

const date = z.string().transform((v, ctx): DateResult & { ok: true } => {
  const r = normalizeDate(v)
  return r.ok ? r : fail(ctx, r.reason)
})

const optionalDate = z.string().transform((v, ctx): (DateResult & { ok: true }) | null => {
  if (v.trim() === '') return null
  const r = normalizeDate(v)
  return r.ok ? r : fail(ctx, r.reason)
})

const number = (required: boolean) =>
  z.string().transform((v, ctx): (NumberResult & { ok: true }) | null => {
    if (v.trim() === '') return required ? fail(ctx, REASON.required) : null
    const r = normalizeNumber(v)
    return r.ok ? r : fail(ctx, REASON.notNumber)
  })

const taxId = z.string().transform((v, ctx) => {
  const trimmed = v.trim()
  return trimmed === '' ? fail(ctx, REASON.taxIdBlank) : trimmed
})

/** 統編格式不符只是警告，不在這裡驗證；單價空白的回推在 schema 之外處理 */
const RowSchema = z.object({
  單據日期: date,
  訂單單號: requiredText,
  客戶代號: text,
  客戶名稱: text,
  統一編號: taxId,
  品名: text,
  數量: number(true),
  單價: number(false),
  單位成本: number(true),
  未稅金額: number(true),
  帳款到期日: date,
  收款日期: optionalDate,
})

function dateFixes(raw: string, r: { value: string; roc: boolean }): FixEvent[] {
  return r.roc ? [{ kind: '民國年轉西元', before: raw.trim(), after: r.value }] : []
}

function numberFixes(
  raw: string,
  r: { value: string; fullwidth: boolean; thousands: boolean } | null,
): FixEvent[] {
  if (!r) return []
  const fixes: FixEvent[] = []
  if (r.fullwidth) fixes.push({ kind: '全形數字轉半形', before: raw.trim(), after: r.value })
  if (r.thousands) fixes.push({ kind: '去除千分位', before: raw.trim(), after: r.value })
  return fixes
}

export const byColumn = (a: Issue, b: Issue): number =>
  (COLUMN_INDEX[a.field as ColumnName] ?? -1) - (COLUMN_INDEX[b.field as ColumnName] ?? -1)

export function cleanRow({ rowNo, fields }: ParsedRecord): RowDraft {
  if (fields.length !== COLUMNS.length) {
    return {
      rowNo,
      fields: null,
      orderNo: '',
      customerName: '',
      issues: [{ field: WHOLE_ROW, raw: '', reason: REASON.fieldCount(fields.length) }],
      fixes: [],
      row: null,
      dueDate: undefined,
      paidDate: undefined,
      amount: undefined,
    }
  }

  const raw = (column: ColumnName): string => fields[COLUMN_INDEX[column]]!
  const input = Object.fromEntries(COLUMNS.map((c) => [c, raw(c)]))
  const parsed = RowSchema.safeParse(input)

  const issues: Issue[] = parsed.success
    ? []
    : parsed.error.issues.map((i) => {
        const field = String(i.path[0]) as ColumnName
        return { field, raw: raw(field).trim(), reason: i.message }
      })

  // 單價空白：以未稅金額 ÷ 數量回推；數量為 0 時無法回推（brief §4）
  const fixes: FixEvent[] = []
  if (raw('單價').trim() === '') {
    const qty = normalizeNumber(raw('數量'))
    const amount = normalizeNumber(raw('未稅金額'))
    if (qty.ok && new Big(qty.value).eq(0)) {
      issues.push({ field: '單價', raw: '', reason: REASON.priceUnrecoverable })
    } else if (qty.ok && amount.ok) {
      const implied = impliedUnitPrice(amount.value, qty.value)!
      fixes.push({ kind: '單價回推', before: '', after: formatUnitPrice(implied) })
    }
  }
  issues.sort(byColumn)

  const due = normalizeDate(raw('帳款到期日'))
  const paid = raw('收款日期').trim() === '' ? null : normalizeDate(raw('收款日期'))
  const amount = normalizeNumber(raw('未稅金額'))

  let row: CleanRow | null = null
  if (parsed.success) {
    const d = parsed.data
    row = {
      rowNo,
      orderDate: d.單據日期.value,
      orderNo: d.訂單單號,
      customerCode: d.客戶代號,
      customerName: d.客戶名稱,
      taxId: d.統一編號,
      productName: d.品名,
      qty: d.數量!.value,
      unitPrice: d.單價?.value ?? null,
      unitCost: d.單位成本!.value,
      amount: d.未稅金額!.value,
      dueDate: d.帳款到期日.value,
      paidDate: d.收款日期?.value ?? null,
    }
    fixes.unshift(
      ...dateFixes(raw('單據日期'), d.單據日期),
      ...numberFixes(raw('數量'), d.數量),
      ...numberFixes(raw('單價'), d.單價),
      ...numberFixes(raw('單位成本'), d.單位成本),
      ...numberFixes(raw('未稅金額'), d.未稅金額),
      ...dateFixes(raw('帳款到期日'), d.帳款到期日),
      ...(d.收款日期 ? dateFixes(raw('收款日期'), d.收款日期) : []),
    )
  }

  return {
    rowNo,
    fields,
    orderNo: raw('訂單單號').trim(),
    customerName: raw('客戶名稱').trim(),
    issues,
    fixes,
    row,
    dueDate: due.ok ? due.value : undefined,
    paidDate: paid === null ? null : paid.ok ? paid.value : undefined,
    amount: amount.ok ? amount.value : undefined,
  }
}
