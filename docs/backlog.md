# Backlog

## 定版前清理未使用的套件與程式碼

- 時機：整體流程順暢、準備定版時。
- 內容：檢查 create-vue 骨架帶入的 Pinia 與 vue-router（`src/stores/`、`src/router/`、`src/main.ts` 中的引用），若確定沒有用到就刪除；同時一併檢查其他未使用的套件、設定與範例程式碼，保持輕量。
- 背景：[tech-stack.md](./tech-stack.md) 決定狀態管理使用 composables、整個流程為單頁，Pinia 與 vue-router 目前先保留不動。
