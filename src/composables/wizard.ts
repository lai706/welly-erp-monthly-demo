/**
 * 步驟精靈規則（spec/01「畫面框架」）。步驟以 0 起算：0＝上傳檔案 … 4＝貼回還原。
 */
export const STEPS = ['上傳檔案', '檢查資料', '月結報表', 'AI 交接包', '貼回還原'] as const

export const LAST_STEP = STEPS.length - 1

/** current：目前步驟；done：去過（顯示勾號）；open：可點但還沒去過；locked：上傳前不可點 */
export type StepState = 'current' | 'done' | 'open' | 'locked'

/** 上傳前只能停在第 1 步；上傳後每一步都可以點 */
export function canGoTo(step: number, hasData: boolean): boolean {
  return step >= 0 && step <= LAST_STEP && (hasData || step === 0)
}

export function stepState(
  step: number,
  current: number,
  maxStep: number,
  hasData: boolean,
): StepState {
  if (step === current) return 'current'
  if (!canGoTo(step, hasData)) return 'locked'
  return step <= maxStep ? 'done' : 'open'
}

const NEXT_LABELS: readonly (string | null)[] = [
  null,
  '下一步：看報表',
  '下一步：產生交接包',
  '下一步：貼回回覆',
  null,
]

/** 底部列右側主按鈕的文字；第 1 步沒有底部列，第 5 步改為「換一份檔案」 */
export function nextLabel(step: number): string | null {
  return NEXT_LABELS[step] ?? null
}
