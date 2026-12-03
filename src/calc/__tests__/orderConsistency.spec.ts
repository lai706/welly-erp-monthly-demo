import { describe, expect, it } from 'vitest'
import { INCONSISTENT_ORDER_REASON, splitInconsistentOrders } from '../orderConsistency'
import { row } from './helpers'

describe('同一訂單單號的帳款日期一致性', () => {
  it('[CALC-26] 同一訂單單號的到期日或收款日期不一致時列為待處理', () => {
    const a = row({ orderNo: 'SO0002', dueDate: '2026-10-30' })
    const b = row({ orderNo: 'SO0002', dueDate: '2026-11-30' })
    const ok = row({ orderNo: 'SO0009', dueDate: '2026-11-30' })
    const result = splitInconsistentOrders([a, ok, b])
    expect(result.rows).toEqual([ok])
    expect(result.pending).toEqual([
      { rowNo: a.rowNo, orderNo: 'SO0002', reason: INCONSISTENT_ORDER_REASON },
      { rowNo: b.rowNo, orderNo: 'SO0002', reason: INCONSISTENT_ORDER_REASON },
    ])
    expect(INCONSISTENT_ORDER_REASON).toBe('同一訂單的帳款到期日或收款日期不一致')
  })

  it('收款日期一列空白、一列有值也算不一致', () => {
    const result = splitInconsistentOrders([
      row({ orderNo: 'SO1', paidDate: '2026-11-01' }),
      row({ orderNo: 'SO1', paidDate: null }),
    ])
    expect(result.rows).toEqual([])
    expect(result.pending).toHaveLength(2)
  })

  it('日期一致的多列明細照常保留', () => {
    const rows = [
      row({ orderNo: 'SO1', dueDate: '2026-11-30', paidDate: null }),
      row({ orderNo: 'SO1', dueDate: '2026-11-30', paidDate: null }),
    ]
    expect(splitInconsistentOrders(rows)).toEqual({ rows, pending: [] })
  })
})
