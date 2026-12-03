/**
 * spec/02 讀檔流程 5：以 PapaParse 解析，保留每一列在 CSV 中的實際起始行號。
 *
 * 不開 `skipEmptyLines`：開了之後被跳過的空行會併進下一列的範圍，無法推回行號。
 * 改為逐列以 `meta.cursor`（該列結束的位置）切出原文、累計換行數，再自行濾掉空列，
 * 濾除規則與 PapaParse 的 `'greedy'` 相同（所有欄位串起來去除空白後為空字串）。
 */
import Papa from 'papaparse'
import type { ParsedRecord } from '@/clean'

const NEWLINE = /\r\n|\r|\n/g

const countNewlines = (s: string) => s.match(NEWLINE)?.length ?? 0

const isBlank = (fields: readonly string[]) => fields.join('').trim() === ''

export type ParseCsvResult = { rows: ParsedRecord[] } | { unclosedQuoteLine: number }

/** 回傳的 rows 含欄名列（第一個非空列） */
export function parseCsv(text: string): ParseCsvResult {
  const rows: ParsedRecord[] = []
  let unclosedQuoteLine: number | null = null
  let start = 0
  let line = 1

  Papa.parse<string[]>(text, {
    header: false,
    dynamicTyping: false,
    delimiter: ',',
    step(result, parser) {
      if (result.errors.some((e) => e.code === 'MissingQuotes')) {
        unclosedQuoteLine = line
        parser.abort()
        return
      }
      if (!isBlank(result.data)) rows.push({ rowNo: line, fields: result.data })
      const end = result.meta.cursor
      line += countNewlines(text.slice(start, end))
      start = end
    },
  })

  return unclosedQuoteLine === null ? { rows } : { unclosedQuoteLine }
}
