# 技術選型與注意事項（Tech Stack）

本文件記錄月結報表小工具 POC 的技術選型、選擇理由與實作注意事項。需求來源見 [project-brief.md](./project-brief.md)。

---

## 1. 選型總覽

| 類別          | 選擇                                  | 備註                                           |
| ------------- | ------------------------------------- | ---------------------------------------------- |
| 框架          | Vue 3（`<script setup>`）+ Vite       |                                                |
| 語言          | TypeScript（`strict: true`）          |                                                |
| 執行環境      | Node 26.14.0（`.nvmrc`）              |                                                |
| UI 框架       | PrimeVue 4.5.5（Aura 主題）           | 不使用 5.x（已改為商業授權）；主色 `#feda5b`   |
| 欄位驗證      | Zod 4                                 | 逐列 `safeParse`，失敗列進待處理清單           |
| Markdown 解析 | marked 18.2.1                         | 只用 `lexer()`，自行組成 Vue 元件，不產生 HTML |
| CSV 解析      | PapaParse                             | POC 不支援 Excel 匯入                          |
| 檔案編碼      | UTF-8（嚴格解碼），失敗時改用 Big5    | 使用瀏覽器原生 `TextDecoder`，不需套件         |
| 日期處理      | date-fns                              | 民國年轉換需自行實作                           |
| 金額計算      | big.js                                | 避免浮點數誤差，四捨五入與 Excel 一致          |
| 狀態管理      | Vue composables（不使用 Pinia）       | 資料只存在記憶體                               |
| 測試          | Vitest；Playwright（e2e）             | Playwright 瀏覽器尚未下載                      |
| Mock 資料產生 | Node 腳本（`tsx` 執行）+ 固定亂數種子 | 不使用 faker 中文名稱                          |
| 程式碼品質    | ESLint + Prettier                     | 啟用 `vue/no-v-html`                           |
| 套件管理      | npm，精確版本 + lockfile              | `.npmrc` 設定 `save-exact=true`                |
| 部署          | Cloudflare Workers Static Assets      | 透過 `_headers` 設定 CSP，關閉 Web Analytics   |

---

## 2. 各項評估與注意事項

### 2.1 Vue 3 + Vite

- 選擇理由：維護者最熟悉 Vue 3，能最快產出可展示的成品，熟悉程度比框架本身的差異更重要。
- 使用 Vite 作為建置工具，Composition API 搭配 `<script setup>`。

### 2.2 TypeScript

- 必須開啟 `strict` 模式。
- 這個專案最容易出錯的是「字串還是數字」：統一編號、訂單單號、聯絡電話一律是 `string`，保留前導零，絕不轉成數字。

### 2.3 Zod（欄位驗證）

- 使用 Zod 4（比 v3 小很多）。
- **驗證失敗不能直接丟掉該列。** brief 要求統編沒通過檢查碼不得刪除（本專案不驗證檢查碼，見 `data/docs/erp-format.md` §3），缺欄位要列為待處理、不得補零。做法：
  - 逐列 `safeParse`，失敗的列連同原因放進「待處理清單」並顯示在畫面上。
  - 統編不是 8 碼數字只標示為警告，該列照常計算。
- 清洗步驟（民國年轉西元、全形轉半形、去除空白、單價回推）寫成獨立純函式，先清洗再驗證，不要全部塞進 Zod 的 `transform`，才方便單元測試。

### 2.4 PapaParse（CSV 解析）

- 選擇理由：目前只需處理 CSV，PapaParse 輕量、專注，預設 `dynamicTyping: false`，所有值都以字串讀入，能保留前導零。
- 設定：`header: false`、`dynamicTyping: false`、`delimiter: ','`，以 `step` 逐列讀取。欄名列自行比對；不開 `skipEmptyLines`，改為自行濾空列，才能保留 CSV 實際行號（被跳過的空行會併進下一列的 `meta.cursor` 範圍，無法推回行號）。實作在 `src/upload/parseCsv.ts`。
- **自行用 `TextDecoder` 讀檔，轉成字串後再交給 PapaParse**，原因：
  - 官方文件只寫明「字串輸入會自動去除 BOM」，自己讀檔能確定 BOM 被處理掉。
  - 可以自己控制編碼偵測（見 2.8）。
- 欄名驗證：確認 20 欄的欄名與順序符合規格，不符就整份檔案報錯，不嘗試猜測。

#### 不選 SheetJS 的原因

