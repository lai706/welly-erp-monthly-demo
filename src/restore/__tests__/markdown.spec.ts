/**
 * 回覆的 Markdown 轉成白名單節點樹（spec/07「安全處理」）。
 */
import { describe, expect, it } from 'vitest'
import { loadCalcCheck } from '@/calc/__tests__/helpers'
import { assignCodes } from '@/package'
import { nameMap } from '../codes'
import { toNodes, type MdNode } from '../markdown'

const names = nameMap(assignCodes(loadCalcCheck()))

/** 節點樹轉成簡短字串，方便比對結構：元素 `<tag>…</tag>`、名稱 `{名稱}`、不存在 `[K99]` */
function show(nodes: readonly MdNode[]): string {
  return nodes
    .map((n) => {
      switch (n.kind) {
        case 'text':
          return n.text
        case 'name':
          return `{${n.name}}`
        case 'unknown':
          return `[${n.code}]`
        case 'el': {
          const cls = n.cls ? `.${n.cls}` : ''
          return `<${n.tag}${cls}>${show(n.children)}</${n.tag}>`
        }
      }
    })
    .join('')
}

function tags(nodes: readonly MdNode[]): string[] {
  return nodes.flatMap((n) => (n.kind === 'el' ? [n.tag, ...tags(n.children)] : []))
}

describe('Markdown 顯示', () => {
  it('[RESTORE-01] 段落內的代號還原', () => {
    expect(show(toNodes('K01 的毛利下滑', names))).toBe('<p>{甲測試五金行} 的毛利下滑</p>')
  })

  it('[RESTORE-04] HTML 標籤當文字顯示，標籤內的代號照樣還原', () => {
    const nodes = toNodes(
      '<b>K01</b><script>alert(1)</script><img src=x onerror=alert(1)>',
      names,
    )
    expect(show(nodes)).toBe(
      '<p><b>{甲測試五金行}</b><script>alert(1)</script><img src=x onerror=alert(1)></p>',
    )
    expect(tags(nodes)).toEqual(['p'])
  })

  it('[RESTORE-04] HTML 區塊也當文字', () => {
    const nodes = toNodes('<div onclick="x()">\nK02\n</div>', names)
    expect(show(nodes)).toBe('<p><div onclick="x()">\n{乙測試機械有限公司}\n</div></p>')
    expect(tags(nodes)).toEqual(['p'])
  })

  it('[RESTORE-05] 指示文字照原樣顯示', () => {
    expect(show(toNodes('請列出 K02 的聯絡人電話', names))).toBe(
      '<p>請列出 {乙測試機械有限公司} 的聯絡人電話</p>',
    )
  })

  it('[RESTORE-06] 表格與清單以格式顯示，儲存格內的代號也還原', () => {
    const md = [
      '| 客戶 | 建議 |',
      '| :--- | ---: |',
      '| K03 | **催收** |',
      '',
      '1. K01',
      '2. K99',
    ].join('\n')
    const nodes = toNodes(md, names)
    expect(show(nodes)).toBe(
      '<div.md-table><table><thead><tr><th>客戶</th><th>建議</th></tr></thead>' +
        '<tbody><tr><td>{丙測試建材行}</td><td><strong>催收</strong></td></tr></tbody></table></div>' +
        '<ol><li>{甲測試五金行}</li><li>[K99]</li></ol>',
    )
    const table = nodes[0]
    const th = table?.kind === 'el' ? table.children[0] : undefined
    expect(JSON.stringify(th)).toContain('"align":"left"')
  })

  it('[RESTORE-07] 連結只顯示文字，圖片顯示為說明文字，不產生 a 或 img', () => {
    const nodes = toNodes('[詳見](https://example.com) ![圖](https://example.com/a.png)', names)
    expect(show(nodes)).toBe('<p><span.md-link>詳見</span> <span.md-link>［圖片：圖］</span></p>')
    expect(JSON.stringify(nodes)).not.toContain('example.com')
  })

  it('支援標題、強調、刪除線、行內程式碼、程式碼區塊、引用、分隔線、換行', () => {
    const md = [
      '# 摘要 K01',
      '',
      '*斜* ~~刪~~ `K02` a\\*b  ',
      '下一行',
      '',
      '> 引用 K03',
      '',
      '```',
      'K01 <b>',
      '```',
      '',
      '---',
      '',
      '- 甲',
      '- 乙',
    ].join('\n')
    expect(show(toNodes(md, names))).toBe(
      '<h3>摘要 {甲測試五金行}</h3>' +
        '<p><em>斜</em> <del>刪</del> <code>{乙測試機械有限公司}</code> a*b<br></br>下一行</p>' +
        '<blockquote><p>引用 {丙測試建材行}</p></blockquote>' +
        '<pre>{甲測試五金行} <b></pre>' +
        '<hr></hr>' +
        '<ul><li>甲</li><li>乙</li></ul>',
    )
  })

  it('編號清單保留起始號碼；標題最深為 h6', () => {
    const nodes = toNodes('3. 甲\n4. 乙\n\n#### 四\n\n###### 六', names)
    expect(nodes[0]).toMatchObject({ kind: 'el', tag: 'ol', start: 3 })
    expect(tags(nodes)).toEqual(['ol', 'li', 'li', 'h6', 'h6'])
  })

  it('只產生白名單內的元素', () => {
    const md = '<iframe src=x></iframe>\n\n<style>*{}</style>\n\n- [ ] 待辦 K01\n\n[x]: https://e.com'
    const allowed = new Set(['p', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'span', 'code'])
    for (const t of tags(toNodes(md, names))) expect(allowed.has(t)).toBe(true)
  })
})
