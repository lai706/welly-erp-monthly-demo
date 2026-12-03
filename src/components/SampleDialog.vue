<script setup lang="ts">
import { ref } from 'vue'
import { useSampleDialog } from '@/composables/useSampleDialog'
import { useWorkspace } from '@/composables/useWorkspace'
import { SAMPLE_GROUPS, loadSample } from '@/samples'

const ws = useWorkspace()
const dialog = useSampleDialog()
/** 正在載入的檔案路徑；載入中其他按鈕停用 */
const busy = ref<string | null>(null)
/** 錯誤示範檔案多，預設收合，讓視窗一打開就看得到主要示範 */
const COLLAPSED = '錯誤示範'
const showCollapsed = ref(false)

const fileName = (path: string) => path.split('/').pop() ?? path

/** 直接載入並走同一套讀檔流程，會議現場不必先下載再上傳 */
async function use(path: string) {
  if (busy.value) return
  busy.value = path
  try {
    const file = await loadSample(path)
    dialog.hide()
    await ws.selectFiles([file])
  } finally {
    busy.value = null
  }
}

/** 在瀏覽器內產生檔案，不經過網路；內容與原檔逐 byte 相同 */
async function download(path: string) {
  if (busy.value) return
  busy.value = path
  try {
    const file = await loadSample(path)
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    // 等瀏覽器開始下載後再釋放
    setTimeout(() => URL.revokeObjectURL(url), 0)
  } finally {
    busy.value = null
  }
}
</script>

<template>
  <Dialog
    v-model:visible="dialog.open.value"
    header="範例檔"
    modal
    dismissable-mask
    :draggable="false"
    :style="{ width: 'min(640px, calc(100vw - 32px))' }"
  >
    <p class="dim">全部為虛構測試資料，可直接使用或下載</p>

    <template v-for="group in SAMPLE_GROUPS" :key="group.label">
      <button
        v-if="group.label === COLLAPSED"
        type="button"
        class="grp toggle"
        :aria-expanded="showCollapsed"
        aria-controls="sample-collapsed"
        @click="showCollapsed = !showCollapsed"
      >
        <i :class="['pi', showCollapsed ? 'pi-angle-down' : 'pi-angle-right']" aria-hidden="true" />
        {{ group.label }}（{{ group.files.length }}）
      </button>
      <h3 v-else class="grp">{{ group.label }}</h3>
      <ul
        v-show="group.label !== COLLAPSED || showCollapsed"
        :id="group.label === COLLAPSED ? 'sample-collapsed' : undefined"
        class="files"
      >
        <li v-for="f in group.files" :key="f.path">
          <i class="pi pi-file dim" aria-hidden="true" />
          <div class="t">
            <b>{{ fileName(f.path) }}</b>
            <span>{{ f.note }}</span>
          </div>
          <Button
            icon="pi pi-download"
            severity="secondary"
            text
            :aria-label="`下載 ${fileName(f.path)}`"
            :disabled="busy !== null"
            @click="download(f.path)"
          />
          <Button
            label="使用"
            severity="secondary"
            outlined
            size="small"
            :aria-label="`使用 ${fileName(f.path)}`"
            :loading="busy === f.path"
            :disabled="busy !== null && busy !== f.path"
            @click="use(f.path)"
          />
        </li>
      </ul>
    </template>
  </Dialog>
</template>

<style scoped>
.dim {
  color: var(--app-muted);
  font-size: 0.84rem;
}
.grp {
  margin: 12px 0 0;
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--app-muted);
  letter-spacing: 0.06em;
}
.toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: none;
  border: 0;
  padding: 4px 0;
  cursor: pointer;
  font-family: inherit;
}
.toggle:hover {
  color: var(--app-fg);
}
.toggle:focus-visible {
  outline: 2px solid var(--app-fg);
  outline-offset: 2px;
}
.files {
  list-style: none;
  margin: 0;
  padding: 4px 0;
}
.files li {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}
.files li + li {
  border-top: 1px solid var(--app-line);
}
.t {
  flex: 1;
  min-width: 0;
  display: grid;
}
.t span {
  color: var(--app-muted);
  font-size: 0.84rem;
}
</style>