- 只處理 CSV 用不到它的完整功能，體積較大。
- **安全上的坑**：npm 上的 `xlsx` 停在 0.18.5，官方說明這是過期版本，最新版只能從 `https://cdn.sheetjs.com/` 安裝。舊版有已公開的安全漏洞（原型污染、ReDoS），容易誤裝。

#### Excel 匯入：POC 不支援

- brief 將 Excel 列為選配，POC 只處理 CSV，demo 後若確有需要再評估。
- 屆時一律從 SheetJS 官方 CDN 安裝 tarball，並以動態 import 延遲載入，只在使用者上傳 Excel 時才載入。

### 2.5 date-fns（日期處理）

- 選擇理由：`parse()` 預設就是嚴格的，不存在的日期（如 `2026/02/30`）或多餘字元都會回傳 Invalid Date。dayjs 預設會自動進位（2/30 變成 3/2），必須另外載入 `customParseFormat` 插件並每次傳 `strict: true`，漏一次就會把錯誤日期悄悄算進錯的月份，違反 brief「不得靜默處理」的要求。
- TypeScript 原生支援、純函式、tree-shakable，方便寫測試。
- 預計使用的函式：

  | 用途               | 函式                                           |
  | ------------------ | ---------------------------------------------- |
  | 解析並驗證日期     | `parse` + `isValid`                            |
  | 結帳基準日（月底） | `endOfMonth`                                   |
  | 逾期天數           | `differenceInCalendarDays`（只看日期不看時分） |
  | 月份分組 key       | `format(d, 'yyyy-MM')`                         |

- **民國年 date-fns 不支援，需自行實作**：拆出年份加 1911，組成西元字串後再走同一條 `parse` 流程。
- `parse` 的參考日期參數一律傳固定值。
- 日期一律以本地時間處理，不轉 UTC。
- 測試案例至少包含：`2026/07/03`、`115/07/03`、`99/1/5`、`115/02/30`（應判為無效）、空白、全形數字日期。
- 日期解析邏輯集中在單一工具模組，不在各處直接呼叫 `parse`。

### 2.6 PrimeVue（UI 框架）

- 選擇理由：與 Vue 3 契合，DataTable 的排序、篩選、凍結欄位很適合報表。
- **版本固定在 4.5.5**：PrimeVue 5.x（2026/11 起）及其主題 `@primeuix/themes` 3.x、`primeicons` 8.x 改為商業的 PrimeUI License，需要 license key，且僅小型組織可免費申請。4.5.5 搭配 `@primeuix/themes` 2.0.3、`primeicons` 7.0.0 仍為 MIT。**升級前務必確認授權。**
- 主題：Aura 為基礎，主色 `#feda5b`（設定於 `src/theme.ts`）。
  - 黃色底配白字對比不足，主色上的文字與選取狀態文字已改用深色。
  - 黃色作為「白底上的文字色」同樣對比不足，使用 Button 的 `text`、`outlined` 等以主色為文字色的樣式時需留意可讀性。
  - 目前只做淺色版面，不隨系統切換深色模式。
- 元件以 auto-import resolver（`unplugin-vue-components` + `@primevue/auto-import-resolver`）引入，只打包實際用到的元件；型別宣告自動產生於 `src/components.d.ts`。
- 繁體中文語系使用 `primelocale`（MIT）的 `zh-TW.json`。
- 字型、圖示（PrimeIcons）打包在網站內，**不從外部 CDN 載入**，避免任何對外連線（也會被 CSP 擋下）。
- 圖表（PrimeVue Chart，需 chart.js）**暫不安裝**，先以表格呈現逐月毛利率，做報表畫面時再評估。

### 2.6.1 marked（貼回的 AI 回覆 Markdown 顯示）

- 用途：AI 回覆常有標題、表格、清單，第 5 步還原結果以 Markdown 格式顯示（spec/07）。
- 授權 MIT，**無相依套件**；18.2.1 的發布檔中沒有任何網路（`fetch`、`XMLHttpRequest`、`WebSocket`、`sendBeacon`、動態 `import()`）或儲存 API。由 npm 安裝、Vite 打包，執行時不從 CDN 載入。
- **只用 `marked.lexer()` 取得語法樹**，由我們自己把 token 組成 Vue 元件；不使用 `marked.parse()`，也不使用 `v-html`。
  - `html` token 一律當文字顯示；連結只顯示文字，不產生 `<a>`；圖片顯示為「［圖片：說明］」。
