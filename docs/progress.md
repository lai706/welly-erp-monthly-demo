# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- 純函式模組：`src/upload/`（讀檔）→ `src/clean/`（清洗，`cleanRecords`）→ `src/calc/`（計算，`computeMonthlyReport(input, baseDate)`；報表顯示文字與排序在 `reportView.ts`）→ `src/package/`（假名代號 `assignCodes`、交接包 `buildPackage`）→ `src/restore/`（代號辨識 `splitCodes`／`restoreText`／`summarize`、Markdown 白名單節點樹 `toNodes`、範例回覆 `SAMPLE_REPLY`）。範例檔：`src/samples/`（清單 `SAMPLE_GROUPS`、`loadSample(path)` 回傳 File）。
- 畫面：第 1～5 步與範例檔視窗全部完成；UI、UP、CLEAN、CALC、RPT、PKG、RESTORE 全部 `@tested`（Vitest＋Playwright e2e）。
- 狀態集中在 `src/composables/useWorkspace.ts`（模組層級單例；`createWorkspace()` 供測試）：`baseDate`、`report`、`codes`（假名對照，只隨換檔重算）、`packageText`、`exactAmounts`、`pendingFocus`、`reply`（貼上的回覆，換檔清空）。 元件：`App.vue` → `AppHeader`、`AppFooter`（兩者共用 `ClearConfirm` 清除確認框）、`SampleDialog`（開關在 `useSampleDialog`，屬畫面狀態）、`steps/*`（`RestoreStep.vue` 為第 5 步）、`check/*`、`report/*`、`restore/MdNodes.ts`（render function，只輸出白名單元素）。
- e2e：`e2e/upload|check|report|package|restore|samples|deploy.spec.ts`，共用 `e2e/helpers.ts`；只跑 chromium、1366×768、headless；package／restore／deploy 以 `permissions` 開剪貼簿權限。`E2E_PREVIEW=1` 先建置再對 `vite preview` 跑、`E2E_BASE_URL=<網址>` 對已部署網站跑（兩者都套用安全標頭、含 deploy.spec）；預設對 dev server 跑、排除 deploy.spec。 部署：Cloudflare **Workers** Static Assets（不是 Pages），`wrangler.jsonc`，GitHub 連動自動部署，網址 https://erp-monthly-demo.unalai0706.workers.dev 。安全標頭在 `public/_headers`，`vite.config.ts` 的 `preview.headers` 讀同一份。 圖示與分享卡：`public/favicon.svg` 為來源，`npm run gen:brand`（`scripts/brand/`，Playwright 截圖）產生 ico／apple-touch-icon／og-image；`index.html` 有 OG 設定與 `noindex`，og:image／og:url 寫死正式網址。
- 可操作原型（Artifact，非 repo 檔案）：https://claude.ai/artifact/RDZfYzwCVX2mFocJpWg6gL ，畫面討論以它為準。

## 下一步

- 剛完成 UI-07：計入報表 0 列時，第 3～5 步鎖住、第 2 步「下一步」停用並顯示警示。可前往的範圍由 `wizard.ts` 的 `openUntil(hasData, includedRows)` 決定，workspace 以 `openUntil` computed 提供給 `goTo`、`StepNav`、`AppFooter`。
- 定版清理完成：移除未使用的 `date-fns`（日期為自行實作，見 tech-stack §2.5）、腳手架殘留（Cypress 設定、ESLint 註解範例）與未用的 CSS 變數；程式碼匯出逐一檢查皆有使用。`vite-plugin-vue-devtools` 只在 dev server 生效，保留。
- 部署完成：正式站 `deploy.spec` DEPLOY-01～07 全數通過（2026-12-04）；backlog「高」已清空。
- 建議下一項：backlog「中」的「報表的計算過程說明」，先畫 Artifact 原型討論畫面再開工。 README 已完成（含正式網址）；改了指令、資料夾或範例檔要同步。

## 注意事項

- 預設基準日＝最晚有效單據日期所在月份月底（brief §4，不可改）；基準日是預設值時，提示不顯示「恢復預設基準日」按鈕。
- 毛利異常＝較前一個日曆月下降 ≥ 5 個百分點或毛利率 < 0；收入 ≤ 0 時毛利率不適用。毛利率欄排序用未四捨五入的值，「—」「不適用」恆排最後。
- 低於成本、逾期用原始值判定；毛利率變化與毛利異常用顯示值判定。顯示一律走 `src/calc/format.ts`（交接包也是，負號為 ASCII `-`）。
- 同單號到期日／收款日不一致 → 整單待處理；待處理列不計入警告、修正統計、合併；欄位數不符的列不推測任何欄位。
- 讀檔：行號是 CSV 實際行號；Node 的 Big5 `fatal` 不擋 `0xFF`，靠 `isBig5Bytes` 先檢查。 workspace 的 `clean` 用 `markRaw`；換檔後 `loadId` 加 1，步驟元件以它當 key 重新初始化。
- `src/{calc,clean,upload,restore}/**` 由 ESLint 禁用 `new Date()`（無參數）與 `Date.now`；改了產生器要重跑 `npm run gen:data`。 範例檔以 `?inline` 載入（CSP 擋 fetch、`?raw` 會弄壞 Big5）；`data/samples/` 增刪檔案要同步 `src/samples/catalog.ts`（有測試比對）。`selectFiles` 會切回第 1 步顯示錯誤／換檔確認。
- 交接包：逾期只有 1 張時金額一律取到萬元；低於成本差額精確模式到元。PKG-03 以完整數字比對 main 檔每列未稅金額，改了交接包格式或資料都要重跑；提示文字的「300 字」不算資料。
- 還原：marked 只用 `lexer()`；html／未知 token 以 `raw` 當文字，連結定義（`def`）不顯示，網址不進節點樹。摘要以回覆原文計算，與複製內容一致。改了 main 資料要確認 `SAMPLE_REPLY` 仍只有 K99 不存在（有測試）。
- CSP 不允許 eval：`src/clean/cleanRow.ts` 設 `z.config({ jitless: true })`，否則 Zod 的 `new Function` 試探會觸發 CSP 違規。PrimeVue 執行時插入 `<style>`，`style-src` 必須保留 `'unsafe-inline'`（拿掉會讓元件失去主題）。 Cloudflare 自動加 `NEL`／`Report-To`（只回報連線失敗，不含資料）；workers.dev 無法關閉，`_headers` 的 `! ` 也移不掉，列為已知限制。
- 已移除 vue-router 與 Pinia（router 會寫 sessionStorage `vue-router:scroll`）；DEPLOY-04 會檢查四種瀏覽器儲存都是空的，加套件後要跑。PrimeVue DataTable 的 `stateKey` 不可使用（會寫 storage）。 掛載 App 的元件測試要 `enableAutoUnmount(afterEach)`，否則 Popover 等 teleport 節點在下一個測試清空 body 後會報錯。

## 待使用者決定：無
