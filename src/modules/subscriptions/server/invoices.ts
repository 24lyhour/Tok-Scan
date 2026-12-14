import 'server-only'

import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload } from 'payload'

import { planOf, type PlanPeriod } from '@/modules/core'
import {
     abaCtid,
     abaFakeMode,
     type AbaWebCheckout,
     checkAbaTransaction,
     closeAbaTransaction,
     createAbaPurchase,
     createAbaQr,
     fakePurchase,
     newAbaTranId,
     ONLINE_PAYMENT_MINUTES,
     paidInFull,
     signAbaWebCheckout,
} from '@/modules/payment-methods'
import type { Organization, PlanInvoice } from '@/payload-types'
import { getPublicOrigin } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'
import { dayAtRestaurant } from '@/shared/lib/time'

import type { PlanPaidVia } from '../collections/plan-invoices/constants'
import {
     activatesOnPayment,
     afterPayment,
     canAutoRenew,
     isBookedChange,
     isStale,
     nextInvoiceSequence,
     type OpenInvoice,
     planInvoiceNumber,
     type Quote,
     type Subscription,
} from '../logic/billing'
import { savingCard } from './autopay-store'
import { tokscanAbaAccount } from './tokscan-aba'

/** ABA tells this address when a plan payment changes (tok-scan's own account) */
export const PLAN_ABA_CALLBACK_PATH = '/payway/plan-callback'

/** Paid in ABA's own window: its card form, or ABA PAY (ABA Mobile / ABA's QR) */
export type PlanAbaWindow = 'card' | 'abaPay'

/** Who pays by card, as ABA's purchase names them — the owner's own account */
export type CardPayer = { firstName: string; lastName: string; email: string; phone: string }

/** The owner's account as ABA's payer (name split at the first space; phone may be empty) */
export function payerOf(user: { name?: string | null; email: string; phone?: string | null }) {
     const [firstName = '', ...rest] = (user.name ?? '').trim().split(/\s+/)
     return { firstName, lastName: rest.join(' '), email: user.email, phone: user.phone ?? '' }
}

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

/**
 * The restaurant's next period, when one is booked: already paid (`paid`, waiting for its start),
 * else a booked change not paid yet (paid when it starts — logic/billing.ts → isBookedChange).
 * Null: the next period is this plan again.
 */
export async function nextPeriodOf(
     payload: Payload,
     organizationId: number,
): Promise<{ invoice: PlanInvoice; paid: boolean } | null> {
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: {
               tenant: { equals: organizationId },
               or: [
                    { and: [{ status: { equals: 'paid' } }, { applied: { equals: false } }] },
                    { and: [{ status: { equals: 'unpaid' } }, { kind: { equals: 'scheduled' } }] },
               ],
          },
          sort: '-createdAt',
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const paid = docs
          .filter((i) => i.status === 'paid')
          .sort((a, b) => a.periodStart.localeCompare(b.periodStart))[0]
     if (paid) return { invoice: paid, paid: true }
     const booked = docs.find((i) => i.status === 'unpaid' && isBookedChange(i))
     return booked ? { invoice: booked, paid: false } : null
}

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
     const account = invoice.tranId ? await tokscanAbaAccount(payload, { any: true }) : null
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

/**
 * "TS-2612-0007": the next number this month (Phnom Penh) — after the HIGHEST one, never a count
 * (a deleted invoice would make a count hand out a number that is still taken).
 */
