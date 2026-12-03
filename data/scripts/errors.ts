/**
 * errors/：每份只放一種狀況，每份 3～5 筆（data/docs/samples.md）。
 */
import { COL, HEADER, toCsv, utf8 } from './lib/csv'

/** 三筆正常資料，各錯誤檔在這之上只改一個地方 */
function baseRows(): string[][] {
  const party = [
    'E001',
    '錯誤示範五金行',
    '24681357',
    '張示範',
    '03-24681357',
    'buyer@sample-e.example',
    '桃園市範例區扳手路 8 號',
    '業務丙',
  ]
  return [
    [
      '2026/10/01',
      'ER0001',
      ...party,
      'HB-M6020-ZN',
      '六角螺栓 M6×20 鍍鋅',
      '1000',
      '支',
      '0.5',
      '0.35',
      '500',
      '2026/11/30',
      '2026/11/28',
      '',
    ],
    [
      '2026/10/02',
      'ER0002',
      ...party,
      'NT-M8-ZN-BX',
      '六角螺帽 M8 鍍鋅（500入）',
      '10',
      '盒',
      '300',
      '210',
      '3000',
      '2026/11/30',
      '',
      '',
    ],
    [
      '2026/10/03',
      'ER0003',
      ...party,
      'TB-M16-RAW',
      '牙條 M16 毛胚',
      '50',
      'kg',
      '70',
      '48.6',
      '3500',
      '2026/11/30',
      '',
      '',
    ],
  ]
}

function withChange(row: number, col: number, value: string): string[][] {
  const rows = baseRows()
  rows[row]![col] = value
  return rows
}

export function buildErrors(): { name: string; bytes: Uint8Array }[] {
  const wrongName = HEADER.map((h) => (h === '客戶代號' ? '客戶編號' : h))
  const wrongOrder = [...HEADER]
  ;[wrongOrder[COL.單價], wrongOrder[COL.單位成本]] = [HEADER[COL.單位成本], HEADER[COL.單價]]

  const taxIdFormat = baseRows()
  taxIdFormat[0]![COL.統一編號] = '2468135'
  taxIdFormat[1]![COL.統一編號] = 'A2468135'

  // 第 2 列併入 ER0001，單據日期、收款日期相同，只有到期日不同（CALC-26）
  const orderDatesMismatch = baseRows()
  orderDatesMismatch[1]![COL.單據日期] = orderDatesMismatch[0]![COL.單據日期]!
  orderDatesMismatch[1]![COL.訂單單號] = 'ER0001'
  orderDatesMismatch[1]![COL.帳款到期日] = '2026/10/31'
  orderDatesMismatch[1]![COL.收款日期] = orderDatesMismatch[0]![COL.收款日期]!
  const files: [string, string][] = [
    ['empty.csv', ''],
    ['header-only.csv', toCsv([])],
    ['header-wrong-name.csv', toCsv(baseRows(), { header: wrongName })],
    [
      'header-wrong-order.csv',
      toCsv(
        baseRows().map((r) => {
          ;[r[COL.單價], r[COL.單位成本]] = [r[COL.單位成本]!, r[COL.單價]!]
          return r
        }),
        { header: wrongOrder },
      ),
    ],
    ['taxid-blank.csv', toCsv(withChange(1, COL.統一編號, ''))],
    ['taxid-format.csv', toCsv(taxIdFormat)],
    ['date-invalid.csv', toCsv(withChange(1, COL.單據日期, '2026/02/30'))],
    ['payment-date-invalid.csv', toCsv(withChange(0, COL.收款日期, '2026/13/05'))],
    ['number-invalid.csv', toCsv(withChange(1, COL.數量, '10箱'))],
    ['order-dates-mismatch.csv', toCsv(orderDatesMismatch)],
    [
      'price-blank-qty-zero.csv',
      toCsv(
        baseRows().map((r, i) =>
          i === 1
            ? r.map((v, c) =>
                c === COL.數量 || c === COL.未稅金額 ? '0' : c === COL.單價 ? '' : v,
              )
            : r,
        ),
      ),
    ],
  ]
  return files.map(([name, text]) => ({ name, bytes: utf8(text) }))
}
