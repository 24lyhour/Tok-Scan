import 'server-only'

import type { Payload } from 'payload'

import { isSmaller, PLAN_LIMITS, PLAN_PERIODS } from '@/modules/core'
import type { Organization } from '@/payload-types'

import { SELF_SERVE_PLANS } from '../collections/plan-invoices/constants'
import {
     abandonedLink,
     autoRenewCovers,
     canAutoRenew,
     daysUntil,
     dueToPay,
     expiresSoon,
     isBookedChange,
     limitsOf,
     linkableAutoRenew,
     nextAutoRenewTry,
     overLimits,
     planState,
     prepaidTooMuch,
     quotePlan,
     renewalTarget,
     tokenExpired,
     type Usage,
} from '../logic/billing'
import { autopayOf } from '../server/autopay-store'
import {
     applyDueInvoices,
     nextPeriodOf,
     subscriptionOf,
     voidStaleInvoices,
} from '../server/invoices'
import { anyOnlineMethod, linkMethodsOf } from '../logic/pay-methods'
import { tokscanBankTransfer, tokscanPlanMethods } from '../server/tokscan-aba'

/** Invoices shown in Billing history */
const HISTORY = 12

/** What the restaurant uses now: outlets, tables, active staff (a plan seat each) */
export async function usageOf(payload: Payload, organizationId: number): Promise<Usage> {
     const count = async (
          collection: 'outlets' | 'tables' | 'staff-members',
          extra: Record<string, unknown> = {},
     ) =>
          (
               await payload.count({
                    collection,
                    where: { tenant: { equals: organizationId }, ...extra },
                    overrideAccess: true,
               })
          ).totalDocs
     const [outlets, tables, staff] = await Promise.all([
          count('outlets'),
          count('tables'),
          count('staff-members', { active: { not_equals: false } }),
     ])
     return { outlets, tables, staff }
}

/**
 * Settings → Plan & billing: the plan now and how it stands, usage against its limits, what each
 * plan would cost (monthly / yearly) and do, the invoice to pay now, the next period when a change
 * is booked (paid or not), and the billing history. Booked changes that are due switch first, and unpaid invoices
 * that no longer fit are voided — so the page is always right without waiting for the daily job.
 * Owner / admin only (the caller checks); reads with full access, scoped to this organization.
 */
