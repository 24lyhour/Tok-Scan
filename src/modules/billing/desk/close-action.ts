'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { closeVisit } from '@/modules/ordering'
import { isSettled } from '@/modules/ordering/rules'
import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'

import type { BillingErrorCode } from '../validation/errors'

const inputSchema = z.object({ sessionId: z.number().int().positive() })

export type CloseVisitResult = { ok: true } | { ok: false; error: BillingErrorCode }

/**
 * POS "Close" (guide p.14 "Close unlocks when balance = $0.00"): ends a visit with nothing left to
 * pay — every order cancelled, voided or already paid — e.g. a takeaway whose only order was
 * voided. Refused while an order is still in progress or a served one is unpaid. The owner, or
 * staff who may take payments; only this branch's visits.
 */
export async function closeSettledVisit(input: unknown): Promise<CloseVisitResult> {
     const { payload, user, outlet, can, member } = await getWritableOrgContext()
     const parsed = inputSchema.safeParse(input)
     if (!can.processPayments || !parsed.success) return { ok: false, error: 'generic' }
     try {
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
          if (!session) return { ok: false, error: 'generic' }
          // Closed meanwhile (paid, or on another device): done
          if (session.status !== 'closed') {
               const { docs: orders } = await payload.find({
                    collection: 'orders',
                    where: { outlet: { equals: outlet.id }, session: { equals: session.id } },
                    select: { status: true },
                    pagination: false,
                    depth: 0,
                    user,
                    overrideAccess: false,
               })
               if (!isSettled(orders.map((o) => o.status))) return { ok: false, error: 'notReady' }
               const result = await closeVisit(payload, session, {
                    by: member?.name ?? (user.name?.trim() || user.email),
                    staff: member?.id ?? null,
                    user,
                    overrideAccess: false,
               })
               if (result === 'busy') return { ok: false, error: 'notReady' }
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: closing a settled visit failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.pos)
     revalidatePath(APP_ROUTES.orders)
     return { ok: true }
}
