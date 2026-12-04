# 部署（Deployment）

> 技術背景見 [tech-stack.md](./tech-stack.md) §2.7。部署由使用者 push 到 GitHub 後，Cloudflare 自動建置；agent 不 push。

公開網址：https://erp-monthly-demo.unalai0706.workers.dev

## 1. 平台與設定

- 平台：Cloudflare **Workers Static Assets**（純靜態，沒有 Worker 程式）。Cloudflare 官方建議新專案用 Workers 而非 Pages；Workers 同樣原生支援 `_headers`。
- 設定檔：`wrangler.jsonc`（`name: erp-monthly-demo`、`assets.directory: ./dist`）。
- Cloudflare 建置設定（Workers & Pages → 專案 → Settings → Build）：

  | 欄位           | 值                                                              |
  | -------------- | --------------------------------------------------------------- |
  | Build command  | `npm run build`                                                 |
  | Deploy command | `npx wrangler deploy`（預設）                                   |
  | 環境變數       | `NODE_VERSION` = `26.14.0`（同 `.nvmrc`）                       |
  | API token      | Cloudflare 自動建立的建置用 token，只存在 Cloudflare，不進 repo |

- Worker URL：只開 Production，Preview 關閉（預覽網址也是公開的，demo 用不到）。
- Web Analytics：保持關閉（預設即關閉，會在頁面插入追蹤程式，違反 brief §6）。
- 搜尋引擎：`index.html` 設 `noindex`；分享預覽（Open Graph）不受影響。

## 2. 安全標頭（`public/_headers`）

`vite preview` 透過 `vite.config.ts` 讀同一份檔案，本機即可重現正式環境（`E2E_PREVIEW=1`）。

| 標頭／指令               | 值                                                                                     | 理由                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `default-src`            | `'self'`                                                                               | 未列出的資源（script 等）只能來自自己的網域；不載入外部 CDN、字型、追蹤程式                        |
| `connect-src`            | `'none'`                                                                               | 禁止 fetch／XHR／WebSocket／sendBeacon。即使程式出錯也送不出資料，由瀏覽器保證「資料不離開瀏覽器」 |
| `img-src`                | `'self'`                                                                               | 實測流程中沒有用到 `data:` 圖片，不放行                                                            |
| `style-src`              | `'self' 'unsafe-inline'`                                                               | PrimeVue 執行時插入 `<style>`；拿掉後元件失去主題。只放寬樣式，script 仍不允許 inline              |
| `font-src`               | `'self'`                                                                               | PrimeIcons 字型已打包進 `dist/`                                                                    |
| `object-src`             | `'none'`                                                                               | 不需要 `<object>`／`<embed>`                                                                       |
| `base-uri`               | `'none'`                                                                               | 防止注入 `<base>` 改寫所有相對路徑                                                                 |
| `form-action`            | `'none'`                                                                               | 沒有需要送出的表單，禁止表單把資料送出網站                                                         |
| `frame-ancestors`        | `'none'`                                                                               | 禁止被別的網站嵌入 iframe（點擊劫持）                                                              |
| `Referrer-Policy`        | `no-referrer`                                                                          | 點外部連結時不帶來源網址                                                                           |
| `X-Content-Type-Options` | `nosniff`                                                                              | 不讓瀏覽器猜檔案類型，只執行真正的 JS                                                              |
| `Permissions-Policy`     | `camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-write=(self)` | 停用用不到的裝置功能；第 4、5 步的「複製」需要 `clipboard-write`                                   |

為了符合 CSP 而做的程式調整：

- 不允許 eval：`src/clean/cleanRow.ts` 設 `z.config({ jitless: true })`，否則 Zod 以 `new Function` 試探時會觸發 CSP 違規回報（功能不受影響，但違規會被記錄）。
- 範例檔不用 fetch，以 `?inline` 打包成 JS chunk（見 tech-stack §2.7）。

## 3. 部署步驟

1. 本機確認：`npm run type-check`、`npm run lint`、`npm run test:unit -- run`、`E2E_PREVIEW=1 npm run test:e2e` 全部通過。
2. 使用者 push 到 GitHub 的 `master`。
3. Cloudflare 自動建置並部署；在 Workers & Pages → 專案 → Deployments 查看建置 log（確認 Node 版本）。
4. 依 §4 對公開網址驗收。

