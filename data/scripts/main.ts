/**
 * 主要 demo 檔：data/samples/main/erp-orders.csv 與 manifest.json。
 * 埋入的內容以 data/docs/mock-data.md 為準。
 */
import Big from 'big.js'
import { MAIN_CATALOG, S3_SEPT_ITEM_CODE, type Item } from './catalog'
import { COL, toCsv, utf8 } from './lib/csv'
import { addDays, dueDate, monthKey, weekday, type YearMonth } from './lib/dates'
import { dashDates, rocDates, toFullwidth, withThousands } from './lib/dirty'
import {
  amountOf,
  assignPayments,
  buildCustomers,
  buildSalespeople,
  costOf,
  createContext,
  generateMonthOrders,
  newLine,
  newOrder,
  ordersOf,
  priceOf,
  randomBusinessDay,
  randomQty,
  roundPrice,
  scaleQty,
  setPrice,
  sortAndNumber,
  toRecord,
  type Context,
  type Customer,
  type CustomerSpec,
  type Line,
} from './lib/model'
import { abbreviatedName } from './lib/names'
import { createRng, type Rng } from './lib/rng'

export const MAIN_SEED = 20260801
export const MAIN_MONTHS: readonly YearMonth[] = [8, 9, 10, 11].map((month) => ({
  year: 2026,
  month,
}))
/** ERP 匯出日：收款日期不會晚於這天 */
export const MAIN_EXPORT_DATE = '2026-11-30'

const S1_TARGET_MARGIN: Record<string, number> = { '2026-10': 0.2, '2026-11': 0.12 }
const PROMO_REMARK: Record<string, string> = { '2026-10': '週年慶促銷', '2026-11': '雙11專案價' }
const RETURN_REMARKS = ['瑕疵退回', '規格不符退貨', '客戶退貨']
const NORMAL_REMARKS = [
  '急件',
  '請附出貨單',
  '分批出貨',
  '送貨前請先來電',
  '分兩批出貨, 第二批月底',
  '同上次規格',
]

function mainCustomerSpecs(): CustomerSpec[] {
  const specs: CustomerSpec[] = [
    { size: 'big', type: '機械廠', markup: 1.43, role: 'S1' },
    { size: 'big' },
    { size: 'big' },
    { size: 'big' },
    { size: 'big' },
    { size: 'mid', type: '五金行', termDays: 30, role: 'S2' },
    { size: 'mid', role: 'S3b' },
    { size: 'mid', type: '建材行', role: 'S3c' },
    { size: 'mid', role: 'D4a' },
    { size: 'mid', type: '機械廠', requireStock: true, role: 'D4b' },
    { size: 'mid', leadingZero: true, role: 'D6' },
    { size: 'mid', leadingZero: true },
    { size: 'mid', leadingZero: true },
  ]
  while (specs.length < 23) specs.push({ size: 'mid' })
  specs.push({ size: 'small', leadingZero: true })
  while (specs.length < 32) specs.push({ size: 'small' })
  while (specs.length < 35) specs.push({ size: 'sporadic' })
  return specs
}

/** 主要檔的 35 個法人；partial 檔也用同一批客戶 */
export function buildMainCustomers(rng: Rng): Customer[] {
  const salespeople = buildSalespeople(rng, 4)
  const specs = rng.shuffle(mainCustomerSpecs())
  const customers = buildCustomers(rng, specs, { codePrefix: 'C', salespeople })
  for (const c of customers) {
    if (c.size === 'sporadic') {
      c.activeMonths = rng
        .sample(MAIN_MONTHS, rng.int(1, 2))
        .map((ym) => `${ym.year}-${String(ym.month).padStart(2, '0')}`)
    }
    if (c.role === 'D4a') c.codes.push(`C${String(customers.length + 1).padStart(3, '0')}`)
    if (c.role === 'D4b') c.altName = abbreviatedName(c.name)
  }
  return customers
}

export function byRole(customers: readonly Customer[], role: string): Customer {
  const found = customers.find((c) => c.role === role)
  if (!found) throw new Error(`找不到角色 ${role}`)
  return found
}

function lineMonth(line: Line): string {
  return monthKey(line.order.date)
}

