# 月結報表小工具（POC）

![node](https://img.shields.io/badge/node-26.14.0-green)
![vue](https://img.shields.io/badge/vue-3.5.46-42b883)
![vite](https://img.shields.io/badge/vite-8.4.1-646cff)
![typescript](https://img.shields.io/badge/typescript-6.0.3-3178c6)
![primevue](https://img.shields.io/badge/primevue-4.5.5-10b981)

上傳 ERP 訂單明細 CSV，在瀏覽器內完成清洗與計算，產生月結報表，再把報表轉成「AI 交接包」交給公司核准的 AI 工具寫摘要。

**所有資料都在瀏覽器裡處理，不會送到任何伺服器。**

**線上試用：https://erp-monthly-demo.unalai0706.workers.dev** （免登入；沒有檔案可按「沒有檔案？使用範例檔」）

> [!IMPORTANT]
> 本 repo 的所有資料（`data/samples/`、測試、文件中的範例）**皆為虛構測試資料**。公司名稱、人名、統一編號、電話、Email、地址均為捏造，不取自任何真實名錄；若與真實世界同名純屬巧合。統一編號刻意產成檢查碼無效的號碼，Email 一律使用 `.example` 網域。

## 流程

| 步驟         | 做什麼                                                   |
| ------------ | -------------------------------------------------------- |
| 1. 上傳檔案  | 拖放 ERP 匯出的 CSV（UTF-8／Big5 皆可），或直接用範例檔  |
| 2. 檢查資料  | 看哪些列自動修正、哪些有警告、哪些列為待處理（不會刪列） |
| 3. 月結報表  | 毛利異常客戶、各客戶逐月毛利率、逾期帳款、低於成本的訂單 |
| 4. AI 交接包 | 只含假名代號與彙總指標，一鍵複製或下載 `.txt`            |
| 5. 貼回還原  | 貼上 AI 的回覆，網站在本機把代號還原成真實客戶名稱       |

若無手邊資料，按畫面右上角「範例檔」，選 `erp-orders.csv` 的「使用」即可走完整個流程。

## 本機執行

需要 Node.js 24.12 以上（建議用 `.nvmrc` 指定的 26.14.0）。

```sh
npm install
npm run dev
```

打開終端機顯示的網址（預設 <http://localhost:5173>）即可使用，不需要登入、不需要 API 金鑰。

建置正式版：

```sh
npm run build     # 輸出到 dist/
npm run preview   # 在本機預覽建置結果
```

## 範例檔

`data/samples/` 的檔案由產生器腳本建立（固定亂數種子，可重跑）：

| 資料夾     | 內容                                                                  |
| ---------- | --------------------------------------------------------------------- |
| `main/`    | 主要 demo 檔：2026/08～11、約 400 筆，埋了 3 個業務異常與 10 種髒資料 |
| `variant/` | 欄位相同、內容不同的檔案（另一批客戶、Big5 編碼、可手算驗證的小檔）   |
| `errors/`  | 錯誤示範，每份只放一種錯誤                                            |

重新產生：`npm run gen:data`。埋了什麼、預期結果是什麼，見 [data/README.md](data/README.md)。

## 隱私設計

- **純前端**：沒有後端、沒有內建 AI 呼叫、沒有 API 金鑰，也不載入任何外部 CDN、字型或分析工具。
- **只存在記憶體**：不使用 localStorage 等瀏覽器儲存；關掉分頁資料就消失，兩個分頁互不相通。
- **交接包只有假名**：同一統一編號對到同一個代號（例如 `K01`），只附算好的彙總指標，不含任何原始值或價格。
- **貼回內容當純文字**：AI 回覆中的 HTML 不會被執行；不存在的代號會標示出來，不硬還原。

每個欄位的處理方式與殘餘風險見 [data/docs/data-handling.md](data/docs/data-handling.md)。

## 開發

```sh
npm run type-check                       # 型別檢查
npm run lint                             # ESLint + oxlint
npm run test:unit -- run                 # 單元測試（Vitest）
npx playwright install chromium          # 第一次跑 e2e 前安裝瀏覽器
npm run test:e2e                         # e2e（Playwright）
E2E_PREVIEW=1 npm run test:e2e           # 建置後以正式環境的安全標頭跑 e2e（含部署驗收）
npm run gen:brand                        # 由 public/favicon.svg 重新產生圖示與分享卡圖片
```

技術組合：Vue 3 + Vite + TypeScript、PrimeVue、PapaParse、big.js（金額計算）、Zod（欄位驗證）、marked（只用來解析 Markdown，不產生 HTML）。

```
src/
├── upload/     讀檔：編碼偵測、CSV 解析、欄名驗證
├── clean/      清洗：日期、全形數字、單價回推、待處理分類
├── calc/       計算：毛利率、逾期、低於成本、報表顯示格式
├── package/    假名代號與 AI 交接包
├── restore/    代號還原、安全的 Markdown 顯示
├── components/ 畫面元件（steps/ 為 5 個步驟）
└── composables/useWorkspace.ts  所有資料狀態（只在記憶體）
```

清洗、計算、假名化、還原都是純函式，可以單獨測試。

## 文件

| 文件                                           | 內容                              |
| ---------------------------------------------- | --------------------------------- |
| [docs/project-brief.md](docs/project-brief.md) | 原始需求                          |
| [docs/spec/](docs/spec/README.md)              | 規格與驗收場景（Gherkin）         |
| [docs/tech-stack.md](docs/tech-stack.md)       | 技術選型與實作注意事項            |
| [docs/deployment.md](docs/deployment.md)       | 部署與部署後驗收                  |
| [data/README.md](data/README.md)               | ERP 格式、欄位處理、mock 資料說明 |