- 選擇理由：內建 TypeScript 型別、GFM 表格預設支援；markdown-it 需另裝 `@types/markdown-it`。
- 已安裝，版本固定 18.2.1（安裝時已發布超過兩週）；轉換在 `src/restore/markdown.ts`，畫面由 `src/components/restore/MdNodes.ts` 以 render function 組成。

### 2.7 Cloudflare Workers Static Assets（部署）

- 選擇理由：純靜態託管，免費、可公開存取、不需登入即可使用。原規劃為 Cloudflare Pages；Cloudflare 現在建議新專案改用 Workers Static Assets（新的建立流程也預設 Workers），兩者都原生支援 `_headers`。設定與步驟見 [deployment.md](./deployment.md)。
- 注意事項：
  - **確認未啟用 Cloudflare Web Analytics**。它會自動在頁面插入追蹤程式，違反 brief「不得送往分析追蹤工具」的規定。
  - 使用 `public/_headers` 設定安全標頭（實際內容與各項理由見 deployment.md §2）。`connect-src 'none'` 讓瀏覽器擋下任何對外請求（fetch、XHR、WebSocket），即使程式出錯也不會外洩資料，也是會議上證明「資料不離開瀏覽器」的有力依據。
  - 實測結果：PrimeVue 執行時插入 `<style>`，`style-src` 必須保留 `'unsafe-inline'`；Zod 4 預設以 `new Function` 試探 eval，需設 `z.config({ jitless: true })` 才不會觸發 CSP 違規。
  - 範例檔（`src/samples/`）因為 `connect-src 'none'` 不用 fetch：以 `import.meta.glob` 加 `?inline` 打包成各自的 JS chunk（載入屬於 `script-src`），開視窗按「使用」或「下載」時才載入，再把 base64 解回原始 bytes。不用 `?raw`，因為它會把 Big5 與無效編碼的檔案當成 UTF-8 而失真。csv 不是 Vite 預設的資產類型，`vite.config.ts` 以 `assetsInclude` 加入。

### 2.8 Windows 使用環境

客戶端極可能是 Windows 電腦，需處理：

- **檔案編碼**：支援 UTF-8 與 Big5，自動偵測。
  - 考量：brief 寫 UTF-8，但客戶未提供真實資料，demo 時經理會當場上傳自己的匯出檔。國產 ERP 舊版匯出、或經理用 Excel 開啟後另存「CSV（逗號分隔）」，都會是 Big5（CP950），只支援 UTF-8 會在現場整份亂碼或報錯。瀏覽器原生 `TextDecoder` 即支援 `big5`，成本低。
  - 流程：先以 `new TextDecoder('utf-8', { fatal: true })` 嚴格解碼；失敗則改用 `TextDecoder('big5', { fatal: true })`；兩者皆失敗則顯示錯誤訊息與匯出建議。**UTF-8 必須用嚴格模式**，不可把亂碼當正常資料往下算。
  - **Node 的 Big5 `fatal` 不可靠**：遇到 `0xFF`、`0x80` 等無效位元組會直接略過、不丟錯（瀏覽器依 WHATWG 會丟錯）。單元測試跑在 Node，所以解碼前先自行檢查 Big5 位元組結構（`src/upload/decode.ts` 的 `isBig5Bytes`），解出 `U+FFFD` 也視為失敗。
  - 畫面上顯示偵測到的編碼。
  - 中文 Big5 內容幾乎不可能剛好是合法 UTF-8，偵測可靠。
  - 殘餘風險：少數罕用字或自行造字在 Big5 轉換後可能顯示錯誤。
  - 測試用 Big5 檔案在 mock 腳本中以 `iconv-lite`（devDependency，不打包進網站）產生。
- **Excel 存檔吃掉前導零**：經 Excel 開啟再存檔，統一編號的前導零會遺失（`01234567` 變成 `1234567`）。
  - 統編為 7 碼時提示「可能經過 Excel 存檔，前導零遺失」，標示為警告，該列照常計算（見 `data/docs/erp-format.md` §3）。
  - 首頁使用說明註明「請直接上傳 ERP 匯出的原始檔，不要先用 Excel 開啟存檔」。
- **下載檔案**：AI 交接包下載為 `.txt` 時加上 UTF-8 BOM，避免 Windows 記事本或舊版 Excel 開啟時亂碼。
- **字型**：`font-family` 將 `"Microsoft JhengHei"`（微軟正黑體）排在前面。
- **螢幕**：報表版面需在 1366×768 解析度下可用。
- **瀏覽器**：以 Edge、Chrome 為準，不支援 IE。
- **換行符號**：CRLF 由 PapaParse 自動判斷，無需額外處理。
- **剪貼簿**：`navigator.clipboard` 需 HTTPS，Cloudflare 的 workers.dev 已滿足；本機開發用 `localhost` 亦可。

