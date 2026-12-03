/**
 * 假名代號（spec/06「假名代號」）。
 */
import { describe, expect, it } from 'vitest'
import { cleanRecords } from '@/clean'
import { loadSample } from '@/clean/__tests__/helpers'
import { loadCalcCheck, row } from '@/calc/__tests__/helpers'
import { assignCodes } from '../pseudonym'

describe('假名代號', () => {
  it('[PKG-01] 同一統編對應同一代號，名稱併入', () => {
    const { rows } = cleanRecords(loadSample('main/erp-orders.csv'))
    const codes = assignCodes(rows)
    const merged = rows.filter((r) => r.taxId === '11221451')
    expect(new Set(merged.map((r) => r.customerCode))).toEqual(new Set(['C003', 'C036']))
    expect(codes.list.filter((c) => c.code === codes.byTaxId.get('11221451'))).toHaveLength(1)
    expect(codes.list).toHaveLength(new Set(rows.map((r) => r.taxId)).size)
  })

  it('[PKG-02] 依整份檔案的收入由大到小編號', () => {
    const codes = assignCodes(loadCalcCheck())
    expect(codes.list).toEqual([
      { code: 'K01', name: '甲測試五金行' },
      { code: 'K02', name: '乙測試機械有限公司' },
      { code: 'K03', name: '丙測試建材行' },
    ])
  })

  it('收入相同時依統一編號字串排序', () => {
    const codes = assignCodes([
      row({ taxId: '22222222', customerName: '乙', amount: '100' }),
      row({ taxId: '11111111', customerName: '甲', amount: '100' }),
      row({ taxId: '33333333', customerName: '丙', amount: '100.5' }),
    ])
    expect(codes.list.map((c) => c.name)).toEqual(['丙', '甲', '乙'])
  })

  it('名稱全部空白時改用客戶代號，多種寫法以「 / 」串接', () => {
    const codes = assignCodes([
      row({ taxId: '11111111', customerName: '', customerCode: 'C009' }),
      row({ taxId: '22222222', customerName: '甲', amount: '0' }),
      row({ taxId: '22222222', customerName: '甲公司', amount: '0' }),
      row({ taxId: '22222222', customerName: '甲', amount: '0' }),
    ])
    expect(codes.list.map((c) => c.name)).toEqual(['C009', '甲 / 甲公司'])
  })

  it('超過 99 家時代號為 3 位數', () => {
    const rows = Array.from({ length: 100 }, (_, i) =>
      row({ taxId: String(10000000 + i), amount: String(1000 - i) }),
    )
    const codes = assignCodes(rows)
    expect(codes.list[0]!.code).toBe('K001')
    expect(codes.list[99]!.code).toBe('K100')
  })
})
