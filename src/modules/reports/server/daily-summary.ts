import 'server-only'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import { exchangeRateNow } from '@/modules/payment-methods'
import {
     addDays,
     ALL_DAY,
     businessDayBounds,
     placeInShift,
     shiftsFor,
     timeOf,
     type Shift,
} from '@/modules/tenancy/rules'
import type { Organization, Outlet, Payment } from '@/payload-types'
import { fromCron } from '@/shared/lib/cron-auth'
import { formatDate, formatMoney, formatWeekday, interpolate } from '@/shared/i18n/format'
import { isLocale, type Locale } from '@/shared/i18n/locales'
import {
     alertTarget,
     fitsCaption,
     sendTelegram,
     sendTelegramFile,
     telegramBot,
     telegramText,
     type TelegramResult,
} from '@/shared/lib/telegram'

import {
     busiestHour,
     dailySummaryMessage,
     dayClosesAt,
     type DayOrder,
     drawersCheck,
     isQuietDay,
     lastClosedDay,
     type Line,
     orderMix,
     percentChange,
     salesUntil,
     SUMMARY_BEST_SELLERS,
     type DailySummary,
} from '../logic/daily-summary'
import { EXPORT_SHEETS, shiftLabel } from '../logic/export-sheets'
import { SOLD_STATUSES } from '../logic/sales-report'
import type { SummaryOrder } from '../logic/sales-summary'
import { exportFileName, type SummaryFilters } from '../logic/summary-filters'
import { summaryView } from '../sales-summary/data'
import { headingOf } from '../sales-summary/export'
import { writeWorkbook } from './excel'
import { loadSalesSummary } from './sales-summary'

type SummaryOutlet = Pick<
     Outlet,
     'id' | 'name' | 'vatTin' | 'shiftMode' | 'shifts' | 'currency'
> & {
     dailySummarySent?: string | null
}

const money = (n: number) => formatMoney(n, 'USD', { cents: true })
/** "−$3.50" / "$2.00" */
const signed = (n: number) => (n < 0 ? `−${money(-n)}` : money(n))

/** The restaurant's language: its menu's (the summary goes to its own people) */
const localeOf = (organization: Organization): Locale =>
     isLocale(organization.menuLanguage) ? organization.menuLanguage : 'en'

/** "14:05" at the restaurant (Phnom Penh, UTC+7 all year) */
const clockOf = (ms: number) => new Date(ms + 7 * 3_600_000).toISOString().slice(11, 16)

/** "06:00–23:00": the branch's shifts; null for a day without shifts (all day) */
function hoursOf(shifts: readonly Shift[]): string | null {
     const first = shifts[0]
     const last = shifts[shifts.length - 1]
     if (!first || !last || first.key === ALL_DAY.key) return null
     return `${timeOf(first.starts)}–${timeOf((last.starts + last.minutes) % (24 * 60))}`
}

const dayOrder = (o: SummaryOrder): DayOrder => ({
     placedAt: o.placedAt,
     sold: SOLD_STATUSES.includes(o.status),
     cancelled: o.status === 'cancelled',
     takeaway: o.takeaway,
     eatIn: o.eatIn,
     subtotal: o.subtotal,
     discount: o.discount,
     total: o.total,
})

/**
 * What happened at the till in the branch's business day: money taken by payment method (count
 * and amount; refunded payments were taken too), refunds given, the drawers closed (their check)
 * and those still open. Read as tok-scan itself, kept to this restaurant and branch.
 */
