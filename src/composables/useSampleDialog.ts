/** 範例檔視窗的開關；頂部列與第 1 步的連結共用（spec/01）。屬於畫面狀態，不放進 workspace */
import { ref } from 'vue'

const open = ref(false)

export function useSampleDialog() {
  return {
    open,
    show: () => (open.value = true),
    hide: () => (open.value = false),
  }
}
