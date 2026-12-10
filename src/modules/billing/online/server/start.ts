import 'server-only'

import type { Payload } from 'payload'

import {
     ABA_CALLBACK_PATH,
     type CheckoutSource,
     createAbaPurchase,
     loadAbaAccount,
     newAbaTranId,
     ONLINE_PAYMENT_MINUTES,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { CheckoutPayment, Organization, Outlet, TableSession } from '@/payload-types'

import { billKeyOf } from '../../logic/bill'
import { loadVisitBill } from '../../server/bill'
import type { BillingErrorCode } from '../../validation/errors'
import { findPendingCheckout } from './checkout'
import { settleLeftCheckouts } from './settle'

export type StartCheckoutResult =
     { ok: true; checkout: CheckoutPayment } | { ok: false; error: BillingErrorCode }

/**
 * Asks ABA PayWay for a KHQR code (and an ABA Mobile link) for what a visit has served and not paid
 * yet (Module 4 spec §1) — one flow for every screen that takes an ABA payment: the guest's bill
 * and the cashier's POS (`source`). While one is waiting, the same one is given back (never pay
 * twice). Saved first, so a second tap meanwhile finds it; the QR is added once ABA answers.
 * Callers check who may do it; this reads the bill with full access.
 */
export async function startCheckout(
     payload: Payload,
     input: {
          organization: Organization
          outlet: Outlet
          session: TableSession
          /** "T07" — shown with the payment in the owner's ABA portal; none: a counter sale */
          tableLabel: string | null
          source: CheckoutSource
          /** Where ABA sends the guest after paying (their bill); none at the counter */
          returnUrl?: string
     },
): Promise<StartCheckoutResult> {
     const { organization, outlet, session } = input
     let checkoutId: number | null = null
     try {
          // A QR that ran out paid but unconfirmed: settled first, so the bill isn't asked twice
          await settleLeftCheckouts(payload, session.id)
          const waiting = await findPendingCheckout(payload, session.id)
          if (waiting) return { ok: true, checkout: waiting }
          const account = await loadAbaAccount(payload, organization.id)
          if (!account) return { ok: false, error: 'onlineOff' }
          const bill = await loadVisitBill(
               payload,
               { organizationId: organization.id, outletId: outlet.id },
               session,
               'en',
               { overrideAccess: true },
          )
          if (bill.state === 'inProgress') return { ok: false, error: 'notReady' }
          const amount = bill.payTotals.total
          if (bill.state === 'empty' || amount <= 0) {
               return { ok: false, error: bill.invoices.length ? 'alreadyPaid' : 'nothingToPay' }
          }

          const now = new Date()
          const orderIds = bill.billable.map((o) => o.id)
          const checkout = await payload.create({
               collection: 'checkout-payments',
               data: {
                    tenant: organization.id,
                    outlet: outlet.id,
                    session: session.id,
                    orders: orderIds,
                    billKey: billKeyOf(orderIds),
                    tranId: newAbaTranId(),
                    amount,
                    status: 'pending',
                    source: input.source,
                    expiresAt: new Date(
                         now.getTime() + ONLINE_PAYMENT_MINUTES * 60_000,
                    ).toISOString(),
               },
               depth: 0,
               overrideAccess: true,
          })
          checkoutId = checkout.id
          const answer = await createAbaPurchase(account, {
               tranId: checkout.tranId,
               amountUsd: amount,
               items: bill.lines.map((line) => ({
                    name: line.name,
                    quantity: line.quantity,
                    price: line.quantity ? line.amount / line.quantity : line.amount,
               })),
               callbackUrl: new URL(ABA_CALLBACK_PATH, await getPublicOrigin()).toString(),
               // The owner matches each ABA payment to a branch and table in the ABA portal
               customFields: {
                    branch: outlet.name,
                    table: input.tableLabel ?? input.source,
               },
               returnUrl: input.returnUrl,
          })
          const saved = await payload.update({
               collection: 'checkout-payments',
               id: checkout.id,
               data: answer.ok
                    ? {
                           qrString: answer.qrString,
                           deeplink: answer.deeplink,
                           checkoutUrl: answer.checkoutUrl,
                      }
                    : { status: 'failed', message: answer.message.slice(0, 300) },
               depth: 0,
               overrideAccess: true,
          })
          if (!answer.ok) {
               payload.logger.error({ msg: 'ABA payment: ABA gave no QR', reason: answer.message })
               return { ok: false, error: 'onlineFailed' }
          }
          return { ok: true, checkout: saved }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'ABA payment: starting failed' })
          // Never left waiting without a QR: it would block the bill
          if (checkoutId) {
               await payload
                    .update({
                         collection: 'checkout-payments',
                         id: checkoutId,
                         data: { status: 'failed', message: 'Starting failed' },
                         depth: 0,
                         overrideAccess: true,
                    })
                    .catch(() => undefined)
          }
          return { ok: false, error: 'generic' }
     }
}
