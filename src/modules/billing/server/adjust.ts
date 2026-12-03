import 'server-only'

import { randomBytes } from 'node:crypto'

import { voidOrder } from '@/modules/ordering'
import type { OrgContext } from '@/modules/tenancy'

import type { RefundReason } from '../collections/refunds/constants'
import { discountPermission } from '../logic/approval'
import { canPayOut } from '../logic/drawer'
import { numberOf } from '../logic/numbers'
import { canRefund, refundableLeft, statusAfterRefund } from '../logic/refund'
import type { BillingErrorCode } from '../validation/errors'
import { approve } from './approve'
import { findOpenDrawer, loadDrawerActivity } from './drawer'

/** Someone at the counter: the caller checked they may take payments */
export type Counter = Pick<
     OrgContext,
     'payload' | 'user' | 'organization' | 'outlet' | 'member' | 'staffMode' | 'can'
>

export type AdjustResult = { ok: true } | { ok: false; error: BillingErrorCode }

const scopeOf = ({ organization, outlet }: Pick<Counter, 'organization' | 'outlet'>) => ({
     tenant: { equals: organization.id },
     outlet: { equals: outlet.id },
})

/**
 * "% Discount" on an open visit's bill (guide p.14, p.17): up to 10 % by whoever takes payments,
 * more only with a manager's approval (their PIN on a staff device). One per visit — a new one
 * replaces it, 0 % removes it; paying copies it onto the invoice ("Authorised · Sokha").
 */
export async function setDiscount(
     ctx: Counter,
     input: { sessionId: number; percent: number; reason: string; pin: string },
): Promise<AdjustResult> {
     const { payload, organization, outlet } = ctx
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: { ...scopeOf(ctx), id: { equals: input.sessionId } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const session = docs[0]
     if (!session) return { ok: false, error: 'generic' }
     if (session.status === 'closed') return { ok: false, error: 'alreadyPaid' }

     const approval = await approve(ctx, discountPermission(input.percent), input.pin)
     if (!approval.ok) return approval
     const { by, staff, approvedBy, approvedStaff } = approval
     const data = {
          percent: input.percent,
          reason: input.reason,
          at: new Date().toISOString(),
          by,
          staff,
          approvedBy,
          approvedStaff,
     }
     try {
          const { docs: current } = await payload.find({
               collection: 'discounts',
               where: { ...scopeOf(ctx), session: { equals: session.id } },
               limit: 1,
               depth: 0,
               overrideAccess: true,
          })
          if (current[0]) {
               await payload.update({
                    collection: 'discounts',
                    id: current[0].id,
                    data,
                    depth: 0,
                    overrideAccess: true,
               })
          } else {
               await payload.create({
                    collection: 'discounts',
                    data: {
                         ...data,
                         tenant: organization.id,
                         outlet: outlet.id,
                         session: session.id,
                    },
                    depth: 0,
                    overrideAccess: true,
               })
          }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: saving a discount failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

/**
 * Void an order not paid yet (decision #17): a manager's approval and a reason. It becomes
 * Cancelled — off the bill — and its activity says why and who approved it.
 */
export async function voidBillOrder(
     ctx: Counter,
     input: { orderId: number; reason: string; pin: string },
): Promise<AdjustResult> {
     const approval = await approve(ctx, 'voidPaidOrders', input.pin)
     if (!approval.ok) return approval
     try {
          const result = await voidOrder(
               ctx.payload,
               {
                    organizationId: ctx.organization.id,
                    outletId: ctx.outlet.id,
                    orderId: input.orderId,
               },
               {
                    by: approval.by,
                    staff: approval.staff,
                    note: `${input.reason} · ✓ ${approval.approvedBy}`,
               },
          )
          if (result === 'notFound') return { ok: false, error: 'generic' }
          if (result === 'notVoidable') return { ok: false, error: 'notVoidable' }
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Billing: voiding an order failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

/**
 * Refund (guide p.12): money back on a payment — at most what is left of it, a reason, a
 * manager's approval. A new entry (`RFD-…`); the payment stays as it was (rule #8). Cash comes out
 * of the open drawer. All of the invoice given back → Refunded.
 */
export async function refundPayment(
     ctx: Counter,
     input: { paymentId: number; amount: number; reason: RefundReason; note: string; pin: string },
): Promise<AdjustResult> {
     const { payload, organization, outlet } = ctx
     const { docs } = await payload.find({
          collection: 'payments',
          where: { ...scopeOf(ctx), id: { equals: input.paymentId }, status: { equals: 'paid' } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
     })
     const payment = docs[0]
     if (!payment) return { ok: false, error: 'generic' }
     const invoice = await payload.findByID({
          collection: 'invoices',
          id: typeof payment.invoice === 'object' ? payment.invoice.id : payment.invoice,
          depth: 0,
          overrideAccess: true,
     })
     const { docs: earlier } = await payload.find({
          collection: 'refunds',
          where: { ...scopeOf(ctx), payment: { equals: payment.id } },
          select: { amount: true },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const left = refundableLeft(
          payment.amount,
          earlier.reduce((sum, r) => sum + r.amount, 0),
     )
     if (!canRefund(input.amount, left)) return { ok: false, error: 'tooMuch' }

     const approval = await approve(ctx, 'issueRefunds', input.pin)
     if (!approval.ok) return approval

     const cash = payment.method === 'cash'
     const drawer = cash
          ? await findOpenDrawer(
                 payload,
                 { organizationId: organization.id, outletId: outlet.id },
                 { overrideAccess: true },
            )
          : null
     if (cash && !drawer) return { ok: false, error: 'drawerClosed' }
     if (drawer) {
          const { totals } = await loadDrawerActivity(
               payload,
               { organizationId: organization.id, outletId: outlet.id },
               drawer,
               { overrideAccess: true },
          )
          if (!canPayOut(input.amount, totals.expected)) {
               return { ok: false, error: 'notEnoughCash' }
          }
     }

     try {
          await payload.create({
               collection: 'refunds',
               data: {
                    tenant: organization.id,
                    outlet: outlet.id,
                    invoice: invoice.id,
                    payment: payment.id,
                    number: numberOf('RFD', randomBytes(8)),
                    method: payment.method,
                    amount: input.amount,
                    reason: input.reason,
                    note: input.note || null,
                    drawer: drawer?.id ?? null,
                    at: new Date().toISOString(),
                    by: approval.by,
                    staff: approval.staff,
                    approvedBy: approval.approvedBy,
                    approvedStaff: approval.approvedStaff,
               },
               depth: 0,
               overrideAccess: true,
          })
          const refunded = (invoice.refunded ?? 0) + input.amount
          await payload.update({
               collection: 'invoices',
               id: invoice.id,
               data: {
                    refunded: Math.round(refunded * 100) / 100,
                    status: statusAfterRefund(invoice.paid, refunded),
               },
               depth: 0,
               overrideAccess: true,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: recording a refund failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}
