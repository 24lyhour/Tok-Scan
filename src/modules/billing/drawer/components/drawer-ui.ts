/** Shared looks of the Cash drawer page: classes and money text (server and browser) */
import { formatMoney } from '@/shared/i18n/format'

import type { CashCurrency } from '../../collections/cash-movements/constants'
import type { DifferenceKind } from '../../logic/drawer'

export const PRIMARY =
     'inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60'
export const SECONDARY =
     'inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-semibold text-ink hover:bg-paper disabled:opacity-60'

/** Over / short / even chip colours */
export const DIFFERENCE_TONE: Record<DifferenceKind, string> = {
     even: 'bg-success/10 text-brand-700',
     over: 'bg-info/10 text-info',
     short: 'bg-error/10 text-error',
}

/** $7.77 / KHR 41,000 */
export const money = (v: number, currency: CashCurrency = 'USD') =>
     formatMoney(v, currency, { cents: true })

/** +$0.03 / −$7.77 / $0.00 (or in Riel) */
export const signedMoney = (v: number, currency: CashCurrency = 'USD') =>
     v > 0 ? `+${money(v, currency)}` : v < 0 ? `−${money(-v, currency)}` : money(0, currency)

/** "$80.00 + KHR 41,000" — the Riel only when there is some, the dollars only when there are some */
export const cashPair = (usd: number, khr: number | null | undefined) =>
     !khr ? money(usd) : usd ? `${money(usd)} + ${money(khr, 'KHR')}` : money(khr, 'KHR')
