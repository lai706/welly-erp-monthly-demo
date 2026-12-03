/**
 * variant/：欄位相同、內容不同的示範檔（data/docs/samples.md）。
 */
import iconv from 'iconv-lite'
import Big from 'big.js'
import { MAIN_CATALOG, VARIANT_B_CATALOG } from './catalog'
import { COL, toCsv, utf8 } from './lib/csv'
import type { YearMonth } from './lib/dates'
import { rocDates, toFullwidth, withThousands } from './lib/dirty'
import {
  assignPayments,
  buildCustomers,
  buildSalespeople,
  createContext,
  generateMonthOrders,
  sortAndNumber,
  takeOrders,
  toRecord,
  type CustomerSpec,
  type Line,
} from './lib/model'
import { createRng } from './lib/rng'
import { buildMainCustomers, MAIN_SEED } from './main'

export const VARIANT_B_SEED = 20260501
export const BIG5_SEED = 20261001
export const PARTIAL_SEED = 20261201

function specs(counts: Partial<Record<CustomerSpec['size'], number>>): CustomerSpec[] {
  return Object.entries(counts).flatMap(([size, n]) =>
    Array.from({ length: n }, () => ({ size: size as CustomerSpec['size'] })),
  )
}

/** 另一個種子：客戶、品項不同，2026/05～07，無 BOM、無業務情境，只有自動修正類的髒資料 */
export function buildVariantB(): Uint8Array {
  const rng = createRng(VARIANT_B_SEED)
  const salespeople = buildSalespeople(rng, 3)
  const customers = buildCustomers(rng, rng.shuffle(specs({ big: 3, mid: 12, small: 5 })), {
    codePrefix: 'K',
    salespeople,
  })
  const ctx = createContext(rng, VARIANT_B_CATALOG)
  const months: YearMonth[] = [5, 6, 7].map((month) => ({ year: 2026, month }))
  const lines: Line[] = []
  for (const ym of months) for (const c of customers) lines.push(...generateMonthOrders(ctx, c, ym))
  assignPayments(rng, lines, '2026-07-31')
  const records = sortAndNumber(lines).map(toRecord)

  for (const record of records) if (rng.chance(0.15)) rocDates(record)
  for (const record of rng.sample(records, 5)) record[COL.數量] = toFullwidth(record[COL.數量]!)
  for (const record of records) {
    const amount = record[COL.未稅金額]!
    if (new Big(amount).abs().gte(1000) && rng.chance(0.1))
      record[COL.未稅金額] = withThousands(amount)
  }
  return utf8(toCsv(records))
}

/** 約 20 筆，Big5 編碼 */
export function buildBig5(): Uint8Array {
  const rng = createRng(BIG5_SEED)
  const salespeople = buildSalespeople(rng, 2)
  const customers = buildCustomers(rng, specs({ mid: 8 }), { codePrefix: 'C', salespeople })
  const ctx = createContext(rng, MAIN_CATALOG)
  const lines = customers.flatMap((c) => generateMonthOrders(ctx, c, { year: 2026, month: 10 }))
  const picked = takeOrders(rng, lines, 20)
  assignPayments(rng, picked, '2026-11-30')
  const text = toCsv(sortAndNumber(picked).map(toRecord))
  const bytes = iconv.encode(text, 'big5')
  if (iconv.decode(bytes, 'big5') !== text)
    throw new Error('Big5 編碼後無法還原，有字元不在 Big5 字集內')
  return new Uint8Array(bytes)
}

/** 只有 2026/12/1～12/6，約 30 筆；沿用主要檔的客戶 */
export function buildPartial(): Uint8Array {
  const customers = buildMainCustomers(createRng(MAIN_SEED))
  const rng = createRng(PARTIAL_SEED)
  const ctx = createContext(rng, MAIN_CATALOG)
  const lines = customers.flatMap((c) =>
    generateMonthOrders(ctx, c, { year: 2026, month: 12 }, [1, 6]),
  )
  const picked = takeOrders(rng, lines, 30)
  assignPayments(rng, picked, '2026-12-06')
  return utf8(toCsv(sortAndNumber(picked).map(toRecord), { bom: true }))
}

/**
 * 十幾筆、數字可用計算機驗算的手寫資料。預設基準日為 2026/11/30（最晚單據日期所在月份的月底）。
 * 預期數字與使用者核對口徑後，手算填入 data/docs/samples.md §calc-check。
 */
