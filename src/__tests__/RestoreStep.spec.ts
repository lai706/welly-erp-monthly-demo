/**
 * 第 5 步貼回還原的畫面（spec/07「畫面」「安全處理」）。
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import PrimeVue from 'primevue/config'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App.vue'
import { useWorkspace } from '@/composables/useWorkspace'

async function openRestore(path = 'variant/calc-check.csv') {
  const ws = useWorkspace()
  const bytes = readFileSync(resolve(process.cwd(), 'data/samples', path))
  await ws.selectFiles([new File([bytes], path.split('/').pop()!)])
  ws.goTo(4)
  const wrapper = mount(App, { global: { plugins: [PrimeVue] }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

async function paste(wrapper: Awaited<ReturnType<typeof openRestore>>, text: string) {
  await wrapper.get('textarea#reply').setValue(text)
}

const output = (wrapper: Awaited<ReturnType<typeof openRestore>>) =>
  wrapper.get('[data-testid="restore-output"]')

// 先卸載再清空 body，避免 teleport 的節點在下一個測試重新渲染時找不到父節點
enableAutoUnmount(afterEach)

beforeEach(() => {
  useWorkspace().clear()
  document.body.replaceChildren()
})

describe('貼回還原畫面', () => {
  it('空白時顯示提示與「貼上範例回覆」，複製不可按', async () => {
    const wrapper = await openRestore()
    expect(wrapper.get('h2').text()).toBe('貼回還原')
    expect(wrapper.text()).toContain('貼上回覆後，代號會在這裡還原成客戶名稱')
    expect(wrapper.find('[data-testid="restore-summary"]').exists()).toBe(false)
    const copy = wrapper.findAll('button').find((b) => b.text() === '複製')
    expect(copy?.attributes('disabled')).toBeDefined()
  })

  it('[RESTORE-01] 還原成客戶名稱並顯示摘要', async () => {
    const wrapper = await openRestore()
    await paste(wrapper, 'K01 的毛利下滑，K02 毛利轉負')
    expect(output(wrapper).text()).toBe('甲測試五金行 的毛利下滑，乙測試機械有限公司 毛利轉負')
    expect(wrapper.get('[data-testid="restore-summary"]').text()).toBe('已還原 2 處（2 家）')
    expect(wrapper.find('[data-testid="restore-unknown"]').exists()).toBe(false)
    const name = output(wrapper).get('.code-name')
    expect(name.attributes('title')).toBe('原本的代號：K01')
    expect(wrapper.find('button.link').exists()).toBe(false)
  })

  it('[RESTORE-02] 不存在的代號標紅並列在摘要', async () => {
    const wrapper = await openRestore()
    await paste(wrapper, 'K01、K99、K001、K1 都要追蹤')
    const unknown = output(wrapper).findAll('.code-unknown')
    expect(unknown.map((u) => u.text())).toEqual(['K99', 'K001', 'K1'])
    expect(unknown[0]!.attributes('title')).toBe('交接包裡沒有這個代號，未還原')
    expect(wrapper.get('[data-testid="restore-unknown"]').text()).toBe('K99、K001、K1 不存在，未還原')
  })

  it('[RESTORE-04] HTML 標籤當文字顯示，不產生元素', async () => {
    const wrapper = await openRestore()
    await paste(wrapper, '<b>K01</b><script>alert(1)</script><img src=x onerror=alert(1)>')
    expect(output(wrapper).text()).toBe(
      '<b>甲測試五金行</b><script>alert(1)</script><img src=x onerror=alert(1)>',
    )
    expect(output(wrapper).findAll('b, script, img')).toHaveLength(0)
  })

  it('[RESTORE-06] 表格與清單以格式顯示，儲存格內的代號也還原', async () => {
    const wrapper = await openRestore()
    await paste(wrapper, '| 客戶 | 建議 |\n| --- | --- |\n| K03 | 催收 |\n\n1. 第一點\n2. 第二點')
    expect(output(wrapper).get('td').text()).toBe('丙測試建材行')
    expect(output(wrapper).findAll('ol > li')).toHaveLength(2)
  })

  it('[RESTORE-07] 連結與圖片不產生 a 或 img', async () => {
    const wrapper = await openRestore()
    await paste(wrapper, '[詳見](https://example.com) ![圖](https://example.com/a.png)')
    expect(output(wrapper).text()).toBe('詳見 ［圖片：圖］')
    expect(output(wrapper).findAll('a, img')).toHaveLength(0)
    expect(output(wrapper).html()).not.toContain('example.com')
  })

  it('[RESTORE-08] 切換原始文字：不解析 Markdown，代號仍還原', async () => {
    const wrapper = await openRestore()
    await paste(wrapper, '## 標題\n\n**K01** 毛利下滑')
    expect(output(wrapper).find('h4').exists()).toBe(true)
    await wrapper.findAll('button').find((b) => b.text() === '原始文字')!.trigger('click')
    expect(output(wrapper).text()).toBe('## 標題\n\n**甲測試五金行** 毛利下滑')
    expect(output(wrapper).find('h4').exists()).toBe(false)
  })

  it('「貼上範例回覆」填入示範回覆並還原', async () => {
    const wrapper = await openRestore('main/erp-orders.csv')
    await wrapper.get('button.link').trigger('click')
    expect((wrapper.get('textarea#reply').element as HTMLTextAreaElement).value).toContain(
      '## 月結摘要',
    )
    expect(wrapper.get('[data-testid="restore-unknown"]').text()).toBe('K99 不存在，未還原')
    expect(output(wrapper).find('table').exists()).toBe(true)
  })
})
