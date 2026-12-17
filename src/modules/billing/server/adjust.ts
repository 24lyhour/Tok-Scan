import 'server-only'

import { randomBytes } from 'node:crypto'

import {
     changeOrderItems,
     closeVisit,
     findCurrentVisit,
     moveVisitToTable,
     voidOrder,
} from '@/modules/ordering'
import { isActive } from '@/modules/ordering/rules'
import type { Permission } from '@/modules/core'
import type { OrgContext } from '@/modules/tenancy'
import type { Invoice, Refund } from '@/payload-types'
import { inBackground } from '@/shared/lib/background'
import { relationId } from '@/shared/lib/payload'

import type { RefundReason } from '../collections/refunds/constants'
import { discountPermission } from '../logic/approval'
import { type ItemChange, isStarted, partsKey, planLine } from '../logic/edit-bill'
import { canPayOut } from '../logic/drawer'
import { numberOf } from '../logic/numbers'
import { canRefund, refundableLeft, statusAfterRefund } from '../logic/refund'
import type { BillingErrorCode } from '../validation/errors'
import { onlinePaymentPending } from '../online/server/checkout'
import { approve } from './approve'
import { loadVisitBill } from './bill'
import { findOpenDrawer, holderOf, loadDrawerActivity } from './drawer'
import { alertRefund } from './telegram-alert'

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

/** Done with no internet: allowed only to whoever may do it by themselves (they approve it) */
function selfApproval(ctx: Counter, permission: Permission) {
     const by = ctx.member?.name ?? (ctx.user.name?.trim() || ctx.user.email)
     const staff = ctx.member?.id ?? null
     return ctx.can[permission]
          ? ({ ok: true, by, staff, approvedBy: by, approvedStaff: staff } as const)
          : ({ ok: false, error: 'notAllowed' } as const)
}

/**
 * "% Discount" on an open visit's bill (guide p.14, p.17): up to 10 % by whoever takes payments,
 * more only with a manager's approval (their PIN on a staff device). One per visit — a new one
 * replaces it, 0 % removes it; paying copies it onto the invoice ("Authorised · Sokha").
 */
