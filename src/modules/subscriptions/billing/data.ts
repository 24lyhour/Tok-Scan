import 'server-only'

import type { Payload } from 'payload'

import { PLAN_PERIODS } from '@/modules/core'
import type { Organization } from '@/payload-types'

import { SELF_SERVE_PLANS } from '../collections/plan-invoices/constants'
import {
     canAutoRenew,
     daysUntil,
     limitsOf,
     overLimits,
     planState,
     quotePlan,
     type Usage,
     linkableAutoRenew,
     abandonedLink,
} from '../logic/billing'
import { autopayOf } from '../server/autopay-store'
import { applyDueInvoices, subscriptionOf, voidStaleInvoices } from '../server/invoices'
import { tokscanAbaReady, tokscanBankTransfer } from '../server/tokscan-aba'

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
 * plan would cost (monthly / yearly) and do, the invoice waiting for payment, a change already
 * booked, and the billing history. Booked changes that are due switch first, and unpaid invoices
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

     const [usage, invoices, booked] = await Promise.all([
          usageOf(payload, org.id),
          payload.find({
               collection: 'plan-invoices',
               where: { tenant: { equals: org.id }, status: { not_equals: 'void' } },
               sort: '-createdAt',
               limit: HISTORY,
               depth: 0,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'plan-invoices',
               where: {
                    tenant: { equals: org.id },
                    status: { equals: 'paid' },
                    applied: { equals: false },
               },
               sort: 'periodStart',
               limit: 1,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     const current = subscriptionOf(org)
     const trialEndsAt = org.trialEndsAt ? new Date(org.trialEndsAt) : null
     const open = invoices.docs.find((i) => i.status === 'unpaid') ?? null
     const bookedInvoice = booked.docs[0] ?? null
     const saved = await autopayOf(payload, org.id)
     // A link nobody finished (ABA's QR ran out, the card page was left): as if none
     const autopay = saved && !abandonedLink(saved, now) ? saved : null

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
               PLAN_PERIODS.map((period) => ({
                    plan,
                    period,
                    quote: quotePlan(current, { plan, period }, now),
                    over: overLimits(usage, plan),
               })),
          ),
          /** The invoice waiting for payment (at most one) */
          open,
          booked: bookedInvoice,
          history: invoices.docs,
          abaReady: await tokscanAbaReady(payload),
          /** How to pay by bank transfer (set by tok-scan in the console: Payment gateways) */
          bankTransfer: await tokscanBankTransfer(payload),
          /** Paying the open invoice by card can also turn auto-renew on (monthly, full price) */
          autoRenewOffered: open ? canAutoRenew(open) : false,
          /**
           * "Set up auto-renew" without paying now (Link card / Link ABA account): a running monthly
           * plan with auto-renew neither on nor waiting — its plan and monthly price
           */
          linkOffer:
               !autopay || autopay.status === 'off' || autopay.status === 'failed'
                    ? linkableAutoRenew(current, now)
                    : null,
          /** Auto-renew (ABA Credentials on File): the saved card and how it stands — never its token */
          autopay:
               autopay && autopay.status !== 'off'
                    ? {
                           status: autopay.status,
                           method: autopay.method,
                           plan: autopay.plan,
                           amount: autopay.amount,
                           cardType: autopay.cardType ?? null,
                           last4: autopay.last4 ?? null,
                           lastError: autopay.lastError ?? null,
                      }
                    : null,
     }
}

export type BillingData = Awaited<ReturnType<typeof loadBilling>>
