# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- Mock 資料產生器完成：`data/scripts/`（`npm run gen:data`），輸出 `data/samples/` 的 main（約 400 筆＋manifest）、variant 4 份、errors 10 份。
- 測試 `data/scripts/__tests__/` 以獨立的最小解析驗證 S1～S3、D1～D10，並比對已 commit 的示範檔。
- 網站程式仍是 create-vue 骨架加上 PrimeVue，尚未開始實作功能。

## 下一步

- 從 backlog「高」挑下一項；清洗與計算之前，建議先討論 `spec/02`～`spec/04`。

## 注意事項

- 低於成本只判定數量 > 0 的列（退貨列不判定）；spec/04 要寫成場景。
- 統編 7 碼為警告、照常計算；main 的待處理列為 4 列（D7 兩列、D8、D10）。
- 改了產生器要重跑 `npm run gen:data`，否則測試會失敗。
- 資料文件保持中性：只記錄資料本身埋了什麼，不寫 UI 呈現或交接包的假設。
- 統編以字串完全相同判定同一法人，不補 0；`data-handling.md` 的欄位處理方式留到 `spec/06`。
- 列欄位數不是 20 的處理方式留到 `spec/02`（errors/ 屆時補檔）。
- 示範檔固定涵蓋 2026/08～2026/11；計算邏輯不得使用系統日期。
- 網站的 CSP 為 `connect-src 'none'`；範例檔下載用 `?url` import 加上 `<a download>`。

## 待使用者決定

- `calc-check.csv` 的預期數字，與討論 spec/04 時一起手算核對。
