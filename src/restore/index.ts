/**
 * 貼回還原（spec/07）：代號辨識、還原與回覆的 Markdown 顯示。
 */
export {
  nameMap,
  restoreText,
  splitCodes,
  summarize,
  type RestoreSummary,
  type Segment,
} from './codes'
export { toNodes, type MdElement, type MdNode, type MdTag } from './markdown'
export { SAMPLE_REPLY } from './sampleReply'
