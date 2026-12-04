<script setup lang="ts">
import { computed } from 'vue'
import { useWorkspace } from '@/composables/useWorkspace'
import { STEPS, stepState } from '@/composables/wizard'

const ws = useWorkspace()

const items = computed(() =>
  STEPS.map((label, i) => ({
    label,
    index: i,
    state: stepState(i, ws.state.step, ws.state.maxStep, ws.openUntil.value),
  })),
)
</script>

<template>
  <nav class="stepper" aria-label="步驟">
    <template v-for="item in items" :key="item.index">
      <button
        type="button"
        class="step"
        :class="item.state"
        :disabled="item.state === 'locked'"
        :aria-current="item.state === 'current' ? 'step' : undefined"
        @click="item.state !== 'current' && ws.goTo(item.index)"
      >
        <span class="n">
          <i v-if="item.state === 'done'" class="pi pi-check" aria-hidden="true" />
          <template v-else>{{ item.index + 1 }}</template>
        </span>
        <span class="lbl">{{ item.label }}</span>
      </button>
      <span
        v-if="item.index < STEPS.length - 1"
        class="ln"
        :class="{ done: ws.hasData.value && item.index < ws.state.maxStep }"
      />
    </template>
  </nav>
</template>

<style scoped>
.stepper {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-block: 12px 14px;
}
.step {
  display: flex;
  align-items: center;
  gap: 8px;
  background: none;
  border: 0;
  padding: 4px 2px;
  cursor: pointer;
  color: var(--app-muted);
  white-space: nowrap;
  border-radius: 6px;
}
.step:focus-visible {
  outline: 2px solid var(--app-fg);
  outline-offset: 2px;
}
.n {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--app-line);
  background: var(--app-surface);
  font-weight: 700;
  font-size: 0.85rem;
}
.n .pi {
  font-size: 0.8rem;
}
.step.done,
.step.open {
  color: var(--app-fg);
}
.step.done .n {
  background: var(--app-fg);
  border-color: var(--app-fg);
  color: var(--app-surface);
}
.step.current {
  color: var(--app-fg);
  font-weight: 700;
  cursor: default;
}
.step.current .n {
  width: 32px;
  height: 32px;
  font-size: 0.95rem;
  background: var(--app-primary);
  border: 2px solid var(--app-fg);
  color: var(--app-on-primary);
  box-shadow: 0 0 0 4px var(--app-primary-soft);
}
.step:disabled {
  cursor: default;
  opacity: 0.55;
}
.ln {
  flex: 1;
  height: 2px;
  min-width: 12px;
  background: var(--app-line);
  border-radius: 2px;
}
.ln.done {
  background: var(--app-fg);
}
</style>
