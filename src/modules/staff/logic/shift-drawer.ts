import { formatMoney } from '@/shared/i18n/format'

/**
 * The cash drawer in the end-of-shift report (decided 2026-12-15), pure: the drawer the person
 * closed during the shift, as counted then: the float, the cash in and out, what should be there,
 * what was counted, and short (−) or over (+). Amounts in US dollars; the riel float, count and
 * difference beside them when the drawer took riel.
 */
export type ShiftDrawer = {
     float: number
     floatKhr: number
     cashSales: number
     payIns: number
     /** Cash refunds and pay outs (taken out), a positive amount */
     paidOut: number
     expected: number
     counted: number
     countedKhr: number
     /** Counted less expected: short (−), over (+) */
     difference: number
     differenceKhr: number
}

/** The numbers a closed cash drawer keeps (`cash-drawers`) */
export type ClosedDrawer = {
     float: number
     floatKhr?: number | null
     cashSales?: number | null
     payIns?: number | null
     payOuts?: number | null
     refunds?: number | null
     expected?: number | null
     counted?: number | null
     countedKhr?: number | null
     difference?: number | null
     differenceKhr?: number | null
}

const cents = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100

export function shiftDrawer(d: ClosedDrawer): ShiftDrawer {
     return {
          float: d.float,
          floatKhr: d.floatKhr ?? 0,
          cashSales: d.cashSales ?? 0,
          payIns: d.payIns ?? 0,
          paidOut: cents((d.payOuts ?? 0) + (d.refunds ?? 0)),
          expected: d.expected ?? 0,
          counted: d.counted ?? 0,
          countedKhr: d.countedKhr ?? 0,
          difference: d.difference ?? 0,
          differenceKhr: d.differenceKhr ?? 0,
     }
}

const KEYS: (keyof ShiftDrawer)[] = [
     'float',
     'floatKhr',
     'cashSales',
     'payIns',
     'paidOut',
     'expected',
     'counted',
     'countedKhr',
     'difference',
     'differenceKhr',
]

/** A saved one read back from the database (json) — null when it is not one */
export function asShiftDrawer(value: unknown): ShiftDrawer | null {
     if (!value || typeof value !== 'object') return null
     const r = value as Record<string, unknown>
     return KEYS.every((k) => typeof r[k] === 'number') ? (r as ShiftDrawer) : null
}

/** Short or over, in dollars or riel (as the drawer asks for a note) */
export const drawerOff = (d: ShiftDrawer) => d.difference !== 0 || d.differenceKhr !== 0

/** How far off it is: short or over, in dollars (−$2.00 / +$1.50), else in riel (−៛4,000) */
export function drawerGap(d: ShiftDrawer): { short: boolean; text: string } {
     const usd = d.difference !== 0
     const n = usd ? d.difference : d.differenceKhr
     const amount = usd
          ? formatMoney(Math.abs(n), 'USD', { cents: true })
          : formatMoney(Math.abs(n), 'KHR')
     return { short: n < 0, text: `${n < 0 ? '−' : '+'}${amount}` }
}
