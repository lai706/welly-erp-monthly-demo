/**
 * 清洗模組：spec/03 場景的資料部分（畫面敘述待畫面實作時以元件測試補上）。
 */
import { describe, expect, it } from 'vitest'
import { computeMonthlyReport } from '@/calc'
import { cleanRecords } from '../index'
import { loadManifest, loadSample, record } from './helpers'

const dirty = loadManifest().dirty
const rowsOf = (key: string, field = 'rows') => dirty[key]![field] as number[]

describe('主要示範檔 main/erp-orders.csv', () => {
  const result = cleanRecords(loadSample('main/erp-orders.csv'))
  const pendingRowNos = [...rowsOf('D7'), ...rowsOf('D8'), ...rowsOf('D10')].sort((a, b) => a - b)

  it('[CLEAN-01] 404 列，待處理 4 列，警告 1 家', () => {
    expect(result.totalRows).toBe(404)
    expect(result.pending.map((p) => p.rowNo)).toEqual(pendingRowNos)
    expect(result.rows).toHaveLength(400)
    expect(result.warnings).toHaveLength(1)
  })

  it('[CLEAN-01] 待處理列的原因', () => {
    const byRow = new Map(result.pending.map((p) => [p.rowNo, p.issues]))
    for (const rowNo of rowsOf('D7')) {
      expect(byRow.get(rowNo)).toEqual([{ field: '統一編號', raw: '', reason: '統一編號空白' }])
    }
    expect(byRow.get(rowsOf('D8')[0]!)).toEqual([
      { field: '單據日期', raw: '2026/11/31', reason: '日期不存在' },
    ])
    expect(byRow.get(rowsOf('D10')[0]!)).toEqual([
      { field: '單價', raw: '', reason: '單價空白且數量為 0，無法回推單價' },
    ])
  })

  it('[CLEAN-04] 不驗證檢查碼：8 碼統編都不警告，只有 7 碼那家', () => {
    expect(result.warnings).toEqual([
      {
        taxId: '1979728',
        customerName: expect.any(String),
        message: '統一編號只有 7 碼，可能經 Excel 存檔遺失前導零',
        rowCount: rowsOf('D6').length,
      },
    ])
  })

  it('[CLEAN-11] 格式修正包含四種類別，列數與埋入的髒資料一致', () => {
    const notPending = (rows: number[]) => rows.filter((r) => !pendingRowNos.includes(r)).length
    expect(result.fixes.map((f) => [f.kind, f.rowCount])).toEqual([
      ['民國年轉西元', notPending(rowsOf('D2', 'rocRows'))],
      ['全形數字轉半形', notPending(rowsOf('D3', 'fullwidthQtyRows'))],
      ['去除千分位', notPending(rowsOf('D3', 'thousandsAmountRows'))],
      ['單價回推', notPending(rowsOf('D5'))],
    ])
    expect(result.fixes[0]!.example).toEqual({ before: '115/08/04', after: '2026-08-04' })
    expect(result.fixes[2]!.example).toEqual({ before: '9,802', after: '9802' })
    expect(result.fixes[1]!.example).toEqual({ before: '－４', after: '-4' })
    expect(result.fixes[3]!.example.before).toBe('')
    expect(result.fixes[3]!.example.after).toMatch(/^\d+\.\d{2}$/)
  })

  it('[CLEAN-11] 有任一格式修正的列數', () => {
    const fixed = new Set(
      [
        ...rowsOf('D2', 'rocRows'),
        ...rowsOf('D3', 'fullwidthQtyRows'),
        ...rowsOf('D3', 'thousandsAmountRows'),
        ...rowsOf('D5'),
      ].filter((r) => !pendingRowNos.includes(r)),
    )
    expect(result.fixedRowCount).toBe(fixed.size)
  })

  it('[CLEAN-11] 同一公司合併列出多種名稱與多個客戶代號', () => {
    const names = dirty.D4!.multipleNames as { taxId: string; names: string[] }
    const codes = dirty.D4!.multipleCodes as { taxId: string; customerCodes: string[] }
    expect(result.merges.map((m) => m.taxId).sort()).toEqual([codes.taxId, names.taxId].sort())
    const byName = result.merges.find((m) => m.taxId === names.taxId)!
    expect([...byName.names].sort()).toEqual([...names.names].sort())
    const byCode = result.merges.find((m) => m.taxId === codes.taxId)!
    expect([...byCode.codes].sort()).toEqual(codes.customerCodes)
  })

  it('日期區間取有效列', () => {
    expect(result.dateRange).toEqual({ earliest: '2026-08-04', latest: '2026-11-30' })
  })

  it('品名帶入 CleanRow', () => {
    expect(result.rows[0]!.productName).toBe('六角螺栓 M12×50 熱浸鍍鋅')
  })
})

