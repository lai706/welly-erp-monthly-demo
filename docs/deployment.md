# 部署（Deployment）

> 骨架，部署前補齊。技術背景見 [tech-stack.md](./tech-stack.md) §2.7。部署一律由使用者手動執行。

## 1. 平台與設定

- 平台：Cloudflare Pages（靜態託管）
- 建置指令：`npm run build`；輸出目錄：`dist`
- Node 版本：讀取 `.nvmrc`
- 關閉 Cloudflare Web Analytics

## 2. 安全標頭（`_headers`）

待補：CSP 設定與各項理由。

## 3. 部署步驟

待補。

## 4. 部署後驗收

在**未登入任何帳號的無痕視窗**中，以公開網址逐項驗收。

```gherkin
@DEPLOY-01 @todo
場景: 未登入即可跑完完整流程
  假設 使用無痕視窗開啟公開網址
  當 上傳示範檔、檢視報表、產生交接包、貼回 AI 回覆
  那麼 每個步驟都能完成，且不需要登入或輸入金鑰
```

```gherkin
@DEPLOY-02 @tested
場景: 回應帶有安全標頭，走完流程沒有任何 CSP 違規
  假設 以 vite preview（套用 public/_headers）或公開網址開啟網站
  那麼 回應帶有 CSP（connect-src 'none'）、Referrer-Policy、X-Content-Type-Options、Permissions-Policy
  當 從範例檔走完第 1～5 步（含複製、下載交接包、貼上範例回覆）
  那麼 頁面沒有觸發任何 securitypolicyviolation

@DEPLOY-07 @tested
場景: 分享預覽與圖示設定齊全
  假設 開啟網站首頁
  那麼 頁面設定 noindex，並有 og:title、og:description、twitter:card
  而且 og:image 是 https 完整網址
  而且 每個圖示與 og:image 的路徑都回應 200 與圖片格式
```

待補場景：

- 整個流程沒有任何對外請求
- 兩個分頁的資料互不相通
- 1366×768 解析度下版面可用
- 下載的 `.txt` 帶 UTF-8 BOM

## 5. 已知限制與回滾

待補。