async function nextNumber(payload: Payload, now: Date) {
     const day = dayAtRestaurant(now)
     const prefix = planInvoiceNumber(day, 0).slice(0, -4)
     const { docs } = await payload.find({
          collection: 'plan-invoices',
          where: { number: { like: prefix } },
          sort: '-number',
          limit: 1,
          depth: 0,
          select: { number: true },
          overrideAccess: true,
     })
     return planInvoiceNumber(day, nextInvoiceSequence(docs[0]?.number ?? null))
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

/**
 * Switches the restaurant to what a paid invoice gives it. Paying makes it active by itself — no
 * approval by tok-scan (a trial or a restaurant waiting for approval); suspended / closed stay.
 */
async function switchPlan(
     payload: Payload,
     organizationId: number,
     next: { plan: string; period: PlanPeriod; paidUntil: Date },
) {
     const org = await findOrg(payload, organizationId)
     const activate = activatesOnPayment(org.status)
     await payload.update({
          collection: 'organizations',
          id: organizationId,
          data: {
               plan: next.plan as Organization['plan'],
               planPeriod: next.period,
               paidUntil: next.paidUntil.toISOString(),
               ...(activate ? { status: 'active' as const } : {}),
          },
          depth: 0,
          overrideAccess: true,
     })
     if (activate) {
          payload.logger.info({
               msg: 'Plan & billing: paid plan → organization active',
               organizationId,
               was: org.status,
          })
     }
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
     // It replaces a next period already paid (that payment was its credit): the old one is used
     // up — marked applied WITHOUT switching, so it never starts on top of this one
     if (invoice.kind === 'scheduled' && (invoice.credit ?? 0) > 0) {
          await payload.update({
               collection: 'plan-invoices',
               where: {
                    tenant: { equals: organizationId },
                    status: { equals: 'paid' },
                    applied: { equals: false },
                    id: { not_equals: invoice.id },
               },
               data: { applied: true },
               depth: 0,
               overrideAccess: true,
          })
     }
     // Its first payment is in: a card saved with it (ABA's token already came) renews from now on
     if (invoice.tranId) {
          await db(payload).execute(sql`
               UPDATE plan_autopay SET status = 'active', updated_at = now()
               WHERE tran_id = ${invoice.tranId} AND status = 'pending' AND pwt IS NOT NULL
          `)
     }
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
     // A QR already given is checked even after the switch went off
     const account = await tokscanAbaAccount(payload, { any: true })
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

/** One ABA payment for an invoice, as tok-scan's ABA portal shows it */
async function purchaseOf(invoice: PlanInvoice, organizationName: string) {
     return {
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
     const account = await tokscanAbaAccount(payload)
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
     const purchase = await purchaseOf(invoice, organizationName)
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
 * Paying an invoice by card in ABA's own window (its web checkout, card form) — the owner's browser
 * sends the signed fields. `autoRenew` (a monthly plan at its full price only): the same payment
 * saves the card at ABA (Credentials on File) and the plan renews by itself each month. Any QR or
 * window opened before for this invoice is given up first. Local fake bank: no window — the test
 * payment is made here and settled by "Simulate payment".
 */
export async function startPlanCardPayment(
     payload: Payload,
     invoice: PlanInvoice,
     organizationName: string,
     {
          autoRenew,
          payer,
          via = 'card',
     }: {
          autoRenew: boolean
          payer: CardPayer
          /** ABA's card window, or ABA PAY (ABA's QR on a computer, ABA Mobile on a phone) */
          via?: PlanAbaWindow
     },
     now = new Date(),
): Promise<
     | { ok: true; web: AbaWebCheckout | null; expiresAt: string }
     | { ok: false; error: 'abaOff' | 'abaFailed' | 'autoRenewMonthly' }
> {
     const account = await tokscanAbaAccount(payload)
     if (!account) return { ok: false, error: 'abaOff' }
     if (autoRenew && !canAutoRenew(invoice)) return { ok: false, error: 'autoRenewMonthly' }
     if (invoice.tranId) await closeAbaTransaction(account, invoice.tranId)
     const organizationId = relationId(invoice.tenant)!
     const purchase = {
          ...(await purchaseOf(invoice, organizationName)),
          // ABA's page sends the owner back to Plan & billing once paid
          returnUrl: new URL(APP_ROUTES.settingsBilling, await getPublicOrigin()).toString(),
          paymentOption: via === 'card' ? ('cards' as const) : ('abapay_khqr' as const),
          customer: payer,
     }
     const ctid = abaCtid(organizationId)
     let web: AbaWebCheckout | null = null
     if (abaFakeMode()) fakePurchase(purchase.tranId, purchase.amountUsd)
     else
          web = signAbaWebCheckout(
               account,
               autoRenew
                    ? {
                           ...purchase,
                           // Saves the card, or links the ABA account the owner pays with
                           subscription: {
                                ctid,
                                option: via === 'card' ? 'cards' : 'abapay_deeplink',
                           },
                      }
                    : purchase,
               now,
          )
     const expiresAt = new Date(now.getTime() + ONLINE_PAYMENT_MINUTES * 60_000).toISOString()
     await payload.update({
          collection: 'plan-invoices',
          id: invoice.id,
          data: {
               tranId: purchase.tranId,
               qrString: null,
               deeplink: null,
               payExpiresAt: expiresAt,
          },
          depth: 0,
          overrideAccess: true,
     })
     if (autoRenew) {
          await savingCard(payload, {
               organizationId,
               ctid,
               tranId: purchase.tranId,
               plan: invoice.plan,
               amount: invoice.amount,
          })
     }
     return { ok: true, web, expiresAt }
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
          const account = await tokscanAbaAccount(payload, { any: true })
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
