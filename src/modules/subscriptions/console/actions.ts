'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getCurrentUser } from '@/modules/tenancy'

import { cancelPlanInvoice, markPlanInvoicePaid } from '../server/invoices'
import { isSubscriptionsErrorCode, type SubscriptionsErrorCode } from '../validation/errors'
import { markPaidSchema } from '../validation/plan.schema'

type Fail = { ok: false; error: SubscriptionsErrorCode }

/** tok-scan staff (the `admins` table) only */
async function staffOnly() {
     const { payload, staff } = await getCurrentUser()
     return staff ? { payload, staff } : null
}

const findInvoice = (
     payload: NonNullable<Awaited<ReturnType<typeof staffOnly>>>['payload'],
     id: number,
) =>
     payload
          .findByID({ collection: 'plan-invoices', id, depth: 0, overrideAccess: true })
          .catch(() => null)

const refresh = () => revalidatePath('/', 'layout')

/**
 * The console: tok-scan saw the bank transfer and marks the invoice paid, with the bank's
 * reference. The plan switches as with an ABA payment. `aba`: ABA had been paid already.
 */
export async function markInvoicePaid(
     input: unknown,
): Promise<{ ok: true; via: 'manual' | 'aba' } | Fail> {
     const auth = await staffOnly()
     if (!auth) return { ok: false, error: 'staffOnly' }
     const parsed = markPaidSchema.safeParse(input)
     if (!parsed.success) {
          const code = parsed.error.issues[0]?.message
          return { ok: false, error: isSubscriptionsErrorCode(code) ? code : 'generic' }
     }
     const invoice = await findInvoice(auth.payload, parsed.data.invoice)
     if (!invoice) return { ok: false, error: 'generic' }
     try {
          const result = await markPlanInvoicePaid(auth.payload, invoice, {
               reference: parsed.data.reference,
               markedBy: auth.staff.name || auth.staff.email,
          })
          if (result === 'notUnpaid') return { ok: false, error: 'notUnpaid' }
          refresh()
          return { ok: true, via: result === 'aba' ? 'aba' : 'manual' }
     } catch (error) {
          auth.payload.logger.error({ err: error, msg: 'Plan & billing: mark paid failed' })
          return { ok: false, error: 'generic' }
     }
}

/** The console: cancels a restaurant's unpaid invoice (its ABA QR is closed) */
export async function cancelInvoice(input: unknown): Promise<{ ok: true } | Fail> {
     const auth = await staffOnly()
     if (!auth) return { ok: false, error: 'staffOnly' }
     const id = z.coerce.number().int().positive().safeParse(input)
     if (!id.success) return { ok: false, error: 'generic' }
     const invoice = await findInvoice(auth.payload, id.data)
     if (!invoice) return { ok: false, error: 'generic' }
     if (invoice.status !== 'unpaid') return { ok: false, error: 'notUnpaid' }
     try {
          await cancelPlanInvoice(auth.payload, invoice)
     } catch (error) {
          auth.payload.logger.error({ err: error, msg: 'Plan & billing: cancel failed' })
          return { ok: false, error: 'generic' }
     }
     refresh()
     return { ok: true }
}
