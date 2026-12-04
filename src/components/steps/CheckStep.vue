<script setup lang="ts">
import { computed, ref } from 'vue'
import { checkCards, defaultCheckTab, fileInfoLine, type CheckTab, type CleanResult } from '@/clean'
import type { LoadedFile } from '@/composables/useWorkspace'
import FixesPanel from '../check/FixesPanel.vue'
import PendingTable from '../check/PendingTable.vue'
import WarningTable from '../check/WarningTable.vue'

const props = defineProps<{
  file: LoadedFile
  clean: CleanResult
  /** 從月結報表跳過來時要標示的待處理列（spec/05 RPT-13） */
  focusRow?: number | null
}>()

const tab = ref<CheckTab>(props.focusRow != null ? 'pending' : defaultCheckTab(props.clean))
const cards = computed(() => checkCards(props.clean))
const info = computed(() => fileInfoLine(props.file, props.clean))
const allGood = computed(
  () => props.clean.pending.length === 0 && props.clean.warnings.length === 0,
)

const tabs = computed(() => [
  {
    key: 'pending' as const,
    label: '待處理',
    ...cards.value.pending,
    tone: props.clean.pending.length > 0 ? 'bad' : '',
  },
  {
    key: 'warning' as const,
    label: '警告',
    ...cards.value.warning,
    tone: props.clean.warnings.length > 0 ? 'warn' : '',
  },
  { key: 'fixed' as const, label: '已自動修正', value: cards.value.fixed, note: null, tone: '' },
])
</script>

<template>
  <div class="check">
    <div class="title">
      <h2>檢查資料</h2>
      <span class="chip num" data-testid="file-info"
        ><i class="pi pi-file" aria-hidden="true" />{{ info }}</span
      >
    </div>

    <Message v-if="clean.rows.length === 0" severity="warn" :closable="false" data-testid="no-rows"
      ><b>無法產生報表</b>：所有列都在待處理。請在 ERP 修正後重新匯出，再換一份檔案。</Message
    >
    <Message v-else-if="allGood" severity="success" :closable="false">所有資料都可以計算</Message>

    <div class="cards" role="tablist" aria-label="檢查結果">
      <div class="card static" data-testid="card-included">
        <span>計入報表</span>
        <b class="num">{{ cards.included }}</b>
      </div>
      <button
        v-for="t in tabs"
        :key="t.key"
        type="button"
        role="tab"
        class="card"
        :class="[t.tone, { on: tab === t.key }]"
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
      <PendingTable v-if="tab === 'pending'" :rows="clean.pending" :highlight="focusRow ?? null" />
      <WarningTable v-else-if="tab === 'warning'" :rows="clean.warnings" />
      <FixesPanel v-else :fixes="clean.fixes" :merges="clean.merges" />
    </div>
  </div>
</template>

<style scoped>
.check {
  display: grid;
  gap: 16px;
}
.title {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.title h2 {
  font-size: 1.25rem;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 999px;
  padding: 2px 10px;
  font-size: 0.82rem;
  background: var(--app-sunken);
  color: var(--app-muted);
}
.cards {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
@media (max-width: 720px) {
  .cards {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