describe('errors/ 示範檔', () => {
  it('[CLEAN-02] 統一編號空白列為待處理，不顯示原始值；未計入金額', () => {
    const result = cleanRecords(loadSample('errors/taxid-blank.csv'))
    expect(result.pending).toEqual([
      {
        rowNo: 3,
        orderNo: 'ER0002',
        customerName: '錯誤示範五金行',
        issues: [{ field: '統一編號', raw: '', reason: '統一編號空白' }],
      },
    ])
    expect(result.excludedAmount).toBe('3000')
  })

  it('[CLEAN-03] 統一編號格式不符為警告，以公司為單位', () => {
    const result = cleanRecords(loadSample('errors/taxid-format.csv'))
    expect(result.pending).toEqual([])
    expect(result.warnings).toEqual([
      {
        taxId: '2468135',
        customerName: '錯誤示範五金行',
        message: '統一編號只有 7 碼，可能經 Excel 存檔遺失前導零',
        rowCount: 1,
      },
      {
        taxId: 'A2468135',
        customerName: '錯誤示範五金行',
        message: '統一編號不是 8 碼數字',
        rowCount: 1,
      },
    ])
  })

  it('[CLEAN-05] 日期不存在列為待處理', () => {
    const result = cleanRecords(loadSample('errors/date-invalid.csv'))
    expect(result.pending.map((p) => [p.rowNo, p.issues])).toEqual([
      [3, [{ field: '單據日期', raw: '2026/02/30', reason: '日期不存在' }]],
    ])
  })

  it('[CLEAN-06] 收款日期無法解析時列為待處理，不計入逾期', () => {
    const result = cleanRecords(loadSample('errors/payment-date-invalid.csv'))
    expect(result.pending.map((p) => [p.rowNo, p.issues])).toEqual([
      [2, [{ field: '收款日期', raw: '2026/13/05', reason: '日期不存在' }]],
    ])
    const report = computeMonthlyReport(result, '2026-12-31')
    expect(report.overdue.orders.map((o) => o.orderNo)).not.toContain('ER0001')
  })

  it('[CLEAN-07] 數字欄位轉換後仍不是數字', () => {
    const result = cleanRecords(loadSample('errors/number-invalid.csv'))
    expect(result.pending.map((p) => [p.rowNo, p.issues])).toEqual([
      [3, [{ field: '數量', raw: '10箱', reason: '不是數字' }]],
    ])
    expect(result.excludedAmount).toBe('3000')
  })

  it('[CLEAN-08] 單價空白且數量為 0', () => {
    const result = cleanRecords(loadSample('errors/price-blank-qty-zero.csv'))
    expect(result.pending.map((p) => [p.rowNo, p.issues])).toEqual([
      [3, [{ field: '單價', raw: '', reason: '單價空白且數量為 0，無法回推單價' }]],
    ])
    expect(result.fixes).toEqual([])
  })

  it('[CLEAN-09][CALC-26] 同一訂單的帳款到期日不一致，該單號每一列都待處理', () => {
    const result = cleanRecords(loadSample('errors/order-dates-mismatch.csv'))
    expect(result.pending.map((p) => [p.rowNo, p.orderNo, p.issues])).toEqual([
      [
        2,
        'ER0001',
        [{ field: '帳款到期日', raw: '2026/11/30', reason: '同一訂單的帳款到期日不一致' }],
      ],
      [
        3,
        'ER0001',
        [{ field: '帳款到期日', raw: '2026/10/31', reason: '同一訂單的帳款到期日不一致' }],
      ],
    ])
    expect(result.rows.map((r) => r.orderNo)).toEqual(['ER0003'])
  })
})

