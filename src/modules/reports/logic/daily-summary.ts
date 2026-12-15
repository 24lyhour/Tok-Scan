/**
 * The daily sales summary sent to the restaurant's Telegram group (Settings → Notifications,
 * decided 2026-12-15): one message per branch for each business day once its last shift is over,
 * laid out like a POS end-of-day ("Z") report — the key numbers first, compared with the same day
 * last week, then the details folded (Telegram's expandable quote). The same numbers as Reports →
 * Sales summary. Pure, so it is unit-tested; texts come from the restaurant's language.
 *
 *   📊 Daily summary — Kiri · Main
 *   Tue 15 Dec 2026 · 06:00–23:00
 *
 *   💰 Net sales $1,199.80  ▲ 8% vs last Tue
 *   Total collected $1,284.50 · ≈ ៛5,266,000
 *   Orders 46 · average $26.08  ▼ 3%
 *   ⚠️ Cash short −$3.50
 *
 *   ▸ (tap to open) Sales · Payments · Cash drawer · Orders · Shifts · Best sellers
 *
 * It comes with the day's Sales summary as an Excel file (the same sheets as Reports → Export):
 * the message is the file's caption when it fits, else sent just before it.
 */
import { addDays, placeInShift, shiftWindow, type Shift } from '@/modules/tenancy/rules'
import { telegramText } from '@/shared/lib/telegram'

/** The best sellers listed */
export const SUMMARY_BEST_SELLERS = 5

/** When a branch's business day is over (ms): the end of its last shift */
export function dayClosesAt(day: string, shifts: readonly Shift[]): number {
     return Math.max(...shifts.map((shift) => shiftWindow(day, shift, shifts).to))
}

/**
 * The latest business day that is over at `now` (ms): today's once its last shift has ended,
 * else yesterday's (always over by then — a business day is at most 24 hours).
 */
export function lastClosedDay(now: number, shifts: readonly Shift[]): string {
     const today = placeInShift(now, shifts).businessDay
     return dayClosesAt(today, shifts) <= now ? today : addDays(today, -1)
}

/** % change from `before` to `now`, whole numbers; null when there is nothing to compare with */
export function percentChange(now: number, before: number | null): number | null {
     if (before === null || before <= 0) return null
     return Math.round(((now - before) / before) * 100)
}

/** "▲ 8%", "▼ 3%", "= 0%" */
export const changeMark = (change: number) =>
     change > 0 ? `▲ ${change}%` : change < 0 ? `▼ ${-change}%` : '= 0%'

/** An order as the summary needs it (Sales summary's SummaryOrder) */
export type DayOrder = {
     /** ms */
     placedAt: number
     sold: boolean
     cancelled: boolean
     /** No table: Takeaway (unless the guest ate here: eatIn) */
     takeaway: boolean
     eatIn?: boolean
     subtotal: number
     discount?: number
     total: number
}

const cents = (n: number) => Math.round(n * 100) / 100

/**
 * Net sales and orders of the sold orders placed before `until` (ms) — last week's day "up to the
 * same time" when today's summary is sent before the day is over
 */
export function salesUntil(orders: readonly DayOrder[], until = Infinity) {
     const kept = orders.filter((o) => o.sold && o.placedAt <= until)
     return {
          net: cents(kept.reduce((sum, o) => sum + o.subtotal - (o.discount ?? 0), 0)),
          orders: kept.length,
     }
}

/** Sold orders eaten here and taken away, and how many orders had a discount */
export function orderMix(orders: readonly DayOrder[]) {
     const sold = orders.filter((o) => o.sold)
     const takeaway = sold.filter((o) => o.takeaway && !o.eatIn).length
     return {
          dineIn: sold.length - takeaway,
          takeaway,
          discounted: sold.filter((o) => (o.discount ?? 0) > 0).length,
     }
}

/** The hour with the most sales (Phnom Penh time): its start (0–23) and what was sold in it */
export function busiestHour(orders: readonly DayOrder[]): { hour: number; total: number } | null {
     const byHour = new Map<number, number>()
     for (const o of orders) {
          if (!o.sold) continue
          const hour = new Date(o.placedAt + 7 * 3_600_000).getUTCHours()
          byHour.set(hour, (byHour.get(hour) ?? 0) + o.total)
     }
     let best: { hour: number; total: number } | null = null
     for (const [hour, total] of byHour) {
          if (!best || total > best.total || (total === best.total && hour < best.hour))
               best = { hour, total: cents(total) }
     }
     return best
}

/** A closed cash drawer's check (USD and Riel kept apart) */
export type DrawerCheck = {
     expected: number
     counted: number
     /** counted − expected: over (+) or short (−) */
     difference: number
     differenceKhr: number
}

/** The day's closed drawers added up; null when none was closed */
export function drawersCheck(drawers: readonly DrawerCheck[]): DrawerCheck | null {
     if (!drawers.length) return null
     const sum = (key: keyof DrawerCheck) => drawers.reduce((total, d) => total + d[key], 0)
     return {
          expected: cents(sum('expected')),
          counted: cents(sum('counted')),
          difference: cents(sum('difference')),
          differenceKhr: Math.round(sum('differenceKhr')),
     }
}

/** A labelled amount ("Gross sales" "$1,250.00") */
export type Line = { label: string; value: string }

