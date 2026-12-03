/**
 * 交接包的金額文字（spec/06「金額」）。
 */
import Big from 'big.js'
import { formatAmount } from '@/calc'

const TEN_THOUSAND = new Big(10000)

/** 四捨五入到萬元；不到 1 萬元另外寫，避免出現「約 0 萬元」 */
export function roughAmount(value: Big): string {
  if (value.lt(TEN_THOUSAND)) return '不到 1 萬元'
  return `約 ${value.div(TEN_THOUSAND).round(0, Big.roundHalfUp).toFixed(0)} 萬元`
}

/**
 * exact：使用者選擇「金額精確到元」。
 * single：金額只由一筆資料構成，等於原始值，精確模式下仍取到萬元。
 */
export function packageAmount(value: Big, opts: { exact: boolean; single: boolean }): string {
  return opts.exact && !opts.single ? `${formatAmount(value)} 元` : roughAmount(value)
}
