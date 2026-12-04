<script setup lang="ts">
import { computed, ref } from 'vue'
import { excludedNote } from '@/clean'
import { useWorkspace } from '@/composables/useWorkspace'
import { LAST_STEP, canGoTo, nextLabel } from '@/composables/wizard'
import ClearConfirm from './ClearConfirm.vue'

const ws = useWorkspace()
const confirm = ref<InstanceType<typeof ClearConfirm>>()

const next = computed(() => nextLabel(ws.state.step))
/** 計入報表 0 列時第 3 步鎖住，第 2 步的下一步停用（spec/01 UI-07） */
const nextLocked = computed(() => !canGoTo(ws.state.step + 1, ws.openUntil.value))
const note = computed(() =>
  ws.state.step === 1 && ws.state.clean ? excludedNote(ws.state.clean) : null,
)
</script>

<template>
  <footer v-if="ws.state.step > 0" class="foot">
    <div class="wrap">
      <Button
        label="上一步"
        icon="pi pi-angle-left"
        severity="secondary"
        outlined
        @click="ws.goTo(ws.state.step - 1)"
      />
      <span class="note" data-testid="footer-note">{{ note }}</span>
      <Button
        v-if="next"
        :label="next"
        icon="pi pi-angle-right"
        icon-pos="right"
        :disabled="nextLocked"
        data-testid="footer-next"
        @click="ws.goTo(ws.state.step + 1)"
      />
      <Button
        v-else-if="ws.state.step === LAST_STEP"
        label="換一份檔案"
        icon="pi pi-refresh"
        severity="secondary"
        outlined
        @click="confirm?.toggle($event)"
      />
      <ClearConfirm ref="confirm" />
    </div>
  </footer>
</template>

<style scoped>
.foot {
  position: sticky;
  bottom: 0;
  z-index: 4;
  background: var(--app-surface);
  border-top: 1px solid var(--app-line);
}
.wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 60px;
}
.note {
  margin-left: auto;
  color: var(--app-muted);
  font-size: 0.88rem;
}
</style>
