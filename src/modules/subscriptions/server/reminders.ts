import 'server-only'

import type { Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import { PLAN_NAMES } from '@/modules/core'
import { getPublicOrigin } from '@/modules/tenancy'
import type { Organization, PlanAutopay } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { brandedEmailHtml } from '@/shared/email/branded-email'
import { formatDate, formatMoney, interpolate } from '@/shared/i18n/format'
import { isLocale, type Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import {
     autoRenewCovers,
     cardLabel,
     type ExpiryNotice,
     type NextPlan,
     remindersDue,
     renewalTarget,
} from '../logic/billing'
import { problemText, type StaffProblem } from '../logic/staff-alert'
import { nextPeriodOf, subscriptionOf } from './invoices'

/**
 * The language of emails to an owner. tok-scan doesn't keep each owner's own language, so: the
 * restaurant's main language (the one its guest menu opens in), else English.
 */
export const ownerLocale = (org: Organization): Locale =>
     isLocale(org.menuLanguage) ? org.menuLanguage : 'en'

/**
 * The reminder email: "charged soon" (or, `cantPay`: "auto-renew can't pay your next plan — pay
 * it yourself"), "card expires", or both in one; or alone "card expired — link a new one, or pay
 * yourself before {until}"
 */
export function reminderEmail(input: {
     locale: Locale
     origin: string
     restaurant: string
     row: Pick<PlanAutopay, 'plan' | 'amount' | 'cardType' | 'last4'>
     upcoming: Date | null
     /** "Card expires": the date, and whether it is the last reminder (3 days before) */
     expiring: ExpiryNotice | null
     /** "Card expired": its date (then nothing else is said) */
     expired?: Date | null
     /** The end of the period paid (for "pay yourself before …"), if still ahead */
     until?: Date | null
     /** The booked next plan the saved card can't pay, else null */
     cantPay?: NextPlan | null
}): { subject: string; html: string } {
     const { locale, origin, row, cantPay = null } = input
     const copy = getNamespace(locale, 'subscriptions')
     const m = copy.emails
     const values = {
          card: cardLabel(row) ?? copy.autoRenew.savedCard,
          amount: formatMoney(row.amount, 'USD', { cents: true }),
          plan: PLAN_NAMES[row.plan],
          restaurant: input.restaurant,
          next: cantPay ? PLAN_NAMES[cantPay.plan] : '',
          period: cantPay ? copy.receipt.periods[cantPay.period] : '',
     }
     const upcoming = input.upcoming
          ? { ...(cantPay ? m.cantPay : m.upcoming), date: formatDate(input.upcoming, locale) }
          : null
     const expiring = input.expiring
          ? {
                 ...(input.expiring.final ? m.expiringFinal : m.expiring),
                 date: formatDate(input.expiring.at, locale),
            }
          : null
     const expired = input.expired
          ? { ...m.expired, date: formatDate(input.expired, locale) }
          : null
     const lead = (expired ?? upcoming ?? expiring)!
     const fill = (text: string) => interpolate(text, { ...values, date: lead.date })
     const subject = fill(lead.subject)
     const paragraphs = expired
          ? [
                 interpolate(input.until ? expired.body : expired.bodyNow, {
                      ...values,
                      date: expired.date,
                      until: input.until ? formatDate(input.until, locale) : '',
                 }),
            ]
          : [
                 ...(upcoming
                      ? [interpolate(upcoming.body, { ...values, date: upcoming.date })]
                      : []),
                 ...(expiring
                      ? [interpolate(expiring.body, { ...values, date: expiring.date })]
                      : []),
            ]
     return {
          subject,
          html: brandedEmailHtml({
               locale,
               origin,
               subject,
               preheader: fill(lead.preheader),
               title: lead.title,
               paragraphs,
               button: {
                    label: m.button,
                    url: new URL(APP_ROUTES.settingsBilling, origin).toString(),
               },
               footer: interpolate(m.footer, values),
          }),
     }
}

/**
 * The email after a declined auto-renew charge: "declined — tried again on {date}, or pay now";
 * the last one (`nextTry` null): "auto-renew stopped — pay to keep the restaurant open"
 */
export function declinedEmail(input: {
     locale: Locale
     origin: string
     restaurant: string
     row: Pick<PlanAutopay, 'plan' | 'amount' | 'cardType' | 'last4'>
     /** ABA's reason */
     error: string
     /** Declines in a row, this one included */
     failures: number
     /** The next try, or null: auto-renew stopped */
     nextTry: Date | null
}): { subject: string; html: string } {
     const { locale, origin, row } = input
     const copy = getNamespace(locale, 'subscriptions')
     const m = copy.emails
     const lead = input.nextTry ? m.declined : m.stopped
     const values = {
          card: cardLabel(row) ?? copy.autoRenew.savedCard,
          amount: formatMoney(row.amount, 'USD', { cents: true }),
          plan: PLAN_NAMES[row.plan],
          restaurant: input.restaurant,
          error: input.error || copy.autoRenew.noReason,
          count: String(input.failures),
          date: input.nextTry ? formatDate(input.nextTry, locale) : '',
     }
     const subject = interpolate(lead.subject, values)
     return {
          subject,
          html: brandedEmailHtml({
               locale,
               origin,
               subject,
               preheader: interpolate(lead.preheader, values),
               title: lead.title,
               paragraphs: [interpolate(lead.body, values)],
               button: {
                    label: m.payButton,
                    url: new URL(APP_ROUTES.settingsBilling, origin).toString(),
               },
               footer: interpolate(m.footer, values),
          }),
     }
}

/**
 * The daily job's emails to owners while auto-renew is on, each once: "your plan renews on …"
 * within a week of the period's end, and "your saved card expires on …" within 30 days of it,
 * then a last time 3 days before, and "your saved card has expired" once it has
 * (logic/billing.ts → remindersDue). An email that can't be sent is tried again tomorrow, and staff
 * are told.
 */
export async function sendAutoRenewReminders(payload: Payload, now = new Date()) {
     const problems: StaffProblem[] = []
     let sent = 0
     const { docs } = await payload.find({
          collection: 'plan-autopay',
          where: { status: { equals: 'active' } },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     if (!docs.length) return { sent, problems }
     const origin = await getPublicOrigin()
     for (const row of docs) {
          const organizationId = relationId(row.tenant)
          if (!organizationId) continue
          try {
               const org = await payload.findByID({
                    collection: 'organizations',
                    id: organizationId,
                    depth: 1,
                    overrideAccess: true,
               })
               const current = subscriptionOf(org)
               const due = remindersDue(row, current.paidUntil, now)
               if (!due.upcoming && !due.expiring && !due.expired) continue
               // "Charged soon" names what is charged: the booked change, else this plan again. A
               // booked change the card can't pay → "pay it yourself" instead. Nothing when the
               // next period is already paid.
               const next = due.upcoming ? await nextPeriodOf(payload, organizationId) : null
               const target = renewalTarget(current, next?.invoice ?? null)
               const covers = !next?.paid && target ? autoRenewCovers(row, target) : 'none'
               const charges = covers === 'ok' ? target : null
               const cantPay =
                    next && !next.paid && (covers === 'fixed' || covers === 'yearly')
                         ? { plan: next.invoice.plan, period: next.invoice.period }
                         : null
               if (!charges && !cantPay) due.upcoming = null
               if (!due.upcoming && !due.expiring && !due.expired) continue
               const to = typeof org.owner === 'object' && org.owner ? org.owner.email : null
               if (!to) continue
               const email = reminderEmail({
                    locale: ownerLocale(org),
                    origin,
                    restaurant: org.name,
                    row: charges ? { ...row, plan: charges.plan, amount: charges.amount } : row,
                    ...due,
                    until:
                         current.paidUntil && current.paidUntil.getTime() > now.getTime()
                              ? current.paidUntil
                              : null,
                    cantPay,
               })
               await payload.sendEmail({ to, subject: email.subject, html: email.html })
               await payload.update({
                    collection: 'plan-autopay',
                    id: row.id,
                    data: {
                         ...(due.upcoming ? { remindedFor: due.upcoming.toISOString() } : {}),
                         // The last one also counts as the first (and the other way round)
                         ...(due.expiring
                              ? { expiryWarnedFor: due.expiring.at.toISOString() }
                              : {}),
                         ...(due.expiring?.final
                              ? { expiryFinalWarnedFor: due.expiring.at.toISOString() }
                              : {}),
                         ...(due.expired ? { expiredWarnedFor: due.expired.toISOString() } : {}),
                    },
                    depth: 0,
                    overrideAccess: true,
               })
               sent++
          } catch (error) {
               payload.logger.error({
                    err: error,
                    msg: 'Plan & billing: reminder email failed',
                    ctid: row.customerId,
               })
               problems.push({ kind: 'emailFailed', organizationId, message: problemText(error) })
          }
     }
     return { sent, problems }
}

/**
 * The renewal was due but the saved card had expired: not charged, auto-renew is off — pay
 * {amount} yourself before {until} (or link a new card). Sent once (auto-renew stops with it).
 */
export function expiredCardEmail(input: {
     locale: Locale
     origin: string
     restaurant: string
     row: Pick<PlanAutopay, 'plan' | 'amount' | 'cardType' | 'last4'>
     expiredOn: Date
     /** The end of the period paid */
     until: Date | null
}): { subject: string; html: string } {
     const { locale, origin, row } = input
     const copy = getNamespace(locale, 'subscriptions')
     const m = copy.emails
     const lead = m.expiredStop
     const values = {
          card: cardLabel(row) ?? copy.autoRenew.savedCard,
          amount: formatMoney(row.amount, 'USD', { cents: true }),
          plan: PLAN_NAMES[row.plan],
          restaurant: input.restaurant,
          date: formatDate(input.expiredOn, locale),
          until: input.until ? formatDate(input.until, locale) : '',
     }
     const subject = interpolate(lead.subject, values)
     return {
          subject,
          html: brandedEmailHtml({
               locale,
               origin,
               subject,
               preheader: interpolate(lead.preheader, values),
               title: lead.title,
               paragraphs: [interpolate(input.until ? lead.body : lead.bodyNow, values)],
               button: {
                    label: interpolate(m.payButton, values),
                    url: new URL(APP_ROUTES.settingsBilling, origin).toString(),
               },
               footer: interpolate(m.footer, values),
          }),
     }
}
