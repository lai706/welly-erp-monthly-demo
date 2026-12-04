import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nameMap, restoreText } from '@/restore'
import { createWorkspace } from '../useWorkspace'

/** 以 `data/samples/` 的示範檔建立瀏覽器的 File 物件 */
function sampleFile(path: string): File {
  const bytes = readFileSync(resolve(process.cwd(), 'data/samples', path))
  return new File([bytes], path.split('/').pop()!)
}

/** 每一列都欄位錯位（備註含未加引號的逗號），計入報表 0 列 */
function allPendingFile(): File {
  const header = readFileSync(resolve(process.cwd(), 'data/samples/main/erp-orders.csv'), 'utf8')
    .replace(/^﻿/, '')
    .split(/\r?\n/)[0]!
  const row =
    '2026/10/01,ER0001,E001,錯誤示範五金行,24681357,張示範,03-24681357,buyer@sample-e.example,桃園市範例區扳手路 8 號,業務丙,HB-M6020-ZN,六角螺栓,1000,支,0.5,0.35,500,2026/11/30,,急件,請先出貨'
  return new File([[header, row, row].join('\n')], 'all-pending.csv')
}

async function loaded(path = 'main/erp-orders.csv') {
  const ws = createWorkspace()
  await ws.selectFiles([sampleFile(path)])
  return ws
}

