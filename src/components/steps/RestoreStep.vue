<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import MdNodes from '@/components/restore/MdNodes'
import { useWorkspace } from '@/composables/useWorkspace'
import type { Pseudonyms } from '@/package'
import { nameMap, restoreText, SAMPLE_REPLY, splitCodes, summarize, toNodes } from '@/restore'

const props = defineProps<{ codes: Pseudonyms }>()
const ws = useWorkspace()

const names = computed(() => nameMap(props.codes))
const reply = computed({
  get: () => ws.state.reply,
  set: (value: string) => ws.setReply(value),
})
const hasReply = computed(() => reply.value.trim() !== '')

const VIEWS = [
  { label: '格式', value: 'md' },
  { label: '原始文字', value: 'raw' },
] as const
const view = ref<'md' | 'raw'>('md')

const summary = computed(() => (hasReply.value ? summarize(reply.value, names.value) : null))
const nodes = computed(() =>
  view.value === 'md' ? toNodes(reply.value, names.value) : splitCodes(reply.value, names.value),
)

const copied = ref(false)
const copyFailed = ref(false)
watch(reply, () => {
  copied.value = false
})

/** 複製還原後的 Markdown 原文，貼到其他支援 Markdown 的地方時表格仍保留 */
async function copy() {
  if (!hasReply.value) return
  try {
    await navigator.clipboard.writeText(restoreText(reply.value, names.value))
    copied.value = true
    copyFailed.value = false
  } catch {
    copyFailed.value = true
  }
}
</script>

<template>
  <div class="restore">
    <div class="title">
      <h2>貼回還原</h2>
      <template v-if="summary">
        <Tag
          severity="secondary"
          :value="`已還原 ${summary.restored} 處（${summary.companies} 家）`"
          data-testid="restore-summary"
        />
        <Tag
          v-if="summary.unknown.length > 0"
          severity="danger"
          :value="`${summary.unknown.join('、')} 不存在，未還原`"
          data-testid="restore-unknown"
        />
      </template>
    </div>

    <div class="grid">
      <section class="panel col">
        <div class="ph">
          <h3><label for="reply">AI 的回覆</label></h3>
          <button v-if="!hasReply" type="button" class="link" @click="reply = SAMPLE_REPLY">
            貼上範例回覆
          </button>
        </div>
        <Textarea
          id="reply"
          v-model="reply"
          class="reply"
          placeholder="把 AI 的回覆貼在這裡"
          spellcheck="false"
        />
      </section>

      <section class="panel col">
        <div class="ph">
          <h3>還原結果</h3>
          <SelectButton
            v-model="view"
            :options="[...VIEWS]"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            size="small"
            aria-label="顯示方式"
          />
          <Button
            :label="copied ? '已複製' : '複製'"
            :icon="copied ? 'pi pi-check' : 'pi pi-copy'"
            severity="secondary"
            text
            size="small"
            :disabled="!hasReply"
            @click="copy"
          />
        </div>
        <p v-if="copyFailed" class="copy-failed" role="alert">瀏覽器不允許複製，請手動選取文字。</p>
        <div
          v-if="hasReply"
          :class="['out', view]"
          data-testid="restore-output"
          tabindex="0"
          aria-label="還原結果"
        >
          <MdNodes :nodes="nodes" />
        </div>
        <div v-else class="empty-state out-empty">
          <i class="pi pi-info-circle" aria-hidden="true" />
          <span>貼上回覆後，代號會在這裡還原成客戶名稱</span>
        </div>
      </section>
    </div>

    <p class="note">回覆裡的 HTML 標籤與指示一律當文字顯示，不會執行；連結不可點。</p>
  </div>
</template>

<style scoped>
.restore {
  display: grid;
  gap: 16px;
}
.title {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
h2 {
  font-size: 1.25rem;
  margin-right: 4px;
}
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 20px;
}
.col {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.ph {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  min-height: 52px;
  border-bottom: 1px solid var(--app-line);
  flex-wrap: wrap;
}
.ph h3 {
  font-size: 1rem;
  margin-right: auto;
}
.link {
  background: none;
  border: 0;
  padding: 0;
  color: var(--app-fg);
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.link:focus-visible {
  outline: 2px solid var(--app-fg);
  outline-offset: 2px;
}
.reply {
  flex: 1;
  width: 100%;
  min-height: 420px;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  padding: 16px;
  line-height: 1.8;
  resize: vertical;
}
.copy-failed {
  margin: 0;
  padding: 8px 16px 0;
  color: var(--app-bad);
  font-size: 0.86rem;
}
.out {
  padding: 16px;
  line-height: 1.8;
  min-height: 420px;
  max-height: 70vh;
  overflow: auto;
  overflow-wrap: anywhere;
}
.out:focus-visible {
  outline: 2px solid var(--app-primary);
  outline-offset: -2px;
}
.out.raw {
  white-space: pre-wrap;
}
.out-empty {
  min-height: 420px;
  padding: 16px;
  text-align: center;
}
.note {
  color: var(--app-muted);
  font-size: 0.84rem;
}

/* 還原的名稱與不存在的代號 */
.out :deep(.code-name) {
  background: var(--app-primary-soft);
  border-radius: 3px;
  padding: 0 3px;
  box-shadow: inset 0 -2px 0 var(--app-primary);
}
.out :deep(.code-unknown) {
  background: var(--app-bad-soft);
  color: var(--app-bad);
  border-radius: 3px;
  padding: 0 4px;
  font-weight: 700;
  text-decoration: underline wavy;
  text-underline-offset: 3px;
}

/* Markdown 格式 */
.out.md > :deep(* + *) {
  margin-top: 0.7em;
}
.out.md :deep(:is(p, ul, ol, blockquote, pre, h3, h4, h5, h6)) {
  margin-bottom: 0;
}
.out.md :deep(:is(p, ul, ol, blockquote, pre)) {
  margin-top: 0;
}
.out.md > :deep(:first-child) {
  margin-top: 0;
}
.out.md :deep(:is(ul, ol)) {
  padding-left: 1.4em;
}
.out.md :deep(:is(h3, h4, h5, h6)) {
  font-size: 1.05rem;
  margin-top: 1em;
}
.out.md :deep(blockquote) {
  margin-inline: 0;
  border-left: 3px solid var(--app-line);
  padding-left: 12px;
  color: var(--app-muted);
}
.out.md :deep(pre) {
  background: var(--app-sunken);
  padding: 10px 12px;
  border-radius: 6px;
  white-space: pre-wrap;
  font-family: var(--app-mono);
  font-size: 0.88em;
}
.out.md :deep(code) {
  font-family: var(--app-mono);
  font-size: 0.88em;
  background: var(--app-sunken);
  border-radius: 3px;
  padding: 0 4px;
}
.out.md :deep(hr) {
  border: 0;
  border-top: 1px solid var(--app-line);
}
.out.md :deep(.md-table) {
  overflow-x: auto;
}
.out.md :deep(table) {
  border-collapse: collapse;
}
.out.md :deep(:is(th, td)) {
  border: 1px solid var(--app-line);
  padding: 6px 10px;
  text-align: left;
}
.out.md :deep(th) {
  background: var(--app-sunken);
  font-weight: 500;
}
.out.md :deep(.md-link) {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
}

@media (max-width: 860px) {
  .grid {
    grid-template-columns: 1fr;
  }
}
</style>