async function tillOf(
     payload: Payload,
     organizationId: number,
     outletId: number,
     window: { from: number; to: number },
) {
     const scope = { tenant: { equals: organizationId }, outlet: { equals: outletId } }
     const between = (from: number, to: number) => ({
          greater_than_equal: new Date(from).toISOString(),
          less_than: new Date(to).toISOString(),
     })
     const read = { depth: 0, pagination: false, overrideAccess: true } as const
     const [payments, refunds, closed, open] = await Promise.all([
          payload.find({
               collection: 'payments',
               where: {
                    ...scope,
                    status: { in: ['paid', 'refunded'] },
                    at: between(window.from, window.to),
               },
               select: { method: true, amount: true },
               ...read,
          }),
          payload.count({
               collection: 'refunds',
               where: { ...scope, at: between(window.from, window.to) },
               overrideAccess: true,
          }),
          payload.find({
               collection: 'cash-drawers',
               where: {
                    ...scope,
                    status: { equals: 'closed' },
                    closedAt: between(window.from, window.to),
               },
               select: { expected: true, counted: true, difference: true, differenceKhr: true },
               ...read,
          }),
          payload.count({
               collection: 'cash-drawers',
               where: { ...scope, status: { equals: 'open' } },
               overrideAccess: true,
          }),
     ])
     const byMethod = new Map<Payment['method'], { count: number; amount: number }>()
     for (const p of payments.docs) {
          const sum = byMethod.get(p.method) ?? { count: 0, amount: 0 }
          byMethod.set(p.method, { count: sum.count + 1, amount: sum.amount + p.amount })
     }
     return {
          byMethod,
          refunds: refunds.totalDocs,
          drawer: drawersCheck(
               closed.docs.map((d) => ({
                    expected: d.expected ?? 0,
                    counted: d.counted ?? 0,
                    difference: d.difference ?? 0,
                    differenceKhr: d.differenceKhr ?? 0,
               })),
          ),
          openDrawers: open.totalDocs,
     }
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** A day's summary and its Excel file, ready to send */
type DayReport = { summary: DailySummary; file: { bytes: Uint8Array; name: string } }

/**
 * One branch's business day as the summary shows it (a POS end-of-day report): the Sales
 * summary's numbers, shifts and best sellers, compared with the same day last week (up to the same
 * time when sent early); the payments by method, the cash drawers' check, the order mix and the
 * busiest hour — and the day's Sales summary as an Excel file (every sheet, as Reports → Export).
 * Read as tok-scan itself, kept to this restaurant and branch.
 */
async function summaryOf(
     payload: Payload,
     organization: Organization,
     outlet: SummaryOutlet,
     day: string,
     soFar: number | null,
     /** Who sent it; null = the nightly run */
     sentBy: string | null = null,
): Promise<DayReport> {
     const locale = localeOf(organization)
     const labels = getNamespace(locale, 'reports').sales.columns
     const copy = getNamespace(locale, 'settings').notifications.message.daily
     const methods = getNamespace(locale, 'billing').methods
     const fill = interpolate
     const shifts = shiftsFor(organization, outlet)
     const filters: SummaryFilters = {
          from: day,
          to: day,
          scope: 'outlet',
          shifts: null,
          sheets: [...EXPORT_SHEETS],
     }
     const lastWeek = addDays(day, -7)
     const [view, before, till, rate] = await Promise.all([
          summaryView({
               payload,
               user: null,
               organization,
               outlet,
               branches: [outlet],
               filters,
               locale,
               taker: '',
          }),
          loadSalesSummary({
               payload,
               user: null,
               organization,
               outlet,
               branches: [outlet],
               filters: { ...filters, from: lastWeek, to: lastWeek, sheets: [] },
               locale,
          }),
          tillOf(payload, organization.id, outlet.id, businessDayBounds(day, shifts)),
          exchangeRateNow(payload, outlet),
     ])
     const { report, texts } = view
     const total = report.total
     const bytes = await writeWorkbook({
          title: view.m.export.fileTitle,
          heading: headingOf(view),
          sheets: view.sheets,
          creator: 'tok-scan',
     })

     // The same day last week: whole, or up to the same time when today's is sent early
     const last =
          soFar === null
               ? { net: before.report.total.net, orders: before.report.total.orders }
               : salesUntil(before.report.orders.map(dayOrder), soFar - 7 * 86_400_000)
     const average = total.orders ? total.net / total.orders : null
     const orders = report.orders.map(dayOrder)
     const mix = orderMix(orders)
     const busy = busiestHour(orders)
     const counted = (label: string, count: number) => (count ? `${label} (${count})` : label)
     const sales: Line[] = [
          { label: labels.gross, value: money(total.gross) },
          ...(total.discounts
               ? [
                      {
                           label: counted(labels.discounts, mix.discounted),
                           value: signed(-total.discounts),
                      },
                 ]
               : []),
          ...(total.refunds
               ? [{ label: counted(labels.refunds, till.refunds), value: signed(-total.refunds) }]
               : []),
          { label: labels.net, value: money(total.net) },
          ...(total.serviceCharge
               ? [{ label: labels.serviceCharge, value: money(total.serviceCharge) }]
               : []),
          ...(total.vat ? [{ label: labels.vat, value: money(total.vat) }] : []),
          { label: labels.total, value: money(total.total) },
     ]
     const drawer = till.drawer
     const off = drawer && Math.abs(drawer.difference) >= 0.01 ? drawer.difference : 0
     const offKhr = drawer?.differenceKhr ?? 0
     const balance = [
          off ? fill(off < 0 ? copy.short : copy.over, { amount: signed(off) }) : null,
          offKhr ? `៛${offKhr < 0 ? '−' : ''}${Math.abs(offKhr).toLocaleString('en-US')}` : null,
     ].filter(Boolean)

     const summary: DailySummary = {
          restaurant: organization.name,
          outlet: outlet.name,
          day: `${formatWeekday(`${day}T12:00:00+07:00`, locale)} ${formatDate(`${day}T12:00:00+07:00`, locale)}`,
          hours: hoursOf(shifts),
          soFar: soFar === null ? null : clockOf(soFar),
          sentBy,
          net: money(total.net),
          netChange: percentChange(total.net, last.net),
          total: money(total.total),
          riel:
               total.total > 0 && rate > 0
                    ? `៛${(Math.round((total.total * rate) / 100) * 100).toLocaleString('en-US')}`
                    : null,
          orders: total.orders,
          average: average === null ? null : money(average),
          averageChange:
               average === null || !last.orders
                    ? null
                    : percentChange(average, last.net / last.orders),
          weekday: formatWeekday(`${lastWeek}T12:00:00+07:00`, locale),
          cashAlert: off
               ? fill(off < 0 ? copy.cashShort : copy.cashOver, { amount: signed(off) })
               : null,
          sales,
          payments: [...till.byMethod]
               .filter(([, sum]) => sum.amount > 0)
               .sort((a, b) => b[1].amount - a[1].amount)
               .map(([method, sum]) => ({
                    label: counted(methods[method], sum.count),
                    value: money(sum.amount),
               })),
          drawer: drawer
               ? [
                      fill(copy.drawerLine, {
                           expected: money(drawer.expected),
                           counted: money(drawer.counted),
                      }),
                      ...(balance.length ? balance : [copy.balanced]),
                 ].join(' · ')
               : null,
          drawerOpen: till.openDrawers
               ? fill(copy.drawerOpen, { count: String(till.openDrawers) })
               : null,
          orderMix:
               total.orders || total.cancelled
                    ? [
                           fill(copy.dineIn, { count: String(mix.dineIn) }),
                           fill(copy.takeaway, { count: String(mix.takeaway) }),
                           ...(total.cancelled
                                ? [
                                       fill(copy.cancelled, {
                                            count: String(total.cancelled),
                                            amount: money(total.cancelledValue),
                                       }),
                                  ]
                                : []),
                      ].join(' · ')
                    : null,
          busiest: busy
               ? fill(copy.busiest, {
                      from: timeOf(busy.hour * 60),
                      to: timeOf(((busy.hour + 1) % 24) * 60),
                      amount: money(busy.total),
                 })
               : null,
          shifts:
               report.shifts.length > 1
                    ? report.shifts.map((row) => ({
                           label: counted(shiftLabel(row.shift, texts), row.orders),
                           value: money(row.total),
                      }))
                    : [],
          bestSellers: report.items
               .slice(0, SUMMARY_BEST_SELLERS)
               .map((item) => ({ name: item.name, quantity: item.quantity })),
     }
     return {
          summary,
          file: { bytes: new Uint8Array(bytes), name: exportFileName(organization.slug, filters) },
     }
}

/**
 * Sends a day's summary with its Excel file: one message — the file, the summary its caption —
 * when it fits, else the summary then the file. A file Telegram refuses still leaves the summary
 * (sent as a plain message); the summary's own result comes back.
 */
async function sendDay(
     payload: Payload,
     organization: Organization,
     { summary, file }: DayReport,
): Promise<TelegramResult> {
     // The daily summary's own group, else the main one
     const to = alertTarget(organization.telegram, 'daily')
     if (!to) return { ok: false, error: 'telegram', status: null, message: 'No group' }
     const copy = getNamespace(localeOf(organization), 'settings').notifications.message.daily
     const html = dailySummaryMessage(summary, copy, interpolate)
     const sendFile = (captionHtml: string) =>
          sendTelegramFile({
               ...to,
               file: file.bytes,
               fileName: file.name,
               mimeType: XLSX,
               captionHtml,
          })
     const logFile = (sent: TelegramResult) => {
          if (sent.ok) return
          payload.logger.warn({
               msg: 'Telegram: daily summary file not sent',
               organization: organization.id,
               status: sent.status,
               error: sent.message,
          })
     }
     if (fitsCaption(html)) {
          const sent = await sendFile(html)
          if (sent.ok || sent.error === 'noBot') return sent
          logFile(sent)
          return sendTelegram({ ...to, html })
     }
     const sent = await sendTelegram({ ...to, html })
     if (sent.ok)
          logFile(await sendFile(telegramText(interpolate(copy.file, { day: summary.day }))))
     return sent
}

/**
 * "Send today's summary" (Settings → Notifications): the branch's business day running now —
 * whole if its last shift is over, else "so far" — sent with its Excel file to the saved group at once, even with no
 * sales yet. Telegram's own error comes back for the page to show.
 */
export async function sendSummaryNow(
     payload: Payload,
     organization: Organization,
     outlet: SummaryOutlet,
     /** Who sends it (the owner, or a cashier from My shift): named at the bottom */
     sentBy: string,
     now = Date.now(),
): Promise<TelegramResult> {
     if (!alertTarget(organization.telegram, 'daily'))
          return { ok: false, error: 'telegram', status: null, message: 'No group' }
     const shifts = shiftsFor(organization, outlet)
     const day = placeInShift(now, shifts).businessDay
     const report = await summaryOf(
          payload,
          organization,
          outlet,
          day,
          dayClosesAt(day, shifts) <= now ? null : now,
          sentBy,
     )
     return sendDay(payload, organization, report)
}

/**
 * Every restaurant with a Telegram group and the daily summary on: each active branch gets the
 * summary (with its Excel file) of its latest business day that is over, once (the branch remembers the day sent, so a
 * second run never repeats it). A day with nothing sold, refunded or paid sends nothing.
 */
export async function sendDailySummaries(payload: Payload, now = Date.now()) {
     const result = { sent: 0, quiet: 0, failed: 0 }
     if (!telegramBot()) return result
     const { docs: organizations } = await payload.find({
          collection: 'organizations',
          where: {
               or: [
                    { 'telegram.chatId': { exists: true } },
                    { 'telegram.dailyChatId': { exists: true } },
               ],
               status: { not_in: ['suspended', 'closed'] },
          },
          depth: 0,
          pagination: false,
          overrideAccess: true,
     })
     for (const organization of organizations) {
          const telegram = organization.telegram
          if (!alertTarget(telegram, 'daily') || telegram?.daily === false) continue
          const { docs: outlets } = await payload.find({
               collection: 'outlets',
               where: { tenant: { equals: organization.id }, status: { equals: 'active' } },
               select: {
                    name: true,
                    vatTin: true,
                    shiftMode: true,
                    shifts: true,
                    currency: true,
                    dailySummarySent: true,
               },
               depth: 0,
               pagination: false,
               overrideAccess: true,
          })
          for (const outlet of outlets) {
               const day = lastClosedDay(now, shiftsFor(organization, outlet))
               if (outlet.dailySummarySent && outlet.dailySummarySent >= day) continue
               try {
                    const report = await summaryOf(payload, organization, outlet, day, null)
                    if (isQuietDay(report.summary)) {
                         result.quiet += 1
                    } else {
                         const sent = await sendDay(payload, organization, report)
                         if (!sent.ok) {
                              result.failed += 1
                              payload.logger.warn({
                                   msg: 'Telegram: daily summary not sent',
                                   organization: organization.id,
                                   outlet: outlet.id,
                                   status: sent.status,
                                   error: sent.message,
                              })
                              continue
                         }
                         result.sent += 1
                    }
                    await payload.update({
                         collection: 'outlets',
                         id: outlet.id,
                         data: { dailySummarySent: day },
                         depth: 0,
                         overrideAccess: true,
                    })
               } catch (error) {
                    result.failed += 1
                    payload.logger.error({
                         err: error,
                         msg: 'Telegram: daily summary failed',
                         organization: organization.id,
                         outlet: outlet.id,
                    })
               }
          }
     }
     return result
}

/**
 * GET /cron/daily-summary — once a day, just after midnight in Phnom Penh (vercel.json → crons):
 * each branch's day that is over goes to its restaurant's Telegram group. Only Vercel Cron may
 * call it (CRON_SECRET).
 */
export async function dailySummaryCron(request: Request): Promise<Response> {
     if (!fromCron(request)) return Response.json({ error: 'unauthorized' }, { status: 401 })
     const payload = await getPayload({ config })
     try {
          const result = await sendDailySummaries(payload)
          payload.logger.info({ msg: 'Telegram: daily summaries', ...result })
          return Response.json({ ok: true, ...result })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Telegram: daily summaries failed' })
          return Response.json({ ok: false }, { status: 500 })
     }
}
