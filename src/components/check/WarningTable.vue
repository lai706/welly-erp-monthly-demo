<script setup lang="ts">
import type { TaxIdWarning } from '@/clean'

defineProps<{ rows: readonly TaxIdWarning[] }>()
</script>

<template>
  <DataTable :value="[...rows]" data-key="taxId" size="small" class="check-table">
    <Column header="統一編號">
      <template #body="{ data }">
        <code class="raw">{{ (data as TaxIdWarning).taxId }}</code>
      </template>
    </Column>
    <Column field="customerName" header="客戶" />
    <Column header="警告">
      <template #body="{ data }">
        <Tag severity="warn" :value="(data as TaxIdWarning).message" />
      </template>
    </Column>
    <Column field="rowCount" header="影響列數" class="r" header-class="r" />
    <template #empty>
      <div class="empty-state"><i class="pi pi-check" aria-hidden="true" />沒有警告</div>
    </template>
  </DataTable>
</template>
