/**
 * 固定種子的亂數產生器（mulberry32）。同一個種子永遠產生同一串數字，確保示範檔可重跑且結果一致。
 */
export interface Rng {
  /** [0, 1) */
  next(): number
  /** 含 min 與 max 的整數 */
  int(min: number, max: number): number
  chance(p: number): boolean
  pick<T>(items: readonly T[]): T
  weighted<T>(items: readonly T[], weights: readonly number[]): T
  /** 回傳打亂後的新陣列，不改動原陣列 */
  shuffle<T>(items: readonly T[]): T[]
  /** 不重複地抽出 n 個 */
  sample<T>(items: readonly T[], n: number): T[]
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1))

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) throw new Error('pick：陣列為空')
    return items[int(0, items.length - 1)] as T
  }

  const shuffle = <T>(items: readonly T[]): T[] => {
    const out = [...items]
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(0, i)
      ;[out[i], out[j]] = [out[j] as T, out[i] as T]
    }
    return out
  }

  return {
    next,
    int,
    chance: (p) => next() < p,
    pick,
    weighted: (items, weights) => {
      const total = weights.reduce((a, b) => a + b, 0)
      let r = next() * total
      for (let i = 0; i < items.length; i++) {
        r -= weights[i] ?? 0
        if (r < 0) return items[i] as (typeof items)[number]
      }
      return items[items.length - 1] as (typeof items)[number]
    },
    shuffle,
    sample: (items, n) => {
      if (n > items.length) throw new Error(`sample：要抽 ${n} 個，但只有 ${items.length} 個`)
      return shuffle(items).slice(0, n)
    },
  }
}
