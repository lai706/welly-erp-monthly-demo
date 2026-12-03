/**
 * spec/02 讀檔流程 4：先以 UTF-8 嚴格模式解碼，失敗改用 Big5，兩者都失敗即拒收（tech-stack §2.8）。
 */
import type { Encoding } from './types'

const BOM = [0xef, 0xbb, 0xbf]

const isTrail = (b: number) => (b >= 0x40 && b <= 0x7e) || (b >= 0xa1 && b <= 0xfe)

/**
 * 依 WHATWG Big5 解碼規則檢查位元組結構：0x00–0x7F 為單位元組；0x81–0xFE 為前導位元組，
 * 後面必須接 0x40–0x7E 或 0xA1–0xFE；0x80、0xFF 無效。
 * Node 的 `TextDecoder('big5', { fatal: true })` 遇到這些無效位元組不會丟錯而是直接略過，
 * 所以不能只靠 fatal（測試在 Node 執行，正式環境的瀏覽器則會丟錯）。
 */
export function isBig5Bytes(bytes: Uint8Array): boolean {
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]!
    if (b <= 0x7f) continue
    if (b === 0x80 || b === 0xff) return false
    const next = bytes[i + 1]
    if (next === undefined || !isTrail(next)) return false
    i++
  }
  return true
}

function tryDecode(label: string, bytes: Uint8Array): string | null {
  try {
    return new TextDecoder(label, { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

/** 回傳去除 BOM 的文字；兩種編碼都無法解碼時回傳 null */
export function decode(bytes: Uint8Array): { text: string; encoding: Encoding } | null {
  const utf8 = tryDecode('utf-8', bytes)
  if (utf8 !== null) {
    const hasBom = BOM.every((b, i) => bytes[i] === b)
    // TextDecoder 預設已去除 BOM，這裡再保險一次
    return { text: utf8.replace(/^﻿/, ''), encoding: hasBom ? 'UTF-8（含 BOM）' : 'UTF-8' }
  }
  if (!isBig5Bytes(bytes)) return null
  const big5 = tryDecode('big5', bytes)
  // 結構合法但對照表沒有的字元：瀏覽器會丟錯，其他實作可能換成 U+FFFD
  if (big5 === null || big5.includes('�')) return null
  return { text: big5, encoding: 'Big5' }
}
