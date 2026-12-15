/**
 * Reports → Sales summary → "Sales by shift" (decided 2026-12-15): the period's numbers per shift
 * — the same shift added up over the days (and branches) chosen — with each one's share of net
 * sales and the busiest one. From the Summary by shift rows, so the two always agree. Pure.
 */
import { shiftToken } from './export-sheets'
import type { ShiftRow } from './sales-summary'

export type ShiftTotal = {
     /** shiftToken: the shift's name, 'all-day' or 'outside' */
     token: string
     orders: number
     net: number
     total: number
     cancelled: number
     cancelledValue: number
     /** % of the period's net sales (whole numbers) */
     share: number
     /** The most net sales (only with two shifts or more) */
     busiest: boolean
}

const cents = (n: number) => Math.round(n * 100) / 100

/** Each shift once, in the shifts' order (outside shifts last) */
export function shiftBreakdown(rows: readonly ShiftRow[]): ShiftTotal[] {
     const byToken = new Map<string, Omit<ShiftTotal, 'share' | 'busiest'>>()
     for (const row of rows) {
          const token = shiftToken(row.shift)
          const sum = byToken.get(token) ?? {
               token,
               orders: 0,
               net: 0,
               total: 0,
               cancelled: 0,
               cancelledValue: 0,
          }
          byToken.set(token, {
               token,
               orders: sum.orders + row.orders,
               net: cents(sum.net + row.net),
               total: cents(sum.total + row.total),
               cancelled: sum.cancelled + row.cancelled,
               cancelledValue: cents(sum.cancelledValue + row.cancelledValue),
          })
     }
     const list = [...byToken.values()].sort(
          (a, b) => Number(a.token === 'outside') - Number(b.token === 'outside'),
     )
     const allNet = list.reduce((sum, s) => sum + Math.max(s.net, 0), 0)
     const top = list.length > 1 ? Math.max(...list.map((s) => s.net)) : null
     return list.map((s) => ({
          ...s,
          share: allNet > 0 ? Math.round((Math.max(s.net, 0) / allNet) * 100) : 0,
          busiest: top !== null && top > 0 && s.net === top,
     }))
}
