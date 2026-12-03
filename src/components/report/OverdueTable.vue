<script setup lang="ts">
import { computed, ref } from 'vue'
import { TOTAL_ROUNDING_NOTE, overdueView, type MonthlyReport } from '@/calc'
import { useWorkspace } from '@/composables/useWorkspace'

const props = defineProps<{ report: MonthlyReport }>()
const ws = useWorkspace()

const view = computed(() => overdueView(props.report))
/** 展開待處理說明的訂單單號 */
const opened = ref<string | null>(null)

const tagLabel = (n: number, open: boolean) => `${n} 列未計入 ${open ? '▴' : '▾'}`
const pendingNote = (n: number) =>
  `這張訂單有 ${n} 列明細資料有問題，沒有計入；上面的未收金額只含其他明細。`

function toggle(orderNo: string) {
  opened.value = opened.value === orderNo ? null : orderNo
}
</script>

<template>
  <div v-if="view.rows.length === 0" class="empty-state">
    <i class="pi pi-check" aria-hidden="true" />基準日當天沒有逾期帳款
  </div>
  <template v-else>
    <div class="tbl-wrap">
      <table class="rpt-table" data-testid="overdue-table">
        <thead>
          <tr>
            <th>訂單單號</th>
            <th>客戶</th>
            <th>帳款到期日</th>
            <th class="r">逾期天數</th>
            <th class="r">未收金額</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="row in view.rows" :key="row.orderNo">
            <tr>
              <td>
                {{ row.orderNo }}
                <button
                  v-if="row.pending.length > 0"
                  type="button"
                  class="pend-tag"
                  :aria-expanded="opened === row.orderNo"
                  @click="toggle(row.orderNo)"
                >
                  {{ tagLabel(row.pending.length, opened === row.orderNo) }}
                </button>
              </td>
              <td>{{ row.customer }}</td>
              <td>{{ row.dueDate }}</td>
              <td class="r">
                <span class="days">
                  <i :style="{ width: `${Math.max(row.bar, 2)}px` }" aria-hidden="true" />
                  {{ row.days }} 天
                </span>
              </td>
              <td class="r">{{ row.amount }}</td>
            </tr>
            <tr v-if="opened === row.orderNo" class="pend-detail">
              <td colspan="5">
                <div class="pend-box">
                  <span>{{ pendingNote(row.pending.length) }}</span>
                  <ul>
                    <li v-for="p in row.pending" :key="p.rowNo">
                      <span class="row-no num">第 {{ p.rowNo }} 列</span>{{ p.reasons }}
                    </li>
                  </ul>
                  <button type="button" class="link" @click="ws.showPending(row.pending[0]!.rowNo)">
                    到「檢查資料」查看
                  </button>
                </div>
              </td>
            </tr>
          </template>
          <tr class="total">
            <td colspan="4">{{ view.totalLabel }}</td>
            <td class="r">{{ view.total }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="table-note">{{ TOTAL_ROUNDING_NOTE }}</p>
  </template>
</template>

<style scoped>
.pend-tag {
  margin-left: 6px;
  border: 0;
  border-radius: 4px;
  padding: 0 7px;
  line-height: 1.7;
  cursor: pointer;
  font-size: 0.78rem;
  font-weight: 500;
  background: var(--app-warn-soft);
  color: var(--app-warn);
}
.pend-tag:focus-visible {
  outline: 2px solid var(--app-fg);
  outline-offset: 2px;
}
.days {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
/* 長條：最長逾期為 100px */
.days i {
  display: inline-block;
  height: 6px;
  border-radius: 3px;
  background: var(--app-bad);
  opacity: 0.75;
}
.pend-detail td {
  background: var(--app-warn-soft);
  white-space: normal;
}
.pend-box {
  display: grid;
  gap: 6px;
  justify-items: start;
  font-size: 0.9rem;
}
.pend-box ul {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 2px;
}
.row-no {
  color: var(--app-muted);
  margin-right: 12px;
}
</style>
