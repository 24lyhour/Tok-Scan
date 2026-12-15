import 'server-only'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import { businessDayBounds, placeInShift, shiftsFor } from '@/modules/tenancy/rules'
import type { Organization, Outlet, Payment } from '@/payload-types'
import { fromCron } from '@/shared/lib/cron-auth'
import { formatDate, formatMoney, interpolate } from '@/shared/i18n/format'
import { isLocale, type Locale } from '@/shared/i18n/locales'
import {
     fitsCaption,
     sendTelegram,
     sendTelegramFile,
     telegramBot,
     telegramText,
     type TelegramResult,
} from '@/shared/lib/telegram'

import {
     dailySummaryMessage,
     dayClosesAt,
     isQuietDay,
     lastClosedDay,
     SUMMARY_BEST_SELLERS,
     type DailySummary,
} from '../logic/daily-summary'
import { EXPORT_SHEETS, shiftLabel } from '../logic/export-sheets'
import { exportFileName } from '../logic/summary-filters'
import { summaryView } from '../sales-summary/data'
import { headingOf } from '../sales-summary/export'
import { writeWorkbook } from './excel'

type SummaryOutlet = Pick<Outlet, 'id' | 'name' | 'vatTin' | 'shiftMode' | 'shifts'> & {
     dailySummarySent?: string | null
}

const money = (n: number) => formatMoney(n, 'USD', { cents: true })

/** The restaurant's language: its menu's (the summary goes to its own people) */
const localeOf = (organization: Organization): Locale =>
     isLocale(organization.menuLanguage) ? organization.menuLanguage : 'en'

/** "14:05" at the restaurant (Phnom Penh, UTC+7 all year) */
const clockOf = (ms: number) => new Date(ms + 7 * 3_600_000).toISOString().slice(11, 16)

/** Money taken in the branch's business day, by payment method (refunded payments were taken too) */
async function paymentsByMethod(
     payload: Payload,
     organizationId: number,
     outletId: number,
     window: { from: number; to: number },
): Promise<Map<Payment['method'], number>> {
     const { docs } = await payload.find({
          collection: 'payments',
          where: {
               tenant: { equals: organizationId },
               outlet: { equals: outletId },
               status: { in: ['paid', 'refunded'] },
               at: {
                    greater_than_equal: new Date(window.from).toISOString(),
                    less_than: new Date(window.to).toISOString(),
               },
          },
          select: { method: true, amount: true },
          depth: 0,
          pagination: false,
          overrideAccess: true,
     })
     const byMethod = new Map<Payment['method'], number>()
     for (const p of docs) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount)
     return byMethod
}

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** A day's summary and its Excel file, ready to send */
type DayReport = { summary: DailySummary; file: { bytes: Uint8Array; name: string } }

/**
 * One branch's business day as the summary shows it: the Sales summary's totals, shifts and best
 * sellers (read as tok-scan itself, kept to this restaurant and branch), the payments by method —
 * and the day's Sales summary as an Excel file (every sheet, as Reports → Export).
 */
async function summaryOf(
     payload: Payload,
     organization: Organization,
     outlet: SummaryOutlet,
     day: string,
     soFar: number | null,
): Promise<DayReport> {
     const locale = localeOf(organization)
     const labels = getNamespace(locale, 'reports').sales.columns
     const copy = getNamespace(locale, 'settings').notifications.message
     const methods = getNamespace(locale, 'billing').methods
     const shifts = shiftsFor(organization, outlet)
     const filters = {
          from: day,
          to: day,
          scope: 'outlet' as const,
          shifts: null,
          sheets: [...EXPORT_SHEETS],
     }
     const [view, byMethod] = await Promise.all([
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
          paymentsByMethod(payload, organization.id, outlet.id, businessDayBounds(day, shifts)),
     ])
     const { report, texts } = view
     const total = report.total
     const bytes = await writeWorkbook({
          title: view.m.export.fileTitle,
          heading: headingOf(view),
          sheets: view.sheets,
          creator: 'tok-scan',
     })
     const nonZero = (list: { label: string; amount: number; minus?: boolean }[]) =>
          list
               .filter((s) => s.amount !== 0)
               .map((s) => ({ label: s.label, value: `${s.minus ? '−' : ''}${money(s.amount)}` }))
     const summary: DailySummary = {
          restaurant: organization.name,
          outlet: outlet.name,
          day: formatDate(`${day}T12:00:00+07:00`, locale),
          soFar: soFar === null ? null : clockOf(soFar),
          total: money(total.total),
          orders: total.orders,
          average: total.orders ? money(total.total / total.orders) : null,
          shifts:
               report.shifts.length > 1
                    ? report.shifts.map((row) => ({
                           name: shiftLabel(row.shift, texts),
                           total: money(row.total),
                           orders: row.orders,
                      }))
                    : [],
          sums: nonZero([
               { label: labels.gross, amount: total.gross },
               { label: labels.discounts, amount: total.discounts, minus: true },
               { label: labels.refunds, amount: total.refunds, minus: true },
          ]),
          taxes: nonZero([
               { label: labels.serviceCharge, amount: total.serviceCharge },
               { label: labels.vat, amount: total.vat },
          ]),
          cancelled: total.cancelled
               ? interpolate(copy.cancelled, {
                      count: String(total.cancelled),
                      amount: money(total.cancelledValue),
                 })
               : null,
          payments: [...byMethod]
               .filter(([, amount]) => amount > 0)
               .sort((a, b) => b[1] - a[1])
               .map(([method, amount]) => ({ method: methods[method], amount: money(amount) })),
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
     const telegram = organization.telegram
     if (!telegram?.chatId)
          return { ok: false, error: 'telegram', status: null, message: 'No group' }
     const copy = getNamespace(localeOf(organization), 'settings').notifications.message.daily
     const html = dailySummaryMessage(summary, copy, interpolate)
     const to = { chatId: telegram.chatId, topicId: telegram.topicId }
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
     now = Date.now(),
): Promise<TelegramResult> {
     if (!organization.telegram?.chatId)
          return { ok: false, error: 'telegram', status: null, message: 'No group' }
     const shifts = shiftsFor(organization, outlet)
     const day = placeInShift(now, shifts).businessDay
     const report = await summaryOf(
          payload,
          organization,
          outlet,
          day,
          dayClosesAt(day, shifts) <= now ? null : now,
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
               'telegram.chatId': { exists: true },
               status: { not_in: ['suspended', 'closed'] },
          },
          depth: 0,
          pagination: false,
          overrideAccess: true,
     })
     for (const organization of organizations) {
          const telegram = organization.telegram
          if (!telegram?.chatId || telegram.daily === false) continue
          const { docs: outlets } = await payload.find({
               collection: 'outlets',
               where: { tenant: { equals: organization.id }, status: { equals: 'active' } },
               select: {
                    name: true,
                    vatTin: true,
                    shiftMode: true,
                    shifts: true,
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
