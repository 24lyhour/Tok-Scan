/**
 * Order and visit numbers (guide: ORD-251125-0152, S-T07-1143), pure. Orders are counted per branch
 * per day (Module 14 §5.2 rule 6), in the restaurant's time zone.
 */
import { RESTAURANT_TIME_ZONE } from '@/shared/lib/time'

/** YYMMDD in Phnom Penh */
export function orderDay(now = new Date()): string {
     const parts = new Intl.DateTimeFormat('en-GB', {
          year: '2-digit',
          month: '2-digit',
          day: '2-digit',
          timeZone: RESTAURANT_TIME_ZONE,
     }).formatToParts(now)
     const part = (type: Intl.DateTimeFormatPartTypes) =>
          parts.find((p) => p.type === type)?.value ?? '00'
     return `${part('year')}${part('month')}${part('day')}`
}

/** The day's prefix every order number of that day starts with */
export const orderPrefix = (day: string) => `ORD-${day}-`

/** ORD-251201-0007 */
export const orderNumber = (day: string, sequence: number) =>
     `${orderPrefix(day)}${String(sequence).padStart(4, '0')}`

/** The sequence after the day's numbers so far (gaps after a failed save are fine) */
export function nextSequence(numbers: readonly string[], day: string): number {
     const prefix = orderPrefix(day)
     const used = numbers
          .filter((n) => n.startsWith(prefix))
          .map((n) => Number(n.slice(prefix.length)))
          .filter(Number.isInteger)
     return (used.length ? Math.max(...used) : 0) + 1
}

/** S-T07-1143: the table and when the visit started (HHMM, Phnom Penh) */
export function sessionNumber(tableLabel: string, now = new Date()): string {
     const time = new Intl.DateTimeFormat('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          hourCycle: 'h23',
          timeZone: RESTAURANT_TIME_ZONE,
     })
          .format(now)
          .replace(':', '')
     return `S-${tableLabel}-${time}`
}

/** The short form staff and guests say: ORD-251201-0007 → #0007 */
export const shortOrderNumber = (n: string) => `#${n.split('-').pop() ?? n}`

/** Midnight at the restaurant (Phnom Penh, UTC+7, no daylight saving) — "today" for the Orders page */
export function startOfRestaurantDay(now = new Date()): Date {
     const day = orderDay(now)
     return new Date(`20${day.slice(0, 2)}-${day.slice(2, 4)}-${day.slice(4, 6)}T00:00:00+07:00`)
}
