<script setup lang="ts">
import { ref } from 'vue'
import { useSampleDialog } from '@/composables/useSampleDialog'
import { useWorkspace } from '@/composables/useWorkspace'

const ws = useWorkspace()
const samples = useSampleDialog()
const input = ref<HTMLInputElement>()
const dragging = ref(false)

function pick() {
  if (!ws.state.loading) input.value?.click()
}

function onChange() {
  const el = input.value
  if (!el?.files) return
  const files = Array.from(el.files)
  // 清空，讓同一份檔案可以再選一次
  el.value = ''
  void ws.selectFiles(files)
}

function onDrop(e: DragEvent) {
  dragging.value = false
  void ws.selectFiles(Array.from(e.dataTransfer?.files ?? []))
}
</script>

<template>
  <section class="upload">
    <Message v-if="ws.state.uploadError" severity="error" :closable="false" role="alert">
      <div class="msg">
        <b>{{ ws.state.uploadError.title }}</b>
        <span>{{ ws.state.uploadError.detail }}</span>
      </div>
    </Message>

    <Message
      v-if="ws.state.replaceFile"
      severity="warn"
      :closable="false"
      data-testid="replace-confirm"
    >
      <div class="msg row">
        <div class="msg">
          <b>換成新檔案？目前的報表與交接包會清除。</b>
          <span>{{ ws.state.replaceFile.name }}</span>
        </div>
        <Button
          label="取消"
          severity="secondary"
          outlined
          size="small"
          @click="ws.cancelReplace()"
        />
        <Button label="換檔" size="small" @click="ws.confirmReplace()" />
      </div>
    </Message>
    <div v-else-if="ws.state.file" class="current panel" data-testid="current-file">
      <i class="pi pi-file" aria-hidden="true" />
      <span class="name">{{ ws.state.file.name }}</span>
      <span class="dim num">{{ ws.state.file.totalRows }} 列</span>
      <Button
        label="繼續"
        icon="pi pi-angle-right"
        icon-pos="right"
        size="small"
        @click="ws.resume()"
      />
    </div>

    <div
      class="drop"
      :class="{ dragging, loading: ws.state.loading }"
      role="button"
      tabindex="0"
      aria-label="選擇 CSV 檔案"
      @click="pick"
      @keydown.enter.prevent="pick"
      @keydown.space.prevent="pick"
      @dragenter.prevent="dragging = true"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <template v-if="ws.state.loading">
        <i class="pi pi-spinner pi-spin big" aria-hidden="true" />
        <b>讀取中…</b>
      </template>
      <template v-else>
        <span class="icon"><i class="pi pi-upload" aria-hidden="true" /></span>
        <h1>拖放 ERP 訂單明細 CSV，在瀏覽器內產生月結報表與 AI 交接包</h1>
        <small>請上傳 ERP 匯出的原始檔，勿先用 Excel 開啟存檔</small>
      </template>
    </div>
    <input
      ref="input"
      type="file"
      accept=".csv"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      data-testid="file-input"
      @change="onChange"
    />

    <div class="meta">
      <p class="safe"><i class="pi pi-lock" aria-hidden="true" />資料只在這台電腦處理，不會上傳</p>
      <button type="button" class="link" @click="samples.show()">沒有檔案？使用範例檔</button>
    </div>
  </section>
</template>

<style scoped>
.upload {
  max-width: 680px;
  margin: 4vh auto 0;
  display: grid;
  gap: 20px;
  text-align: center;
}
.msg {
  display: grid;
  gap: 2px;
  text-align: left;
}
.msg.row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.msg.row > .msg {
  flex: 1;
}
.current {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  text-align: left;
}
.current .name {
  font-weight: 700;
}
.current .dim {
  color: var(--app-muted);
  margin-right: auto;
}
.drop {
  border: 2px dashed var(--app-line);
  border-radius: 12px;
  background: var(--app-surface);
  padding: 48px 24px;
  display: grid;
  gap: 10px;
  justify-items: center;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s;
}
.drop:hover,
.drop:focus-visible,
.drop.dragging {
  border-color: var(--app-primary);
  background: var(--app-primary-soft);
  outline: none;
}
.drop.loading {
  pointer-events: none;
}
.drop h1 {
  font-size: 1.05rem;
  line-height: 1.5;
}
.drop small {
  color: var(--app-muted);
}
.icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--app-primary-soft);
  display: grid;
  place-items: center;
}
.icon .pi {
  font-size: 1.4rem;
}
.big {
  font-size: 1.6rem;
}
.meta {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 20px;
  font-size: 0.88rem;
}
.link {
  background: none;
  border: 0;
  padding: 0;
  font: inherit;
  color: var(--app-muted);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.link:hover {
  color: var(--app-fg);
}
.link:focus-visible {
  outline: 2px solid var(--app-fg);
  outline-offset: 2px;
}
.safe {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  color: var(--app-ok);
}
</style>
