/** Shared looks of the Cash drawer page: classes and money text (server and browser) */
import { formatMoney } from '@/shared/i18n/format'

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

export const money = (v: number) => formatMoney(v, 'USD', { cents: true })

/** +$0.03 / −$7.77 / $0.00 */
export const signedMoney = (v: number) =>
     v > 0 ? `+${money(v)}` : v < 0 ? `−${money(-v)}` : money(0)
