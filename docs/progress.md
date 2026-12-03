# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- Mock 資料產生器完成：`data/scripts/`（`npm run gen:data`），輸出 `data/samples/` 的 main、variant 4 份、errors 11 份。
- 計算模組完成：`src/calc/`（純函式，入口 `computeMonthlyReport(input, baseDate)`），CALC-01～31 全部 `@tested`；calc-check 驗收在 `src/calc/__tests__/calc-check.spec.ts`。
- 計算模組的輸入是 `CleanRow`／`PendingRow`（`src/calc/types.ts`），清洗模組尚未實作；測試以 `__tests__/helpers.ts` 直接讀乾淨的 calc-check.csv。
- 網站畫面仍是 create-vue 骨架加上 PrimeVue。

## 下一步

- 討論 `spec/05` 報表畫面：拿 calc-check 的實際輸出決定報表要顯示什麼，再依需要調整 `MonthlyReport` 的結構（目前刻意做薄，只放算好的值）。
- 或者討論 `spec/02`、`spec/03`（上傳、清洗），清洗結果輸出成 `CleanRow`，並呼叫 `splitInconsistentOrders`（CALC-26）。

## 注意事項

- 毛利異常＝較前一個日曆月下降 ≥ 5 個百分點或毛利率 < 0，各客戶與「全體」列都判定；收入 ≤ 0 時毛利率不適用。
- 低於成本、逾期用原始值判定；毛利率變化與毛利異常用顯示值（小數一位）判定。顯示一律走 `src/calc/format.ts`。
- 逾期以訂單單號彙總；同單號到期日／收款日不一致 → 整單待處理（`splitInconsistentOrders`）。
- `src/calc/**` 由 ESLint 禁用 `new Date()`（無參數）與 `Date.now`。
- jsdom 測試環境的 `import.meta.url` 不是 `file:`，讀樣本檔改用 `process.cwd()`。
- 統編 7 碼為警告、照常計算；統編以字串完全相同判定同一法人，不補 0。
- 改了產生器要重跑 `npm run gen:data`，否則測試會失敗。
- 資料文件保持中性：只記錄資料本身埋了什麼，不寫 UI 呈現或交接包的假設。
- 列欄位數不是 20 的處理方式留到 `spec/02`（errors/ 屆時補檔）；`data-handling.md` 的欄位處理方式留到 `spec/06`。
- 示範檔固定涵蓋 2026/08～2026/11；網站 CSP 為 `connect-src 'none'`，範例檔下載用 `?url` import 加 `<a download>`。

## 待使用者決定

- 無。