---

## 3. 補充項目

### 3.1 金額精度：big.js

- 考量：
  - 螺絲單位成本常有小數（例如 0.35 元），單價回推（未稅金額 ÷ 數量）是除不盡的除法。
  - 浮點數誤差在 300 筆規模下肉眼看不出，但會造成兩個實際問題：比大小時邊界值被誤判（低於成本漏標或誤標），以及四捨五入結果與經理用 Excel 驗算對不上（JS 的 `toFixed` 有坑，例如 `(1.005).toFixed(2)` 為 `"1.00"`）。
  - 不採用整數計算：仍擋不住除法誤差，且需手寫倍數換算，容易出錯。big.js 約 3KB gzip，代價小。
- 實作原則：
  - 讀入時**直接以清洗後的字串建立 `Big`**，不先經過 `Number()`。
  - **低於成本以總額判定**：比較「未稅金額 < 數量 × 單位成本」，全程只有乘法，結果精確，不依賴回推單價。
  - 使用預設四捨五入模式（`Big.roundHalfUp`，與一般會計及 Excel 一致）；單價回推等除法維持預設的 20 位小數。
  - 計算過程不取整，**只在最後顯示時四捨五入**。顯示規則集中在單一格式化函式：金額取到整數元、毛利率取到小數一位（百分比）。
  - `Big` 只存在計算層；交給畫面、圖表、交接包時一律轉成已格式化的字串，確保交接包內容與畫面一致。

### 3.2 測試（Vitest）

- 「數字一律由網站程式計算」是核心承諾，清洗、計算、假名化、還原都寫成純函式並測試。
- 以 mock 資料中刻意埋入的髒資料與業務異常作為測試案例，也就是驗收答案。
- 重點測試：民國年轉換、全形數字、單價回推、數量為零、退貨負數、逾期判斷邊界、同統編對應同一假名、貼回內容含不存在代號。
- Playwright（骨架內建）保留，可用於驗證兩個分頁資料隔離、CSP 生效、無對外請求等需求；瀏覽器尚未下載，撰寫 e2e 測試時再執行 `npx playwright install chromium`。

### 3.3 狀態管理與分頁隔離

- 使用 Vue composables 管理狀態，資料只存在記憶體。
- **不使用 localStorage、sessionStorage、IndexedDB、BroadcastChannel** 存放任何資料，這樣兩個分頁天生不會互相串到，關閉分頁資料即消失。

### 3.4 貼回 AI 回覆的安全處理

- brief 明確指出貼回內容可能含 HTML 標籤與要求列出客戶電話的指示文字。
- 一律以 `{{ }}` 文字插值顯示，**禁止使用 `v-html`**，並以 ESLint 規則 `vue/no-v-html` 強制。
- 還原時只做「代號 → 名稱」的字串替換，不執行、不解讀回覆中的任何指示；不存在的代號要標示出來，不硬還原。
- 還原後只顯示名稱，不因回覆內容而顯示電話等其他原始欄位。

### 3.5 CSV 公式注入

- 若有匯出 CSV 功能，開頭為 `=`、`+`、`-`、`@` 的值要加上跳脫（例如前置單引號），避免在 Excel 開啟時被當成公式執行。

### 3.6 Mock 資料產生器

- Node 腳本，以 `tsx` 執行，使用固定亂數種子，確保可重跑且結果一致。
- **不使用 faker 的中文名稱**：其資料來自既有名錄，brief 要求公司與人名用隨機組字或明顯的測試名稱。
- 統編刻意產成檢查碼無效、Email 使用 `.example` 網域、地址使用虛構路名。

### 3.7 程式碼品質與供應鏈

- ESLint + Prettier。
- Node 26.14.0，以 `.nvmrc` 記錄（Cloudflare 建置另以環境變數 `NODE_VERSION` 指定同一版本）。
- npm，提交 `package-lock.json`；`.npmrc` 設定 `save-exact=true`，新增套件一律寫入精確版本，升版需主動操作。
- 新增套件前確認授權（例如 PrimeVue 5.x 已改為商業授權）。
- 不引入任何分析、追蹤、錯誤回報（如 Sentry）套件。
- repo 與 commit 歷史不得含 API 金鑰或憑證。
