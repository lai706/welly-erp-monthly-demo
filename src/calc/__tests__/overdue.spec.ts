import { describe, expect, it } from 'vitest'
import { computeOverdue } from '../overdue'
import { row } from './helpers'

const BASE = '2026-11-30'

const orderNos = (result: ReturnType<typeof computeOverdue>) => result.orders.map((o) => o.orderNo)

describe('逾期', () => {
  it('[CALC-20] 到期日早於基準日且未收款為逾期', () => {
    const result = computeOverdue(
      [row({ orderNo: 'CK0002', dueDate: '2026-10-30', paidDate: null, amount: '1000' })],
      [],
      BASE,
    )
    expect(result.orders).toHaveLength(1)
    expect(result.orders[0]!.days).toBe(31)
    expect(result.orders[0]!.amount.toString()).toBe('1000')
  })

  it('[CALC-21] 到期日等於基準日不算逾期', () => {
    expect(
      orderNos(
        computeOverdue([row({ orderNo: 'CK0003', dueDate: BASE, amount: '1000' })], [], BASE),
      ),
    ).toEqual([])
  })

  it('[CALC-22] 收款日期晚於基準日視為未收', () => {
    const result = computeOverdue(
      [row({ orderNo: 'CK0010', dueDate: '2026-10-30', paidDate: '2026-12-03', amount: '800' })],
      [],
      BASE,
    )
    expect(orderNos(result)).toEqual(['CK0010'])
    expect(result.orders[0]!.days).toBe(31)
  })

  it('[CALC-23] 基準日前已收款不算逾期', () => {
    expect(
      orderNos(
        computeOverdue(
          [
            row({
              orderNo: 'CK0007',
              dueDate: '2026-11-29',
              paidDate: '2026-11-20',
              amount: '600',
            }),
          ],
          [],
          BASE,
        ),
      ),
    ).toEqual([])
  })

  it('收款日期等於基準日視為已收', () => {
    expect(
      orderNos(
        computeOverdue(
          [row({ orderNo: 'SO1', dueDate: '2026-11-01', paidDate: BASE, amount: '600' })],
          [],
          BASE,
        ),
      ),
    ).toEqual([])
  })

  it('[CALC-24] 合計不是正數的訂單不算應收', () => {
    expect(
      orderNos(
        computeOverdue(
          [row({ orderNo: 'CK0004', dueDate: '2026-10-30', amount: '-200', qty: '-100' })],
          [],
          BASE,
        ),
      ),
    ).toEqual([])
  })

  it('[CALC-25] 同一訂單單號的多列明細合計為一筆帳款', () => {
    const result = computeOverdue(
      [
        row({ orderNo: 'SO0001', dueDate: '2026-10-31', amount: '3000' }),
        row({ orderNo: 'SO0001', dueDate: '2026-10-31', amount: '2000' }),
      ],
      [],
      BASE,
    )
    expect(orderNos(result)).toEqual(['SO0001'])
    expect(result.orders[0]!.amount.toString()).toBe('5000')
    expect(result.total.toString()).toBe('5000')
  })

  it('[CALC-27] 訂單部分明細待處理時只彙總有效列並附註', () => {
    const result = computeOverdue(
      [
        row({ orderNo: 'SO0003', dueDate: '2026-10-31', amount: '100' }),
        row({ orderNo: 'SO0003', dueDate: '2026-10-31', amount: '200' }),
      ],
      [
        { rowNo: 52, orderNo: 'SO0003', customerName: '', issues: [] },
        { rowNo: 50, orderNo: 'SO0003', customerName: '', issues: [] },
        { rowNo: 51, orderNo: 'SO0004', customerName: '', issues: [] },
      ],
      BASE,
    )
    expect(result.orders[0]!.amount.toString()).toBe('300')
    expect(result.orders[0]!.pendingLines.map((p) => p.rowNo)).toEqual([50, 52])
  })

  it('沒有待處理明細的訂單不加附註', () => {
    const result = computeOverdue(
      [row({ orderNo: 'SO9', dueDate: '2026-10-31', amount: '100' })],
      [{ rowNo: 50, orderNo: 'SO8', customerName: '', issues: [] }],
      BASE,
    )
    expect(result.orders[0]!.pendingLines).toEqual([])
  })

  it('依逾期天數由多到少排序，天數相同依單號', () => {
    const result = computeOverdue(
      [
        row({ orderNo: 'B', dueDate: '2026-11-29', amount: '1' }),
        row({ orderNo: 'C', dueDate: '2026-10-30', amount: '1' }),
        row({ orderNo: 'A', dueDate: '2026-10-30', amount: '1' }),
      ],
      [],
      BASE,
    )
    expect(orderNos(result)).toEqual(['A', 'C', 'B'])
  })
})
