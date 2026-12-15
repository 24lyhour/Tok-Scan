/**
 * The daily sales summary sent to the restaurant's Telegram group (Settings → Notifications,
 * decided 2026-12-15): one message per branch for each business day once its last shift is over —
 * the same numbers as Reports → Sales summary. Pure, so it is unit-tested; texts come from the
 * restaurant's language.
 *
 *   📊 Daily summary · Kiri · Main
 *   Mon 15 Dec 2026
 *
 *   Total collected $1,284.50
 *   Orders 46 · average $27.92
 *   • Morning $520.00 · Orders 18
 *   • Evening $764.50 · Orders 28
 *
 *   Gross sales $1,250.00
 *   Discounts −$38.20
 *   Refunds −$12.00
 *   Service charge $35.00 · VAT $49.70
 *   2 cancelled ($18.00)
 *
 *   💳 KHQR $702.00 · Cash $498.50 · Card $84.00
 *
 *   🍽 Best sellers
 *   1. Iced Coffee ×40
 *   2. Fish Amok ×31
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

export type DailySummary = {
     restaurant: string
     outlet: string
     /** "Mon 15 Dec 2026" */
     day: string
     /** null = the whole day; "15:42" = sent before it is over (Send today's summary) */
     soFar: string | null
     total: string
     orders: number
     /** Total ÷ orders, or null with no orders */
     average: string | null
     /** Each shift's total — only for a day worked in two shifts or more */
     shifts: { name: string; total: string; orders: number }[]
     /** Gross sales, discounts, refunds, … — labelled, only the ones not zero */
     sums: { label: string; value: string }[]
     /** Service charge · VAT, on one line (only those not zero) */
     taxes: { label: string; value: string }[]
     /** "2 cancelled ($18.00)", or null */
     cancelled: string | null
     /** Money taken by payment method, most first */
     payments: { method: string; amount: string }[]
     bestSellers: { name: string; quantity: number }[]
}

export type DailySummaryCopy = {
     title: string
     soFar: string
     file: string
     total: string
     orders: string
     average: string
     bestSellers: string
     quiet: string
}

/** Nothing sold, refunded or paid: no message (the branch was closed that day) */
export const isQuietDay = (summary: Pick<DailySummary, 'orders' | 'sums' | 'payments'>) =>
     summary.orders === 0 && summary.sums.length === 0 && summary.payments.length === 0

export function dailySummaryMessage(
     summary: DailySummary,
     copy: DailySummaryCopy,
     fill: (template: string, values: Record<string, string>) => string,
): string {
     const t = telegramText
     const pairs = (list: { label: string; value: string }[]) =>
          list.map((s) => `${t(s.label)} ${t(s.value)}`)
     const blocks: string[][] = [
          [
               `📊 <b>${t(copy.title)}</b> · ${t(summary.restaurant)} · ${t(summary.outlet)}`,
               t(
                    summary.soFar
                         ? `${summary.day} · ${fill(copy.soFar, { time: summary.soFar })}`
                         : summary.day,
               ),
          ],
          [
               `<b>${t(fill(copy.total, { amount: summary.total }))}</b>`,
               t(
                    [
                         fill(copy.orders, { count: String(summary.orders) }),
                         summary.average && fill(copy.average, { amount: summary.average }),
                    ]
                         .filter(Boolean)
                         .join(' · '),
               ),
               ...summary.shifts.map(
                    (sh) =>
                         `• ${t(sh.name)} ${t(sh.total)} · ${t(fill(copy.orders, { count: String(sh.orders) }))}`,
               ),
          ],
     ]
     const details = [
          ...pairs(summary.sums),
          ...(summary.taxes.length ? [pairs(summary.taxes).join(' · ')] : []),
          ...(summary.cancelled ? [t(summary.cancelled)] : []),
     ]
     if (details.length) blocks.push(details)
     if (summary.payments.length) {
          blocks.push([
               `💳 ${summary.payments.map((p) => `${t(p.method)} ${t(p.amount)}`).join(' · ')}`,
          ])
     }
     if (summary.bestSellers.length) {
          blocks.push([
               `🍽 <b>${t(copy.bestSellers)}</b>`,
               ...summary.bestSellers.map((b, i) => `${i + 1}. ${t(b.name)} ×${b.quantity}`),
          ])
     }
     if (isQuietDay(summary)) blocks.push([t(copy.quiet)])
     return blocks.map((lines) => lines.join('\n')).join('\n\n')
}
