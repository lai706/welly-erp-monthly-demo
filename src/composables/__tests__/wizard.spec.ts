import { describe, expect, it } from 'vitest'
import { STEPS, canGoTo, nextLabel, stepState } from '../wizard'

describe('步驟精靈規則', () => {
  it('共 5 步', () => {
    expect(STEPS).toEqual(['上傳檔案', '檢查資料', '月結報表', 'AI 交接包', '貼回還原'])
  })

  it('[UI-01] 上傳前第 2～5 步鎖住', () => {
    expect([0, 1, 2, 3, 4].map((i) => canGoTo(i, false))).toEqual([
      true,
      false,
      false,
      false,
      false,
    ])
    expect([0, 1, 2, 3, 4].map((i) => stepState(i, 0, 0, false))).toEqual([
      'current',
      'locked',
      'locked',
      'locked',
      'locked',
    ])
  })

  it('[UI-02] 上傳後第 1 步顯示勾號，所有步驟可點', () => {
    expect([0, 1, 2, 3, 4].map((i) => canGoTo(i, true))).toEqual([true, true, true, true, true])
    expect([0, 1, 2, 3, 4].map((i) => stepState(i, 1, 1, true))).toEqual([
      'done',
      'current',
      'open',
      'open',
      'open',
    ])
  })

  it('回到前面的步驟時，去過的步驟仍顯示勾號', () => {
    expect([0, 1, 2, 3, 4].map((i) => stepState(i, 0, 2, true))).toEqual([
      'current',
      'done',
      'done',
      'open',
      'open',
    ])
  })

  it('底部列的下一步按鈕寫明下一步', () => {
    expect([0, 1, 2, 3, 4].map(nextLabel)).toEqual([
      null,
      '下一步：看報表',
      '下一步：產生交接包',
      '下一步：貼回回覆',
      null,
    ])
  })
})
