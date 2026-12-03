# CLAUDE.md

月結報表小工具 POC：純前端網站，在瀏覽器內清洗 ERP 訂單 CSV、計算月結報表、產生假名化的 AI 交接包。
需求來源以 [docs/project-brief.md](docs/project-brief.md) 為準（唯讀，不可修改）。

## 硬性規則（違反即視為錯誤）

**流程**

- 不可擅自 `git commit`：只有使用者明確要求或同意時才能 commit（執行時系統也會再詢問一次）。任務完成後列出變更檔案與建議的 commit 訊息，等使用者決定。
- commit 訊息格式為 `type(scope): 繁體中文說明`（Conventional Commits，type 與 scope 用英文），內文也用繁體中文。
- 不可 `git push`，也不可執行會丟棄未提交變更的指令（`reset --hard`、`clean`、`restore`、`checkout --`、`stash drop`）。
- 不可修改 `docs/project-brief.md`。brief 與其他文件衝突時，以 brief 為準，並停下來詢問使用者。
- 新增套件前先確認授權並詢問使用者；一律寫入精確版本。

**資料與隱私（brief §5、§6）**

- 網站不得對外發送任何請求：不用 fetch／XHR 送資料，不載入外部 CDN、字型，不加入分析或錯誤回報工具，不內建 AI 呼叫，不放任何 API 金鑰。
- 資料只存在記憶體（Vue composables）：不用 localStorage、sessionStorage、IndexedDB、BroadcastChannel。
- 禁用 `v-html`；貼回的 AI 回覆一律當純文字。
- 交接包只能有假名代號與彙總指標，不得出現任何原始值或價格原值。
- 只使用虛構資料，不得使用真實公司、客戶或個人資料。

**計算（brief §3、§4，詳見 [docs/tech-stack.md](docs/tech-stack.md) §3.1）**

- 金額一律用 big.js，以字串建立 `Big`，只在最後顯示時四捨五入。
- 統一編號、訂單單號、電話一律是字串，保留前導零。
- 驗證失敗列入待處理清單：不刪列、不靜默補零、不硬合併。
- 計算邏輯不得使用系統日期（`new Date()`、`Date.now()`），一律以基準日為準。

**語言**

- 介面、錯誤訊息（含 Zod 錯誤訊息）與文件全部使用繁體中文；程式碼與技術名詞除外。

## 開發流程（每個任務）

1. **開工**：讀 [docs/progress.md](docs/progress.md)，從 [docs/backlog.md](docs/backlog.md) 的「高」挑一項，或依使用者指定。
2. **實作**：清洗、驗證、計算、假名化、還原都寫成純函式，先寫測試。測試名稱帶規格場景 ID，例如 `it('[CALC-04] ...')`。
3. **驗證（Definition of Done）**：`npm run type-check`、`npm run lint`、`npm run test:unit -- run --reporter=dot` 全部通過。開發中只跑相關測試檔，完整測試在 DoD 時跑一次。
4. **更新文件**：
   - 規格有變 → `docs/spec/`
   - 待處理事項 → `docs/backlog.md`（依下方分級；完成的項目直接刪除）
   - 資料相關 → `data/docs/`
   - 交接 → 覆寫 `docs/progress.md`
5. **回報並停下**：列出變更檔案、驗證結果與建議的 commit 訊息。

### backlog 分級

- **高**：沒有它就無法完成 brief §5 流程，或無法符合 §6 限制。
- **中**：demo 有了更好。
- **低**：demo 不需要，例如 Excel 上傳、登入權限。

### Subagent 使用時機

- 寫測試由主 agent 負責，不交給 subagent。
- e2e（Playwright）由 subagent 執行，只回傳失敗的場景 ID 與一句話原因。
- 功能完成後，可請未參與實作的 subagent 對照 `docs/spec/` 的 Gherkin 場景，檢查程式碼與測試是否有遺漏。

## 文件索引

| 文件                                           | 內容                                      |
| ---------------------------------------------- | ----------------------------------------- |
| [docs/project-brief.md](docs/project-brief.md) | 原始需求（唯讀）                          |
| [docs/tech-stack.md](docs/tech-stack.md)       | 技術選型與實作注意事項                    |
| [docs/spec/](docs/spec/README.md)              | 最新規格（Gherkin 驗收場景）              |
| [docs/backlog.md](docs/backlog.md)             | 待處理事項（高／中／低）                  |
| [docs/progress.md](docs/progress.md)           | agent 交接：目前狀態與下一步              |
| [docs/deployment.md](docs/deployment.md)       | 部署說明與部署後驗收                      |
| [data/](data/README.md)                        | ERP 格式、欄位處理方式、mock 資料與示範檔 |

## 常用指令

```sh
npm run dev                                     # 本機開發
npm run test:unit -- run <path> --reporter=dot  # 跑指定測試
npm run type-check && npm run lint             # 型別與 lint
npm run test:e2e                                # e2e（需先 npx playwright install chromium）
```
