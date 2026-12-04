/**
 * 由 public/favicon.svg 與 scripts/brand/og.html 產生網站圖示與分享卡圖片：
 * - public/favicon.ico（32×32，PNG 包在 ICO 裡，給舊瀏覽器與 Windows）
 * - public/apple-touch-icon.png（180×180，滿版黃底；iOS 自己會裁圓角）
 * - public/og-image.png（1200×630，分享預覽卡）
 *
 * 用 Playwright 的 chromium 截圖，不另外加套件。執行：npm run gen:brand
 * 字型取決於執行環境的系統字型（macOS 為蘋方），換機器產生時請目視確認。
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'

const root = new URL('../../', import.meta.url)
const out = (name: string) => new URL(`public/${name}`, root)
const icon = readFileSync(out('favicon.svg'), 'utf8')

/** 以單張 PNG 組成 ICO（Vista 以後支援 PNG 內容） */
function pngToIco(png: Buffer, size: number): Buffer {
  const header = Buffer.alloc(22)
  header.writeUInt16LE(0, 0) // reserved
  header.writeUInt16LE(1, 2) // type：icon
  header.writeUInt16LE(1, 4) // 圖片數
  header.writeUInt8(size, 6) // 寬
  header.writeUInt8(size, 7) // 高
  header.writeUInt8(0, 8) // 調色盤色數
  header.writeUInt8(0, 9) // reserved
  header.writeUInt16LE(1, 10) // color planes
  header.writeUInt16LE(32, 12) // bits per pixel
  header.writeUInt32LE(png.length, 14) // 圖片大小
  header.writeUInt32LE(22, 18) // 圖片起始位置
  return Buffer.concat([header, png])
}

async function shot(page: Page, html: string, width: number, height: number, transparent = false) {
  await page.setViewportSize({ width, height })
  await page.setContent(html)
  return page.screenshot({ omitBackground: transparent })
}

const sized = (size: number, background = 'transparent') =>
  `<body style="margin:0;background:${background}">${icon.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)}</body>`

const browser = await chromium.launch()
try {
  const page = await browser.newPage()

  const ico = await shot(page, sized(32), 32, 32, true)
  writeFileSync(out('favicon.ico'), pngToIco(ico, 32))

  writeFileSync(out('apple-touch-icon.png'), await shot(page, sized(180, '#feda5b'), 180, 180))

  const og = readFileSync(new URL('scripts/brand/og.html', root), 'utf8').replace('{{ICON}}', icon)
  writeFileSync(out('og-image.png'), await shot(page, og, 1200, 630))

  console.log('已產生 favicon.ico、apple-touch-icon.png、og-image.png')
} finally {
  await browser.close()
}
