import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App.vue'
import { useWorkspace } from '@/composables/useWorkspace'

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

function mountApp() {
  return mount(App, { global: { plugins: [PrimeVue] }, attachTo: document.body })
}

async function upload(wrapper: ReturnType<typeof mountApp>, files: File[]) {
  const input = wrapper.get('[data-testid="file-input"]')
  Object.defineProperty(input.element, 'files', { value: files, configurable: true })
  await input.trigger('change')
  await flushPromises()
}

// 先卸載再清空 body，避免 Popover 等 teleport 的節點在下一個測試重新渲染時找不到父節點
enableAutoUnmount(afterEach)

beforeEach(() => {
  useWorkspace().clear()
  document.body.replaceChildren()
})

describe('App', () => {
  it('[UI-01] 首頁直接顯示上傳區塊與一句話說明，第 2～5 步不可點', () => {
    const wrapper = mountApp()
    expect(wrapper.get('h1').text()).toBe(
      '拖放 ERP 訂單明細 CSV，在瀏覽器內產生月結報表與 AI 交接包',
    )
    const steps = wrapper.findAll('nav[aria-label="步驟"] button')
    expect(steps.map((s) => s.attributes('disabled') !== undefined)).toEqual([
      false,
      true,
      true,
      true,
      true,
    ])
    expect(wrapper.find('footer').exists()).toBe(false)
  })

  it('[UI-02][CLEAN-01] 上傳主要示範檔後進入檢查資料', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [sampleFile('main/erp-orders.csv')])

    expect(wrapper.get('h2').text()).toBe('檢查資料')
    expect(wrapper.get('[data-testid="file-info"]').text()).toContain('UTF-8（含 BOM） · 404 列')
    expect(wrapper.get('[data-testid="card-pending"]').text()).toContain('4 列')
    expect(wrapper.get('[data-testid="card-pending"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('[data-testid="card-warning"]').text()).toContain('1 家')
    expect(wrapper.get('[data-testid="footer-note"]').text()).toBe('待處理的 4 列不計入報表')
    expect(wrapper.find('nav[aria-label="步驟"] .pi-check').exists()).toBe(true)
  })

  it('[UI-06] 第 5 步「換一份檔案」確認後清空資料回到第 1 步', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [sampleFile('main/erp-orders.csv')])
    useWorkspace().goTo(4)
    await flushPromises()

    const buttons = wrapper.get('footer').findAll('button')
    expect(buttons[buttons.length - 1]!.text()).toBe('換一份檔案')
    await buttons[buttons.length - 1]!.trigger('click')
    await flushPromises()
    const dialog = document.querySelector('[role="dialog"][aria-label="清除資料"]')
    expect(dialog?.textContent).toContain('清除這份檔案的所有資料，回到第一步？')
    const ok = [...dialog!.querySelectorAll('button')].find((b) => b.textContent?.includes('清除'))
    ok!.click()
    await flushPromises()

    expect(wrapper.find('h1').exists()).toBe(true)
    expect(wrapper.find('[data-testid="current-file"]').exists()).toBe(false)
    expect(wrapper.find('footer').exists()).toBe(false)
    expect(useWorkspace().hasData.value).toBe(false)
  })

  it('[UI-07] 計入報表 0 列時鎖住第 3～5 步並說明原因', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [allPendingFile()])

    expect(wrapper.get('[data-testid="card-included"]').text()).toContain('0 列')
    expect(wrapper.get('[data-testid="no-rows"]').text()).toBe(
      '無法產生報表：所有列都在待處理。請在 ERP 修正後重新匯出，再換一份檔案。',
    )
    const steps = wrapper.findAll('nav[aria-label="步驟"] button')
    expect(steps.map((s) => s.attributes('disabled') !== undefined)).toEqual([
      false,
      false,
      true,
      true,
      true,
    ])
    const next = wrapper.get('[data-testid="footer-next"]')
    expect(next.text()).toBe('下一步：看報表')
    expect(next.attributes('disabled')).toBeDefined()
    await next.trigger('click')
    expect(useWorkspace().state.step).toBe(1)
  })

  it('[UI-07] 計入報表至少 1 列時不顯示提示，下一步可按', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [sampleFile('main/erp-orders.csv')])
    expect(wrapper.find('[data-testid="no-rows"]').exists()).toBe(false)
    expect(wrapper.get('[data-testid="footer-next"]').attributes('disabled')).toBeUndefined()
  })

  it('[UP-03] 無法讀取時停在第 1 步並顯示錯誤', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [sampleFile('errors/encoding-invalid.csv')])
    expect(wrapper.get('[role="alert"]').text()).toContain('無法辨識檔案編碼')
    expect(wrapper.find('h1').exists()).toBe(true)
  })

  it('[CLEAN-10] 一列有多個問題時，問題欄依欄位順序全部列出', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [sampleFile('errors/order-dates-mismatch.csv')])
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('同一訂單的帳款到期日不一致')
  })

  it('[CLEAN-11] 已自動修正分頁列出格式修正與同一公司合併', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [sampleFile('main/erp-orders.csv')])
    await wrapper.get('[data-testid="card-fixed"]').trigger('click')
    const text = wrapper.text()
    for (const kind of ['民國年轉西元', '全形數字轉半形', '去除千分位', '單價回推']) {
      expect(text).toContain(kind)
    }
    expect(text).toContain('同一公司合併')
    expect(text).toContain('74208641')
    expect(text).toMatch(/C003 \/ C036|C036 \/ C003/)
    expect(text).toContain('115/08/04→2026/08/04')
  })

  it('[CLEAN-12] 沒有待處理與警告時顯示「所有資料都可以計算」', async () => {
    const wrapper = mountApp()
    await upload(wrapper, [sampleFile('variant/erp-orders-b.csv')])
    expect(wrapper.text()).toContain('所有資料都可以計算')
    expect(wrapper.get('[data-testid="card-fixed"]').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('[data-testid="footer-note"]').text()).toBe('')
  })
})
