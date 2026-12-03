import type { Rng } from './rng'

const WEIGHTS = [1, 2, 1, 2, 1, 2, 4, 1] as const

/**
 * 台灣統一編號檢查碼。各位數乘上權重後取十位加個位相加，總和能被 5 整除即有效
 * （2023 年起的新規則，涵蓋舊的「被 10 整除」）。第 7 碼為 7 時，乘積 28 可視為 10 或 1，
 * 因此總和或總和＋1 能被 5 整除都算有效。
 */
export function isValidTaxId(taxId: string): boolean {
  if (!/^\d{8}$/.test(taxId)) return false
  let sum = 0
  for (let i = 0; i < 8; i++) {
    const product = Number(taxId[i]) * WEIGHTS[i]!
    sum += Math.floor(product / 10) + (product % 10)
  }
  if (sum % 5 === 0) return true
  return taxId[6] === '7' && (sum + 1) % 5 === 0
}

/** 產生 8 碼、檢查碼刻意無效的統編（合成規範：brief §7） */
export function invalidTaxId(rng: Rng, options: { leadingZero: boolean }): string {
  for (;;) {
    const first = options.leadingZero ? '0' : String(rng.int(1, 9))
    let id = first
    for (let i = 1; i < 8; i++) id += String(rng.int(0, 9))
    // 第二碼也是 0 時，去掉前導零後會只剩 6 碼，避開
    if (options.leadingZero && id[1] === '0') continue
    if (!isValidTaxId(id)) return id
  }
}
