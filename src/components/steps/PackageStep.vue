<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { baseDateNotice, type MonthlyReport } from '@/calc'
import { useWorkspace } from '@/composables/useWorkspace'
import type { Pseudonyms } from '@/package'
import { packageFileName } from '@/package'

const props = defineProps<{ report: MonthlyReport; codes: Pseudonyms }>()
const ws = useWorkspace()

const text = computed(() => ws.packageText.value)
const notice = computed(() => baseDateNotice(props.report))
const exact = computed({
  get: () => ws.state.exactAmounts,
  set: (value: boolean) => ws.setExactAmounts(value),
})

const copied = ref(false)
const copyFailed = ref(false)
// 交接包重新產生（改基準日、切換金額模式）後，先前複製的內容已不是最新的
watch(text, () => {
  copied.value = false
})

async function copy() {
  if (!text.value) return
  try {
    await navigator.clipboard.writeText(text.value)
    copied.value = true
    copyFailed.value = false
  } catch {
    copyFailed.value = true
  }
}

/** 在瀏覽器內產生檔案，不經過網路；UTF-8 加 BOM，Windows 記事本才不會亂碼 */
function download() {
  if (!text.value) return
  const blob = new Blob(['﻿', text.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = packageFileName(props.report.baseDate)
  a.click()
  // 等瀏覽器開始下載後再釋放
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
</script>

<template>
  <div class="package">
    <h2>AI 交接包</h2>

    <div v-if="!text" class="panel empty-state" data-testid="package-empty">
      <i class="pi pi-info-circle" aria-hidden="true" />
      <b>{{ notice?.title ?? '沒有可產生交接包的資料' }}</b>
      <span v-if="notice">{{ notice.detail }}</span>
      <Button
        v-if="notice?.canReset"
        label="恢復預設基準日"
        severity="secondary"
        outlined
        size="small"
        @click="ws.resetBaseDate()"
      />
    </div>

    <div v-else class="grid">
      <div class="panel">
        <pre class="pkg" data-testid="package-text" tabindex="0" aria-label="交接包內容">{{
          text
        }}</pre>
      </div>

      <aside class="panel side">
        <Button
          :label="copied ? '已複製' : '複製交接包'"
          :icon="copied ? 'pi pi-check' : 'pi pi-copy'"
          @click="copy"
        />
        <Button
          label="下載 .txt"
          icon="pi pi-download"
          severity="secondary"
          outlined
          @click="download"
        />
        <p v-if="copied" class="hint" role="status">
          貼到公司核准的 AI 工具，拿到回覆後按「下一步」。
        </p>
        <p v-else-if="copyFailed" class="hint bad" role="alert">
          瀏覽器不允許複製，請改用「下載 .txt」。
        </p>
        <hr />
        <ul class="checks" aria-label="檢查清單">
          <li><i class="pi pi-check" aria-hidden="true" /><span>客戶只以代號表示</span></li>
          <li><i class="pi pi-check" aria-hidden="true" /><span>不含聯絡人、電話、地址</span></li>
          <li><i class="pi pi-check" aria-hidden="true" /><span>不含單價與單位成本</span></li>
        </ul>
        <hr />
        <div>
          <label class="switch">
            <ToggleSwitch v-model="exact" input-id="exact-amounts" />
            <span>金額精確到元</span>
          </label>
          <p class="hint">{{ exact ? '只有一筆的金額仍取到萬元' : '目前金額取到萬元' }}</p>
        </div>
        <hr />
        <details class="kmap" data-testid="code-map">
          <summary>代號對照（只在本機）</summary>
          <ul>
            <li v-for="c in codes.list" :key="c.code">
              <b class="num">{{ c.code }}</b><span>{{ c.name }}</span>
            </li>
          </ul>
        </details>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.package {
  display: grid;
  gap: 16px;
}
h2 {
  font-size: 1.25rem;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 280px;
  gap: 20px;
  align-items: start;
}
.pkg {
  margin: 0;
  padding: 20px 24px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-family: var(--app-font);
  font-size: 0.92rem;
  line-height: 1.8;
  max-height: 62vh;
  overflow: auto;
}
.pkg:focus-visible {
  outline: 2px solid var(--app-primary);
  outline-offset: -2px;
}
.side {
  position: sticky;
  top: 140px;
  padding: 18px;
  display: grid;
  gap: 14px;
}
.side hr {
  border: 0;
  border-top: 1px solid var(--app-line);
  margin: 0;
}
.hint {
  margin: 0;
  color: var(--app-muted);
  font-size: 0.86rem;
}
.hint.bad {
  color: var(--app-bad);
}
.checks {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 6px;
  font-size: 0.88rem;
}
.checks li {
  display: flex;
  gap: 8px;
  align-items: center;
  color: var(--app-ok);
}
.checks li span {
  color: var(--app-fg);
}
.switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
.switch + .hint {
  margin-top: 6px;
}
.kmap summary {
  cursor: pointer;
  color: var(--app-muted);
  font-size: 0.88rem;
}
.kmap ul {
  list-style: none;
  margin: 8px 0 0;
  padding: 0;
  display: grid;
  gap: 4px;
  font-size: 0.86rem;
  max-height: 220px;
  overflow: auto;
}
.kmap li {
  display: flex;
  gap: 10px;
}
.empty-state b {
  color: var(--app-fg);
}
@media (max-width: 860px) {
  .grid {
    grid-template-columns: 1fr;
  }
  .side {
    position: static;
  }
}
</style>
