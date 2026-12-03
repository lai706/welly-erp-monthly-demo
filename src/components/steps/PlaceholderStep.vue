<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<!-- 第 3～5 步尚未實作，暫時只讓步驟條與底部列可以走通 -->
<template>
  <div class="panel empty-state">
    <b>{{ title }}</b>
    <span>尚未完成</span>
  </div>
</template>
