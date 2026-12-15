'use server'

import { revalidatePath } from 'next/cache'

import { posAllows, posPaymentsOf } from '@/modules/payment-methods/rules'
import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { defaultLocale } from '@/shared/i18n/locales'

import { cancelCheckout } from '../online/server/cancel'
import { findPendingCheckout } from '../online/server/checkout'
import { type PayResult, payBill } from '../server/pay'
import { takePaymentSchema } from '../validation/billing.schema'

/**
 * The cashier's "Confirm cash / KHQR / card / other" (Module 3 spec §1, §6): the owner, or staff
 * who may take payments (guide p.17: Manager, Cashier); only an open visit of this branch.
 */
export async function takePayment(input: unknown): Promise<PayResult> {
     const ctx = await getWritableOrgContext()
     const parsed = takePaymentSchema.safeParse(input)
     if (!ctx.can.processPayments || !parsed.success) return { ok: false, error: 'generic' }
     const { payload, user, outlet } = ctx

     const { sessionId, ...payment } = parsed.data
     // Payments (sidebar): only the methods switched on for the POS
     const pos = posPaymentsOf(ctx.organization)
     const methods = [payment.method, ...(payment.parts ?? []).map((p) => p.method)]
     if (!methods.every((m) => posAllows(pos, m))) return { ok: false, error: 'methodOff' }
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: { id: { equals: sessionId }, outlet: { equals: outlet.id } },
          limit: 1,
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     const session = docs[0]
     if (!session) return { ok: false, error: 'generic' }
     // Closed meanwhile (paid on another device, or the table was closed)
     if (session.status === 'closed') return { ok: false, error: 'alreadyPaid' }

     // The counter's own ABA QR still waiting: taking another payment cancels it first (decided
     // 2026-12-15) — paid just before → the bill is paid; ABA not reachable → it still waits. A
     // guest paying from their phone still blocks it (payBill refuses: never take money twice).
     const waiting = await findPendingCheckout(payload, session.id)
     if (waiting?.source === 'counter') {
          const status = await cancelCheckout(payload, ctx.organization.id, waiting)
          if (status === 'paid') return { ok: false, error: 'alreadyPaid' }
          if (status === 'unreachable') return { ok: false, error: 'qrCancelFailed' }
     }

     // Dish names aren't saved on the invoice: any language does
     const result = await payBill(ctx, session, payment, defaultLocale)
     if (result.ok) {
          revalidatePath(APP_ROUTES.billing)
          revalidatePath(APP_ROUTES.pos)
          revalidatePath(APP_ROUTES.orders)
     }
     return result
}
