# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- 純函式模組完成：`src/upload/`（讀檔）→ `src/clean/`（清洗，`cleanRecords`）→ `src/calc/`（計算，`computeMonthlyReport(input, baseDate)`）。CALC 全部 `@tested`。
- 畫面：步驟精靈框架、第 1 步上傳、第 2 步檢查資料完成，UI-01/02/04、UP-01～12、CLEAN-01～13 `@tested`（Vitest＋Playwright e2e）。第 3～5 步是 `PlaceholderStep`。
- 狀態集中在 `src/composables/useWorkspace.ts`（模組層級單例；`createWorkspace()` 供測試）；步驟規則在 `wizard.ts`；檢查資料的顯示文字在 `src/clean/checkView.ts`。
- 元件：`src/App.vue` → `components/AppHeader`（含 StepNav、清除資料 Popover）、`AppFooter`、`steps/*`、`check/*`。全域色彩 token 在 `src/styles/base.css`（`--app-*`）。
- e2e：`e2e/upload.spec.ts`、`e2e/check.spec.ts`，共用 `e2e/helpers.ts`（`upload`、`drop`、`sample`）；只跑 chromium、1366×768、headless。
- 可操作原型（Artifact，非 repo 檔案）：https://claude.ai/artifact/RDZfYzwCVX2mFocJpWg6gL ，畫面討論以它為準。

## 下一步

- 第 3 步月結報表（spec/05）：先依「計算模組需補的輸出」擴充 `MonthlyReport`（品名已在 `CleanRow.productName`），基準日存在 workspace。完成時接 RPT-13（待處理表標示列）。
- 範例檔視窗（UI-03，backlog 高）：同時加上頂部列「範例檔」與第 1 步連結。CSP `connect-src 'none'` 會擋 fetch，「使用」需另想載入方式。

## 注意事項

- 毛利異常＝較前一個日曆月下降 ≥ 5 個百分點或毛利率 < 0，各客戶與「全體」列都判定；收入 ≤ 0 時毛利率不適用。
- 低於成本、逾期用原始值判定；毛利率變化與毛利異常用顯示值（小數一位）判定。顯示一律走 `src/calc/format.ts`（日期用 `formatDate` 轉斜線）。
- 同單號到期日／收款日不一致 → 整單待處理；待處理列不計入警告、修正統計、合併；欄位數不符的列不推測任何欄位。
- 讀檔：行號是 CSV 實際行號；引號未閉合整份拒收；Node 的 Big5 `fatal` 不擋 `0xFF`，靠 `isBig5Bytes` 先檢查。已有資料時選檔，先跑 `checkFiles`，通過才問是否換檔。
- workspace 的 `clean` 用 `markRaw`（整份替換、不需深層響應）；換檔後 `loadId` 加 1，`CheckStep` 以它當 key 重新初始化分頁。
- `src/calc|clean|upload/**` 由 ESLint 禁用 `new Date()`（無參數）與 `Date.now`；jsdom 測試讀樣本檔用 `process.cwd()`；改了產生器要重跑 `npm run gen:data`。
- 交接包代號 `K01`… 上傳時依整份檔案營收編號、之後固定；還原只認完全相符的代號；回覆以 marked `lexer()` 自組元件顯示（不用 v-html）；金額預設取到萬元，可切換精確，但單筆構成的金額一律取到萬元。
- 統編只有不是 8 碼數字才警告，以公司為單位。UI 乾淨、以版面引導。示範檔固定涵蓋 2026/08～2026/11。
- router／pinia 仍是骨架（dev server 有 `No match found for location "/"` 警告，無害），backlog「中」的清理項目處理。

## 待使用者決定

- 無。