export async function loadBilling(payload: Payload, organization: Organization, now = new Date()) {
     await applyDueInvoices(payload, now, organization.id)
     const org = await payload.findByID({
          collection: 'organizations',
          id: organization.id,
          depth: 0,
          overrideAccess: true,
     })
     await voidStaleInvoices(payload, org, now)

     const [usage, invoices, next] = await Promise.all([
          usageOf(payload, org.id),
          payload.find({
               collection: 'plan-invoices',
               where: { tenant: { equals: org.id }, status: { not_equals: 'void' } },
               sort: '-createdAt',
               limit: HISTORY,
               depth: 0,
               overrideAccess: true,
          }),
          nextPeriodOf(payload, org.id),
     ])
     const current = subscriptionOf(org)
     const trialEndsAt = org.trialEndsAt ? new Date(org.trialEndsAt) : null
     const unpaid = invoices.docs.find((i) => i.status === 'unpaid') ?? null
     const autopay = await autopayOf(payload, org.id)
     // The ways to pay switched on in the console (none while tok-scan's ABA account isn't ready)
     const methods = await tokscanPlanMethods(payload)
     const link = linkMethodsOf(methods)
     // A link ABA never answered in time (refused on its page, QR ran out, page left): not saved
     const notSaved = autopay ? abandonedLink(autopay, now) : false
     // The next period paid already (its amount is credit for another choice), or booked unpaid
     const prepaid = next?.paid ? next.invoice : null
     const nextPlan = next ? { plan: next.invoice.plan, period: next.invoice.period } : null
     // What auto-renew charges next: the booked change, else this plan again — if the card can
     const target = renewalTarget(current, nextPlan)
     const covers = autopay?.status === 'active' ? autoRenewCovers(autopay, target) : null
     // To pay now: any unpaid invoice — but a booked change only in its last days before it
     // starts, and not when auto-renew will pay it
     const open =
          unpaid &&
          dueToPay({ ...unpaid, periodStart: new Date(unpaid.periodStart) }, now) &&
          !(isBookedChange(unpaid) && covers === 'ok')
               ? unpaid
               : null

     return {
          current,
          state: planState(current, trialEndsAt, now),
          trialEndsAt: org.trialEndsAt ?? null,
          /** Days left: of the trial, or of the paid period */
          daysLeft:
               current.plan === 'trial'
                    ? trialEndsAt
                         ? daysUntil(trialEndsAt, now)
                         : null
                    : current.paidUntil
                      ? daysUntil(current.paidUntil, now)
                      : null,
          usage,
          limits: limitsOf(current.plan),
          /** Each self-serve plan, monthly and yearly: what choosing it costs and does */
          choices: SELF_SERVE_PLANS.flatMap((plan) =>
               PLAN_PERIODS.map((period) => {
                    const quote = quotePlan(current, { plan, period }, now, prepaid)
                    return {
                         plan,
                         period,
                         quote,
                         over: overLimits(usage, plan),
                         /** The next period is paid with more than this costs: not offered */
                         refused: prepaidTooMuch(quote) ? ('prepaidMore' as const) : null,
                    }
               }),
          ),
          /** The invoice to pay now (at most one) */
          open,
          /**
           * The next period when a change is booked: `paid` (waiting for its start), else booked
           * unpaid (paid when it starts; "Cancel change" / choosing again replaces it)
           */
          next: next
               ? {
                      invoiceId: next.invoice.id,
                      plan: next.invoice.plan,
                      period: next.invoice.period,
                      amount: next.invoice.amount,
                      periodStart: next.invoice.periodStart,
                      paid: next.paid,
                      /**
                       * A smaller plan: its limits apply already (core limitsNow refuses more),
                       * and what is used beyond them now (only data from before the booking)
                       */
                      limits: isSmaller(limitsOf(current.plan), PLAN_LIMITS[next.invoice.plan])
                           ? PLAN_LIMITS[next.invoice.plan]
                           : null,
                      over: overLimits(usage, next.invoice.plan),
                 }
               : null,
          history: invoices.docs,
          /** Any online way to pay (else bank transfer only) */
          abaReady: anyOnlineMethod(methods),
          /** Each way to pay, as switched on in the console (Payment methods) */
          methods,
          /** Linking without paying: by card, by ABA account */
          link,
          /** How to pay by bank transfer (set by tok-scan in the console: Payment gateways) */
          bankTransfer: await tokscanBankTransfer(payload),
          /** Paying the open invoice by card can also turn auto-renew on (monthly, full price) */
          autoRenewOffered: open ? canAutoRenew(open) && methods.autoRenew : false,
          /**
           * "Set up auto-renew" without paying now (Link card / Link ABA account): auto-renew
           * neither on nor waiting, and the next period monthly (this plan, or the booked change) —
           * that plan and its monthly price
           */
          linkOffer:
               (link.linkCard || link.linkAccount) &&
               (!autopay || notSaved || autopay.status === 'off' || autopay.status === 'failed')
                    ? linkableAutoRenew(current, now, nextPlan)
                    : null,
          /** Auto-renew (ABA Credentials on File): the saved card and how it stands — never its token */
          autopay:
               autopay && autopay.status !== 'off'
                    ? {
                           status: notSaved ? ('notSaved' as const) : autopay.status,
                           method: autopay.method,
                           plan: autopay.plan,
                           amount: autopay.amount,
                           /** What the next charge pays: the next period's plan, if the card can */
                           charges:
                                covers === 'ok' && target
                                     ? { plan: target.plan, amount: target.amount }
                                     : { plan: autopay.plan, amount: autopay.amount },
                           /** It can't pay the next period: a card saved for another price, or yearly */
                           cantPay: covers === 'fixed' || covers === 'yearly' ? covers : null,
                           /** Charged before this date: the end of the period already paid */
                           renewsOn: prepaid ? prepaid.periodEnd : (org.paidUntil ?? null),
                           cardType: autopay.cardType ?? null,
                           last4: autopay.last4 ?? null,
                           lastError: autopay.lastError ?? null,
                           /** Why it stopped (failed: declined, or the card had expired) */
                           stopped: autopay.stopped ?? null,
                           /** Declined, tried again later (AUTO_RENEW_RETRY_DAYS), still on */
                           retry:
                                autopay.status === 'active' && (autopay.failures ?? 0) > 0
                                     ? {
                                            failures: autopay.failures ?? 0,
                                            triedOn: autopay.lastTriedAt ?? null,
                                            nextTry:
                                                 nextAutoRenewTry({
                                                      failures: autopay.failures,
                                                      lastTriedAt: autopay.lastTriedAt
                                                           ? new Date(autopay.lastTriedAt)
                                                           : null,
                                                 })?.toISOString() ?? null,
                                       }
                                     : null,
                           /** The card / ABA account expires within 30 days: link a new one */
                           expiresOn:
                                autopay.status === 'active'
                                     ? (expiresSoon(autopay, now)?.toISOString() ?? null)
                                     : null,
                           /** …or has expired already: auto-renew can't charge it */
                           expired:
                                autopay.status === 'active' && tokenExpired(autopay, now) !== null,
                      }
                    : null,
     }
}

export type BillingData = Awaited<ReturnType<typeof loadBilling>>
