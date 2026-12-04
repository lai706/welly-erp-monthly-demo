import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import Components from 'unplugin-vue-components/vite'
import { PrimeVueResolver } from '@primevue/auto-import-resolver'

/**
 * 讀 public/_headers 的 `/*` 規則，讓 `npm run preview` 套用與正式環境相同的安全標頭。
 * 只支援本專案用到的寫法：一個 `/*` 區塊、每行 `Name: value`、`#` 開頭為註解。
 */
function productionHeaders(): Record<string, string> {
  const text = readFileSync(new URL('./public/_headers', import.meta.url), 'utf8')
  const headers: Record<string, string> = {}
  let inAllPaths = false
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    if (!/^\s/.test(line)) {
      inAllPaths = line.trim() === '/*'
      continue
    }
    const i = line.indexOf(':')
    if (inAllPaths && i > 0) headers[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return headers
}

// https://vite.dev/config/
export default defineConfig({
  // dev server 需要 HMR 連線與 inline script，不套用；只有 preview 模擬正式環境
  preview: { headers: productionHeaders() },
  plugins: [
    vue(),
    vueDevTools(),
    // PrimeVue 元件自動引入，只打包實際用到的元件
    Components({
      resolvers: [PrimeVueResolver()],
      dts: 'src/components.d.ts',
    }),
  ],
  // 範例檔以 `?inline` 載入（src/samples），csv 不是 Vite 預設的資產類型
  assetsInclude: ['**/*.csv'],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
