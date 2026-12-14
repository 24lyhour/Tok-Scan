'use server'

import { revalidatePath } from 'next/cache'
import type { Payload } from 'payload'
import { z } from 'zod'

import {
     abaFakeMode,
     type CheckoutPaymentStatus,
     closeAbaTransaction,
     fakeSettle,
     loadAbaAccount,
} from '@/modules/payment-methods'
import { khqrSvg } from '@/modules/tables/rules'
import { posAllows, posPaymentsOf } from '@/modules/payment-methods/rules'
import { getWritableOrgContext } from '@/modules/tenancy'
import type { CheckoutPayment } from '@/payload-types'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { relationId } from '@/shared/lib/payload'

import { settleCheckout } from '../online/server/settle'
import { startCheckout } from '../online/server/start'
import type { BillingErrorCode } from '../validation/errors'

type Fail = { ok: false; error: BillingErrorCode }

const sessionSchema = z.object({ sessionId: z.coerce.number().int().positive() })

/**
 * The cashier and the visit (ABA's POS flow): the owner, or staff who may take payments (guide
 * p.17: Manager, Cashier); only an open visit of this branch.
 */
async function counterVisit(input: unknown) {
     const ctx = await getWritableOrgContext()
     const parsed = sessionSchema.safeParse(input)
     if (!ctx.can.processPayments || !parsed.success) return { ok: false, error: 'generic' } as Fail
     const { payload, user, outlet } = ctx
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: { id: { equals: parsed.data.sessionId }, outlet: { equals: outlet.id } },
          limit: 1,
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     const session = docs[0]
     if (!session) return { ok: false, error: 'generic' } as Fail
     return { ok: true as const, ctx, session }
}

