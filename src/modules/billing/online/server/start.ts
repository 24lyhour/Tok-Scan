import 'server-only'

import type { Payload } from 'payload'

import {
     ABA_CALLBACK_PATH,
     type AbaWebCheckout,
     type CheckoutFlow,
     type CheckoutSource,
     type AbaAccount,
     createAbaPurchase,
     createAbaQr,
     loadAbaAccount,
     newAbaTranId,
     ONLINE_PAYMENT_MINUTES,
     signAbaWebCheckout,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { CheckoutPayment, Organization, Outlet, TableSession } from '@/payload-types'

import { billKeyOf } from '../../logic/bill'
import { loadVisitBill } from '../../server/bill'
import type { BillingErrorCode } from '../../validation/errors'
import { findPendingCheckout } from './checkout'
import { giveUpCheckout, settleLeftCheckouts } from './settle'

export type StartCheckoutResult =
     | {
            ok: true
            checkout: CheckoutPayment
            /** The web flow: what the guest's browser sends ABA through its checkout plugin */
            web: AbaWebCheckout | null
       }
     | { ok: false; error: BillingErrorCode }

/**
 * The QR flow's KHQR (POS, customer display, counter QR): ABA's QR Payment API (`generate-qr`, its
 * POS flow — decided 2026-12-11). Should ABA refuse it (QR-on-API not on the merchant profile, the
 * domain not whitelisted), the Purchase API's QR instead, so the cashier can still take the payment.
 */
async function askAbaForQr(
     payload: Payload,
     account: AbaAccount,
     purchase: Parameters<typeof createAbaPurchase>[1],
) {
     const { returnUrl: _guestOnly, ...qr } = purchase
     const answer = await createAbaQr(account, qr)
     if (answer.ok) return answer
     payload.logger.warn({
          msg: 'ABA payment: generate-qr refused — falling back to the Purchase API',
          reason: answer.message,
     })
     return createAbaPurchase(account, purchase)
}

/**
 * Asks ABA PayWay for a payment for what a visit has served and not paid yet (Module 4 spec §1),
 * for the screen that takes it (`source`) — two ABA flows (decided 2026-12-11): `qr` (POS,
 * customer display, counter) → ABA's QR Payment API, tok-scan shows the KHQR; `web` (the guest's
 * own phone) → the Purchase API through ABA's checkout window. While one is waiting, the same one is given back (never pay
 * twice). Saved first, so a second tap meanwhile finds it; the QR is added once ABA answers.
 * `flow` web (the guest's bill on ABA's website guideline): nothing is asked of ABA here — the
 * purchase is signed and the guest's browser sends it through ABA's checkout plugin; Pay again
 * while one waits gives the old window up (closed at ABA) and signs a new one.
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
          /** qr (default): tok-scan shows ABA's QR · web: ABA's checkout window in the browser */
          flow?: CheckoutFlow
     },
): Promise<StartCheckoutResult> {
     const { organization, outlet, session } = input
     let checkoutId: number | null = null
     try {
          // A QR that ran out paid but unconfirmed: settled first, so the bill isn't asked twice
          await settleLeftCheckouts(payload, session.id)
          const flow = input.flow ?? 'qr'
          const waiting = await findPendingCheckout(payload, session.id)
          if (waiting) {
               // A QR already out: the same one (never pay twice)
               if (waiting.flow !== 'web' || flow !== 'web')
                    return { ok: true, checkout: waiting, web: null }
               // ABA's window again: the old one is given up first (closed at ABA)
               const status = await giveUpCheckout(payload, waiting)
               if (status === 'unreachable') return { ok: false, error: 'onlineFailed' }
               if (status === 'paid') return { ok: false, error: 'alreadyPaid' }
          }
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
                    flow,
                    expiresAt: new Date(
                         now.getTime() + ONLINE_PAYMENT_MINUTES * 60_000,
                    ).toISOString(),
               },
               depth: 0,
               overrideAccess: true,
          })
          checkoutId = checkout.id
          const purchase = {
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
          }
          if (flow === 'web') {
               return { ok: true, checkout, web: signAbaWebCheckout(account, purchase) }
          }
          const answer = await askAbaForQr(payload, account, purchase)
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
          return { ok: true, checkout: saved, web: null }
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
