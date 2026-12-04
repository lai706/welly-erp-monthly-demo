<script setup lang="ts">
/** 清除資料的頁面內確認框；頂部列「清除資料」與第 5 步「換一份檔案」共用（spec/01 UI-04、UI-06） */
import { ref } from 'vue'
import { useWorkspace } from '@/composables/useWorkspace'

const ws = useWorkspace()
const popover = ref<{ toggle: (e: Event) => void; hide: () => void }>()

function doClear() {
  popover.value?.hide()
  ws.clear()
}

defineExpose({ toggle: (e: Event) => popover.value?.toggle(e) })
</script>

<template>
  <Popover ref="popover">
    <div class="confirm" role="dialog" aria-label="清除資料">
      <p>清除這份檔案的所有資料，回到第一步？</p>
      <div class="actions">
        <Button
          label="取消"
          severity="secondary"
          outlined
          size="small"
          @click="popover?.hide()"
        />
        <Button label="清除" severity="danger" size="small" @click="doClear" />
      </div>
    </div>
  </Popover>
</template>

<style scoped>
.confirm {
  display: grid;
  gap: 12px;
  width: 240px;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
