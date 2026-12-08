'use server'

import config from '@payload-config'
import { getPayload, type Payload } from 'payload'

import { findTableEntry } from '@/modules/ordering'
import {
     ABA_CALLBACK_PATH,
     type CheckoutPaymentStatus,
     closeAbaTransaction,
     createAbaPurchase,
     loadAbaAccount,
     newAbaTranId,
     ONLINE_PAYMENT_MINUTES,
} from '@/modules/payment-methods'
import { getPublicOrigin } from '@/modules/tenancy'
import type { TableSession } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { billKeyOf } from '../logic/bill'
import { loadVisitBill } from '../server/bill'
import { findGuestVisit } from '../server/guest-visit'
import { visitLink } from '../server/visit-link'
import type { BillingErrorCode } from '../validation/errors'
import { onlinePaySchema } from '../validation/billing.schema'
import { findPendingCheckout } from './server/checkout'
import { settleCheckout } from './server/settle'

type Fail = { ok: false; error: BillingErrorCode }

/** The guest's table (its QR link is the key) and the visit this phone looks at */
async function guestVisit(input: unknown): Promise<
     | {
            ok: true
            payload: Payload
            entry: Extract<Awaited<ReturnType<typeof findTableEntry>>, { kind: 'ok' }>
            session: TableSession
       }
     | Fail
> {
     const parsed = onlinePaySchema.safeParse(input)
     if (!parsed.success) return { ok: false, error: 'invalidTable' }
     const payload = await getPayload({ config })
     const { org, table, key, v } = parsed.data
     const entry = await findTableEntry(payload, { orgSlug: org, label: table, key })
     if (entry.kind !== 'ok') return { ok: false, error: 'invalidTable' }
     const session = await findGuestVisit(payload, entry, v)
     if (!session) return { ok: false, error: 'nothingToPay' }
     return { ok: true, payload, entry, session }
}

export type StartOnlineResult = { ok: true; link: string } | Fail

/**
 * The guest's "Pay with KHQR / ABA" (Module 4 spec §1, guide S08 → S09): asks ABA PayWay for a
 * KHQR code and an ABA Mobile link for what is served and not paid yet. While one is waiting, a
 * second tap gets the same one (never pay twice). Returns this phone's private link to the bill,
 * where the QR shows and, once ABA confirms, the receipt. Public: the table's QR link is the key.
 */
export async function startOnlinePayment(input: unknown): Promise<StartOnlineResult> {
     const found = await guestVisit(input)
     if (!found.ok) return found
     const { payload, entry, session } = found
     const link = visitLink(payload.secret, session.id)
     try {
          if (await findPendingCheckout(payload, session.id)) return { ok: true, link }
          const { organization, outlet } = entry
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
          // Saved first, so a second tap meanwhile finds it; the QR is added once ABA answers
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
                    expiresAt: new Date(
                         now.getTime() + ONLINE_PAYMENT_MINUTES * 60_000,
                    ).toISOString(),
               },
               depth: 0,
               overrideAccess: true,
          })
          const answer = await createAbaPurchase(account, {
               tranId: checkout.tranId,
               amountUsd: amount,
               items: bill.lines.map((line) => ({
                    name: line.name,
                    quantity: line.quantity,
                    price: line.quantity ? line.amount / line.quantity : line.amount,
               })),
               callbackUrl: new URL(ABA_CALLBACK_PATH, await getPublicOrigin()).toString(),
               // The owner matches each ABA payment to a table in the ABA portal
               customFields: { branch: outlet.name, table: entry.table.label },
          })
          await payload.update({
               collection: 'checkout-payments',
               id: checkout.id,
               data: answer.ok
                    ? { qrString: answer.qrString, deeplink: answer.deeplink }
                    : { status: 'failed', message: answer.message.slice(0, 300) },
               depth: 0,
               overrideAccess: true,
          })
          if (!answer.ok) {
               payload.logger.error({
                    msg: 'Online payment: ABA gave no QR',
                    reason: answer.message,
               })
               return { ok: false, error: 'onlineFailed' }
          }
          return { ok: true, link }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Online payment: starting failed' })
          return { ok: false, error: 'generic' }
     }
}

export type OnlineStatusResult = { ok: true; status: CheckoutPaymentStatus | 'none' } | Fail

/**
 * The guest's waiting screen asks every few seconds: has the bank confirmed? (ABA's callback
 * settles it too — whichever comes first.)
 */
export async function checkOnlinePayment(input: unknown): Promise<OnlineStatusResult> {
     const found = await guestVisit(input)
     if (!found.ok) return found
     const checkout = await findPendingCheckout(found.payload, found.session.id)
     if (!checkout) return { ok: true, status: 'none' }
     return { ok: true, status: await settleCheckout(found.payload, checkout) }
}

/**
 * "Change method" (guide S09): closes the QR at ABA first (a payment after that is rejected), then
 * asks ABA once more — paid just before → it is paid; else `cancelled` and the guest can pay
 * another way. When ABA can't be reached to close it, the QR stays pending (never given up while
 * it could still be paid).
 */
export async function cancelOnlinePayment(input: unknown): Promise<OnlineStatusResult> {
     const found = await guestVisit(input)
     if (!found.ok) return found
     const { payload } = found
     const checkout = await findPendingCheckout(payload, found.session.id)
     if (!checkout) return { ok: true, status: 'none' }
     const organizationId = relationId(checkout.tenant)
     const account = organizationId
          ? await loadAbaAccount(payload, organizationId, { any: true })
          : null
     if (!account || !(await closeAbaTransaction(account, checkout.tranId))) {
          return { ok: false, error: 'onlineFailed' }
     }
     const status = await settleCheckout(payload, checkout)
     if (status !== 'pending') return { ok: true, status }
     await payload.update({
          collection: 'checkout-payments',
          id: checkout.id,
          data: { status: 'cancelled' },
          depth: 0,
          overrideAccess: true,
     })
     return { ok: true, status: 'cancelled' }
}