/** 固定品項、每月數量相近的訂單（S1、S2 用） */
function basketOrders(
  ctx: Context,
  customer: Customer,
  basket: readonly { item: Item; qty: number }[],
  splits: readonly (readonly number[])[],
): Line[] {
  const { rng } = ctx
  const lines: Line[] = []
  for (const ym of MAIN_MONTHS) {
    splits.forEach((indexes, i) => {
      const half: [number, number] = i === 0 && splits.length > 1 ? [1, 14] : [15, 28]
      const order = newOrder(
        ctx,
        customer,
        randomBusinessDay(rng, ym, splits.length > 1 ? half : [1, 28]),
      )
      for (const idx of indexes) {
        const { item, qty } = basket[idx]!
        const monthQty = scaleQty(qty, item.unit, 1 + rng.int(-8, 8) / 100)
        lines.push(newLine(order, item, monthQty, priceOf(ctx, customer, item)))
      }
    })
  }
  return lines
}

function margin(lines: readonly Line[]): Big {
  const revenue = lines.reduce((sum, l) => sum.plus(amountOf(l)), new Big(0))
  const cost = lines.reduce((sum, l) => sum.plus(costOf(l)), new Big(0))
  return revenue.minus(cost).div(revenue)
}

function belowCostPrice(rng: Rng, line: Line): string {
  const price = roundPrice(
    new Big(line.item.cost).times(0.85 + rng.int(0, 7) / 100),
    line.item.unit,
  )
  if (!new Big(price).lt(line.item.cost))
    throw new Error(`低於成本價格捨入後不低於成本：${line.item.code}`)
  return price
}

/**
 * S1：10、11 月部分訂單改成促銷價，調整促銷單價讓月毛利率落在目標值。
 * 每月一列壓到低於成本（S3），其他促銷列仍高於成本。
 */
function applyS1Promo(
  rng: Rng,
  monthLines: Line[],
  regular: Set<Line>,
  s3: Line,
  target: number,
  remark: string,
): void {
  s3.price = belowCostPrice(rng, s3)
  const promo = monthLines.filter((l) => !regular.has(l) && l !== s3)
  const cost = monthLines.reduce((sum, l) => sum.plus(costOf(l)), new Big(0))
  const needed = cost.div(1 - target)
  const fixed = [...regular, s3].reduce((sum, l) => sum.plus(amountOf(l)), new Big(0))
  const promoCost = promo.reduce((sum, l) => sum.plus(costOf(l)), new Big(0))
  const factor = needed.minus(fixed).div(promoCost)
  if (factor.lt(1.03) || factor.gt(1.4)) throw new Error(`S1 促銷倍率不合理：${factor.toFixed(3)}`)
  for (const l of promo) l.price = roundPrice(new Big(l.item.cost).times(factor), l.item.unit)
  for (const l of [...promo, s3]) {
    l.remark = remark
    l.tags.add('S1-promo')
  }
  s3.tags.add('S3')
  const actual = margin(monthLines)
  if (actual.minus(target).abs().gt(0.005))
    throw new Error(`S1 毛利率 ${actual.toFixed(4)} 偏離目標 ${target}`)
}

function buildS1(ctx: Context, s1: Customer): Line[] {
  const { rng } = ctx
  const pool = ctx.catalog.filter((item) => item.types.includes('機械廠'))
  // 每列每月約 2.5～3.5 萬元，讓 S1 穩定是營收第一名
  const basket = rng.sample(pool, 5).map((item) => ({
    item,
    qty: scaleQty(1, item.unit, rng.int(25_000, 35_000) / (Number(item.cost) * s1.markup)),
  }))
  const lines = basketOrders(ctx, s1, basket, [
    [0, 1, 2],
    [3, 4],
  ])
  for (const [month, target] of Object.entries(S1_TARGET_MARGIN)) {
    const monthLines = lines.filter((l) => lineMonth(l) === month)
    const total = monthLines.reduce((sum, l) => sum.plus(costOf(l)), new Big(0))
    // 成本由小到大：最小的一列壓到低於成本（S3），接著幾列維持原價，其餘為促銷價。
    // 原價列的成本占比：10 月約三成，11 月約一成，讓促銷倍率維持在成本以上。
    const [s3, ...rest] = [...monthLines].sort((a, b) => costOf(a).cmp(costOf(b)))
    const regularShare = month === '2026-10' ? 0.35 : 0.1
    const regular = new Set<Line>()
    let regularCost = new Big(0)
    for (const l of rest) {
      if (regularCost.plus(costOf(l)).div(total).gt(regularShare)) break
      regular.add(l)
      regularCost = regularCost.plus(costOf(l))
    }
    applyS1Promo(rng, monthLines, regular, s3!, target, PROMO_REMARK[month]!)
  }
  return lines
}