export type DailySummary = {
     restaurant: string
     outlet: string
     /** "Tue 15 Dec 2026" */
     day: string
     /** "06:00–23:00" (the shifts), null for a day without shifts */
     hours: string | null
     /** null = the whole day; "15:42" = sent before it is over (Send today's summary) */
     soFar: string | null
     /** Who sent it ("Send today's summary": the owner or a cashier); null = sent by itself
      *  after midnight (decided 2026-12-15) */
     sentBy: string | null
     net: string
     /** % vs the same day last week (up to the same time when `soFar`) */
     netChange: number | null
     total: string
     /** "៛5,266,000", or null */
     riel: string | null
     orders: number
     /** Net sales ÷ orders, or null with no orders */
     average: string | null
     averageChange: number | null
     /** "Tue": the weekday compared with */
     weekday: string
     /** "Cash short −$3.50" / "Cash over $2.00" — only when the drawers didn't match */
     cashAlert: string | null
     /** Gross → discounts → refunds → net → service charge → VAT → total collected */
     sales: Line[]
     /** "KHQR (25)" "$702.00", most first */
     payments: Line[]
     /** "Expected $598.50 · Counted $595.00 · Short −$3.50", null when no drawer was closed */
     drawer: string | null
     /** "Drawers still open: 1", or null */
     drawerOpen: string | null
     /** "Dine-in 30 · Takeaway 16 · Cancelled 2 ($18.00)", null with no orders */
     orderMix: string | null
     /** "Busiest hour 12:00–13:00 · $310.00", or null */
     busiest: string | null
     /** Each shift's total — only for a day worked in two shifts or more */
     shifts: Line[]
     bestSellers: { name: string; quantity: number }[]
}

export type DailySummaryCopy = {
     title: string
     soFar: string
     file: string
     net: string
     total: string
     orders: string
     average: string
     vsLastWeek: string
     sales: string
     payments: string
     drawer: string
     ordersTitle: string
     shifts: string
     bestSellers: string
     quiet: string
     sentBy: string
     auto: string
}

/** Nothing sold, refunded or paid: no message (the branch was closed that day) */
export const isQuietDay = (summary: Pick<DailySummary, 'orders' | 'sales' | 'payments'>) =>
     summary.orders === 0 &&
     summary.payments.length === 0 &&
     // Gross, net and total are always listed; anything else (a refund) is activity
     summary.sales.length <= 3

export function dailySummaryMessage(
     summary: DailySummary,
     copy: DailySummaryCopy,
     fill: (template: string, values: Record<string, string>) => string,
): string {
     const t = telegramText
     const vs = (change: number | null) =>
          change === null
               ? ''
               : `  ${changeMark(change)} ${t(fill(copy.vsLastWeek, { weekday: summary.weekday }))}`
     const lines = (list: Line[]) => list.map((l) => `${t(l.label)} ${t(l.value)}`)
     const section = (title: string, body: string[]) =>
          body.length ? [`<b>${t(title)}</b>`, ...body] : []

     const head = [
          `📊 <b>${t(copy.title)}</b> — ${t(summary.restaurant)} · ${t(summary.outlet)}`,
          t(
               [
                    summary.day,
                    summary.hours,
                    summary.soFar && fill(copy.soFar, { time: summary.soFar }),
               ]
                    .filter(Boolean)
                    .join(' · '),
          ),
     ]
     // Who sent it: last, on its own line
     const footer = summary.sentBy
          ? `👤 ${t(fill(copy.sentBy, { name: summary.sentBy }))}`
          : `🤖 ${t(copy.auto)}`
     if (isQuietDay(summary)) return [...head, '', t(copy.quiet), '', footer].join('\n')

     const key = [
          `💰 <b>${t(fill(copy.net, { amount: summary.net }))}</b>${vs(summary.netChange)}`,
          t(
               [fill(copy.total, { amount: summary.total }), summary.riel && `≈ ${summary.riel}`]
                    .filter(Boolean)
                    .join(' · '),
          ),
          t(
               [
                    fill(copy.orders, { count: String(summary.orders) }),
                    summary.average && fill(copy.average, { amount: summary.average }),
               ]
                    .filter(Boolean)
                    .join(' · '),
          ) +
               // Said once, on the net sales line
               (summary.average && summary.averageChange !== null
                    ? `  ${changeMark(summary.averageChange)}`
                    : ''),
          ...(summary.cashAlert ? [`⚠️ ${t(summary.cashAlert)}`] : []),
     ]

     const details = [
          section(copy.sales, lines(summary.sales)),
          section(copy.payments, lines(summary.payments)),
          section(
               copy.drawer,
               [summary.drawer, summary.drawerOpen].filter((l): l is string => !!l).map(t),
          ),
          section(
               copy.ordersTitle,
               [summary.orderMix, summary.busiest].filter((l): l is string => !!l).map(t),
          ),
          section(copy.shifts, lines(summary.shifts)),
          section(
               copy.bestSellers,
               summary.bestSellers.map((b, i) => `${i + 1}. ${t(b.name)} ×${b.quantity}`),
          ),
     ].filter((block) => block.length)

     return [
          head.join('\n'),
          key.join('\n'),
          `<blockquote expandable>${details.map((block) => block.join('\n')).join('\n\n')}</blockquote>`,
          footer,
     ].join('\n\n')
}
