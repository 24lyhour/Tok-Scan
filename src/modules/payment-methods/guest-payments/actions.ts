'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import { GUEST_PAY_METHODS } from '../collections/payment-methods/constants'
import {
     guestPaymentsOf,
     PAY_CHANNELS,
     type PaySwitches,
     posPaymentsOf,
     switchPayment,
} from '../logic/guest-payments'
import type { PaymentMethodsErrorCode } from '../validation/errors'

export type PaymentSwitchResult =
     { ok: true; switches: PaySwitches } | { ok: false; error: PaymentMethodsErrorCode }

const switchSchema = z.object({
     channel: z.enum(PAY_CHANNELS),
     method: z.enum(GUEST_PAY_METHODS),
     on: z.boolean(),
})

/**
 * Payments (sidebar, decided 2026-12-08): one method on / off for guests (their menu and bill) or
 * for the POS (the cashier), with what follows (`switchPayment`: cash / card for guests needs it
 * on the POS). Each side keeps one way to pay. Owner / admin only. Returns both sides as saved.
 */
export async function setPaymentSwitch(raw: unknown): Promise<PaymentSwitchResult> {
     const parsed = switchSchema.safeParse(raw)
     const ctx = await getWritableOrgContext()
     if (!ctx.canSetUp || !parsed.success) return { ok: false, error: 'generic' }
     const result = switchPayment(
          { guest: guestPaymentsOf(ctx.organization), pos: posPaymentsOf(ctx.organization) },
          parsed.data,
     )
     if (!result.ok) {
          return {
               ok: false,
               error: result.empty === 'guest' ? 'keepGuestMethod' : 'keepPosMethod',
          }
     }
     try {
          await ctx.payload.update({
               collection: 'organizations',
               id: ctx.organization.id,
               data: { guestPayments: result.next.guest, posPayments: result.next.pos },
               user: ctx.user,
               overrideAccess: false,
          })
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Payments: saving the switches failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.payments)
     revalidatePath(APP_ROUTES.settingsPayments)
     return { ok: true, switches: result.next }
}
