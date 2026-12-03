<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  marginCells,
  monthLabel,
  nextSort,
  onlyAnomalies,
  sortCustomers,
  totalColumnLabel,
  totalRate,
  type MarginSort,
  type MonthlyReport,
} from '@/calc'

const props = defineProps<{ report: MonthlyReport }>()

const sort = ref<MarginSort | null>(null)
const onlyFlagged = ref(false)

const columns = computed(() => [
  { key: 'name', label: '客戶', right: false },
  ...props.report.months.map((m) => ({ key: m, label: monthLabel(m), right: true })),
  { key: 'total', label: totalColumnLabel(props.report.months), right: true },
])

const rows = computed(() => {
  const list = onlyFlagged.value ? onlyAnomalies(props.report.customers) : props.report.customers
  return sortCustomers(list, sort.value).map((c) => ({
    key: c.taxId,
    name: c.displayName,
    cells: marginCells(c),
    total: totalRate(c),
  }))
})
const total = computed(() => ({
  cells: marginCells(props.report.total),
  total: totalRate(props.report.total),
}))

function ariaSort(key: string) {
  if (sort.value?.key !== key) return 'none'
  return sort.value.dir === 'desc' ? 'descending' : 'ascending'
}
function sortIcon(key: string) {
  if (sort.value?.key !== key) return 'pi-sort-alt'
  return sort.value.dir === 'desc' ? 'pi-sort-amount-down' : 'pi-sort-amount-up-alt'
}
</script>

<template>
  <div>
    <div class="tools">
      <label class="switch">
        <ToggleSwitch v-model="onlyFlagged" input-id="only-flagged" />
        <span>只看異常</span>
      </label>
      <span class="legend"
        ><i class="sw" aria-hidden="true" />較上月下降 ≥ 5 個百分點，或毛利率 &lt; 0</span
      >
    </div>
    <Message
      v-if="report.months.length === 1"
      severity="info"
      :closable="false"
      class="single"
      data-testid="single-month"
      >只有一個月份，無法比較趨勢。</Message
    >
    <div class="tbl-wrap">
      <table class="rpt-table margin" data-testid="margin-table">
        <thead>
          <tr>
            <th
              v-for="col in columns"
              :key="col.key"
              :class="{ r: col.right, tot: col.key === 'total' }"
              :aria-sort="ariaSort(col.key)"
            >
              <button
                type="button"
                class="sort"
                :class="{ on: sort?.key === col.key }"
                @click="sort = nextSort(sort, col.key)"
              >
                {{ col.label }}<i class="pi" :class="sortIcon(col.key)" aria-hidden="true" />
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr class="pin">
            <td>全體</td>
            <td v-for="c in total.cells" :key="c.month" class="r mc" :class="{ bad: c.anomaly }">
              {{ c.rate }}<small v-if="c.change !== null" class="chg">{{ c.change }}</small>
            </td>
            <td class="r mc tot">{{ total.total }}</td>
          </tr>
          <tr v-for="row in rows" :key="row.key">
            <td>{{ row.name }}</td>
            <td v-for="c in row.cells" :key="c.month" class="r mc" :class="{ bad: c.anomaly }">
              {{ c.rate }}<small v-if="c.change !== null" class="chg">{{ c.change }}</small>
            </td>
            <td class="r mc tot">{{ row.total }}</td>
          </tr>
          <tr v-if="rows.length === 0">
            <td :colspan="columns.length" class="none">沒有異常的客戶</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.tools {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  flex-wrap: wrap;
}
.switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  color: var(--app-muted);
}
.legend {
  margin-left: auto;
  color: var(--app-muted);
  font-size: 0.85rem;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.sw {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background: var(--app-bad-soft);
  border: 1px solid var(--app-bad);
}
.single {
  margin: 0 16px 12px;
}
.sort {
  background: none;
  border: 0;
  padding: 0;
  color: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.sort .pi {
  font-size: 0.75em;
  opacity: 0.5;
}
.sort.on {
  color: var(--app-fg);
  font-weight: 700;
}
.sort.on .pi {
  opacity: 1;
}
.sort:focus-visible {
  outline: 2px solid var(--app-fg);
  outline-offset: 2px;
  border-radius: 3px;
}
.mc {
  line-height: 1.35;
  vertical-align: top;
}
.chg {
  display: block;
  font-size: 0.76rem;
  color: var(--app-muted);
}
.mc.bad {
  background: var(--app-bad-soft);
  color: var(--app-bad);
  font-weight: 700;
}
.mc.bad .chg {
  color: var(--app-bad);
  font-weight: 700;
}
.tot {
  font-weight: 700;
  border-left: 1px solid var(--app-line);
}
.pin td {
  font-weight: 700;
}
.none {
  color: var(--app-muted);
}
</style>
