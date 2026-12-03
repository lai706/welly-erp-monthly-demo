# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- Mock 資料產生器完成：`data/scripts/`（`npm run gen:data`），輸出 `data/samples/` 的 main、variant 4 份、errors 11 份。
- 計算模組完成：`src/calc/`（純函式，入口 `computeMonthlyReport(input, baseDate)`），CALC-01～31 全部 `@tested`。
- 畫面規格已定：`spec/01`（步驟精靈框架）、`spec/02`（上傳與讀檔）、`spec/03`（清洗與檢查資料）、`spec/05`（報表）、`spec/06`（交接包）、`spec/07`（還原），場景皆 `@todo`。網站仍是 create-vue 骨架加 PrimeVue。
- 可操作原型（Artifact，非 repo 檔案）：https://claude.ai/artifact/RDZfYzwCVX2mFocJpWg6gL ，畫面討論以它為準。

## 下一步

- 五個步驟的規格都已定。接著開始實作（建議從清洗模組 spec/03 起），或補 `spec/08`（安全）、`spec/09`（NFR）。
- 實作 spec/05 前，先依「計算模組需補的輸出」擴充 `MonthlyReport`；品名需由清洗模組加入 `CleanRow`；`PendingRow.reason` 改為問題清單（spec/03）。

## 注意事項

- 毛利異常＝較前一個日曆月下降 ≥ 5 個百分點或毛利率 < 0，各客戶與「全體」列都判定；收入 ≤ 0 時毛利率不適用。
- 低於成本、逾期用原始值判定；毛利率變化與毛利異常用顯示值（小數一位）判定。顯示一律走 `src/calc/format.ts`。
- 逾期以訂單單號彙總；同單號到期日／收款日不一致 → 整單待處理（`splitInconsistentOrders`）。
- `src/calc/**` 由 ESLint 禁用 `new Date()`（無參數）與 `Date.now`；jsdom 測試讀樣本檔用 `process.cwd()`；改了產生器要重跑 `npm run gen:data`。
- 交接包代號 `K01`… 上傳時依整份檔案營收編號、之後固定；還原只認完全相符的代號；回覆以 marked `lexer()` 自組元件顯示（不用 v-html）；金額預設取到萬元，可切換精確，但單筆構成的金額一律取到萬元。
- 統編不驗證檢查碼（虛構資料全部無效），只有不是 8 碼數字才警告，以公司為單位。
- 資料文件只記錄埋了什麼；UI 乾淨、以版面引導，brief §6 的「一句話說明」就是上傳區塊主標。
- 示範檔固定涵蓋 2026/08～2026/11；網站 CSP 為 `connect-src 'none'`，範例檔下載用 `?url` import 加 `<a download>`。

## 待使用者決定

- 無。
