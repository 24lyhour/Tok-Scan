import 'server-only'

import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

import { planOf, type PlanPeriod } from '@/modules/core'
import {
     checkAbaTransaction,
     closeAbaTransaction,
     createAbaPurchase,
     createAbaQr,
     newAbaTranId,
     ONLINE_PAYMENT_MINUTES,
     paidInFull,
} from '@/modules/payment-methods'
import type { Organization, PlanInvoice } from '@/payload-types'
import { getPublicOrigin } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'
import { dayAtRestaurant } from '@/shared/lib/time'

import type { PlanPaidVia } from '../collections/plan-invoices/constants'
import {
     afterPayment,
     isStale,
     type OpenInvoice,
     planInvoiceNumber,
     type Quote,
     type Subscription,
} from '../logic/billing'
import { tokscanAbaAccount } from './tokscan-aba'

/** ABA tells this address when a plan payment changes (tok-scan's own account) */
export const PLAN_ABA_CALLBACK_PATH = '/payway/plan-callback'

const db = (payload: Payload) => (payload.db as unknown as PostgresAdapter).drizzle

/** What the restaurant is on now */
export const subscriptionOf = (org: Organization): Subscription => ({
     plan: planOf(org),
     period: (org.planPeriod as PlanPeriod | null | undefined) ?? null,
     paidUntil: org.paidUntil ? new Date(org.paidUntil) : null,
})

export const openInvoiceOf = (invoice: PlanInvoice): OpenInvoice => ({
     kind: invoice.kind,
     plan: invoice.plan,
     period: invoice.period,
     periodStart: new Date(invoice.periodStart),
     periodEnd: new Date(invoice.periodEnd),
})

const findOrg = (payload: Payload, id: number) =>
     payload.findByID({ collection: 'organizations', id, depth: 0, overrideAccess: true })

/** The restaurant's unpaid invoices, newest first */
export async function unpaidInvoices(payload: Payload, organizationId: number) {
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: { tenant: { equals: organizationId }, status: { equals: 'unpaid' } },
          sort: '-createdAt',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs
}

/** Voids an unpaid invoice; its ABA payment (if any) is closed so it takes no money */
async function voidInvoice(payload: Payload, invoice: PlanInvoice) {
     const account = invoice.tranId ? tokscanAbaAccount(payload) : null
     if (account && invoice.tranId) await closeAbaTransaction(account, invoice.tranId)
     await payload.update({
          collection: 'plan-invoices',
          id: invoice.id,
          data: { status: 'void' },
          depth: 0,
          overrideAccess: true,
     })
}

/**
 * Unpaid invoices that no longer fit the plan (paid another way, changed by tok-scan, ran out)
 * are voided — the owner then chooses again. Before one is voided, its ABA payment is checked:
 * paid at the bank means paid here.
 */
export async function voidStaleInvoices(payload: Payload, org: Organization, now = new Date()) {
     for (const invoice of await unpaidInvoices(payload, org.id)) {
          if (!isStale(openInvoiceOf(invoice), subscriptionOf(org), now)) continue
          if ((await settlePlanPayment(payload, invoice, now)) === 'paid') continue
          await voidInvoice(payload, invoice)
     }
}

/** "TS-2612-0007": the next number this month (Phnom Penh) */
async function nextNumber(payload: Payload, now: Date) {
     const prefix = planInvoiceNumber(dayAtRestaurant(now), 0).slice(0, -4)
     const { totalDocs } = await payload.count({
          collection: 'plan-invoices',
          where: { number: { like: prefix } },
          overrideAccess: true,
     })
     return planInvoiceNumber(dayAtRestaurant(now), totalDocs + 1)
}

/**
 * The invoice for a chosen plan. One open invoice at a time: the restaurant's other unpaid ones
 * are voided first. Numbers are unique — two at the same moment: the second takes the next.
 */
export async function createPlanInvoice(
     payload: Payload,
     organizationId: number,
     quote: Quote,
     now = new Date(),
) {
     for (const old of await unpaidInvoices(payload, organizationId)) {
          if ((await settlePlanPayment(payload, old, now)) !== 'paid')
               await voidInvoice(payload, old)
     }
     for (let attempt = 0; ; attempt++) {
          try {
               return await payload.create({
                    collection: 'plan-invoices',
                    data: {
                         tenant: organizationId,
                         number: await nextNumber(payload, now),
                         plan: quote.plan,
                         period: quote.period,
                         kind: quote.kind,
                         amount: quote.amount,
                         listPrice: quote.listPrice,
                         credit: quote.credit,
                         periodStart: quote.periodStart.toISOString(),
                         periodEnd: quote.periodEnd.toISOString(),
                         status: 'unpaid',
                    },
                    depth: 0,
                    overrideAccess: true,
               })
          } catch (error) {
               if (attempt >= 2) throw error
          }
     }
}

