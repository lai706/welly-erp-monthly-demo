/**
 * 代號辨識與還原（spec/07「代號辨識」）：
 * 候選為「K 加一串數字，前後都不是英數字」；與對照表完全相同才還原，其餘標示為不存在，不猜測。
 */
import type { Pseudonyms } from '@/package'

const CODE_PATTERN = /(?<![A-Za-z0-9])K\d+(?![A-Za-z0-9])/g

export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'name'; code: string; name: string }
  | { kind: 'unknown'; code: string }

export interface RestoreSummary {
  /** 還原的次數 */
  restored: number
  /** 還原的不重複代號數 */
  companies: number
  /** 不存在的代號，依出現順序、不重複 */
  unknown: string[]
}

/** 代號 → 客戶名稱；用上傳時產生的對照表（spec/06），不受基準日或金額模式影響 */
export function nameMap(codes: Pseudonyms): ReadonlyMap<string, string> {
  return new Map(codes.list.map((c) => [c.code, c.name]))
}

export function splitCodes(text: string, names: ReadonlyMap<string, string>): Segment[] {
  const out: Segment[] = []
  let last = 0
  for (const m of text.matchAll(CODE_PATTERN)) {
    if (m.index > last) out.push({ kind: 'text', text: text.slice(last, m.index) })
    const code = m[0]
    const name = names.get(code)
    out.push(name === undefined ? { kind: 'unknown', code } : { kind: 'name', code, name })
    last = m.index + code.length
  }
  if (last < text.length) out.push({ kind: 'text', text: text.slice(last) })
  return out
}

/** 代號換成名稱，不存在的代號保持原樣；「原始文字」檢視與「複製」共用 */
export function restoreText(text: string, names: ReadonlyMap<string, string>): string {
  return text.replace(CODE_PATTERN, (code) => names.get(code) ?? code)
}

/** 以回覆原文計算，與複製的內容一致 */
export function summarize(text: string, names: ReadonlyMap<string, string>): RestoreSummary {
  let restored = 0
  const found = new Set<string>()
  const unknown = new Set<string>()
  for (const s of splitCodes(text, names)) {
    if (s.kind === 'name') {
      restored += 1
      found.add(s.code)
    } else if (s.kind === 'unknown') {
      unknown.add(s.code)
    }
  }
  return { restored, companies: found.size, unknown: [...unknown] }
}
