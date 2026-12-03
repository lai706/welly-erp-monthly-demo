import { describe, expect, it } from 'vitest'
import { cleanRecords } from '..'
import { checkCards, defaultCheckTab, excludedNote, fileInfoLine } from '../checkView'
import { loadSample, record } from './helpers'

const clean = (path: string) => cleanRecords(loadSample(path))

describe('檢查資料畫面模型', () => {
  it('[CLEAN-01] 主要示範檔：待處理 4 列、警告 1 家，預設選取待處理', () => {
    const result = clean('main/erp-orders.csv')
    const cards = checkCards(result)

    expect(fileInfoLine({ name: 'erp-orders.csv', encoding: 'UTF-8（含 BOM）' }, result)).toMatch(
      /^erp-orders\.csv · UTF-8（含 BOM） · 404 列 · 2026\/08\/\d\d～2026\/11\/\d\d$/,
    )
    expect(cards.included).toBe(`${result.rows.length} 列`)
    expect(cards.pending.value).toBe('4 列')
    expect(cards.pending.note).toMatch(/^未計入 NT\$ [\d,]+$/)
    expect(cards.warning).toEqual({ value: '1 家', note: '照常計入' })
    expect(defaultCheckTab(result)).toBe('pending')
    expect(excludedNote(result)).toBe('待處理的 4 列不計入報表')
  })

  it('[CLEAN-02] 待處理卡小字為未計入金額', () => {
    expect(checkCards(clean('errors/taxid-blank.csv')).pending.note).toBe('未計入 NT$ 3,000')
  })

  it('[CLEAN-03] 只有警告時預設選取警告，警告以公司為單位', () => {
    const result = clean('errors/taxid-format.csv')
    expect(checkCards(result).pending).toEqual({ value: '0 列', note: null })
    expect(checkCards(result).warning.value).toBe('2 家')
    expect(defaultCheckTab(result)).toBe('warning')
  })

  it('[CLEAN-12] 沒有待處理與警告時預設選取已自動修正，不顯示不計入的提示', () => {
    const result = clean('variant/erp-orders-b.csv')
    expect(checkCards(result).warning).toEqual({ value: '0 家', note: null })
    expect(defaultCheckTab(result)).toBe('fixed')
    expect(excludedNote(result)).toBeNull()
  })

  it('沒有任何計入報表的列時，檔案資訊不顯示日期區間', () => {
    const result = cleanRecords([record(2, { 統一編號: '' })])
    expect(fileInfoLine({ name: 'a.csv', encoding: 'Big5' }, result)).toBe('a.csv · Big5 · 1 列')
  })
})
