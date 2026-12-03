<script setup lang="ts">
import type { PendingRow } from '@/calc'

defineProps<{ rows: readonly PendingRow[] }>()
</script>

<template>
  <DataTable :value="[...rows]" data-key="rowNo" size="small" class="check-table">
    <Column field="rowNo" header="CSV 列號" class="r" header-class="r" />
    <Column field="orderNo" header="訂單單號" />
    <Column field="customerName" header="客戶" />
    <Column header="問題">
      <template #body="{ data }">
        <ul class="issues">
          <li v-for="(issue, i) in (data as PendingRow).issues" :key="i">
            <span class="field">{{ issue.field }}</span>
            <span
              ><code v-if="issue.raw !== ''" class="raw">{{ issue.raw }}</code></span
            >
            <span class="reason">{{ issue.reason }}</span>
          </li>
        </ul>
      </template>
    </Column>
    <template #empty>
      <div class="empty-state"><i class="pi pi-check" aria-hidden="true" />沒有待處理的列</div>
    </template>
  </DataTable>
</template>

<style scoped>
.issues {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 4px;
}
.issues li {
  display: grid;
  grid-template-columns: 6.5em auto 1fr;
  gap: 12px;
  align-items: baseline;
}
.reason {
  color: var(--app-bad);
}
</style>
