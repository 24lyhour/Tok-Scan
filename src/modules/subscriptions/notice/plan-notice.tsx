import type { Payload } from 'payload'

import { getTranslations } from '@/i18n/server'
import { PLAN_NAMES, planLockOf } from '@/modules/core'
import type { Organization } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formatDate, formatMoney, interpolate, localizeDigits, plural } from '@/shared/i18n/format'

import {
     autoRenewCovers,
     cardLabel,
     daysUntil,
     dueToPay,
     isBookedChange,
     isStale,
     limitsOf,
     nextAutoRenewTry,
     planNotice,
     priceOf,
     renewalTarget,
} from '../logic/billing'
import { usageOf } from '../billing/data'
import { openInvoiceOf, subscriptionOf } from '../server/invoices'
import { PlanBanner } from './plan-banner'

/**
 * The dashboard's plan notice (owner / admin only — the caller checks): shown ONLY when the plan
 * needs them — an invoice waiting for payment, the trial's last week or its end, a paid plan
 * ending within two weeks or ended — with the details (plan, period, date, days left, amount)
 * and a button to Plan & billing; else more used than the plan allows (data from before a change,
 * or a plan set by tok-scan). Otherwise nothing: the dashboard stays for the day's service.
 */
export async function PlanNotice({
     payload,
     organization,
}: {
     payload: Payload
     organization: Organization
}) {
     const now = new Date()
     const [open, booked, autoRenew] = await Promise.all([
          payload.find({
               collection: 'plan-invoices',
               where: { tenant: { equals: organization.id }, status: { equals: 'unpaid' } },
               sort: '-createdAt',
               limit: 1,
               depth: 0,
               overrideAccess: true,
          }),
          payload.count({
               collection: 'plan-invoices',
               where: {
                    tenant: { equals: organization.id },
                    status: { equals: 'paid' },
                    applied: { equals: false },
               },
               overrideAccess: true,
          }),
          // A card saved for auto-renew: no "renew soon" (it renews itself)
          payload.find({
               collection: 'plan-autopay',
               where: { tenant: { equals: organization.id }, status: { equals: 'active' } },
               limit: 1,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     const current = subscriptionOf(organization)
     const card = autoRenew.docs[0] ?? null
     // One that no longer fits the plan is voided by Plan & billing / the daily job: not shown.
     // A booked change is asked for only in its last days, and not when auto-renew pays it
     const invoice =
          open.docs.find((i) => {
               const due = { ...i, periodStart: new Date(i.periodStart) }
               if (isStale(openInvoiceOf(i), current, now) || !dueToPay(due, now)) return false
               const paidByCard =
                    isBookedChange(i) &&
                    card !== null &&
                    autoRenewCovers(card, renewalTarget(current, i)) === 'ok'
               return !paidByCard
          }) ?? null
     const trialEndsAt = organization.trialEndsAt ? new Date(organization.trialEndsAt) : null
     const kind = planNotice(
          current,
          trialEndsAt,
          {
               open: invoice !== null,
               booked: booked.totalDocs > 0,
               autoRenew: card !== null,
          },
          now,
     )
     if (!kind) return <OverLimitsNotice payload={payload} organization={organization} />
     // Trial / plan ended: the app shell's grace bar (or lock screen) says it on every page
     if ((kind === 'trialEnded' || kind === 'overdue') && planLockOf(organization)) return null

     const { m, locale } = await getTranslations('subscriptions')
     const landing = (await getTranslations('landing', locale)).m.pricing
     const copy = m.notice
     const date = (value: Date | string) => formatDate(value, locale)
     const money = (n: number) => formatMoney(n, 'USD', { cents: !Number.isInteger(n) })
     const periodName = (period: 'month' | 'year' | null | undefined) =>
          period === 'year' ? landing.yearly : landing.monthly
     const planName = current.plan === 'trial' ? m.current.trial : PLAN_NAMES[current.plan]
     const days = (until: Date) => plural(locale, daysUntil(until, now), m.days)
     const billing = APP_ROUTES.settingsBilling
     const plans = `${billing}#plans`

     // Auto-renew was declined and tries again later: when, why — or pay now
     const retryOn = card
          ? nextAutoRenewTry({
                 failures: card.failures,
                 lastTriedAt: card.lastTriedAt ? new Date(card.lastTriedAt) : null,
            })
          : null
     if (kind === 'invoice' && invoice && card && retryOn) {
          const amount = money(invoice.amount)
          return (
               <PlanBanner
                    testId="plan-notice"
                    warn
                    text={interpolate(copy.declined, {
                         card: cardLabel(card) ?? m.autoRenew.savedCard,
                         error: card.lastError || m.autoRenew.noReason,
                         date: date(retryOn),
                         amount,
                    })}
                    action={{ label: interpolate(copy.pay, { amount }), href: billing }}
               />
          )
     }
     if (kind === 'invoice' && invoice) {
          const amount = money(invoice.amount)
          return (
               <PlanBanner
                    testId="plan-notice"
                    warn={false}
                    text={interpolate(copy.invoice, {
                         number: invoice.number,
                         plan: PLAN_NAMES[invoice.plan],
                         period: periodName(invoice.period),
                         amount,
                    })}
                    action={{ label: interpolate(copy.pay, { amount }), href: billing }}
               />
          )
     }
     if (kind === 'trialSoon' && trialEndsAt) {
          return (
               <PlanBanner
                    testId="plan-notice"
                    warn={false}
                    text={interpolate(copy.trialSoon, {
                         date: date(trialEndsAt),
                         days: days(trialEndsAt),
                    })}
                    action={{ label: m.banner.choose, href: plans }}
               />
          )
     }
     if (kind === 'trialEnded') {
          return (
               <PlanBanner
                    testId="plan-notice"
                    warn
                    text={interpolate(copy.trialEnded, {
                         date: trialEndsAt ? date(trialEndsAt) : '',
                    })}
                    action={{ label: m.banner.choose, href: plans }}
               />
          )
     }
     if (current.plan === 'trial' || current.plan === 'chain' || !current.paidUntil) return null
     const details = {
          plan: planName,
          period: periodName(current.period),
          price: current.period ? money(priceOf(current.plan, current.period)) : '',
          date: date(current.paidUntil),
          days: days(current.paidUntil),
     }
     return (
          <PlanBanner
               testId="plan-notice"
               warn={kind === 'overdue'}
               text={interpolate(kind === 'overdue' ? copy.overdue : copy.renewSoon, details)}
               action={{ label: interpolate(m.banner.renew, { plan: planName }), href: plans }}
          />
     )
}

/**
 * More outlets / tables / active staff than the plan allows: nothing new can be added (core
 * limitsNow) until the extra ones go or the plan grows — said with what is over, and "See plans".
 */
async function OverLimitsNotice({
     payload,
     organization,
}: {
     payload: Payload
     organization: Organization
}) {
     const { plan } = subscriptionOf(organization)
     const limits = limitsOf(plan)
     if (!limits) return null
     const usage = await usageOf(payload, organization.id)
     const over = (['outlets', 'tables', 'staff'] as const).filter((r) => usage[r] > limits[r])
     if (!over.length) return null

     const { m, locale } = await getTranslations('subscriptions')
     const n = (value: number) => localizeDigits(value, locale)
     return (
          <PlanBanner
               testId="plan-notice-over"
               warn
               text={interpolate(m.notice.overLimits, {
                    plan: plan === 'trial' ? m.current.trial : PLAN_NAMES[plan],
                    detail: over
                         .map((r) =>
                              interpolate(m.confirm.over[r], {
                                   used: n(usage[r]),
                                   limit: n(limits[r]),
                              }),
                         )
                         .join(' '),
               })}
               action={{ label: m.notice.upgrade, href: `${APP_ROUTES.settingsBilling}#plans` }}
          />
     )
}
