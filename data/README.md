# data/

> **本資料夾的所有資料皆為虛構測試資料。** 公司名稱、人名、統一編號、電話、Email、地址均為捏造，不取自任何真實名錄；若與真實世界同名純屬巧合。

這個資料夾集中放所有與資料相關的內容：ERP 格式說明、欄位處理方式、mock 資料產生器與示範檔。

## 結構

```
data/
├── README.md         本檔：導覽、重新產生的方式
├── docs/
│   ├── erp-format.md      ERP 20 欄格式、輸入規格、清洗規則
│   ├── data-handling.md   每欄的處理方式、理由、殘餘風險（brief §5 指定）
│   ├── mock-data.md       產生規則、埋入的髒資料與業務異常（brief §7 指定，即驗收答案）
│   └── samples.md         每份示範檔的用途、內容與上傳後預期結果
├── scripts/          mock 資料產生器（tsx 執行、固定亂數種子）
└── samples/          產生器的輸出，commit 進 repo
    ├── main/         主要 demo 檔（2026/08～2026/11）＋ manifest.json
    ├── variant/      欄位相同、內容不同的檔案
    └── errors/       錯誤示範檔（每份只放一種錯），也是測試讀取的檔案
```

## 使用規則

- `data/samples/` 是示範檔**唯一的來源**：網站以 `?url` import 打包供下載，測試直接讀取同一份檔案，不另外複製。
- `.gitignore` 全面忽略 `*.csv`、`*.xls`、`*.xlsx`，只放行 `data/samples/` 內的 CSV，避免真實 ERP 匯出檔被誤 commit。
- **manifest 只記錄「埋了什麼」**，不記錄由程式算出的預期數字，避免拿自己的答案驗證自己。需要預期數字的小檔，數字以手算方式寫在 `docs/samples.md`。

## 重新產生

```sh
npm run gen:data
```

- 固定亂數種子，重跑結果完全一致；`data/scripts/__tests__/` 會比對已 commit 的檔案，改了產生器卻忘了重跑時測試會失敗。
- `.gitattributes` 對 `data/samples/**` 設定 `-text`，保留 CRLF、BOM 與 Big5 的原始位元組。