## 4. 部署後驗收

以下場景都寫在 `e2e/deploy.spec.ts`。Playwright 每個測試都是全新的瀏覽器 context，等同未登入的無痕視窗。

```sh
E2E_PREVIEW=1 npm run test:e2e                                             # 部署前：本機建置＋正式環境的安全標頭
E2E_BASE_URL=https://erp-monthly-demo.unalai0706.workers.dev npm run test:e2e -- e2e/deploy.spec.ts  # 部署後：對公開網址
```

```gherkin
@DEPLOY-01 @tested
場景: 未登入即可跑完完整流程
  假設 使用無痕視窗開啟公開網址
  當 使用範例檔、檢視報表、複製與下載交接包、貼回範例回覆
  那麼 每個步驟都能完成，且畫面上沒有要求輸入金鑰或密碼的欄位

@DEPLOY-02 @tested
場景: 回應帶有安全標頭，走完流程沒有任何 CSP 違規
  假設 以 vite preview（套用 public/_headers）或公開網址開啟網站
  那麼 回應帶有 CSP（connect-src 'none'）、Referrer-Policy、X-Content-Type-Options、Permissions-Policy
  當 從範例檔走完第 1～5 步（含複製、下載交接包、貼上範例回覆）
  那麼 頁面沒有觸發任何 securitypolicyviolation

@DEPLOY-03 @tested
場景: 整個流程沒有任何對外請求
  當 從範例檔走完第 1～5 步
  那麼 頁面發出的每個請求都指向網站自己的網域（blob:、data: 不經過網路，不計）

@DEPLOY-04 @tested
場景: 資料只存在單一分頁的記憶體
  假設 已在第一個分頁走完流程
  那麼 localStorage、sessionStorage、IndexedDB、cookie 都是空的
  當 在同一個瀏覽器開第二個分頁
  那麼 第二個分頁停在第 1 步，看不到第一個分頁的資料
  當 第一個分頁重新整理
  那麼 資料清空，回到第 1 步

@DEPLOY-05 @tested
場景: 1366×768 解析度下版面可用
  假設 視窗大小為 1366×768
  當 從範例檔走完第 1～5 步
  那麼 每一步都沒有水平捲軸

@DEPLOY-06 @tested
場景: 下載的交接包帶 UTF-8 BOM
  當 在第 4 步下載交接包
  那麼 檔名為「月結交接包_YYYY-MM.txt」，檔案開頭是 EF BB BF

@DEPLOY-07 @tested
場景: 分享預覽與圖示設定齊全
  假設 開啟網站首頁
  那麼 頁面設定 noindex，並有 og:title、og:description、twitter:card
  而且 og:image 是 https 完整網址
  而且 每個圖示與 og:image 的路徑都回應 200 與圖片格式
```

自動化測不到、需要人工確認的項目：

- Cloudflare 沒有插入 Web Analytics：檢視網頁原始碼，只有一個 `/assets/index-*.js` 的 `<script>`。
- 分享預覽：在 LINE 或 Slack 貼上網址，確認卡片的標題、說明與圖片。

## 5. 已知限制與回滾

**已知限制**

- **Cloudflare 的 NEL 標頭**：Cloudflare 會自動加上 `NEL`／`Report-To`，讓瀏覽器在**連線失敗時**向 `a.nel.cloudflare.com` 回報（`success_fraction: 0.0`，成功的請求不回報）。回報內容只有網址、錯誤類型、伺服器 IP；CSV 資料不會出現在網址中，因此不會外洩。這是 zone 層級設定，`workers.dev` 網址無法關閉，`_headers` 的 `! ` 也只能移除 `_headers` 自己加的標頭。CSP 的 `connect-src` 管不到它。
- **網址含帳號子網域**：`unalai0706` 是 Cloudflare 帳號的 workers.dev 子網域，使用者已同意公開。
- **分享預覽快取**：LINE、Facebook 等會快取預覽數天，更換 `og-image.png` 後不一定立即生效。

**回滾**

- 在 Workers & Pages → 專案 → Deployments 選擇先前的版本，按 Rollback（不需要改 repo）。
- 或在本機 `git revert` 有問題的 commit，由使用者 push 後重新部署。