/** Switches the restaurant to what a paid invoice gives it */
async function switchPlan(
     payload: Payload,
     organizationId: number,
     next: { plan: string; period: PlanPeriod; paidUntil: Date },
) {
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: {
               plan: next.plan as Organization['plan'],
               planPeriod: next.period,
               paidUntil: next.paidUntil.toISOString(),
          },
          depth: 0,
          overrideAccess: true,
     })
}

/**
 * Records a payment (ABA confirmed it, or tok-scan marked it paid) and switches the plan — or, a
 * booked change, leaves it for the daily job. Claimed in ONE statement (unpaid → paid), so ABA's
 * callback and the owner's screen asking at the same moment can't extend the plan twice.
 * False when it was no longer unpaid.
 */
export async function recordPlanPayment(
     payload: Payload,
     invoiceId: number,
     paid: { via: PlanPaidVia; reference?: string | null; markedBy?: string | null },
     now = new Date(),
): Promise<boolean> {
     const claimed = await db(payload).execute(sql`
          UPDATE plan_invoices SET status = 'paid', paid_at = ${now.toISOString()}::timestamptz
          WHERE id = ${invoiceId} AND status = 'unpaid'
          RETURNING id
     `)
     if (!claimed.rows.length) return false

     const invoice = await payload.findByID({
          collection: 'plan-invoices',
          id: invoiceId,
          depth: 0,
          overrideAccess: true,
     })
     const organizationId = relationId(invoice.tenant)!
     const org = await findOrg(payload, organizationId)
     const result = afterPayment(subscriptionOf(org), openInvoiceOf(invoice), now)
     await payload.update({
          collection: 'plan-invoices',
          id: invoice.id,
          data: {
               paidVia: paid.via,
               reference: paid.reference?.slice(0, 120) || null,
               markedBy: paid.markedBy ?? null,
               periodStart: result.periodStart.toISOString(),
               periodEnd: result.periodEnd.toISOString(),
               applied: result.switchNow,
          },
          depth: 0,
          overrideAccess: true,
     })
     if (result.switchNow) await switchPlan(payload, organizationId, result.next)
     payload.logger.info({
          msg: 'Plan & billing: invoice paid',
          invoice: invoice.number,
          via: paid.via,
          switched: result.switchNow,
     })
     return true
}

/**
 * Paid booked changes whose period has started: the plan switches (the daily job, and every
 * Plan & billing page). Claimed one by one, so two runs never switch the same one twice.
 */
export async function applyDueInvoices(
     payload: Payload,
     now = new Date(),
     organizationId?: number,
): Promise<number> {
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: {
               status: { equals: 'paid' },
               applied: { equals: false },
               periodStart: { less_than_equal: now.toISOString() },
               ...(organizationId ? { tenant: { equals: organizationId } } : {}),
          },
          sort: 'periodStart',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     let applied = 0
     for (const invoice of docs) {
          const claimed = await db(payload).execute(sql`
               UPDATE plan_invoices SET applied = true
               WHERE id = ${invoice.id} AND applied = false
               RETURNING id
          `)
          if (!claimed.rows.length) continue
          await switchPlan(payload, relationId(invoice.tenant)!, {
               plan: invoice.plan,
               period: invoice.period,
               paidUntil: new Date(invoice.periodEnd),
          })
          applied++
     }
     return applied
}

/**
 * Asks tok-scan's ABA how an invoice's payment stands — the only proof trusted — and records it
 * when paid in full. Returns the invoice's status afterwards.
 */
export async function settlePlanPayment(
     payload: Payload,
     invoice: PlanInvoice,
     now = new Date(),
): Promise<PlanInvoice['status']> {
     if (invoice.status !== 'unpaid' || !invoice.tranId) return invoice.status
     const account = tokscanAbaAccount(payload)
     if (!account) return invoice.status
     const check = await checkAbaTransaction(account, invoice.tranId, now)
     if (paidInFull(check, invoice.amount)) {
          await recordPlanPayment(
               payload,
               invoice.id,
               { via: 'aba', reference: check.apv ? `ABA ${check.apv}` : `ABA ${invoice.tranId}` },
               now,
          )
          return 'paid'
     }
     if (check.status === 'approved') {
          // Paid, but not this amount: never marked paid by itself — tok-scan checks it
          payload.logger.error({
               msg: 'Plan & billing: ABA amount differs',
               tranId: invoice.tranId,
          })
     }
     return 'unpaid'
}

