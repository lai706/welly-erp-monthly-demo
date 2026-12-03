<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  baseDateNotice,
  dataRangeLine,
  reportCards,
  type MonthlyReport,
  type ReportTab,
} from '@/calc'
import { useWorkspace } from '@/composables/useWorkspace'
import BelowCostTable from '../report/BelowCostTable.vue'
import MarginTable from '../report/MarginTable.vue'
import OverdueTable from '../report/OverdueTable.vue'

const props = defineProps<{ report: MonthlyReport }>()
const ws = useWorkspace()

const tab = ref<ReportTab>('margin')
const notice = computed(() => baseDateNotice(props.report))
const range = computed(() => dataRangeLine(props.report))
const isDefault = computed(() => props.report.baseDate === props.report.defaultBaseDate)
const cards = computed(() => reportCards(props.report))
const tabs = computed(() => [
  { key: 'margin' as const, label: '毛利率', ...cards.value.margin },
  { key: 'overdue' as const, label: '逾期帳款', ...cards.value.overdue },
  { key: 'below' as const, label: '低於成本', ...cards.value.below },
])

function onBaseDate(event: Event) {
  const input = event.target as HTMLInputElement
  ws.setBaseDate(input.value)
  // 無效或清空時保留原值，欄位也回到原值
  input.value = ws.state.baseDate ?? ''
}
</script>

<template>
  <div class="report">
    <div class="toolbar">
      <h2>月結報表</h2>
      <span v-if="range" class="range num" data-testid="data-range">{{ range }}</span>
      <span class="field">
        <label for="base-date">基準日</label>
        <input
          id="base-date"
          type="date"
          class="num"
          :value="report.baseDate"
          @change="onBaseDate"
        />
        <button v-if="!isDefault" type="button" class="link reset" @click="ws.resetBaseDate()">
          恢復預設
        </button>
      </span>
    </div>

    <Message
      v-if="notice && notice.kind !== 'empty'"
      severity="warn"
      :closable="false"
      data-testid="base-date-notice"
    >
      <div class="notice">
        <div>
          <b>{{ notice.title }}</b>
          <span>{{ notice.detail }}</span>
        </div>
        <Button
          v-if="notice.canReset"
          label="恢復預設基準日"
          severity="secondary"
          outlined
          size="small"
          @click="ws.resetBaseDate()"
        />
      </div>
    </Message>

    <div v-if="notice?.kind === 'empty'" class="panel empty-state" data-testid="report-empty">
      <i class="pi pi-info-circle" aria-hidden="true" />
      <b>{{ notice.title }}</b>
      <span>{{ notice.detail }}</span>
      <Button
        v-if="notice.canReset"
        label="恢復預設基準日"
        severity="secondary"
        outlined
        size="small"
        @click="ws.resetBaseDate()"
      />
    </div>

    <template v-else>
      <div class="cards" role="tablist" aria-label="月結報表">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          role="tab"
          class="card"
          :class="{ on: tab === t.key }"
          :aria-selected="tab === t.key"
          :data-testid="`card-${t.key}`"
          @click="tab = t.key"
        >
          <span>{{ t.label }}</span>
          <b class="num"
            >{{ t.value }}<small v-if="t.note">{{ t.note }}</small></b
          >
        </button>
      </div>

      <div class="panel" role="tabpanel">
        <MarginTable v-if="tab === 'margin'" :report="report" />
        <OverdueTable v-else-if="tab === 'overdue'" :report="report" />
        <BelowCostTable v-else :report="report" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.report {
  display: grid;
  gap: 16px;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 24px;
}
.toolbar h2 {
  font-size: 1.25rem;
  margin-right: auto;
}
.range {
  color: var(--app-muted);
}
.field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--app-muted);
}
.field input {
  font: inherit;
  color: var(--app-fg);
  background: var(--app-surface);
  border: 1px solid var(--app-line);
  border-radius: 6px;
  padding: 5px 10px;
}
.field input:focus-visible {
  outline: 2px solid var(--app-primary);
  border-color: var(--app-primary);
}
.reset {
  color: var(--app-muted);
  font-size: 0.85rem;
}
.notice {
  display: flex;
  align-items: center;
  gap: 16px;
}
.notice > div {
  flex: 1;
  display: grid;
  gap: 2px;
}
.cards {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.empty-state b {
  color: var(--app-fg);
}
@media (max-width: 720px) {
  .cards {
    grid-template-columns: 1fr;
  }
}
</style>
