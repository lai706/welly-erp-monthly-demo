<script setup lang="ts">
import { computed } from 'vue'
import { TOTAL_ROUNDING_NOTE, belowCostView, type MonthlyReport } from '@/calc'

const props = defineProps<{ report: MonthlyReport }>()

const view = computed(() => belowCostView(props.report))
</script>

<template>
  <div v-if="view.rows.length === 0" class="empty-state">
    <i class="pi pi-check" aria-hidden="true" />沒有低於成本的訂單
  </div>
  <template v-else>
    <div class="tbl-wrap">
      <table class="rpt-table" data-testid="below-table">
        <thead>
          <tr>
            <th>訂單單號</th>
            <th>單據日期</th>
            <th>客戶</th>
            <th>品名</th>
            <th class="r">數量</th>
            <th class="r">單價</th>
            <th class="r">單位成本</th>
            <th class="r">差額</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in view.rows" :key="row.rowNo">
            <td>{{ row.orderNo }}</td>
            <td>{{ row.orderDate }}</td>
            <td>{{ row.customer }}</td>
            <td>{{ row.productName }}</td>
            <td class="r">{{ row.qty }}</td>
            <td class="r">
              <Tag
                v-if="row.unitPriceImplied"
                value="回推"
                severity="info"
                class="implied"
                title="單價空白，以未稅金額 ÷ 數量回推"
              />{{ row.unitPrice }}
            </td>
            <td class="r">{{ row.unitCost }}</td>
            <td class="r neg">{{ row.diff }}</td>
          </tr>
          <tr class="total">
            <td colspan="7">{{ view.totalLabel }}</td>
            <td class="r neg">{{ view.total }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="table-note">{{ TOTAL_ROUNDING_NOTE }}</p>
  </template>
</template>

<style scoped>
.implied {
  margin-right: 6px;
  font-size: 0.75rem;
}
</style>
