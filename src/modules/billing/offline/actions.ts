'use server'

import { revalidatePath } from 'next/cache'

import { getNamespace } from '@/i18n/messages'
import { placeOfflineOrder } from '@/modules/ordering'
import { posAllows, posPaymentsOf } from '@/modules/payment-methods/rules'
import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { defaultLocale } from '@/shared/i18n/locales'

import type { OfflineSendProblem } from '../logic/offline-sale'
import { findOpenDrawer, holderOf } from '../server/drawer'
import { payBill } from '../server/pay'
import { offlineSaleSchema } from '../validation/offline-sale.schema'

export type OfflineSendResult =
     { ok: true; invoice: string | null } | { ok: false; problem: OfflineSendProblem }

/**
 * Sends one sale the POS made with no internet (decided 2026-12-16): saved as its own order (no
 * table, already served — the kitchen had its printed ticket) and paid in cash into the seller's
 * open drawer, both at the time it was sold. The owner, or staff who may work orders and take
 * payments, at the branch the sale was made. Sending it again (a retry, another tab) saves
 * nothing new. Not sent yet: why — the drawer is closed now, another branch is signed in, nobody
 * is signed in on this staff device, or it failed (tried again later).
 */
export async function sendOfflineSale(input: unknown): Promise<OfflineSendResult> {
     const ctx = await getWritableOrgContext()
     const parsed = offlineSaleSchema.safeParse(input)
     if (!parsed.success) return { ok: false, problem: 'failed' }
     const sale = parsed.data
     const { payload, organization, outlet } = ctx
     if (ctx.staffMode && !ctx.member) return { ok: false, problem: 'signedOut' }
     if (!ctx.can.workOrders || !ctx.can.processPayments) return { ok: false, problem: 'signedOut' }
     if (sale.outletId !== outlet.id) return { ok: false, problem: 'wrongBranch' }
     if (!posAllows(posPaymentsOf(organization), 'cash')) return { ok: false, problem: 'failed' }

     const scope = { organizationId: organization.id, outletId: outlet.id }
     try {
          // The cash goes into the seller's open drawer: none open now → wait (nothing saved)
          const drawer = await findOpenDrawer(
               payload,
               scope,
               { overrideAccess: true },
               holderOf(ctx),
          )
          if (!drawer) return { ok: false, problem: 'drawerClosed' }

          const at = new Date(sale.at)
          const label = getNamespace(defaultLocale, 'billing').offline.activity
          const order = await placeOfflineOrder(
               ctx,
               {
                    id: sale.id,
                    at,
                    type: sale.type,
                    guestTag: sale.guestTag,
                    note: sale.note,
                    lines: sale.lines,
                    taxes: sale.taxes,
                    by: sale.by,
               },
               label,
          )
          const result = await payBill(
               ctx,
               order.session,
               { method: 'cash', ...sale.cash },
               defaultLocale,
               { at, rate: sale.rate },
          )
          revalidatePath(APP_ROUTES.pos)
          revalidatePath(APP_ROUTES.billing)
          revalidatePath(APP_ROUTES.orders)
          if (result.ok) return { ok: true, invoice: result.invoice }
          // Sent before (its order was paid then): done
          if (result.error === 'alreadyPaid') return { ok: true, invoice: null }
          if (result.error === 'drawerClosed') return { ok: false, problem: 'drawerClosed' }
          payload.logger.error({ msg: 'Billing: an offline sale could not be paid', error: result })
          return { ok: false, problem: 'failed' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: sending an offline sale failed' })
          return { ok: false, problem: 'failed' }
     }
}
