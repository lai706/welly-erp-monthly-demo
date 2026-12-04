<script setup lang="ts">
import { ref } from 'vue'
import { useSampleDialog } from '@/composables/useSampleDialog'
import { useWorkspace } from '@/composables/useWorkspace'
import ClearConfirm from './ClearConfirm.vue'
import StepNav from './StepNav.vue'

const ws = useWorkspace()
const samples = useSampleDialog()
const confirm = ref<InstanceType<typeof ClearConfirm>>()
</script>

<template>
  <header class="top">
    <div class="wrap">
      <div class="bar">
        <div class="brand">
          <span class="logo"><i class="pi pi-chart-bar" aria-hidden="true" /></span>
          月結報表小工具
        </div>
        <Button
          label="範例檔"
          icon="pi pi-file"
          severity="secondary"
          text
          @click="samples.show()"
        />
        <Button
          v-if="ws.hasData.value"
          label="清除資料"
          icon="pi pi-trash"
          severity="secondary"
          text
          @click="confirm?.toggle($event)"
        />
        <ClearConfirm ref="confirm" />
      </div>
      <StepNav />
    </div>
  </header>
</template>

<style scoped>
.top {
  position: sticky;
  top: 0;
  z-index: 5;
  background: var(--app-surface);
  border-bottom: 1px solid var(--app-line);
}
.bar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 52px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-right: auto;
  font-weight: 700;
  font-size: 1.05rem;
}
.logo {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  background: var(--app-primary);
  color: var(--app-on-primary);
  display: grid;
  place-items: center;
}
.logo .pi {
  font-size: 0.75rem;
}
</style>
