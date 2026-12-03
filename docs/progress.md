# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- 專案架構與文件流程已定版：建立了 CLAUDE.md、`.claude/settings.json`、`docs/spec/`、`docs/deployment.md`，以及 `data/` 資料夾的骨架。
- 程式仍是 create-vue 骨架加上 PrimeVue，尚未開始實作功能。

## 下一步

- 逐章討論 `docs/spec/`，確定需要的章節後再建立章節檔。
- 或先做 mock 資料產生器（backlog「高」第一項）。

## 注意事項

- 示範檔固定涵蓋 2026/08～2026/11；計算邏輯不得使用系統日期。
- 網站的 CSP 為 `connect-src 'none'`，網站程式不可用 fetch 讀取任何檔案，包括自己網站上的檔案；範例檔下載用 `?url` import 加上 `<a download>`。
- 測試讀取的錯誤檔就是 demo 用的錯誤檔，放在 `data/samples/errors/`；極小的測試案例直接寫成測試裡的字串。

## 待使用者決定

- （無）
