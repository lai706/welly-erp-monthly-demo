# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- 純函式模組：`src/upload/`（讀檔）→ `src/clean/`（清洗，`cleanRecords`）→ `src/calc/`（計算，`computeMonthlyReport(input, baseDate)`；報表顯示文字與排序在 `reportView.ts`）→ `src/package/`（假名代號 `assignCodes`、交接包 `buildPackage`）。
- 畫面：第 1～4 步完成（上傳、檢查資料、月結報表、AI 交接包），UI-01/02/04、UP、CLEAN、CALC、RPT、PKG 全部 `@tested`（Vitest＋Playwright e2e）。第 5 步是 `PlaceholderStep`。
- 狀態集中在 `src/composables/useWorkspace.ts`（模組層級單例；`createWorkspace()` 供測試）：`baseDate`、`report`、`codes`（假名對照，只隨換檔重算，第 5 步還原要用）、`packageText`（畫面／複製／下載共用）、`exactAmounts`、`pendingFocus`。
- 元件：`App.vue` → `AppHeader`、`AppFooter`、`steps/*`（含 `PackageStep.vue`）、`check/*`、`report/*`。摘要卡、報表表格樣式為全域（`src/styles/base.css`）。
- e2e：`e2e/upload|check|report|package.spec.ts`，共用 `e2e/helpers.ts`；只跑 chromium、1366×768、headless；package 以 `permissions` 開剪貼簿權限。
- 可操作原型（Artifact，非 repo 檔案）：https://claude.ai/artifact/RDZfYzwCVX2mFocJpWg6gL ，畫面討論以它為準。

## 下一步

- 第 5 步貼回還原（spec/07）：用 `ws.codes.value.list` 還原；回覆以 marked `lexer()` 自組元件顯示（不用 v-html）；marked 是新套件，安裝前先確認授權並詢問使用者。
- 範例檔視窗（UI-03，backlog 高）：同時加上頂部列「範例檔」與第 1 步連結；以 `?url` import＋`<a download>`。

## 注意事項

- 預設基準日＝最晚有效單據日期所在月份月底（brief §4，不可改）；基準日是預設值時，提示不顯示「恢復預設基準日」按鈕。
- 毛利異常＝較前一個日曆月下降 ≥ 5 個百分點或毛利率 < 0；收入 ≤ 0 時毛利率不適用。毛利率欄排序用未四捨五入的值，「—」「不適用」恆排最後。
- 低於成本、逾期用原始值判定；毛利率變化與毛利異常用顯示值判定。顯示一律走 `src/calc/format.ts`（交接包也是，負號為 ASCII `-`）。
- 同單號到期日／收款日不一致 → 整單待處理；待處理列不計入警告、修正統計、合併；欄位數不符的列不推測任何欄位。
- 讀檔：行號是 CSV 實際行號；Node 的 Big5 `fatal` 不擋 `0xFF`，靠 `isBig5Bytes` 先檢查。
- workspace 的 `clean` 用 `markRaw`；換檔後 `loadId` 加 1，步驟元件以它當 key 重新初始化。
- `src/calc|clean|upload/**` 由 ESLint 禁用 `new Date()`（無參數）與 `Date.now`；改了產生器要重跑 `npm run gen:data`。
- 交接包：逾期只有 1 張時金額一律取到萬元；低於成本差額精確模式到元。PKG-03 以完整數字比對 main 檔每列未稅金額，改了交接包格式或資料都要重跑；提示文字的「300 字」不算資料。
- router／pinia 仍是骨架（dev server 有 `No match found` 警告，無害），backlog「中」的清理項目處理。

## 待使用者決定

- 無。
