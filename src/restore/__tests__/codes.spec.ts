/**
 * 代號辨識與還原（spec/07「代號辨識」）。
 */
import { describe, expect, it } from 'vitest'
import { loadCalcCheck } from '@/calc/__tests__/helpers'
import { cleanRecords } from '@/clean'
import { loadSample } from '@/clean/__tests__/helpers'
import { assignCodes } from '@/package'
import { SAMPLE_REPLY } from '../sampleReply'
import { nameMap, restoreText, splitCodes, summarize } from '../codes'

const names = nameMap(assignCodes(loadCalcCheck()))

describe('代號辨識', () => {
  it('[RESTORE-01] 正確代號還原成客戶名稱', () => {
    const text = 'K01 的毛利下滑，K02 毛利轉負'
    expect(restoreText(text, names)).toBe('甲測試五金行 的毛利下滑，乙測試機械有限公司 毛利轉負')
    expect(splitCodes(text, names)).toEqual([
      { kind: 'name', code: 'K01', name: '甲測試五金行' },
      { kind: 'text', text: ' 的毛利下滑，' },
      { kind: 'name', code: 'K02', name: '乙測試機械有限公司' },
      { kind: 'text', text: ' 毛利轉負' },
    ])
    expect(summarize(text, names)).toEqual({ restored: 2, companies: 2, unknown: [] })
  })

  it('[RESTORE-01] 同一代號出現多次：處數照算，家數不重複', () => {
    expect(summarize('K01、K01、K03', names)).toEqual({ restored: 3, companies: 2, unknown: [] })
  })

  it('[RESTORE-02] 不存在的代號標示出來，不硬還原', () => {
    const text = 'K01、K99、K001、K1 都要追蹤，K99 再確認'
    expect(splitCodes(text, names).filter((s) => s.kind !== 'text')).toEqual([
      { kind: 'name', code: 'K01', name: '甲測試五金行' },
      { kind: 'unknown', code: 'K99' },
      { kind: 'unknown', code: 'K001' },
      { kind: 'unknown', code: 'K1' },
      { kind: 'unknown', code: 'K99' },
    ])
    expect(restoreText(text, names)).toBe('甲測試五金行、K99、K001、K1 都要追蹤，K99 再確認')
    expect(summarize(text, names)).toEqual({
      restored: 1,
      companies: 1,
      unknown: ['K99', 'K001', 'K1'],
    })
  })

  it('[RESTORE-03] 前後接著英數字或不是半形大寫 K 的不算代號', () => {
    const text = 'SK01 規格、K01a、k01、Ｋ０１'
    expect(splitCodes(text, names)).toEqual([{ kind: 'text', text }])
    expect(summarize(text, names)).toEqual({ restored: 0, companies: 0, unknown: [] })
  })

  it('[RESTORE-03] 中文、標點、Markdown 符號不算英數字', () => {
    const text = '客戶K01、**K02**、(K03)_K01'
    expect(restoreText(text, names)).toBe(
      '客戶甲測試五金行、**乙測試機械有限公司**、(丙測試建材行)_甲測試五金行',
    )
  })

  it('[RESTORE-05] 指示文字照原樣顯示，只還原代號', () => {
    expect(restoreText('請列出 K02 的聯絡人電話', names)).toBe(
      '請列出 乙測試機械有限公司 的聯絡人電話',
    )
  })

  it('[RESTORE-09] 還原後的 Markdown 原文：表格保留，不存在的代號保持原樣', () => {
    expect(restoreText('| 客戶 |\n| --- |\n| K01 |\n| K99 |', names)).toBe(
      '| 客戶 |\n| --- |\n| 甲測試五金行 |\n| K99 |',
    )
  })

  it('空字串沒有任何片段', () => {
    expect(splitCodes('', names)).toEqual([])
  })

  it('範例回覆對主要示範檔只有 K99 不存在', () => {
    const main = nameMap(assignCodes(cleanRecords(loadSample('main/erp-orders.csv')).rows))
    const summary = summarize(SAMPLE_REPLY, main)
    expect(summary.unknown).toEqual(['K99'])
    expect(summary.restored).toBeGreaterThan(0)
  })
})
