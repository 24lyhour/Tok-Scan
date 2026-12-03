'use server'

import { revalidatePath } from 'next/cache'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { defaultLocale } from '@/shared/i18n/locales'

import { type CashResult, payCash } from '../server/pay'
import { takeCashSchema } from '../validation/billing.schema'

/**
 * The cashier's "Confirm cash" (Module 3 spec §1): the owner, or staff who may take payments
 * (guide p.17: Manager, Cashier); only an open visit of this branch.
 */
export async function takeCashPayment(input: unknown): Promise<CashResult> {
     const ctx = await getOrgContext()
     const parsed = takeCashSchema.safeParse(input)
     if (!ctx.can.processPayments || !parsed.success) return { ok: false, error: 'generic' }
     const { payload, user, outlet } = ctx

     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: { id: { equals: parsed.data.sessionId }, outlet: { equals: outlet.id } },
          limit: 1,
          depth: 0,
          user,
          overrideAccess: false,
     })
     const session = docs[0]
     if (!session) return { ok: false, error: 'generic' }
     // Closed meanwhile (paid on another device, or the table was closed)
     if (session.status === 'closed') return { ok: false, error: 'alreadyPaid' }

     // Dish names aren't saved on the invoice: any language does
     const result = await payCash(ctx, session, parsed.data.received, defaultLocale)
     if (result.ok) {
          revalidatePath(APP_ROUTES.billing)
          revalidatePath(APP_ROUTES.orders)
     }
     return result
}
