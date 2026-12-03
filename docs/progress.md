# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- Mock 資料產生器完成：`data/scripts/`（`npm run gen:data`），輸出 `data/samples/` 的 main、variant 4 份、errors 11 份。
- 計算模組完成：`src/calc/`（純函式，入口 `computeMonthlyReport(input, baseDate)`），CALC-01～31 全部 `@tested`。
- 畫面規格已定：`spec/01`（水平步驟精靈 5 步、上傳頁、範例檔視窗）、`spec/03`（清洗結果與檢查資料）、`spec/05`（報表），場景皆 `@todo`。網站仍是 create-vue 骨架加 PrimeVue。
- 可操作原型（Artifact，非 repo 檔案）：https://claude.ai/artifact/RDZfYzwCVX2mFocJpWg6gL ，畫面討論以它為準。

## 下一步

- 繼續討論畫面：第 4 步交接包（spec/06，含 `data-handling.md` 欄位處理方式）、第 5 步還原（spec/07）。
- 實作 spec/05 前，先依「計算模組需補的輸出」擴充 `MonthlyReport`；品名需由清洗模組加入 `CleanRow`；`PendingRow.reason` 改為問題清單（spec/03）。

## 注意事項

- 毛利異常＝較前一個日曆月下降 ≥ 5 個百分點或毛利率 < 0，各客戶與「全體」列都判定；收入 ≤ 0 時毛利率不適用。
- 低於成本、逾期用原始值判定；毛利率變化與毛利異常用顯示值（小數一位）判定。顯示一律走 `src/calc/format.ts`。
- 逾期以訂單單號彙總；同單號到期日／收款日不一致 → 整單待處理（`splitInconsistentOrders`）。
- `src/calc/**` 由 ESLint 禁用 `new Date()`（無參數）與 `Date.now`。
- jsdom 測試環境的 `import.meta.url` 不是 `file:`，讀樣本檔改用 `process.cwd()`；改了產生器要重跑 `npm run gen:data`。
- 統編不驗證檢查碼（虛構資料全部無效），只有不是 8 碼數字才警告，以公司為單位。
- 資料文件保持中性：只記錄資料本身埋了什麼，不寫 UI 呈現或交接包的假設。
- UI 原則：乾淨、以版面引導，不放大段說明；brief §6 的「一句話說明」就是上傳區塊主標。
- 示範檔固定涵蓋 2026/08～2026/11；網站 CSP 為 `connect-src 'none'`，範例檔下載用 `?url` import 加 `<a download>`。

## 待使用者決定

- 無。
