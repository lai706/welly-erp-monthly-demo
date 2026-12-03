/**
 * 乾淨的訂單模型與通用產生步驟。main 與 variant 共用；情境與髒資料由各自的 builder 疊加。
 */
import Big from 'big.js'
import type { Item, Unit } from '../catalog'
import {
  addDays,
  daysInMonth,
  dueDate,
  formatWestern,
  toIso,
  weekday,
  type YearMonth,
} from './dates'
import {
  CUSTOMER_TYPES,
  address,
  companyName,
  email,
  personName,
  phone,
  type CustomerType,
} from './names'
import type { Rng } from './rng'
import { invalidTaxId } from './taxid'

export type Size = 'big' | 'mid' | 'small' | 'sporadic'
export type TermDays = 30 | 60 | 90

export interface Customer {
  /** 第一個是主要代號；D4 的重複建檔會有兩個 */
  codes: string[]
  name: string
  /** D4：同一家公司的另一種名稱寫法 */
  altName?: string
  taxId: string
  type: CustomerType
  termDays: TermDays
  sales: string
  contact: string
  phone: string
  email: string
  address: string
  size: Size
  /** 只在這些月份（`YYYY-MM`）下單；空陣列代表每月都可能下單 */
  activeMonths: string[]
  markup: number
  role?: string
}

export interface CustomerSpec {
  size: Size
  type?: CustomerType
  termDays?: TermDays
  leadingZero?: boolean
  /** 名稱必須含「股份有限公司」（D4 的縮寫寫法需要） */
  requireStock?: boolean
  markup?: number
  role?: string
}

export interface Order {
  key: number
  date: string
  customer: Customer
  code: string
  name: string
  /** 排序後才指定 */
  orderNo: string
  paid: string | null
}

export interface Line {
  order: Order
  item: Item
  qty: number
  price: string
  remark: string
  tags: Set<string>
}

export interface Context {
  rng: Rng
  catalog: readonly Item[]
  prices: Map<string, string>
  nextOrderKey: number
}

const TERM_DAYS: readonly TermDays[] = [30, 60, 90]

export function buildSalespeople(rng: Rng, count: number): string[] {
  const names = new Set<string>()
  while (names.size < count) names.add(personName(rng))
  return [...names]
}

export function buildCustomers(
  rng: Rng,
  specs: readonly CustomerSpec[],
  options: { codePrefix: string; salespeople: readonly string[] },
): Customer[] {
  const usedNames = new Set<string>()
  const usedTaxIds = new Set<string>()
  return specs.map((spec, i) => {
    const type = spec.type ?? rng.pick(CUSTOMER_TYPES)
    let company = companyName(rng, type, usedNames)
    while (spec.requireStock && !company.name.includes('股份有限公司')) {
      company = companyName(rng, type, usedNames)
    }
    let taxId = invalidTaxId(rng, { leadingZero: spec.leadingZero ?? false })
    while (usedTaxIds.has(taxId))
      taxId = invalidTaxId(rng, { leadingZero: spec.leadingZero ?? false })
    usedTaxIds.add(taxId)
    const addr = address(rng)
    return {
      codes: [`${options.codePrefix}${String(i + 1).padStart(3, '0')}`],
      name: company.name,
      taxId,
      type,
      termDays: spec.termDays ?? rng.pick(TERM_DAYS),
      // 每位業務員負責一群客戶
      sales: options.salespeople[i % options.salespeople.length]!,
      contact: personName(rng),
      phone: phone(rng, addr.areaCode),
      email: email(rng, company.slug),
      address: addr.address,
      size: spec.size,
      activeMonths: [],
      markup: spec.markup ?? 1.36 + rng.int(0, 16) / 100,
      ...(spec.role ? { role: spec.role } : {}),
    }
  })
}

export function createContext(rng: Rng, catalog: readonly Item[]): Context {
  return { rng, catalog, prices: new Map(), nextOrderKey: 1 }
}

export function decimals(unit: Unit): number {
  return unit === '支' ? 2 : 0
}

export function roundPrice(value: Big, unit: Unit): string {
  return value.toFixed(decimals(unit), Big.roundHalfUp)
}

/** 該客戶此品項的議價單價（同一客戶同一品項整個期間不變） */
export function priceOf(ctx: Context, customer: Customer, item: Item): string {
  const key = `${customer.taxId}|${item.code}`
  let price = ctx.prices.get(key)
  if (price === undefined) {
    const jitter = ctx.rng.int(-2, 2) / 100
    price = roundPrice(new Big(item.cost).times(customer.markup + jitter), item.unit)
    ctx.prices.set(key, price)
  }
  return price
}

export function setPrice(ctx: Context, customer: Customer, item: Item, price: string): void {
  ctx.prices.set(`${customer.taxId}|${item.code}`, price)
}

const QTY_RANGE: Record<Unit, { min: number; max: number; step: number }> = {
  支: { min: 5, max: 50, step: 100 },
  盒: { min: 2, max: 30, step: 1 },
  kg: { min: 2, max: 30, step: 10 },
}

const SIZE_SCALE: Record<Size, number> = { big: 3, mid: 1, small: 0.6, sporadic: 0.8 }

export function randomQty(rng: Rng, unit: Unit, scale: number): number {
  const { min, max, step } = QTY_RANGE[unit]
  return Math.max(1, Math.round(rng.int(min, max) * scale)) * step
}

