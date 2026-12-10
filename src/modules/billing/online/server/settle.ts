import 'server-only'

import { randomBytes } from 'node:crypto'

import type { Payload } from 'payload'

import { endPaidVisit } from '@/modules/ordering'
import {
     type AbaCheck,
     type CheckoutPaymentStatus,
     checkAbaTransaction,
     closeAbaTransaction,
     loadAbaAccount,
     paidInFull,
} from '@/modules/payment-methods'
import type { CheckoutPayment } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { billTotals, withDiscount } from '../../logic/bill'
import { transactionNumber } from '../../logic/numbers'
import { loadVisitBill, toBillOrder } from '../../server/bill'
import { saveInvoice } from '../../server/invoice'
import { LATE_CONFIRMATION_MS, ONLINE_PAYER } from './checkout'

const update = (
     payload: Payload,
     checkout: CheckoutPayment,
     data: Partial<Pick<CheckoutPayment, 'status' | 'message'>>,
) =>
     payload.update({
          collection: 'checkout-payments',
          id: checkout.id,
          data: { ...data, message: data.message?.slice(0, 300) ?? checkout.message },
          depth: 0,
          overrideAccess: true,
     })

/**
 * Settles a guest's online payment (Module 4 spec §3): asks ABA how it stands — the only proof
 * tok-scan trusts — and records the outcome. Approved for the full amount → the bill is paid
 * (`paid`, or `duplicate` when those orders were already paid another way); declined / cancelled →
 * `failed`; still nothing well after the QR ran out → `expired`; else it stays `pending`. Called by
 * ABA's callback, the guest's waiting screen and Change method; safe to call twice at once.
 */
export async function settleCheckout(
     payload: Payload,
     checkout: CheckoutPayment,
     now = new Date(),
): Promise<CheckoutPaymentStatus> {
     // Given up by the guest ("Change method", decided 2026-12-08): the QR still works until it runs
     // out, so a payment made anyway must still count — paid if the bill is open, else duplicate
     const givenUp = checkout.status === 'cancelled'
     if (checkout.status !== 'pending' && !givenUp) return checkout.status
     const organizationId = relationId(checkout.tenant)
     const account = organizationId
          ? await loadAbaAccount(payload, organizationId, { any: true })
          : null
     // Keys removed or unreadable: nothing can be checked (the owner sees it in Settings)
     if (!account) return checkout.status

     const check = await checkAbaTransaction(account, checkout.tranId, now)
     if (paidInFull(check, checkout.amount)) return recordPaid(payload, checkout, check, now)
     // Given up and not paid: only a payment changes it
     if (givenUp && check.status !== 'approved') return 'cancelled'
     if (check.status === 'approved') {
          // Paid, but not this amount / currency: never marked paid by itself — the owner checks it
          payload.logger.error({ msg: 'Online payment: amount differs', tranId: checkout.tranId })
          await update(payload, checkout, {
               status: 'failed',
               message: `Amount differs · ${check.message}`,
          })
          return 'failed'
     }
     if (check.status === 'declined' || check.status === 'cancelled') {
          await update(payload, checkout, { status: 'failed', message: check.message })
          return 'failed'
     }
     // ABA not reached (timeout, network, its server failing): never given up on a guess — asked
     // again later. ABA answering without the transaction (a web checkout the guest's browser never
     // sent) runs out like an unpaid one
     if (check.status === 'unknown' && (check.http === null || check.http >= 500)) return 'pending'
     if (now.getTime() > new Date(checkout.expiresAt).getTime() + LATE_CONFIRMATION_MS) {
          await update(payload, checkout, { status: 'expired', message: check.message })
          return 'expired'
     }
     return 'pending'
}

/**
 * A visit's ABA payments left waiting after their QR ran out: nobody asked ABA once it did (the
 * guest closed their phone, ABA's callback never came). Before the counter takes money for the
 * visit, or a new QR is made, each is asked once: paid at the last second → the bill is paid (no
 * second payment); else it becomes `expired`. Usually none (one quick database read).
 */
