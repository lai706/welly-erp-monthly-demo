/**
 * 把還原結果的節點樹（`@/restore` 的 `toNodes`、`splitCodes`）組成畫面。
 * 只產生白名單內的元素，文字一律以文字節點輸出；不使用 v-html 或 innerHTML（spec/07「安全處理」）。
 */
import { defineComponent, h, type PropType, type VNode } from 'vue'
import type { MdNode } from '@/restore'

function render(node: MdNode): VNode | string {
  switch (node.kind) {
    case 'text':
      return node.text
    case 'name':
      return h('span', { class: 'code-name', title: `原本的代號：${node.code}` }, node.name)
    case 'unknown':
      return h('span', { class: 'code-unknown', title: '交接包裡沒有這個代號，未還原' }, node.code)
    case 'el':
      return h(
        node.tag,
        {
          class: node.cls,
          style: node.align ? { textAlign: node.align } : undefined,
          start: node.start,
        },
        node.children.map(render),
      )
  }
}

export default defineComponent({
  name: 'MdNodes',
  props: {
    nodes: { type: Array as PropType<readonly MdNode[]>, required: true },
  },
  setup(props) {
    return () => props.nodes.map(render)
  },
})
