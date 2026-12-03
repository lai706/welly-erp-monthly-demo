import type { CustomerType } from './lib/names'

export type Unit = '支' | '盒' | 'kg'

export interface Item {
  code: string
  name: string
  unit: Unit
  /** 單位成本，整個期間不變（mock-data.md §1） */
  cost: string
  /** 常買這個品項的客戶類型 */
  types: readonly CustomerType[]
}

const ALL: readonly CustomerType[] = ['機械廠', '五金行', '建材行', '家具廠', '汽機車零件廠']

/** 主要 demo 檔的 25 個品號 */
export const MAIN_CATALOG: readonly Item[] = [
  {
    code: 'HB-M6020-ZN',
    name: '六角螺栓 M6×20 鍍鋅',
    unit: '支',
    cost: '0.35',
    types: ['機械廠', '五金行', '汽機車零件廠'],
  },
  {
    code: 'HB-M8030-ZN',
    name: '六角螺栓 M8×30 鍍鋅',
    unit: '支',
    cost: '0.62',
    types: ['機械廠', '五金行', '建材行'],
  },
  {
    code: 'HB-M10040-ZN',
    name: '六角螺栓 M10×40 鍍鋅',
    unit: '支',
    cost: '1.15',
    types: ['機械廠', '建材行'],
  },
  {
    code: 'HB-M12050-HDG',
    name: '六角螺栓 M12×50 熱浸鍍鋅',
    unit: '支',
    cost: '2.10',
    types: ['機械廠', '建材行'],
  },
  {
    code: 'SS-M4010-SUS',
    name: '不鏽鋼自攻螺絲 M4×10',
    unit: '支',
    cost: '0.28',
    types: ['家具廠', '五金行'],
  },
  {
    code: 'SS-M4016-SUS',
    name: '不鏽鋼自攻螺絲 M4×16',
    unit: '支',
    cost: '0.33',
    types: ['家具廠', '五金行'],
  },
  { code: 'WS-M3012-BK', name: '木螺絲 M3×12 黑色', unit: '支', cost: '0.12', types: ['家具廠'] },
  {
    code: 'WS-M4030-YZ',
    name: '木螺絲 M4×30 黃鋅',
    unit: '支',
    cost: '0.21',
    types: ['家具廠', '建材行'],
  },
  {
    code: 'SC-M5012-NI',
    name: '內六角螺絲 M5×12 鍍鎳',
    unit: '支',
    cost: '0.48',
    types: ['機械廠', '汽機車零件廠'],
  },
  {
    code: 'SC-M6016-NI',
    name: '內六角螺絲 M6×16 鍍鎳',
    unit: '支',
    cost: '0.66',
    types: ['機械廠', '汽機車零件廠'],
  },
  {
    code: 'SB-M8020-BK',
    name: '汽車螺栓 M8×20 黑色',
    unit: '支',
    cost: '0.95',
    types: ['汽機車零件廠'],
  },
  {
    code: 'FL-M6015-ZN',
    name: '華司頭螺栓 M6×15 鍍鋅',
    unit: '支',
    cost: '0.52',
    types: ['汽機車零件廠', '機械廠'],
  },
  {
    code: 'EA-M10080-ZN',
    name: '膨脹螺絲 M10×80 鍍鋅',
    unit: '支',
    cost: '1.85',
    types: ['建材行', '五金行'],
  },
  {
    code: 'EA-M12100-ZN',
    name: '膨脹螺絲 M12×100 鍍鋅',
    unit: '支',
    cost: '2.60',
    types: ['建材行'],
  },
  { code: 'RV-4008-AL', name: '鋁拉釘 4×8', unit: '支', cost: '0.09', types: ['家具廠', '五金行'] },
  {
    code: 'NT-M6-ZN-BX',
    name: '六角螺帽 M6 鍍鋅（1000入）',
    unit: '盒',
    cost: '185.5',
    types: ['五金行', '機械廠'],
  },
  {
    code: 'NT-M8-ZN-BX',
    name: '六角螺帽 M8 鍍鋅（500入）',
    unit: '盒',
    cost: '210',
    types: ['五金行', '建材行'],
  },
  {
    code: 'FW-M6-ZN-BX',
    name: '平華司 M6 鍍鋅（1000入）',
    unit: '盒',
    cost: '96.4',
    types: ['五金行', '機械廠', '汽機車零件廠'],
  },
  {
    code: 'SW-M8-ZN-BX',
    name: '彈簧華司 M8 鍍鋅（1000入）',
    unit: '盒',
    cost: '132.8',
    types: ['機械廠', '汽機車零件廠'],
  },
  {
    code: 'DS-M3-SUS-BX',
    name: '不鏽鋼鑽尾螺絲 M3（500入）',
    unit: '盒',
    cost: '248',
    types: ['建材行', '五金行'],
  },
  {
    code: 'CN-M4-BX',
    name: '家具連接螺絲 M4（200入）',
    unit: '盒',
    cost: '156.6',
    types: ['家具廠'],
  },
  {
    code: 'TB-M16-RAW',
    name: '牙條 M16 毛胚',
    unit: 'kg',
    cost: '48.6',
    types: ['建材行', '機械廠'],
  },
  {
    code: 'SB-M10-BULK',
    name: '六角螺栓 M10 散裝',
    unit: 'kg',
    cost: '52.4',
    types: ['五金行', '機械廠'],
  },
  {
    code: 'NT-M12-BULK',
    name: '六角螺帽 M12 散裝',
    unit: 'kg',
    cost: '45.2',
    types: ['五金行', '建材行'],
  },
  {
    code: 'PN-M5-BULK',
    name: '盤頭螺絲 M5 散裝',
    unit: 'kg',
    cost: '61.8',
    types: ['家具廠', '汽機車零件廠'],
  },
]

/** S3 的 9 月低價單用的品項：該客戶平常單價 3.00（成本 2.10） */
export const S3_SEPT_ITEM_CODE = 'HB-M12050-HDG'

/** variant/erp-orders-b.csv 用的品號，與主要檔完全不同 */
export const VARIANT_B_CATALOG: readonly Item[] = [
  { code: 'UB-M8-ZN', name: 'U型螺栓 M8 鍍鋅', unit: '支', cost: '1.40', types: ALL },
  { code: 'EB-M10-ZN', name: '吊環螺栓 M10 鍍鋅', unit: '支', cost: '3.80', types: ALL },
  { code: 'CB-M6040-ZN', name: '馬車螺栓 M6×40 鍍鋅', unit: '支', cost: '0.74', types: ALL },
  { code: 'TS-M5020-SUS', name: '不鏽鋼蝶型螺絲 M5×20', unit: '支', cost: '0.88', types: ALL },
  { code: 'SH-M3-NY-BX', name: '尼龍螺帽 M3（1000入）', unit: '盒', cost: '142', types: ALL },
  { code: 'WN-M8-ZN-BX', name: '蝶型螺帽 M8（200入）', unit: '盒', cost: '118.5', types: ALL },
  { code: 'LW-M10-SUS-BX', name: '不鏽鋼平華司 M10（500入）', unit: '盒', cost: '205', types: ALL },
  { code: 'AB-M16-RAW', name: '地腳螺栓 M16 毛胚', unit: 'kg', cost: '39.8', types: ALL },
  { code: 'ST-M4-BULK', name: '自攻螺絲 M4 散裝', unit: 'kg', cost: '58.3', types: ALL },
  { code: 'RP-M6-BULK', name: '螺桿 M6 散裝', unit: 'kg', cost: '44.1', types: ALL },
]
