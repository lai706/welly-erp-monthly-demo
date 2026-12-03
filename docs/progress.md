# 開發進度（Agent 交接）

每個任務結束時**整份覆寫**這個檔案，只記錄目前狀態，不累積歷史（歷史看 git log），控制在 30 行以內。

## 目前狀態

- Mock 資料產生器完成：`data/scripts/`（`npm run gen:data`），輸出 `data/samples/` 的 main、variant 4 份、errors 13 份。
- 計算模組完成：`src/calc/`（純函式，入口 `computeMonthlyReport(input, baseDate)`），CALC-01～31 全部 `@tested`。
- 清洗模組完成：`src/clean/`，入口 `cleanRecords(records: ParsedRecord[])`。CLEAN-01～12 資料部分有單元測試，spec/03 場景仍標 `@todo`。
- 讀檔模組完成（純函式，無畫面）：`src/upload/`。選檔後先 `checkFiles([{ name, size }])`（份數、副檔名、10 MiB），再 `readCsv(new Uint8Array(await file.arrayBuffer()))` → `{ ok, encoding, records }` 或 `{ ok: false, error: { title, detail } }`，`records` 直接交給 `cleanRecords`。UP-01～11 的資料部分有單元測試，spec/02 場景仍標 `@todo`，等畫面完成再改。
- 清洗、計算測試的 `loadSample` 已改走 `readCsv`。
- 畫面規格已定：spec/01、02、03、05、06、07。網站仍是 create-vue 骨架加 PrimeVue。
- 可操作原型（Artifact，非 repo 檔案）：https://claude.ai/artifact/RDZfYzwCVX2mFocJpWg6gL ，畫面討論以它為準。

## 下一步

- 步驟精靈框架（spec/01）＋第 1 步上傳畫面（spec/02：拖放、錯誤提示框、已有資料時換檔確認 UP-12）＋第 2 步檢查資料畫面（spec/03）。完成後把 UP、CLEAN 場景改為 `@tested`（e2e 由 subagent 跑）。
- 實作 spec/05 前，先依「計算模組需補的輸出」擴充 `MonthlyReport`（品名已在 `CleanRow.productName`）。

## 注意事項

- 毛利異常＝較前一個日曆月下降 ≥ 5 個百分點或毛利率 < 0，各客戶與「全體」列都判定；收入 ≤ 0 時毛利率不適用。
- 低於成本、逾期用原始值判定；毛利率變化與毛利異常用顯示值（小數一位）判定。顯示一律走 `src/calc/format.ts`。
- 同單號到期日／收款日不一致 → 整單待處理（`src/clean/orderConsistency.ts`）；日期無法解析的列不參與比對。
- 清洗：待處理列不計入警告、修正統計、合併；欄位數不符的列不推測任何欄位。`CleanRow.unitPrice` 原始空白時仍為 `null`。
- 讀檔：行號是 CSV 實際行號（不開 `skipEmptyLines`，自行濾空列）；引號未閉合整份拒收；Node 的 Big5 `fatal` 不擋 `0xFF`，靠 `isBig5Bytes` 先檢查。
- `src/calc|clean|upload/**` 由 ESLint 禁用 `new Date()`（無參數）與 `Date.now`；jsdom 測試讀樣本檔用 `process.cwd()`；改了產生器要重跑 `npm run gen:data`。
- 交接包代號 `K01`… 上傳時依整份檔案營收編號、之後固定；還原只認完全相符的代號；回覆以 marked `lexer()` 自組元件顯示（不用 v-html）；金額預設取到萬元，可切換精確，但單筆構成的金額一律取到萬元。
- 統編只有不是 8 碼數字才警告，以公司為單位。資料文件只記錄埋了什麼；UI 乾淨、以版面引導。示範檔固定涵蓋 2026/08～2026/11；CSP 為 `connect-src 'none'`，範例檔下載用 `?url` import 加 `<a download>`。

## 待使用者決定

- 無。
