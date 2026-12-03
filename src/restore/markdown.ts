/**
 * 貼回的 AI 回覆以 Markdown 顯示（spec/07「安全處理」、tech-stack §2.6.1）：
 * 只用 marked 的 `lexer()` 取得語法樹，轉成白名單節點樹後由元件組成畫面；
 * 不使用 `marked.parse()`、`v-html` 或 `innerHTML`。
 * HTML 標籤一律當文字；連結只留文字，圖片改為「［圖片：說明］」，都不保留網址。
 */
import { lexer, type Token, type Tokens } from 'marked'
import { splitCodes, type Segment } from './codes'

export type MdTag =
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'p'
  | 'blockquote'
  | 'pre'
  | 'hr'
  | 'ul'
  | 'ol'
  | 'li'
  | 'div'
  | 'table'
  | 'thead'
  | 'tbody'
  | 'tr'
  | 'th'
  | 'td'
  | 'strong'
  | 'em'
  | 'del'
  | 'code'
  | 'br'
  | 'span'

export interface MdElement {
  kind: 'el'
  tag: MdTag
  cls?: 'md-link' | 'md-table'
  align?: 'left' | 'center' | 'right'
  /** 編號清單的起始號碼（不是 1 時才有） */
  start?: number
  children: MdNode[]
}

export type MdNode = Segment | MdElement

type Names = ReadonlyMap<string, string>

const el = (tag: MdTag, children: MdNode[] = [], extra: Partial<MdElement> = {}): MdElement => ({
  kind: 'el',
  tag,
  children,
  ...extra,
})

function inline(tokens: readonly Token[] | undefined, names: Names): MdNode[] {
  const out: MdNode[] = []
  for (const t of tokens ?? []) {
    switch (t.type) {
      case 'strong':
      case 'em':
      case 'del':
        out.push(el(t.type, inline((t as Tokens.Strong).tokens, names)))
        break
      case 'codespan':
        out.push(el('code', splitCodes((t as Tokens.Codespan).text, names)))
        break
      case 'br':
        out.push(el('br'))
        break
      case 'link':
        out.push(el('span', inline((t as Tokens.Link).tokens, names), { cls: 'md-link' }))
        break
      case 'image':
        out.push(
          el('span', splitCodes(`［圖片：${(t as Tokens.Image).text}］`, names), { cls: 'md-link' }),
        )
        break
      case 'text': {
        const text = t as Tokens.Text
        out.push(...(text.tokens ? inline(text.tokens, names) : splitCodes(text.text, names)))
        break
      }
      case 'escape':
        out.push(...splitCodes((t as Tokens.Escape).text, names))
        break
      default:
        // html 標籤與其他未支援的 token 一律以原文當文字
        out.push(...splitCodes(t.raw, names))
    }
  }
  return out
}

function cell(tag: 'th' | 'td', c: Tokens.TableCell, names: Names): MdElement {
  return el(tag, inline(c.tokens, names), c.align ? { align: c.align } : {})
}

function blocks(tokens: readonly Token[], names: Names): MdNode[] {
  const out: MdNode[] = []
  for (const t of tokens) {
    switch (t.type) {
      case 'space':
      case 'def':
        // 連結定義不顯示，網址不出現在畫面上
        break
      case 'heading': {
        const h = t as Tokens.Heading
        const tag = `h${Math.min(h.depth + 2, 6)}` as MdTag
        out.push(el(tag, inline(h.tokens, names)))
        break
      }
      case 'paragraph':
        out.push(el('p', inline((t as Tokens.Paragraph).tokens, names)))
        break
      case 'text': {
        // 清單項目內的文字
        const text = t as Tokens.Text
        out.push(...(text.tokens ? inline(text.tokens, names) : splitCodes(text.text, names)))
        break
      }
      case 'blockquote':
        out.push(el('blockquote', blocks((t as Tokens.Blockquote).tokens, names)))
        break
      case 'code':
        out.push(el('pre', splitCodes((t as Tokens.Code).text, names)))
        break
      case 'hr':
        out.push(el('hr'))
        break
      case 'list': {
        const list = t as Tokens.List
        const start = typeof list.start === 'number' && list.start !== 1 ? { start: list.start } : {}
        const items = list.items.map((it) => el('li', blocks(it.tokens, names)))
        out.push(el(list.ordered ? 'ol' : 'ul', items, start))
        break
      }
      case 'table': {
        const table = t as Tokens.Table
        const head = el('thead', [el('tr', table.header.map((c) => cell('th', c, names)))])
        const body = el(
          'tbody',
          table.rows.map((r) => el('tr', r.map((c) => cell('td', c, names)))),
        )
        out.push(el('div', [el('table', [head, body])], { cls: 'md-table' }))
        break
      }
      default:
        // html 區塊與其他未支援的 token 一律以原文當文字
        out.push(el('p', splitCodes(t.raw.replace(/\n+$/, ''), names)))
    }
  }
  return out
}

export function toNodes(markdown: string, names: Names): MdNode[] {
  return blocks(lexer(markdown), names)
}