describe('工作區狀態', () => {
  it('[UI-01] 初始停在第 1 步，沒有資料', () => {
    const ws = createWorkspace()
    expect(ws.state.step).toBe(0)
    expect(ws.hasData.value).toBe(false)
    ws.goTo(2)
    expect(ws.state.step).toBe(0)
  })

  it('[UI-02] 上傳成功後自動進入第 2 步', async () => {
    const ws = await loaded()
    expect(ws.state.step).toBe(1)
    expect(ws.state.maxStep).toBe(1)
    expect(ws.state.file).toEqual({
      name: 'erp-orders.csv',
      encoding: 'UTF-8（含 BOM）',
      totalRows: 404,
    })
    expect(ws.state.clean?.pending).toHaveLength(4)
    expect(ws.state.uploadError).toBeNull()
  })

  it('[UI-07] 計入報表 0 列時不能前往第 3～5 步', async () => {
    const ws = createWorkspace()
    await ws.selectFiles([allPendingFile()])
    expect(ws.state.step).toBe(1)
    expect(ws.state.clean?.rows).toHaveLength(0)
    expect(ws.openUntil.value).toBe(1)
    ws.goTo(2)
    expect(ws.state.step).toBe(1)
  })

  it('[UP-02] Big5 檔案記錄偵測到的編碼', async () => {
    const ws = await loaded('variant/erp-orders-big5.csv')
    expect(ws.state.file?.encoding).toBe('Big5')
  })

  it('[UP-03] 整份無法讀取時停在第 1 步並顯示錯誤，不保留資料', async () => {
    const ws = await loaded('errors/encoding-invalid.csv')
    expect(ws.state.step).toBe(0)
    expect(ws.state.uploadError?.title).toBe('無法辨識檔案編碼')
    expect(ws.hasData.value).toBe(false)
  })

  it('[UP-10] 一次多份檔案時不讀取任何一份', async () => {
    const ws = createWorkspace()
    await ws.selectFiles([
      sampleFile('main/erp-orders.csv'),
      sampleFile('variant/erp-orders-b.csv'),
    ])
    expect(ws.state.uploadError?.title).toBe('一次只能上傳一份檔案')
    expect(ws.hasData.value).toBe(false)
  })

  it('重新選檔成功後清掉先前的錯誤', async () => {
    const ws = await loaded('errors/empty.csv')
    expect(ws.state.uploadError?.title).toBe('檔案是空的')
    await ws.selectFiles([sampleFile('main/erp-orders.csv')])
    expect(ws.state.uploadError).toBeNull()
    expect(ws.state.step).toBe(1)
  })

  it('沒有選到檔案時忽略', async () => {
    const ws = createWorkspace()
    await ws.selectFiles([])
    expect(ws.state.uploadError).toBeNull()
    expect(ws.state.step).toBe(0)
  })

  it('[UP-12] 已有資料時換檔案需要確認，確認後以新檔案進入第 2 步', async () => {
    const ws = await loaded()
    ws.goTo(2)
    ws.goTo(0)
    expect(ws.state.resumeStep).toBe(2)

    await ws.selectFiles([sampleFile('variant/erp-orders-b.csv')])
    expect(ws.state.replaceFile?.name).toBe('erp-orders-b.csv')
    expect(ws.state.file?.name).toBe('erp-orders.csv')

    await ws.confirmReplace()
    expect(ws.state.replaceFile).toBeNull()
    expect(ws.state.file?.name).toBe('erp-orders-b.csv')
    expect(ws.state.step).toBe(1)
    expect(ws.state.maxStep).toBe(1)
  })

  it('[UP-12] 取消換檔時保留目前的資料', async () => {
    const ws = await loaded()
    ws.goTo(0)
    await ws.selectFiles([sampleFile('variant/erp-orders-b.csv')])
    ws.cancelReplace()
    expect(ws.state.replaceFile).toBeNull()
    expect(ws.state.file?.name).toBe('erp-orders.csv')
  })

  it('[UP-12] 換檔確認後新檔案讀取失敗時，舊資料已清除並顯示錯誤', async () => {
    const ws = await loaded()
    ws.goTo(0)
    await ws.selectFiles([sampleFile('errors/header-only.csv')])
    await ws.confirmReplace()
    expect(ws.hasData.value).toBe(false)
    expect(ws.state.step).toBe(0)
    expect(ws.state.uploadError?.title).toBe('檔案裡沒有資料')
  })

  it('[UI-05] 在其他步驟選了範例檔：回到第 1 步顯示換檔確認，「繼續」可回原步驟', async () => {
    const ws = await loaded()
    ws.goTo(2)
    await ws.selectFiles([sampleFile('variant/erp-orders-b.csv')])
    expect(ws.state.step).toBe(0)
    expect(ws.state.replaceFile?.name).toBe('erp-orders-b.csv')
    ws.cancelReplace()
    ws.resume()
    expect(ws.state.step).toBe(2)
  })

  it('已有資料時選了非 CSV 檔，先顯示錯誤，不清除目前的資料', async () => {
    const ws = await loaded()
    ws.goTo(0)
    await ws.selectFiles([new File(['x'], 'report.pdf')])
    expect(ws.state.replaceFile).toBeNull()
    expect(ws.state.uploadError?.title).toBe('請選擇 CSV 檔')
    expect(ws.state.file?.name).toBe('erp-orders.csv')
  })

  it('「繼續」回到原本的步驟', async () => {
    const ws = await loaded()
    ws.goTo(3)
    ws.goTo(0)
    ws.resume()
    expect(ws.state.step).toBe(3)
  })

  it('[UI-04] 清除資料後回到第 1 步，所有資料清空', async () => {
    const ws = await loaded()
    ws.goTo(2)
    ws.clear()
    expect(ws.state.step).toBe(0)
    expect(ws.state.maxStep).toBe(0)
    expect(ws.state.file).toBeNull()
    expect(ws.state.clean).toBeNull()
    expect(ws.hasData.value).toBe(false)
  })

  it('上傳後基準日為預設值，報表依基準日計算', async () => {
    const ws = await loaded('variant/calc-check.csv')
    expect(ws.state.baseDate).toBe('2026-11-30')
    expect(ws.report.value?.months).toEqual(['2026-09', '2026-10', '2026-11'])
  })

  it('[RPT-10] 修改基準日後整份報表重算，恢復預設回到月底', async () => {
    const ws = await loaded('variant/calc-check.csv')
    ws.setBaseDate('2026-10-31')
    expect(ws.report.value?.months).toEqual(['2026-09', '2026-10'])
    ws.resetBaseDate()
    expect(ws.state.baseDate).toBe('2026-11-30')
  })

  it('基準日欄位清空或格式不符時保留原值', async () => {
    const ws = await loaded('variant/calc-check.csv')
    ws.setBaseDate('')
    ws.setBaseDate('2026/10/31')
    ws.setBaseDate('2026-02-30')
    expect(ws.state.baseDate).toBe('2026-11-30')
  })

  it('[RPT-13] 到「檢查資料」查看：切到第 2 步並記住要標示的列', async () => {
    const ws = await loaded()
    ws.goTo(2)
    ws.showPending(57)
    expect(ws.state.step).toBe(1)
    expect(ws.state.pendingFocus).toBe(57)
    ws.goTo(2)
    expect(ws.state.pendingFocus).toBeNull()
    ws.showPending(57)
    ws.clear()
    expect(ws.state.pendingFocus).toBeNull()
    expect(ws.state.baseDate).toBeNull()
    expect(ws.report.value).toBeNull()
  })

  it('換檔後基準日改用新檔案的預設值', async () => {
    const ws = await loaded('variant/calc-check.csv')
    ws.setBaseDate('2026-10-31')
    ws.goTo(0)
    await ws.selectFiles([sampleFile('variant/erp-orders-2026-12-partial.csv')])
    await ws.confirmReplace()
    expect(ws.state.baseDate).toBe('2026-12-31')
  })

  it('[PKG-11] 修改基準日不重新編號，交接包跟著基準日重新產生', async () => {
    const ws = await loaded('variant/calc-check.csv')
    const codes = ws.codes.value
    expect(codes?.list.map((c) => c.code)).toEqual(['K01', 'K02', 'K03'])
    const before = ws.packageText.value
    ws.setBaseDate('2026-10-31')
    expect(ws.codes.value).toBe(codes)
    expect(ws.packageText.value).not.toBe(before)
    expect(ws.packageText.value).toContain('基準日 2026/10/31')
  })

  it('[PKG-07] 金額預設精確到元，切換後交接包重新產生；換檔後回到預設', async () => {
    const ws = await loaded('variant/calc-check.csv')
    expect(ws.packageText.value).toContain('【金額】精確到元')
    expect(ws.packageText.value).toContain('合計 2,800 元')
    ws.setExactAmounts(false)
    expect(ws.packageText.value).toContain('【金額】取到萬元')
    ws.goTo(0)
    await ws.selectFiles([sampleFile('main/erp-orders.csv')])
    await ws.confirmReplace()
    expect(ws.state.exactAmounts).toBe(true)
    expect(ws.codes.value?.list).toHaveLength(35)
  })

  it('基準日之前沒有資料時沒有交接包', async () => {
    const ws = await loaded('variant/calc-check.csv')
    ws.setBaseDate('2026-08-31')
    expect(ws.packageText.value).toBeNull()
  })

  it('[RESTORE-10] 修改基準日後仍以同一份對照還原；回覆換檔後清空', async () => {
    const ws = await loaded('variant/calc-check.csv')
    ws.setReply('K01 要追蹤')
    ws.setBaseDate('2026-10-31')
    expect(restoreText(ws.state.reply, nameMap(ws.codes.value!))).toBe('甲測試五金行 要追蹤')
    ws.goTo(4)
    ws.goTo(2)
    expect(ws.state.reply).toBe('K01 要追蹤')
    await ws.selectFiles([sampleFile('main/erp-orders.csv')])
    await ws.confirmReplace()
    expect(ws.state.reply).toBe('')
  })
})
