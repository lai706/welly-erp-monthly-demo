/**
 * 虛構名稱的合成規則（brief §7、mock-data.md §1）。
 * 公司名與人名一律由字庫隨機組字，不取自任何名錄；不使用 faker 的中文名稱（tech-stack §3.6）。
 */
import type { Rng } from './rng'

export type CustomerType = '機械廠' | '五金行' | '建材行' | '家具廠' | '汽機車零件廠'

export const CUSTOMER_TYPES: readonly CustomerType[] = [
  '機械廠',
  '五金行',
  '建材行',
  '家具廠',
  '汽機車零件廠',
]

/** 公司名用字與拼音（拼音只用來組 .example 網域） */
const NAME_CHARS: readonly (readonly [string, string])[] = [
  ['鈞', 'jun'],
  ['澄', 'cheng'],
  ['昱', 'yu'],
  ['禾', 'he'],
  ['晟', 'sheng'],
  ['豐', 'feng'],
  ['宏', 'hong'],
  ['泰', 'tai'],
  ['鑫', 'xin'],
  ['隆', 'long'],
  ['裕', 'yu'],
  ['達', 'da'],
  ['承', 'cheng'],
  ['翔', 'xiang'],
  ['冠', 'guan'],
  ['勝', 'sheng'],
  ['璟', 'jing'],
  ['霖', 'lin'],
  ['岳', 'yue'],
  ['凱', 'kai'],
  ['騰', 'teng'],
  ['祥', 'xiang'],
  ['益', 'yi'],
  ['昇', 'sheng'],
  ['弘', 'hong'],
  ['崴', 'wei'],
  ['銓', 'quan'],
  ['展', 'zhan'],
  ['旭', 'xu'],
  ['朋', 'peng'],
  ['宇', 'yu'],
  ['恆', 'heng'],
  ['瑞', 'rui'],
  ['禎', 'zhen'],
  ['協', 'xie'],
  ['永', 'yong'],
  ['亞', 'ya'],
  ['堡', 'bao'],
  ['崙', 'lun'],
  ['峰', 'feng'],
]

/** 產業詞＋公司型態。含「股份有限公司」的寫法可縮寫成「（股）公司」（D4） */
const SUFFIXES: Record<CustomerType, readonly string[]> = {
  機械廠: ['精密工業股份有限公司', '機械有限公司', '精機股份有限公司'],
  五金行: ['五金行', '五金有限公司', '五金企業社'],
  建材行: ['建材行', '建材有限公司', '建材股份有限公司'],
  家具廠: ['家具有限公司', '木業股份有限公司', '家具工業社'],
  汽機車零件廠: ['車業股份有限公司', '汽車零件有限公司', '機車材料行'],
}

const SURNAMES = '陳林黃張李王吳劉蔡楊許鄭謝郭洪曾邱廖賴周徐蘇葉莊呂江何蕭羅高'
const GIVEN = '沛蓁宜庭家豪雅婷俊宏怡君冠宇承恩彥廷思妤柏翰詠晴志明淑芬建華美玲子涵品妍'

/** 真實縣市名稱與對應區碼；區名與路名虛構 */
const CITIES: readonly (readonly [string, string])[] = [
  ['臺北市', '02'],
  ['新北市', '02'],
  ['桃園市', '03'],
  ['新竹縣', '03'],
  ['臺中市', '04'],
  ['彰化縣', '04'],
  ['臺南市', '06'],
  ['高雄市', '07'],
]
const DISTRICTS = ['虛構區', '測試區', '範例區', '模擬區']
const ROADS = [
  '螺旋路',
  '墊圈街',
  '六角路',
  '鉚釘街',
  '扳手路',
  '齒輪街',
  '螺帽路',
  '彈簧街',
  '軸承路',
]
const MAILBOXES = ['buyer', 'purchase', 'order', 'ap', 'service']

export interface CompanyName {
  name: string
  /** .example 網域的主體，例如 `junchen` */
  slug: string
}

export function companyName(rng: Rng, type: CustomerType, used: Set<string>): CompanyName {
  for (;;) {
    const [a, b] = rng.sample(NAME_CHARS, 2) as [
      readonly [string, string],
      readonly [string, string],
    ]
    const prefix = a[0] + b[0]
    const slug = a[1] + b[1]
    if (used.has(prefix) || used.has(slug)) continue
    used.add(prefix)
    used.add(slug)
    return { name: prefix + rng.pick(SUFFIXES[type]), slug }
  }
}

export function personName(rng: Rng): string {
  return rng.pick([...SURNAMES]) + rng.pick([...GIVEN]) + rng.pick([...GIVEN])
}

export interface Address {
  address: string
  areaCode: string
}

export function address(rng: Rng): Address {
  const [city, areaCode] = rng.pick(CITIES)
  const no = rng.int(1, 300)
  const section = rng.chance(0.3) ? `${rng.pick(['一', '二', '三'])}段` : ''
  return {
    address: `${city}${rng.pick(DISTRICTS)}${rng.pick(ROADS)}${section} ${no} 號`,
    areaCode,
  }
}

/** `0X-XXXXXXXX` */
export function phone(rng: Rng, areaCode: string): string {
  let digits = String(rng.int(2, 9))
  for (let i = 1; i < 8; i++) digits += String(rng.int(0, 9))
  return `${areaCode}-${digits}`
}

export function email(rng: Rng, slug: string): string {
  return `${rng.pick(MAILBOXES)}@${slug}.example`
}

/** 「股份有限公司」改寫成「（股）公司」，模擬同一家公司的另一種名稱寫法（D4） */
export function abbreviatedName(name: string): string {
  if (!name.includes('股份有限公司')) throw new Error(`名稱沒有「股份有限公司」：${name}`)
  return name.replace('股份有限公司', '（股）公司')
}