/**
 * The KHQR for paying an invoice with tok-scan's ABA (ABA's QR API; the Purchase API when refused).
 * A QR still valid is given back (never pay twice); a run-out one is closed and a new one made.
 */
export async function startPlanPayment(
     payload: Payload,
     invoice: PlanInvoice,
     organizationName: string,
     now = new Date(),
): Promise<
     | { ok: true; qrString: string; deeplink: string | null; expiresAt: string }
     | { ok: false; error: 'abaOff' | 'abaFailed' }
> {
     const account = tokscanAbaAccount(payload)
     if (!account) return { ok: false, error: 'abaOff' }
     if (
          invoice.tranId &&
          invoice.qrString &&
          invoice.payExpiresAt &&
          new Date(invoice.payExpiresAt).getTime() > now.getTime()
     ) {
          return {
               ok: true,
               qrString: invoice.qrString,
               deeplink: invoice.deeplink || null,
               expiresAt: invoice.payExpiresAt,
          }
     }
     if (invoice.tranId) await closeAbaTransaction(account, invoice.tranId)
     const purchase = {
          tranId: newAbaTranId(),
          amountUsd: invoice.amount,
          items: [
               {
                    name: `tok-scan ${invoice.plan} · ${invoice.number}`,
                    quantity: 1,
                    price: invoice.amount,
               },
          ],
          callbackUrl: new URL(PLAN_ABA_CALLBACK_PATH, await getPublicOrigin()).toString(),
          // Matched to the restaurant and invoice in tok-scan's ABA portal
          customFields: { restaurant: organizationName.slice(0, 50), invoice: invoice.number },
     }
     let answer = await createAbaQr(account, purchase, now)
     if (!answer.ok) answer = await createAbaPurchase(account, purchase, now)
     if (!answer.ok || !answer.qrString) {
          payload.logger.error({ msg: 'Plan & billing: ABA gave no QR', invoice: invoice.number })
          return { ok: false, error: 'abaFailed' }
     }
     const expiresAt = new Date(now.getTime() + ONLINE_PAYMENT_MINUTES * 60_000).toISOString()
     await payload.update({
          collection: 'plan-invoices',
          id: invoice.id,
          data: {
               tranId: purchase.tranId,
               qrString: answer.qrString,
               deeplink: answer.deeplink || null,
               payExpiresAt: expiresAt,
          },
          depth: 0,
          overrideAccess: true,
     })
     return { ok: true, qrString: answer.qrString, deeplink: answer.deeplink || null, expiresAt }
}

/**
 * tok-scan saw the bank transfer and marks the invoice paid (console). An open ABA QR is asked
 * first (paid there → recorded as ABA, not twice) and then closed, so it takes no more money.
 * 'paid': marked now · 'aba': ABA had already been paid · 'notUnpaid': no longer waiting.
 */
export async function markPlanInvoicePaid(
     payload: Payload,
     invoice: PlanInvoice,
     paid: { reference: string; markedBy: string },
     now = new Date(),
): Promise<'paid' | 'aba' | 'notUnpaid'> {
     if (invoice.status !== 'unpaid') return 'notUnpaid'
     if (invoice.tranId) {
          if ((await settlePlanPayment(payload, invoice, now)) === 'paid') return 'aba'
          const account = tokscanAbaAccount(payload)
          if (account) await closeAbaTransaction(account, invoice.tranId)
     }
     const recorded = await recordPlanPayment(
          payload,
          invoice.id,
          { via: 'manual', reference: paid.reference || null, markedBy: paid.markedBy },
          now,
     )
     return recorded ? 'paid' : 'notUnpaid'
}

/** Cancelled by tok-scan (console): voided, its ABA payment closed */
export async function cancelPlanInvoice(payload: Payload, invoice: PlanInvoice) {
     if (invoice.status === 'unpaid') await voidInvoice(payload, invoice)
}

/** The daily job: booked changes switch on their day; stale unpaid invoices are voided */
export async function dailyPlanJob(payload: Payload, now = new Date()) {
     const applied = await applyDueInvoices(payload, now)
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: { status: { equals: 'unpaid' } },
          pagination: false,
          depth: 0,
          select: { tenant: true },
          overrideAccess: true,
     })
     const orgIds = [...new Set(docs.flatMap((d) => relationId(d.tenant) ?? []))]
     for (const id of orgIds) {
          const org = await findOrg(payload, id).catch(() => null)
          if (org) await voidStaleInvoices(payload, org, now)
     }
     return { applied, checked: orgIds.length }
}