export async function settleLeftCheckouts(
     payload: Payload,
     sessionId: number,
     now = new Date(),
): Promise<void> {
     const { docs } = await payload.find({
          collection: 'checkout-payments',
          where: {
               session: { equals: sessionId },
               status: { equals: 'pending' },
               // Shown as a QR, or in ABA's window (web): either could have been paid
               or: [{ qrString: { exists: true } }, { flow: { equals: 'web' } }],
               expiresAt: {
                    less_than_equal: new Date(now.getTime() - LATE_CONFIRMATION_MS).toISOString(),
               },
          },
          sort: 'createdAt',
          limit: 5,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     for (const checkout of docs) {
          try {
               await settleCheckout(payload, checkout, now)
          } catch (error) {
               payload.logger.error({
                    err: error,
                    msg: 'Online payment: settling a left payment failed',
                    tranId: checkout.tranId,
               })
          }
     }
}

/**
 * The guest or the cashier gives a payment up ("Change method", "Cancel QR", or Pay again in ABA's
 * window): closed at ABA first, so a later payment is rejected, then asked once more — paid just
 * before → `paid`. A web checkout the guest's browser never sent to ABA has nothing to close.
 * `unreachable`: ABA couldn't be reached to close it — it stays pending (never given up while it
 * could still be paid).
 */
export async function giveUpCheckout(
     payload: Payload,
     checkout: CheckoutPayment,
): Promise<CheckoutPaymentStatus | 'unreachable'> {
     const organizationId = relationId(checkout.tenant)
     const account = organizationId
          ? await loadAbaAccount(payload, organizationId, { any: true })
          : null
     if (!account) return 'unreachable'
     if (!(await closeAbaTransaction(account, checkout.tranId))) {
          if (checkout.flow !== 'web') return 'unreachable'
          // A web checkout ABA never saw: nothing to close. Anything else: not given up
          const check = await checkAbaTransaction(account, checkout.tranId)
          const neverSent = check.status === 'unknown' && check.http !== null && check.http < 500
          if (!neverSent) return 'unreachable'
     }
     const status = await settleCheckout(payload, checkout)
     if (status !== 'pending') return status
     await update(payload, checkout, { status: 'cancelled' })
     return 'cancelled'
}

/** ABA approved it: the invoice, its ABA payment, the paid orders and the checkout — together */
async function recordPaid(
     payload: Payload,
     checkout: CheckoutPayment,
     check: AbaCheck,
     now: Date,
): Promise<CheckoutPaymentStatus> {
     const sessionId = relationId(checkout.session)
     const outletId = relationId(checkout.outlet)
     const organizationId = relationId(checkout.tenant)
     if (!sessionId || !outletId || !organizationId) return 'pending'
     const [session, outlet, organization] = await Promise.all([
          payload.findByID({
               collection: 'table-sessions',
               id: sessionId,
               depth: 0,
               overrideAccess: true,
          }),
          payload.findByID({ collection: 'outlets', id: outletId, depth: 0, overrideAccess: true }),
          payload.findByID({
               collection: 'organizations',
               id: organizationId,
               depth: 0,
               overrideAccess: true,
          }),
     ])
     const scope = { organizationId, outletId }
     const bill = await loadVisitBill(payload, scope, session, 'en', { overrideAccess: true })
     const orderIds = (checkout.orders ?? []).flatMap((o) => {
          const id = relationId(o)
          return id ? [id] : []
     })
     const reference = check.apv ?? checkout.tranId
     const markDuplicate = async () => {
          payload.logger.error({
               msg: 'Online payment: approved but the bill was already paid — refund it in ABA',
               tranId: checkout.tranId,
          })
          await update(payload, checkout, { status: 'duplicate', message: check.message })
          return 'duplicate' as const
     }
     // Some of these orders were paid at the counter meanwhile: never bill them twice
     if (orderIds.some((id) => bill.paidOrders.has(id))) return markDuplicate()

     const orders = bill.orders
          .filter((o) => orderIds.includes(o.id))
          .map((o) => toBillOrder(o, 'en'))
     const totals = withDiscount(billTotals(orders), bill.discount?.percent ?? 0)
     const at = now.toISOString()
     const saved = await saveInvoice(
          payload,
          {
               organization,
               outlet,
               session,
               orderIds,
               billKey: checkout.billKey,
               totals,
               discount: bill.discount,
               by: ONLINE_PAYER,
               staff: null,
               now,
          },
          async (invoice, req) => {
               await payload.create({
                    collection: 'payments',
                    data: {
                         tenant: organizationId,
                         outlet: outletId,
                         invoice: invoice.id,
                         drawer: null,
                         number: transactionNumber(randomBytes(8)),
                         method: 'aba',
                         status: 'paid',
                         amount: checkout.amount,
                         reference,
                         at,
                         by: ONLINE_PAYER,
                         staff: null,
                    },
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
               // Saved with the invoice: a second settle finds it paid, never bills again
               await payload.update({
                    collection: 'checkout-payments',
                    id: checkout.id,
                    data: {
                         status: 'paid',
                         invoice: invoice.id,
                         apv: check.apv,
                         paidAt: at,
                         message: check.message.slice(0, 300),
                    },
                    depth: 0,
                    overrideAccess: true,
                    req,
               })
          },
     )
     if (!saved.ok) {
          if (saved.error === 'generic') return 'pending'
          // Billed meanwhile: by this same checkout (a second settle at once) — or another way
          const again = await payload.findByID({
               collection: 'checkout-payments',
               id: checkout.id,
               depth: 0,
               overrideAccess: true,
          })
          return again.status === 'paid' ? 'paid' : markDuplicate()
     }

     // Paid: the visit ends (best effort — the money is saved; a visit left open shows Close on the POS)
     try {
          await endPaidVisit(payload, session, { by: ONLINE_PAYER, overrideAccess: true })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Online payment: closing the paid visit failed' })
     }
     return 'paid'
}