function buildS2(ctx: Context, s2: Customer): Line[] {
  const { rng } = ctx
  const pool = ctx.catalog.filter((item) => item.types.includes('五金行'))
  const basket = rng.sample(pool, 3).map((item) => ({ item, qty: randomQty(rng, item.unit, 1.2) }))
  const lines = basketOrders(ctx, s2, basket, [[0, 1, 2]])
  for (const order of ordersOf(lines)) {
    // 8 月帳款於到期日後約 20 天收款；9～11 月未收
    order.paid =
      lineMonth(lines.find((l) => l.order === order)!) === '2026-08'
        ? addDays(dueDate(order.date, s2.termDays), rng.int(18, 22))
        : null
  }
  for (const l of lines) l.tags.add('keepPayment').add('S2')
  return lines
}

/** S3b：10、11 月各一列低於成本 */
function applyS3b(rng: Rng, lines: Line[], s3b: Customer): void {
  for (const month of ['2026-10', '2026-11']) {
    const line = lines.find((l) => l.order.customer === s3b && lineMonth(l) === month)
    if (!line) throw new Error(`S3b 在 ${month} 沒有訂單`)
    line.price = belowCostPrice(rng, line)
    line.remark = PROMO_REMARK[month]!
    line.tags.add('S3')
  }
}

/** S3c：平常 3.00 的品項，9 月有一列打成 0.30、備註空白；11 月另有一列促銷低於成本 */
function applyS3c(ctx: Context, lines: Line[], s3c: Customer): Line[] {
  const { rng } = ctx
  const item = ctx.catalog.find((i) => i.code === S3_SEPT_ITEM_CODE)!
  const result = lines.filter(
    (l) => !(l.order.customer === s3c && lineMonth(l) === '2026-09' && l.item === item),
  )
  for (const ym of MAIN_MONTHS) {
    const month = `${ym.year}-${String(ym.month).padStart(2, '0')}`
    const monthLines = result.filter((l) => l.order.customer === s3c && lineMonth(l) === month)
    const order = monthLines[0]?.order
    if (!order) throw new Error(`S3c 在 ${month} 沒有訂單`)
    if (month === '2026-09') {
      const line = newLine(order, item, 1000, '0.30')
      line.tags.add('S3')
      result.push(line)
    } else if (!monthLines.some((l) => l.item === item)) {
      result.push(newLine(order, item, randomQty(rng, item.unit, 1), priceOf(ctx, s3c, item)))
    }
  }
  const nov = result.find(
    (l) => l.order.customer === s3c && lineMonth(l) === '2026-11' && l.item !== item,
  )
  if (!nov) throw new Error('S3c 在 11 月沒有其他品項')
  nov.price = belowCostPrice(rng, nov)
  nov.remark = PROMO_REMARK['2026-11']!
  nov.tags.add('S3')
  return result
}

function isPlain(line: Line): boolean {
  return line.order.customer.role === undefined && line.tags.size === 0
}

/** 少數退貨負數列（不落在情境客戶上） */
function addReturns(ctx: Context, lines: Line[], count: number): Line[] {
  const { rng } = ctx
  const candidates = lines.filter((l) => isPlain(l) && l.order.date <= '2026-10-31' && l.qty > 0)
  return rng.sample(candidates, count).map((original) => {
    let date = addDays(original.order.date, rng.int(5, 20))
    if (weekday(date) === 0) date = addDays(date, 1)
    const order = newOrder(ctx, original.order.customer, date)
    order.code = original.order.code
    order.name = original.order.name
    const qty = -scaleQty(original.qty, original.item.unit, 0.1 + rng.int(0, 20) / 100)
    const line = newLine(order, original.item, qty, original.price, rng.pick(RETURN_REMARKS))
    line.tags.add('return').add('keepPayment')
    return line
  })
}

/** 一般客戶少數幾筆小額未收（已到期） */
function markSmallUnpaid(rng: Rng, lines: readonly Line[], count: number): void {
  const candidates = ordersOf(lines).filter((order) => {
    const orderLines = lines.filter((l) => l.order === order)
    const total = orderLines.reduce((sum, l) => sum.plus(amountOf(l)), new Big(0))
    return (
      order.paid !== null &&
      orderLines.every(isPlain) &&
      dueDate(order.date, order.customer.termDays) <= '2026-11-10' &&
      total.lt(5000)
    )
  })
  for (const order of rng.sample(candidates, count)) {
    order.paid = null
    for (const l of lines) if (l.order === order) l.tags.add('smallUnpaid')
  }
}

function revenueByTaxId(lines: readonly Line[]): Map<string, Big> {
  const map = new Map<string, Big>()
  for (const l of lines) {
    const id = l.order.customer.taxId
    map.set(id, (map.get(id) ?? new Big(0)).plus(amountOf(l)))
  }
  return map
}

export interface MainResult {
  csv: Uint8Array
  manifest: Manifest
}