export function buildCalcCheck(): Uint8Array {
  const A = [
    'T001',
    '甲測試五金行',
    '12345678',
    '王測試',
    '02-12345678',
    'buyer@test-a.example',
    '臺北市測試區螺旋路 1 號',
    '業務甲',
  ]
  const B = [
    'T002',
    '乙測試機械有限公司',
    '23456789',
    '李測試',
    '04-23456789',
    'buyer@test-b.example',
    '臺中市測試區墊圈街 2 號',
    '業務甲',
  ]
  const C = [
    'T003',
    '丙測試建材行',
    '34567890',
    '陳測試',
    '07-34567890',
    'buyer@test-c.example',
    '高雄市測試區六角路 3 號',
    '業務乙',
  ]
  const BOLT = ['CK-BOLT', '測試螺栓', '支']
  const NUT = ['CK-NUT', '測試螺帽', '盒']
  type Party = typeof A
  type Product = typeof BOLT
  const row = (
    date: string,
    orderNo: string,
    party: Party,
    product: Product,
    qty: string,
    price: string,
    cost: string,
    amount: string,
    due: string,
    paid: string,
    remark: string,
  ): string[] => {
    const [code, name, taxId, contact, phone, email, addr, sales] = party
    const [itemCode, itemName, unit] = product
    return [
      date,
      orderNo,
      code!,
      name!,
      taxId!,
      contact!,
      phone!,
      email!,
      addr!,
      sales!,
      itemCode!,
      itemName!,
      qty,
      unit!,
      price,
      cost,
      amount,
      due,
      paid,
      remark,
    ]
  }
  const rows = [
    // 甲（月結 30）
    row(
      '2026/09/05',
      'CK0001',
      A,
      BOLT,
      '1000',
      '2',
      '1.5',
      '2000',
      '2026/10/30',
      '2026/10/28',
      '已收款',
    ),
    row(
      '2026/09/20',
      'CK0002',
      A,
      BOLT,
      '500',
      '2',
      '1.5',
      '1000',
      '2026/10/30',
      '',
      '到期日早於基準日',
    ),
    row(
      '2026/10/08',
      'CK0003',
      A,
      BOLT,
      '400',
      '2.5',
      '1.5',
      '1000',
      '2026/11/30',
      '',
      '到期日等於基準日',
    ),
    row('2026/10/15', 'CK0004', A, BOLT, '-100', '2', '1.5', '-200', '2026/11/30', '', '退貨'),
    row(
      '2026/11/02',
      'CK0005',
      A,
      BOLT,
      '1000',
      '0.5',
      '0.35',
      '500',
      '2026/12/30',
      '',
      '單位成本帶小數',
    ),
    // 乙（月結 60）
    row(
      '2026/09/10',
      'CK0006',
      B,
      NUT,
      '200',
      '5',
      '3',
      '1000',
      '2026/11/29',
      '',
      '到期日為基準日前一天',
    ),
    row(
      '2026/09/25',
      'CK0007',
      B,
      NUT,
      '100',
      '',
      '3',
      '600',
      '2026/11/29',
      '2026/11/20',
      '單價空白，回推',
    ),
    row(
      '2026/10/12',
      'CK0008',
      B,
      NUT,
      '300',
      '',
      '3',
      '1000',
      '2026/12/29',
      '',
      '單價空白，回推除不盡',
    ),
    row('2026/11/05', 'CK0009', B, NUT, '100', '2', '3', '200', '2027/01/29', '', '低於成本'),
    // 丙（月結 30）
    row(
      '2026/09/15',
      'CK0010',
      C,
      BOLT,
      '400',
      '2',
      '1.5',
      '800',
      '2026/10/30',
      '2026/12/03',
      '收款日期晚於基準日',
    ),
    row('2026/10/03', 'CK0011', C, NUT, '50', '10', '8', '500', '2026/11/30', '2026/11/25', ''),
    row(
      '2026/10/20',
      'CK0012',
      C,
      NUT,
      '-50',
      '10',
      '8',
      '-500',
      '2026/11/30',
      '',
      '全數退貨，當月收入為零',
    ),
    row('2026/11/30', 'CK0013', C, NUT, '50', '10', '8', '500', '2026/12/30', '', '最晚單據日期'),
  ]
  return utf8(toCsv(rows))
}
