import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, type Page } from '@playwright/test'

export interface UploadFile {
  name: string
  mimeType: string
  buffer: Buffer
}

/** 讀取 `data/samples/` 下的示範檔 */
export function sample(path: string): UploadFile {
  return {
    name: path.split('/').pop()!,
    mimeType: 'text/csv',
    buffer: readFileSync(resolve(process.cwd(), 'data/samples', path)),
  }
}

export function textFile(name: string, text: string): UploadFile {
  return { name, mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') }
}

/** 以檔案選擇器上傳 */
export async function upload(page: Page, ...files: UploadFile[]) {
  await page.getByTestId('file-input').setInputFiles(files)
}

/** 模擬拖放到上傳區塊 */
export async function drop(page: Page, ...files: UploadFile[]) {
  const payload = files.map((f) => ({ name: f.name, type: f.mimeType, data: [...f.buffer] }))
  const dataTransfer = await page.evaluateHandle((list) => {
    const dt = new DataTransfer()
    for (const f of list) dt.items.add(new File([new Uint8Array(f.data)], f.name, { type: f.type }))
    return dt
  }, payload)
  await page.getByRole('button', { name: '選擇 CSV 檔案' }).dispatchEvent('drop', { dataTransfer })
}

export function stepButton(page: Page, label: string) {
  return page.getByRole('navigation', { name: '步驟' }).getByRole('button', { name: label })
}

export async function expectCheckStep(page: Page) {
  await expect(page.getByRole('heading', { name: '檢查資料' })).toBeVisible()
}

export async function expectUploadError(page: Page, title: string, detail?: string) {
  const alert = page.getByRole('alert')
  await expect(alert).toContainText(title)
  if (detail) await expect(alert).toContainText(detail)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}
