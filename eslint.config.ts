import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginPlaywright from 'eslint-plugin-playwright'
import pluginVitest from '@vitest/eslint-plugin'
import pluginOxlint from 'eslint-plugin-oxlint'
import skipFormatting from 'eslint-config-prettier/flat'

// To allow more languages other than `ts` in `.vue` files, uncomment the following lines:
// import { configureVueProject } from '@vue/eslint-config-typescript'
// configureVueProject({ scriptLangs: ['ts', 'tsx'] })
// More info at https://github.com/vuejs/eslint-config-typescript/#advanced-setup

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**']),

  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  {
    name: 'app/security',
    rules: {
      // 貼回的 AI 回覆一律當純文字處理，禁止 v-html（見 docs/tech-stack.md 3.4）
      'vue/no-v-html': 'error',
    },
  },

  {
    // 讀檔、計算與清洗邏輯不得使用系統日期，一律以基準日為準（CLAUDE.md、spec/04 CALC-28）
    name: 'app/no-system-date',
    files: ['src/calc/**/*.ts', 'src/clean/**/*.ts', 'src/upload/**/*.ts'],
    ignores: ['src/calc/**/__tests__/**', 'src/clean/**/__tests__/**', 'src/upload/**/__tests__/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "NewExpression[callee.name='Date'][arguments.length=0]",
          message: '計算邏輯不得使用系統日期，請以基準日計算。',
        },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: '計算邏輯不得使用系統日期，請以基準日計算。' },
      ],
    },
  },

  {
    ...pluginPlaywright.configs['flat/recommended'],
    files: ['e2e/**/*.{test,spec}.{js,ts,jsx,tsx}'],
  },

  {
    name: 'app/e2e-assertions',
    files: ['e2e/**/*.{test,spec}.{js,ts,jsx,tsx}'],
    rules: {
      // e2e/helpers.ts 內的共用斷言
      'playwright/expect-expect': [
        'warn',
        { assertFunctionNames: ['expectCheckStep', 'expectUploadError'] },
      ],
    },
  },

  {
    ...pluginVitest.configs.recommended,
    files: ['src/**/__tests__/*', 'data/scripts/__tests__/*'],
  },

  ...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),

  skipFormatting,
)