/** 把數量乘上比例後對齊該單位的級距（正負號不變，最小為一個級距） */
export function scaleQty(qty: number, unit: Unit, ratio: number): number {
  const { step } = QTY_RANGE[unit]
  const steps = Math.max(1, Math.round((Math.abs(qty) * ratio) / step))
  return Math.sign(qty) * steps * step
}

/** 月份內隨機一個非星期日的日子 */
export function randomBusinessDay(rng: Rng, ym: YearMonth, dayRange?: [number, number]): string {
  const [from, to] = dayRange ?? [1, daysInMonth(ym.year, ym.month)]
  for (;;) {
    const iso = toIso(ym.year, ym.month, rng.int(from, to))
    if (weekday(iso) !== 0) return iso
  }
}

export function newOrder(ctx: Context, customer: Customer, date: string): Order {
  return {
    key: ctx.nextOrderKey++,
    date,
    customer,
    code: customer.codes[0]!,
    name: customer.name,
    orderNo: '',
    paid: null,
  }
}

export function newLine(order: Order, item: Item, qty: number, price: string, remark = ''): Line {
  return { order, item, qty, price, remark, tags: new Set() }
}

function itemsFor(ctx: Context, customer: Customer): readonly Item[] {
  const items = ctx.catalog.filter((item) => item.types.includes(customer.type))
  return items.length > 0 ? items : ctx.catalog
}

function ordersPerMonth(rng: Rng, size: Size): number {
  switch (size) {
    case 'big':
      return rng.int(2, 3)
    case 'mid':
      return rng.int(1, 2)
    case 'small':
      return rng.chance(0.6) ? 1 : 0
    case 'sporadic':
      return 1
  }
}

/** 一位客戶在某個月的一般訂單 */
export function generateMonthOrders(
  ctx: Context,
  customer: Customer,
  ym: YearMonth,
  dayRange?: [number, number],
): Line[] {
  const { rng } = ctx
  const key = toIso(ym.year, ym.month, 1).slice(0, 7)
  if (customer.size === 'sporadic' && !customer.activeMonths.includes(key)) return []
  const lines: Line[] = []
  const count = ordersPerMonth(rng, customer.size)
  const pool = itemsFor(ctx, customer)
  for (let o = 0; o < count; o++) {
    const order = newOrder(ctx, customer, randomBusinessDay(rng, ym, dayRange))
    const lineCount = Math.min(pool.length, customer.size === 'big' ? rng.int(2, 4) : rng.int(1, 3))
    for (const item of rng.sample(pool, lineCount)) {
      const qty = randomQty(rng, item.unit, SIZE_SCALE[customer.size])
      lines.push(newLine(order, item, qty, priceOf(ctx, customer, item)))
    }
  }
  return lines
}

export function amountOf(line: Line): Big {
  return new Big(line.price).times(line.qty)
}

export function costOf(line: Line): Big {
  return new Big(line.item.cost).times(line.qty)
}

export function ordersOf(lines: readonly Line[]): Order[] {
  return [...new Set(lines.map((l) => l.order))]
}

/**
 * 一般收款：到期日當天或之前 7 天內收款，晚於匯出日的收款尚未發生，留空。
 * 不讓一般帳款逾期，逾期清單才只會出現刻意埋入的情境。
 * 已經有 paid 或標記為 `keepPayment` 的訂單不動。
 */
export function assignPayments(rng: Rng, lines: readonly Line[], exportDate: string): void {
  for (const order of ordersOf(lines)) {
    const orderLines = lines.filter((l) => l.order === order)
    if (orderLines.some((l) => l.tags.has('keepPayment'))) continue
    const due = dueDate(order.date, order.customer.termDays)
    const paid = addDays(due, rng.int(-7, 0))
    order.paid = paid <= exportDate ? paid : null
  }
}

/** 依單據日期、建單順序排序，並編上訂單單號 `SO26080001` */
export function sortAndNumber(lines: readonly Line[]): Line[] {
  const sorted = [...lines].sort(
    (a, b) => a.order.date.localeCompare(b.order.date) || a.order.key - b.order.key,
  )
  const seqByMonth = new Map<string, number>()
  for (const order of ordersOf(sorted)) {
    const ym = order.date.slice(2, 4) + order.date.slice(5, 7)
    const seq = (seqByMonth.get(ym) ?? 0) + 1
    seqByMonth.set(ym, seq)
    order.orderNo = `SO${ym}${String(seq).padStart(4, '0')}`
  }
  return sorted
}

/** 轉成乾淨的 20 欄字串列 */
export function toRecord(line: Line): string[] {
  const { order, item } = line
  const c = order.customer
  return [
    formatWestern(order.date),
    order.orderNo,
    order.code,
    order.name,
    c.taxId,
    c.contact,
    c.phone,
    c.email,
    c.address,
    c.sales,
    item.code,
    item.name,
    String(line.qty),
    item.unit,
    line.price,
    item.cost,
    amountOf(line).toString(),
    formatWestern(dueDate(order.date, c.termDays)),
    order.paid ? formatWestern(order.paid) : '',
    line.remark,
  ]
}

/** 從訂單中隨機挑選，湊到大約 target 列為止（用於只有幾天或少量列的小檔） */
export function takeOrders(rng: Rng, lines: readonly Line[], target: number): Line[] {
  const picked = new Set<Order>()
  let count = 0
  for (const order of rng.shuffle(ordersOf(lines))) {
    if (count >= target) break
    picked.add(order)
    count += lines.filter((l) => l.order === order).length
  }
  return lines.filter((l) => picked.has(l.order))
}