describe('逐列規則', () => {
  it('[CLEAN-10] 一列有多個問題時全部列出，依欄位順序', () => {
    const result = cleanRecords([record(2, { 數量: '10箱', 單據日期: '2026/02/30' })])
    expect(result.pending).toHaveLength(1)
    expect(result.pending[0]!.issues).toEqual([
      { field: '單據日期', raw: '2026/02/30', reason: '日期不存在' },
      { field: '數量', raw: '10箱', reason: '不是數字' },
    ])
  })

  it('[CLEAN-10] 單號日期不一致與其他問題一起列出', () => {
    const result = cleanRecords([
      record(2, { 訂單單號: 'SO9', 數量: '' }),
      record(3, { 訂單單號: 'SO9', 收款日期: '2026/11/05' }),
    ])
    expect(result.pending.map((p) => p.issues)).toEqual([
      [
        { field: '數量', raw: '', reason: '必要欄位空白' },
        { field: '收款日期', raw: '', reason: '同一訂單的收款日期不一致' },
      ],
      [{ field: '收款日期', raw: '2026/11/05', reason: '同一訂單的收款日期不一致' }],
    ])
  })

  it('[CLEAN-10] 單號不一致的問題與前面欄位的問題交錯時，仍依欄位順序排列', () => {
    const result = cleanRecords([
      record(2, { 訂單單號: 'SO9', 帳款到期日: '2026/10/31', 收款日期: '2026/13/05' }),
      record(3, { 訂單單號: 'SO9' }),
    ])
    expect(result.pending[0]!.issues.map((i) => [i.field, i.reason])).toEqual([
      ['帳款到期日', '同一訂單的帳款到期日不一致'],
      ['收款日期', '日期不存在'],
    ])
  })

  it('[CLEAN-11] 合併的名稱與代號依出現次數由多到少，同次數依第一次出現', () => {
    const result = cleanRecords([
      record(2, { 客戶名稱: '乙寫法', 客戶代號: 'T002' }),
      record(3, { 客戶名稱: '甲寫法' }),
      record(4, { 客戶名稱: '甲寫法' }),
      record(5, { 客戶名稱: '丙寫法' }),
    ])
    expect(result.merges).toEqual([
      { taxId: '12345678', names: ['甲寫法', '乙寫法', '丙寫法'], codes: ['T001', 'T002'] },
    ])
  })

  it('[CALC-26] 收款日期一列空白、一列有值也算不一致；民國年與西元年寫法不同但日期相同則一致', () => {
    const result = cleanRecords([
      record(2, { 訂單單號: 'SO1', 帳款到期日: '115/11/30' }),
      record(3, { 訂單單號: 'SO1', 帳款到期日: '2026-11-30' }),
      record(4, { 訂單單號: 'SO2', 收款日期: '2026/11/01' }),
      record(5, { 訂單單號: 'SO2' }),
    ])
    expect(result.rows.map((r) => r.rowNo)).toEqual([2, 3])
    expect(result.pending.map((p) => p.rowNo)).toEqual([4, 5])
  })

  it('日期無法解析的列不參與單號一致性比對', () => {
    const result = cleanRecords([
      record(2, { 訂單單號: 'SO1', 帳款到期日: 'abc' }),
      record(3, { 訂單單號: 'SO1' }),
    ])
    expect(result.pending.map((p) => [p.rowNo, p.issues])).toEqual([
      [2, [{ field: '帳款到期日', raw: 'abc', reason: '無法辨識的日期格式' }]],
    ])
    expect(result.rows.map((r) => r.rowNo)).toEqual([3])
  })

  it('必要欄位空白：數量、單位成本、未稅金額', () => {
    const result = cleanRecords([record(2, { 數量: '', 單位成本: ' ', 未稅金額: '' })])
    expect(result.pending[0]!.issues.map((i) => [i.field, i.reason])).toEqual([
      ['數量', '必要欄位空白'],
      ['單位成本', '必要欄位空白'],
      ['未稅金額', '必要欄位空白'],
    ])
    expect(result.excludedAmount).toBe('0')
  })

  it('訂單單號空白列為待處理；客戶代號空白照常計入', () => {
    const result = cleanRecords([
      record(2, { 訂單單號: ' ' }),
      record(3, { 訂單單號: '', 帳款到期日: '2026/10/31' }),
      record(4, { 客戶代號: '' }),
    ])
    expect(result.pending.map((p) => [p.rowNo, p.issues])).toEqual([
      [2, [{ field: '訂單單號', raw: '', reason: '必要欄位空白' }]],
      [3, [{ field: '訂單單號', raw: '', reason: '必要欄位空白' }]],
    ])
    expect(result.rows.map((r) => r.rowNo)).toEqual([4])
  })

  it('單價不是數字時列為待處理', () => {
    const result = cleanRecords([record(2, { 單價: 'N/A' })])
    expect(result.pending[0]!.issues).toEqual([{ field: '單價', raw: 'N/A', reason: '不是數字' }])
  })

  it('收款日期空白代表未收，屬正常資料', () => {
    const result = cleanRecords([record(2, { 收款日期: '' })])
    expect(result.pending).toEqual([])
    expect(result.rows[0]!.paidDate).toBeNull()
  })

  it('[UP-08] 欄位數不符時只有該列待處理，不推測欄位', () => {
    const bad = record(3)
    bad.fields.push('多出來的備註')
    const result = cleanRecords([record(2), bad, record(4)])
    expect(result.pending).toEqual([
      {
        rowNo: 3,
        orderNo: '',
        customerName: '',
        issues: [{ field: '整列', raw: '', reason: '欄位數不符：應為 20 欄，這列有 21 欄' }],
      },
    ])
    expect(result.rows.map((r) => r.rowNo)).toEqual([2, 4])
    expect(result.excludedAmount).toBe('0')
  })

  it('正規化後的值寫入 CleanRow；統編、單號保留前導零', () => {
    const result = cleanRecords([
      record(2, {
        單據日期: '115/9/5',
        訂單單號: '0012',
        統一編號: '01234567',
        數量: '１,２００',
        單價: '',
        未稅金額: '6,000',
        帳款到期日: '2026-10-5',
        收款日期: '115/10/01',
      }),
    ])
    expect(result.rows[0]).toEqual({
      rowNo: 2,
      orderDate: '2026-09-05',
      orderNo: '0012',
      customerCode: 'T001',
      customerName: '甲測試五金行',
      taxId: '01234567',
      productName: '測試螺絲',
      qty: '1200',
      unitPrice: null,
      unitCost: '3',
      amount: '6000',
      dueDate: '2026-10-05',
      paidDate: '2026-10-01',
    })
    expect(result.fixedRowCount).toBe(1)
    expect(result.fixes.find((f) => f.kind === '單價回推')!.example).toEqual({
      before: '',
      after: '5.00',
    })
  })

  it('警告只依統編字串分組；同一家公司警告只計一次', () => {
    const result = cleanRecords([
      record(2, { 統一編號: '1234567' }),
      record(3, { 統一編號: '1234567', 客戶名稱: '甲測試（股）' }),
      record(4, { 統一編號: '1234567' }),
    ])
    expect(result.warnings).toEqual([
      {
        taxId: '1234567',
        customerName: '甲測試五金行 / 甲測試（股）',
        message: '統一編號只有 7 碼，可能經 Excel 存檔遺失前導零',
        rowCount: 3,
      },
    ])
  })

  it('待處理列不計入警告、修正與合併', () => {
    const result = cleanRecords([
      record(2, { 統一編號: '1234567', 單據日期: '115/02/30', 數量: '１０' }),
    ])
    expect(result.warnings).toEqual([])
    expect(result.fixes).toEqual([])
    expect(result.fixedRowCount).toBe(0)
    expect(result.merges).toEqual([])
    expect(result.dateRange).toBeNull()
  })

  it('沒有資料列時回傳空結果', () => {
    expect(cleanRecords([])).toEqual({
      totalRows: 0,
      rows: [],
      pending: [],
      warnings: [],
      fixes: [],
      fixedRowCount: 0,
      merges: [],
      excludedAmount: '0',
      dateRange: null,
    })
  })
})

describe('variant/ 示範檔', () => {
  it('[CLEAN-12] erp-orders-b 沒有待處理與警告', () => {
    const result = cleanRecords(loadSample('variant/erp-orders-b.csv'))
    expect(result.pending).toEqual([])
    expect(result.warnings).toEqual([])
    expect(result.rows.length).toBe(result.totalRows)
    expect(result.fixes.length).toBeGreaterThan(0)
  })
})