export interface Manifest {
  file: string
  seed: number
  note: string
  rowNumbering: string
  period: { from: string; to: string }
  scenarios: Record<string, unknown>
  dirty: Record<string, unknown>
  other: Record<string, unknown>
  pendingRows: number[]
}

export function buildMain(): MainResult {
  const rng = createRng(MAIN_SEED)
  const customers = buildMainCustomers(rng)
  const ctx = createContext(rng, MAIN_CATALOG)
  const s1 = byRole(customers, 'S1')
  const s2 = byRole(customers, 'S2')
  const s3b = byRole(customers, 'S3b')
  const s3c = byRole(customers, 'S3c')
  setPrice(
    ctx,
    s3c,
    MAIN_CATALOG.find((i) => i.code === S3_SEPT_ITEM_CODE)!,
    '3.00',
  )

  // 1. 一般訂單
  let lines: Line[] = []
  for (const ym of MAIN_MONTHS) {
    for (const c of customers) {
      if (c === s1 || c === s2) continue
      lines.push(...generateMonthOrders(ctx, c, ym))
    }
  }

  // 2. 情境
  lines.push(...buildS1(ctx, s1), ...buildS2(ctx, s2))
  applyS3b(rng, lines, s3b)
  lines = applyS3c(ctx, lines, s3c)

  // 3. D4：重複建檔的第二個代號、名稱的另一種寫法（以訂單為單位）
  for (const order of ordersOf(lines)) {
    const c = order.customer
    if (c.role === 'D4a' && rng.chance(0.5)) order.code = c.codes[1]!
    if (c.role === 'D4b' && rng.chance(0.4)) order.name = c.altName!
  }

  // 4. 偶爾出現的備註
  for (const l of lines)
    if (l.tags.size === 0 && !l.remark && rng.chance(0.08)) l.remark = rng.pick(NORMAL_REMARKS)

  // 5. 退貨與收款
  lines.push(...addReturns(ctx, lines, 5))
  assignPayments(rng, lines, MAIN_EXPORT_DATE)
  markSmallUnpaid(rng, lines, 3)

  // 自我檢查：S1 必須是營收第一名
  const revenue = [...revenueByTaxId(lines.filter((l) => l.qty !== 0))].sort((a, b) =>
    b[1].cmp(a[1]),
  )
  if (revenue[0]?.[0] !== s1.taxId)
    throw new Error(
      `S1 不是營收第一名：${revenue
        .slice(0, 3)
        .map(([id, v]) => `${id}=${v.toFixed(0)}`)
        .join(', ')}；S1=${s1.taxId}`,
    )

  // 6. 排序、編號，轉成字串列
  const sorted = sortAndNumber(lines)
  const records = sorted.map(toRecord)
  const rowNo = (i: number): number => i + 2
  const indexesOf = (pred: (l: Line) => boolean): number[] =>
    sorted.flatMap((l, i) => (pred(l) ? [i] : []))
  const rowsOf = (indexes: Iterable<number>): number[] =>
    [...indexes].sort((a, b) => a - b).map(rowNo)

  // 7. 髒資料
  const role = (l: Line): string | undefined => l.order.customer.role
  const pendingPool = indexesOf((l) => isPlain(l) && l.qty > 0)
  const [d8] = rng.sample(
    pendingPool.filter((i) => lineMonth(sorted[i]!) === '2026-11'),
    1,
  )
  const [d10, ...d7] = rng.sample(
    pendingPool.filter((i) => i !== d8),
    3,
  )
  const pending = new Set([d8!, d10!, ...d7])

  const d6 = byRole(customers, 'D6')
  const d6Rows = indexesOf((l) => l.order.customer === d6)
  for (const i of d6Rows) records[i]![COL.統一編號] = d6.taxId.slice(1)

  for (const i of d7) records[i]![COL.統一編號] = ''

  records[d8!]![COL.單據日期] = '2026/11/31'

  const d10Record = records[d10!]!
  d10Record[COL.數量] = '0'
  d10Record[COL.單價] = ''
  d10Record[COL.未稅金額] = '0'

  const d5 = rng.sample(
    indexesOf((l) => !l.tags.has('S3') && !l.tags.has('return')).filter((i) => !pending.has(i)),
    8,
  )
  for (const i of d5) records[i]![COL.單價] = ''

  const notPending = records.map((_, i) => i).filter((i) => !pending.has(i))
  const returnRows = indexesOf((l) => l.tags.has('return'))
  const fullwidth = [
    returnRows[0]!,
    ...rng.sample(
      notPending.filter((i) => i !== returnRows[0]),
      9,
    ),
  ]
  for (const i of fullwidth) records[i]![COL.數量] = toFullwidth(records[i]![COL.數量]!)

  const thousands = notPending.filter(
    (i) => new Big(records[i]![COL.未稅金額]!).abs().gte(1000) && rng.chance(0.15),
  )
  for (const i of thousands) records[i]![COL.未稅金額] = withThousands(records[i]![COL.未稅金額]!)

  const dateCandidates = notPending.filter((i) => i !== d8)
  const roc = dateCandidates.filter(() => rng.chance(0.2))
  const dash = rng.sample(
    dateCandidates.filter((i) => !roc.includes(i)),
    5,
  )
  for (const i of roc) rocDates(records[i]!)
  for (const i of dash) dashDates(records[i]!)

  const blankContact = records.map((_, i) => i).filter(() => rng.chance(0.08))
  const blankEmail = records.map((_, i) => i).filter(() => rng.chance(0.08))
  for (const i of blankContact) records[i]![COL.聯絡人] = ''
  for (const i of blankEmail) records[i]![COL.Email] = ''

  const d4a = byRole(customers, 'D4a')
  const d4b = byRole(customers, 'D4b')
  const customerInfo = (c: Customer) => ({ customerCodes: c.codes, taxId: c.taxId, name: c.name })

  const manifest: Manifest = {
    file: 'erp-orders.csv',
    seed: MAIN_SEED,
    note: '只記錄埋了什麼、埋在哪幾列；不記錄由程式算出的預期數字。說明見 data/docs/mock-data.md。',
    rowNumbering: 'CSV 檔案的實際行號，欄名列為第 1 行',
    period: { from: '2026-08', to: '2026-11' },
    scenarios: {
      S1: {
        description: '大客戶毛利率下滑：10、11 月部分訂單為促銷價',
        ...customerInfo(s1),
        promoRows: rowsOf(indexesOf((l) => l.tags.has('S1-promo'))),
      },
      S2: {
        description: '付款逐月變慢：8 月到期後約 20 天收款，9～11 月收款日期空白',
        ...customerInfo(s2),
        termDays: s2.termDays,
        latePaidRows: rowsOf(indexesOf((l) => role(l) === 'S2' && l.order.paid !== null)),
        unpaidRows: rowsOf(indexesOf((l) => role(l) === 'S2' && l.order.paid === null)),
      },
      S3: {
        description: '低於成本的訂單（數量 > 0 且未稅金額 < 數量×單位成本）',
        customers: [s1, s3b, s3c].map(customerInfo),
        rows: rowsOf(indexesOf((l) => l.tags.has('S3'))),
        septemberRow: rowsOf(indexesOf((l) => l.tags.has('S3') && lineMonth(l) === '2026-09')),
      },
    },
    dirty: {
      D1: { description: 'UTF-8 with BOM' },
      D2: { description: '民國年與西元年混用', rocRows: rowsOf(roc), dashRows: rowsOf(dash) },
      D3: {
        description: '全形數字與千分位',
        fullwidthQtyRows: rowsOf(fullwidth),
        thousandsAmountRows: rowsOf(thousands),
      },
      D4: {
        description: '同統編、不同代號或名稱',
        multipleCodes: { taxId: d4a.taxId, customerCodes: d4a.codes },
        multipleNames: { taxId: d4b.taxId, names: [d4b.name, d4b.altName] },
      },
      D5: { description: '單價空白', rows: rowsOf(d5) },
      D6: {
        description: '統編 7 碼：以 0 開頭的統編在所有列都少了前導零',
        originalTaxId: d6.taxId,
        taxIdInFile: d6.taxId.slice(1),
        customerCodes: d6.codes,
        rows: rowsOf(d6Rows),
      },
      D7: { description: '統編空白', rows: rowsOf(d7) },
      D8: { description: '單據日期無法解析（2026/11/31）', rows: rowsOf([d8!]) },
      D9: {
        description: '非必要欄位空白',
        blankContactRows: rowsOf(blankContact),
        blankEmailRows: rowsOf(blankEmail),
      },
      D10: { description: '單價空白且數量為 0（ERP 已取消但未刪除的明細）', rows: rowsOf([d10!]) },
    },
    other: {
      returnRows: rowsOf(returnRows),
      smallUnpaidRows: rowsOf(indexesOf((l) => l.tags.has('smallUnpaid'))),
      leadingZeroTaxIds: customers.filter((c) => c.taxId.startsWith('0')).map((c) => c.taxId),
    },
    pendingRows: rowsOf(pending),
  }

  return { csv: utf8(toCsv(records, { bom: true })), manifest }
}