/** The visit's newest ABA QR (any outcome): the pushback may have settled it before anyone asked */
async function latestCheckout(payload: Payload, sessionId: number) {
     const { docs } = await payload.find({
          collection: 'checkout-payments',
          where: { session: { equals: sessionId } },
          sort: '-createdAt',
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     return docs[0] ?? null
}

const revalidate = () => {
     revalidatePath(APP_ROUTES.pos)
     revalidatePath(APP_ROUTES.billing)
     revalidatePath(APP_ROUTES.orders)
}

export type CounterQr = {
     tranId: string
     amount: number
     expiresAt: string
     /** The KHQR code as SVG */
     qrSvg: string
}

export type StartCounterQrResult = { ok: true; qr: CounterQr } | Fail

/**
 * "Show ABA QR" on the POS (ABA's POS flow, Module 4): the same ABA payment as the guest's bill
 * (billing/online startCheckout), started by the cashier — the QR shows on the POS and on the
 * customer display. A QR still waiting for this visit is given back (never pay twice).
 */
export async function startCounterQr(input: unknown): Promise<StartCounterQrResult> {
     const found = await counterVisit(input)
     if (!found.ok) return found
     const { ctx, session } = found
     if (session.status === 'closed') return { ok: false, error: 'alreadyPaid' }
     // Payments (sidebar): KHQR switched off for the POS
     if (!posAllows(posPaymentsOf(ctx.organization), 'khqr'))
          return { ok: false, error: 'methodOff' }
     const tableId = relationId(session.table)
     const table = tableId
          ? await ctx.payload
                 .findByID({ collection: 'tables', id: tableId, depth: 0, overrideAccess: true })
                 .catch(() => null)
          : null
     const started = await startCheckout(ctx.payload, {
          organization: ctx.organization,
          outlet: ctx.outlet,
          session,
          tableLabel: table?.label ?? null,
          source: 'counter',
     })
     if (!started.ok) return started
     const { checkout } = started
     // The guest is paying in ABA's window on their phone: no second QR for the same bill
     if (checkout.flow === 'web') return { ok: false, error: 'onlinePending' }
     if (!checkout.qrString) return { ok: false, error: 'onlineFailed' }
     revalidate()
     return {
          ok: true,
          qr: {
               tranId: checkout.tranId,
               amount: checkout.amount,
               expiresAt: checkout.expiresAt,
               qrSvg: await khqrSvg(checkout.qrString),
          },
     }
}

/**
 * The visit's ABA QR still waiting, if any — the POS shows it again after a reload (and so does
 * the customer display), instead of "Show ABA QR". Null: none waiting (or past its time).
 */
export async function resumeCounterQr(input: unknown): Promise<CounterQr | null> {
     const found = await counterVisit(input)
     if (!found.ok) return null
     const checkout = await latestCheckout(found.ctx.payload, found.session.id)
     if (
          !checkout ||
          checkout.source !== 'counter' ||
          checkout.status !== 'pending' ||
          !checkout.qrString ||
          new Date(checkout.expiresAt).getTime() <= Date.now()
     ) {
          return null
     }
     return {
          tranId: checkout.tranId,
          amount: checkout.amount,
          expiresAt: checkout.expiresAt,
          qrSvg: await khqrSvg(checkout.qrString),
     }
}

export type CounterQrStatus =
     { ok: true; status: CheckoutPaymentStatus | 'none'; invoice: string | null } | Fail

/** How the QR stands, and once paid its invoice number (the POS shows Paid · Print receipt) */
async function statusOf(
     payload: Payload,
     checkout: CheckoutPayment | null,
): Promise<CounterQrStatus> {
     if (!checkout) return { ok: true, status: 'none', invoice: null }
     const status =
          checkout.status === 'pending' ? await settleCheckout(payload, checkout) : checkout.status
     let invoice: string | null = null
     if (status === 'paid') {
          const paid = await payload.findByID({
               collection: 'checkout-payments',
               id: checkout.id,
               depth: 1,
               overrideAccess: true,
          })
          invoice = typeof paid.invoice === 'object' && paid.invoice ? paid.invoice.number : null
          revalidate()
     }
     return { ok: true, status, invoice }
}

/**
 * The POS asks every few seconds: has the bank confirmed? (ABA's pushback settles it too —
 * whichever comes first; tok-scan always asks ABA itself before calling it paid)
 */
export async function checkCounterQr(input: unknown): Promise<CounterQrStatus> {
     const found = await counterVisit(input)
     if (!found.ok) return found
     const { payload } = found.ctx
     return statusOf(payload, await latestCheckout(payload, found.session.id))
}

/**
 * "Cancel QR": closes the QR at ABA first (a payment after that is rejected), then asks ABA once
 * more — paid just before → it is paid; else cancelled and the cashier takes another method. When
 * ABA can't be reached to close it, the QR stays (never given up while it could still be paid).
 */
export async function cancelCounterQr(input: unknown): Promise<CounterQrStatus> {
     const found = await counterVisit(input)
     if (!found.ok) return found
     const { payload, organization } = found.ctx
     const checkout = await latestCheckout(payload, found.session.id)
     if (!checkout || checkout.status !== 'pending') return statusOf(payload, checkout)
     const account = await loadAbaAccount(payload, organization.id, { any: true })
     if (!account || !(await closeAbaTransaction(account, checkout.tranId))) {
          return { ok: false, error: 'onlineFailed' }
     }
     const settled = await statusOf(payload, checkout)
     if (!settled.ok || settled.status !== 'pending') return settled
     await payload.update({
          collection: 'checkout-payments',
          id: checkout.id,
          data: { status: 'cancelled' },
          depth: 0,
          overrideAccess: true,
     })
     revalidate()
     return { ok: true, status: 'cancelled', invoice: null }
}

/**
 * LOCAL TESTING ONLY (fake ABA, `ABA_FAKE=1`; refused otherwise): "Simulate payment / decline" on
 * the POS — the fake bank answers, then it is settled exactly as a real confirmation would be.
 */
export async function simulateCounterQr(
     input: unknown,
     outcome: 'approved' | 'declined',
): Promise<CounterQrStatus> {
     if (!abaFakeMode()) return { ok: false, error: 'generic' }
     const found = await counterVisit(input)
     if (!found.ok) return found
     const { payload } = found.ctx
     const checkout = await latestCheckout(payload, found.session.id)
     if (!checkout || checkout.status !== 'pending') return statusOf(payload, checkout)
     fakeSettle(checkout.tranId, outcome)
     return statusOf(payload, checkout)
}