export async function setDiscount(
     ctx: Counter,
     input: { sessionId: number; percent: number; reason: string; pin: string },
     /** Given on the POS with no internet: when — by whoever may give it by themselves (no PIN
      * could be asked offline) */
     offline?: { at: Date },
): Promise<AdjustResult> {
     const { payload, organization, outlet } = ctx
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: { ...scopeOf(ctx), id: { equals: input.sessionId } },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const session = docs[0]
     if (!session) return { ok: false, error: 'generic' }
     if (session.status === 'closed') return { ok: false, error: 'alreadyPaid' }
     if (await onlinePaymentPending(payload, session.id))
          return { ok: false, error: 'onlinePending' }

     const approval = offline
          ? selfApproval(ctx, discountPermission(input.percent))
          : await approve(ctx, discountPermission(input.percent), input.pin)
     if (!approval.ok) return approval
     const { by, staff, approvedBy, approvedStaff } = approval
     const data = {
          percent: input.percent,
          reason: input.reason,
          at: (offline?.at ?? new Date()).toISOString(),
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
               pagination: false,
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
     // The guest is paying it online: the bill can't change under ABA's amount
     if (await onlinePaymentPending(ctx.payload, { order: input.orderId }))
          return { ok: false, error: 'onlinePending' }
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

/** This branch's open visit, and its bill read fresh (as tok-scan's server) */
async function openVisitBill(ctx: Counter, sessionId: number) {
     const { payload, organization, outlet } = ctx
     const { docs } = await payload.find({
          collection: 'table-sessions',
          where: { ...scopeOf(ctx), id: { equals: sessionId } },
          limit: 1,
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const session = docs[0]
     if (!session || session.status === 'closed') return null
     const [bill, payingOnline] = await Promise.all([
          loadVisitBill(
               payload,
               { organizationId: organization.id, outletId: outlet.id },
               session,
               'en',
               { overrideAccess: true },
          ),
          // The guest is paying it online: the bill can't change under ABA's amount
          onlinePaymentPending(payload, session.id),
     ])
     return { session, bill, payingOnline }
}

/**
 * Who does it: a dish the kitchen has started (or served) going off needs a reason and a
 * manager's approval (decision #17); anything else only the person at the counter.
 */
async function whoChanges(
     ctx: Counter,
     started: boolean,
     input: { reason: string; pin: string },
): Promise<
     | { ok: true; by: string; staff: number | null; note: string }
     | { ok: false; error: BillingErrorCode }
> {
     const reason = input.reason.trim()
     if (started) {
          if (!reason) return { ok: false, error: 'required' }
          const approval = await approve(ctx, 'voidPaidOrders', input.pin)
          if (!approval.ok) return approval
          return {
               ok: true,
               by: approval.by,
               staff: approval.staff,
               note: `${reason} · ✓ ${approval.approvedBy}`,
          }
     }
     if (ctx.staffMode && !ctx.member) return { ok: false, error: 'notAllowed' }
     return {
          ok: true,
          by: ctx.member?.name ?? (ctx.user.name?.trim() || ctx.user.email),
          staff: ctx.member?.id ?? null,
          note: reason,
     }
}

/**
 * "Edit" on the POS ticket before the charge (decision 2026-12-04): new quantities for the dishes
 * already sent — `lines` as the editor saw them (`partsKey`), refused when the bill changed since
 * (another device). 0 takes a dish off; an order left with nothing is Cancelled. Paid (even
 * first, still cooking): a refund, never this.
 */
export async function editBillItems(
     ctx: Counter,
     input: {
          sessionId: number
          lines: { key: string; quantity: number }[]
          reason: string
          pin: string
     },
): Promise<AdjustResult> {
     const found = await openVisitBill(ctx, input.sessionId)
     if (!found) return { ok: false, error: 'billChanged' }
     if (found.payingOnline) return { ok: false, error: 'onlinePending' }
     const { bill } = found
     if (bill.prepaid || bill.invoices.length > 0) return { ok: false, error: 'alreadyPaid' }
     const byKey = new Map(bill.lines.map((line) => [partsKey(line.parts), line]))
     const changes: ItemChange[] = []
     let started = false
     for (const { key, quantity } of input.lines) {
          const line = byKey.get(key)
          const plan = line ? planLine(line.parts, quantity, bill.payFirst) : null
          if (!plan) return { ok: false, error: 'billChanged' }
          changes.push(...plan.changes)
          started ||= plan.started
     }
     if (changes.length === 0) return { ok: false, error: 'billChanged' }
     const who = await whoChanges(ctx, started, input)
     if (!who.ok) return who
     try {
          const orders = [...new Set(changes.map((c) => c.order))]
          for (const orderId of orders) {
               const result = await changeOrderItems(
                    ctx.payload,
                    { organizationId: ctx.organization.id, outlet: ctx.outlet, orderId },
                    changes.filter((c) => c.order === orderId),
                    { by: who.by, staff: who.staff, note: who.note || 'Edited before payment' },
               )
               if (result !== 'changed') return { ok: false, error: 'billChanged' }
          }
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Billing: editing a bill failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

/**
 * "Cancel" a bill (a table's or a takeaway's) before the charge (decision 2026-12-04): every order not paid is
 * Cancelled and the table is free again. The kitchen started on any → a reason and a manager's
 * approval. Anything paid on the visit: a refund instead.
 */
export async function cancelBill(
     ctx: Counter,
     input: { sessionId: number; reason: string; pin: string },
): Promise<AdjustResult> {
     const found = await openVisitBill(ctx, input.sessionId)
     if (!found) return { ok: false, error: 'billChanged' }
     if (found.payingOnline) return { ok: false, error: 'onlinePending' }
     const { session, bill } = found
     if (bill.prepaid || bill.invoices.length > 0) return { ok: false, error: 'alreadyPaid' }
     const active = bill.orders.filter((o) => isActive(o.status) && !o.paidAt)
     const started = active.some((o) => isStarted(o.status, bill.payFirst))
     const who = await whoChanges(ctx, started, input)
     if (!who.ok) return who
     try {
          for (const order of active) {
               await voidOrder(
                    ctx.payload,
                    {
                         organizationId: ctx.organization.id,
                         outletId: ctx.outlet.id,
                         orderId: order.id,
                    },
                    { by: who.by, staff: who.staff, note: who.note || 'Cancelled before payment' },
               )
          }
          await closeVisit(ctx.payload, session, {
               by: who.by,
               staff: who.staff,
               user: ctx.user,
               overrideAccess: false,
          })
     } catch (error) {
          ctx.payload.logger.error({ err: error, msg: 'Billing: cancelling a bill failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

export type MoveTableResult =
     { ok: true; sessionId: number; joined: boolean } | { ok: false; error: BillingErrorCode }

/**
 * "Move table" on the POS (decided 2026-12-04): a table's bill, not paid yet, goes to another
 * table of the branch. A free table: the same bill, now there. A table with guests: it joins their
 * bill (one bill for both) — refused while either bill has a discount, which would then cover the
 * other's dishes. A takeaway has no table to move. No approval: nothing is taken off.
 */
export async function moveTable(
     ctx: Counter,
     input: { sessionId: number; tableId: number },
): Promise<MoveTableResult> {
     const { payload, organization, outlet } = ctx
     const found = await openVisitBill(ctx, input.sessionId)
     if (!found) return { ok: false, error: 'billChanged' }
     if (found.payingOnline) return { ok: false, error: 'onlinePending' }
     const { session, bill } = found
     // A sale with no table has no table to move
     if (relationId(session.table) == null) return { ok: false, error: 'tableInvalid' }
     if (bill.prepaid || bill.invoices.length > 0) return { ok: false, error: 'alreadyPaid' }
     const fromId = relationId(session.table)
     if (fromId === input.tableId) return { ok: false, error: 'tableInvalid' }
     const { docs: tables } = await payload.find({
          collection: 'tables',
          where: {
               ...scopeOf(ctx),
               id: { in: [input.tableId, fromId ?? 0] },
          },
          select: { label: true, active: true },
          pagination: false,
          depth: 0,
          overrideAccess: true,
     })
     const to = tables.find((t) => t.id === input.tableId)
     if (!to || to.active === false) return { ok: false, error: 'tableInvalid' }
     const fromLabel = tables.find((t) => t.id === fromId)?.label ?? '?'

     const ref = { organizationId: organization.id, outletId: outlet.id }
     const { current: into } = await findCurrentVisit(payload, { ...ref, tableId: to.id })
     if (into) {
          const { totalDocs } = await payload.count({
               collection: 'discounts',
               where: {
                    ...scopeOf(ctx),
                    session: { in: [session.id, into.id] },
                    percent: { greater_than: 0 },
               },
               overrideAccess: true,
          })
          if (totalDocs > 0) return { ok: false, error: 'mergeDiscount' }
     }
     const who = await whoChanges(ctx, false, { reason: '', pin: '' })
     if (!who.ok) return who
     try {
          await moveVisitToTable(
               payload,
               ref,
               {
                    session,
                    to: { id: to.id, label: to.label },
                    into,
                    note: into
                         ? `Joined ${to.label}’s bill (from ${fromLabel})`
                         : `Moved ${fromLabel} → ${to.label}`,
               },
               { by: who.by, staff: who.staff },
          )
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: moving a table failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true, sessionId: into?.id ?? session.id, joined: Boolean(into) }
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
          pagination: false,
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
                 // The cash goes back from the drawer of whoever is at the till
                 holderOf(ctx),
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

     let saved: { refund: Refund; invoice: Invoice }
     try {
          const refund = await payload.create({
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
          const updated = await payload.update({
               collection: 'invoices',
               id: invoice.id,
               data: {
                    refunded: Math.round(refunded * 100) / 100,
                    status: statusAfterRefund(invoice.paid, refunded),
               },
               depth: 0,
               overrideAccess: true,
          })
          saved = { refund, invoice: updated }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: recording a refund failed' })
          return { ok: false, error: 'generic' }
     }
     // Money went back: the restaurant's Telegram group hears of it at once (never waited for)
     inBackground(() => alertRefund(payload, organization, outlet, saved.refund, saved.invoice))
     return { ok: true }
}
