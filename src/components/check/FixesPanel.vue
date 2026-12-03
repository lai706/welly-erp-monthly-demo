<script setup lang="ts">
import { formatDate } from '@/calc/format'
import type { CompanyMerge, FixSummary } from '@/clean'

defineProps<{ fixes: readonly FixSummary[]; merges: readonly CompanyMerge[] }>()

/** 民國年轉換後的日期與 ERP 一樣以斜線顯示 */
const after = (fix: FixSummary) =>
  fix.kind === '民國年轉西元' ? formatDate(fix.example.after) : fix.example.after
</script>

<template>
  <section aria-labelledby="fixes-h">
    <h3 id="fixes-h" class="sub-h">格式修正</h3>
    <DataTable :value="[...fixes]" data-key="kind" size="small" class="check-table">
      <Column field="kind" header="修正內容" />
      <Column field="rowCount" header="列數" class="r" header-class="r" />
      <Column header="範例">
        <template #body="{ data }">
          <span class="fix">
            <code v-if="(data as FixSummary).example.before !== ''" class="raw">{{
              (data as FixSummary).example.before
            }}</code>
            <span v-else class="dim">（空白）</span>
            <span class="dim">→</span>
            <code class="raw">{{ after(data as FixSummary) }}</code>
          </span>
        </template>
      </Column>
      <template #empty>
        <div class="empty-state">沒有格式修正</div>
      </template>
    </DataTable>
  </section>

  <section v-if="merges.length > 0" aria-labelledby="merges-h">
    <h3 id="merges-h" class="sub-h">
      同一公司合併<span class="dim">統一編號相同，視為同一家</span>
    </h3>
    <DataTable :value="[...merges]" data-key="taxId" size="small" class="check-table">
      <Column header="統一編號">
        <template #body="{ data }">
          <code class="raw">{{ (data as CompanyMerge).taxId }}</code>
        </template>
      </Column>
      <Column header="名稱">
        <template #body="{ data }">{{ (data as CompanyMerge).names.join(' / ') }}</template>
      </Column>
      <Column header="客戶代號">
        <template #body="{ data }">{{ (data as CompanyMerge).codes.join(' / ') }}</template>
      </Column>
    </DataTable>
  </section>
</template>

<style scoped>
.sub-h {
  padding: 14px 16px 8px;
  font-size: 1rem;
  display: flex;
  gap: 12px;
  align-items: baseline;
}
.dim {
  color: var(--app-muted);
  font-weight: 400;
  font-size: 0.85rem;
}
.fix {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}
</style>
