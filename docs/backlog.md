# Backlog

待處理事項，依 demo 需求分級；完成的項目直接刪除（紀錄留在 git）。分級標準見 [CLAUDE.md](../CLAUDE.md#backlog-分級)。

格式：`- [ ] 項目 — 說明（來源）`

## 高（demo 必要）

- [ ] Mock 資料產生器與示範檔 — `data/scripts/`、`data/samples/`。內容已定案，見 `data/docs/mock-data.md`、`samples.md`；完成後補上 manifest 位置與 `data/README.md` 重新產生指令（brief §7、§6）
- [ ] 欄位處理方式與殘餘風險文件 — `data/docs/data-handling.md`，與 `spec/06` 一起討論；殘餘風險已記錄部分（brief §5）
- [ ] 與使用者以手算檔核對計算口徑 — 以 `data/samples/variant/calc-check.csv` 逐項核對收入、成本、毛利率、逾期天數、低於成本，結果寫入 `data/docs/samples.md`；與討論 `spec/04` 一起進行（brief §4）
- [ ] 基準日提示 — 預設基準日可能晚於實際資料（例如只有 12/1～12/6 的資料，預設基準日為 12/31），會把尚未到期的帳款算成逾期。需在畫面上顯示資料區間與基準日，並提示使用者可修改。觸發條件與文字留到討論 `spec/04` 時再定（brief §4）
- [ ] 只有單一月份時提示「無法比較趨勢」，不報錯（brief §5 逐月毛利率）
- [ ] 範例檔下載 modal — 介面提供一個小 modal，可隨時下載 `data/samples/` 的示範檔（以 `?url` import 加上 `<a download>`，不受 CSP `connect-src 'none'` 限制）。公開網址的使用者沒有 ERP 檔也能跑完流程（brief §6）
- [ ] README：本機執行方式與「虛構測試資料」聲明（brief §6、§7）
- [ ] 部署與部署後驗收 — 見 [deployment.md](./deployment.md)（brief §6）

## 中（有了更好）

- [ ] 定版前清理未使用的套件與程式碼 — 整體流程順暢、準備定版時，檢查 create-vue 骨架帶入的 Pinia 與 vue-router（`src/stores/`、`src/router/`、`src/main.ts`），確定沒用到就刪除；一併檢查其他未使用的套件、設定與範例程式碼（[tech-stack.md](./tech-stack.md)：狀態管理使用 composables、整個流程為單頁）

## 低（demo 不需要）

- [ ] Excel 上傳 — brief 列為選配，POC 只支援 CSV（tech-stack §2.4）
- [ ] 登入／權限 — brief 規定不得需要登入
