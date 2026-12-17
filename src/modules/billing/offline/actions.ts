'use server'

import { revalidatePath } from 'next/cache'

import { getNamespace } from '@/i18n/messages'
import { placeOfflineOrder, serveOfflineOrders, voidOrder } from '@/modules/ordering'
import { posAllows, posPaymentsOf } from '@/modules/payment-methods/rules'
import { getWritableOrgContext, type OrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { defaultLocale } from '@/shared/i18n/locales'
import { pickText } from '@/shared/i18n/translated-text'

import type { OfflineKitchen, OfflineSendProblem } from '../logic/offline-sale'
import { setDiscount } from '../server/adjust'
import {
     addMovement,
     closeDrawer,
     findOpenDrawer,
     holderOf,
     openDrawer,
     openFromLastShift,
} from '../server/drawer'
import { payBill } from '../server/pay'
import {
     offlineMoveSchema,
     offlineSaleSchema,
     offlineShiftSchema,
     offlineTabSchema,
     type OfflineTabInput,
} from '../validation/offline-sale.schema'

export type OfflineSendResult =
     { ok: true; invoice: string | null } | { ok: false; problem: OfflineSendProblem }

/**
 * May this person send what was sold offline at that branch: the owner, or staff who may work
 * orders and take payments, signed in at the branch it was sold at, with cash on for the POS
 */
function senderProblem(ctx: OrgContext, outletId: number): OfflineSendProblem | null {
     if (ctx.staffMode && !ctx.member) return 'signedOut'
     if (!ctx.can.workOrders || !ctx.can.processPayments) return 'signedOut'
     if (outletId !== ctx.outlet.id) return 'wrongBranch'
     if (!posAllows(posPaymentsOf(ctx.organization), 'cash')) return 'failed'
     return null
}

/** The kitchen's steps with their times (none: served at once) */
const kitchenOf = (kitchen: OfflineKitchen | undefined) =>
     kitchen && {
          status: kitchen.status,
          preparingAt: kitchen.preparingAt ? new Date(kitchen.preparingAt) : undefined,
          readyAt: kitchen.readyAt ? new Date(kitchen.readyAt) : undefined,
          servedAt: kitchen.servedAt ? new Date(kitchen.servedAt) : undefined,
     }

/** The dishes taken off a round offline, for its activity: "Removed: 1× Fish Amok (cold)" */
const removedNote = (removed: NonNullable<OfflineTabInput['rounds'][number]['removed']>) =>
     removed
          .map((r) => `${r.line.quantity}× ${pickText(r.line.name, 'en')} (${r.reason} · ${r.by})`)
          .join(', ')

/**
 * A discount given offline, on the visit at the time given: allowed only to whoever may give it by
 * themselves (no manager's PIN could be asked). A paid visit (sent before): nothing to change.
 */
async function offlineDiscount(
     ctx: OrgContext,
     sessionId: number,
     discount: { percent: number; reason: string },
     at: Date,
): Promise<OfflineSendProblem | null> {
     const saved = await setDiscount(ctx, { sessionId, ...discount, pin: '' }, { at })
     if (saved.ok || saved.error === 'alreadyPaid') return null
     return saved.error === 'notAllowed' ? 'signedOut' : 'failed'
}

const revalidateRegister = () => {
     revalidatePath(APP_ROUTES.pos)
     revalidatePath(APP_ROUTES.billing)
     revalidatePath(APP_ROUTES.orders)
}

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
     const problem = senderProblem(ctx, sale.outletId)
     if (problem) return { ok: false, problem }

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
                    kitchen: kitchenOf(sale.kitchen),
               },
               label,
          )
          if (sale.discount) {
               const refused = await offlineDiscount(ctx, order.session.id, sale.discount, at)
               if (refused) return { ok: false, problem: refused }
          }
          const result = await payBill(
               ctx,
               order.session,
               { method: 'cash', ...sale.cash },
               defaultLocale,
               { at, rate: sale.rate },
          )
          revalidateRegister()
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

/**
 * Sends one table the POS served with no internet: each round sent to the kitchen is saved as
 * its own order on the table's visit (Served — the kitchen had its printed ticket), at the time it
 * was sent. Paid offline: the orders of the bill the guest saw that are still in the kitchen online
 * are served, then the bill is paid in cash into the seller's open drawer at the time paid — only
 * when it is still exactly what the guest paid (`billChanged` otherwise: a guest ordered online
 * meanwhile, a dish was voided … — the rounds are saved, the payment is taken on the POS by hand).
 * Not paid: the rounds only (the table carries on on the POS). Sending it again saves nothing new.
 */
export async function sendOfflineTab(input: unknown): Promise<OfflineSendResult> {
     const ctx = await getWritableOrgContext()
     const parsed = offlineTabSchema.safeParse(input)
     if (!parsed.success) return { ok: false, problem: 'failed' }
     const tab = parsed.data
     const { payload, organization, outlet } = ctx
     const problem = senderProblem(ctx, tab.outletId)
     if (problem) return { ok: false, problem }

     const scope = { organizationId: organization.id, outletId: outlet.id }
     try {
          // Paid: the cash goes into the seller's open drawer — none open now → wait (nothing saved)
          if (
               tab.paid &&
               !(await findOpenDrawer(payload, scope, { overrideAccess: true }, holderOf(ctx)))
          ) {
               return { ok: false, problem: 'drawerClosed' }
          }
          // Dishes taken off after they went to the kitchen: only a manager or the owner
          if (tab.rounds.some((r) => r.removed?.length) && !ctx.can.voidPaidOrders) {
               return { ok: false, problem: 'signedOut' }
          }
          const label = getNamespace(defaultLocale, 'billing').offline.activity
          let sessionId = tab.online?.sessionId ?? null
          for (const round of tab.rounds) {
               const removed = round.removed ?? []
               // Every dish taken off: saved as ordered, then voided with why (it reached the kitchen)
               const voided = round.lines.length === 0
               const order = await placeOfflineOrder(
                    ctx,
                    {
                         id: round.id,
                         at: new Date(round.at),
                         type: 'dine_in',
                         tableId: tab.table,
                         guestTag: '',
                         note: round.note,
                         lines: voided ? removed.map((r) => r.line) : round.lines,
                         taxes: tab.taxes,
                         by: round.by,
                         // Paid: the guest had the food (served by the time it was paid)
                         kitchen: kitchenOf(
                              tab.paid && round.kitchen && round.kitchen.status !== 'served'
                                   ? { ...round.kitchen, status: 'served', servedAt: tab.paid.at }
                                   : round.kitchen,
                         ),
                    },
                    removed.length && !voided
                         ? `${label} · Removed: ${removedNote(removed)}`
                         : label,
               )
               if (voided) {
                    // Voided before (sent twice): nothing to do
                    await voidOrder(
                         payload,
                         {
                              organizationId: organization.id,
                              outletId: outlet.id,
                              orderId: order.id,
                         },
                         {
                              by: removed[0]!.by,
                              staff: ctx.member?.id ?? null,
                              note: `${label} · ${removedNote(removed)}`.slice(0, 500),
                         },
                    )
               }
               sessionId = order.session.id
          }
          // A discount given offline: on the visit, at the time paid (else its last round)
          if (tab.discount && sessionId !== null) {
               const at = new Date(
                    tab.paid?.at ?? tab.rounds.at(-1)?.at ?? new Date().toISOString(),
               )
               const refused = await offlineDiscount(ctx, sessionId, tab.discount, at)
               if (refused) return { ok: false, problem: refused }
          }
          if (!tab.paid) {
               revalidateRegister()
               return { ok: true, invoice: null }
          }
          if (sessionId === null) return { ok: false, problem: 'failed' }
          const { docs } = await payload.find({
               collection: 'table-sessions',
               where: {
                    tenant: { equals: organization.id },
                    outlet: { equals: outlet.id },
                    id: { equals: sessionId },
               },
               limit: 1,
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
          const session = docs[0]
          if (!session) return { ok: false, problem: 'billChanged' }

          const at = new Date(tab.paid.at)
          // The guest paid for what was on the bill: what the kitchen had online is served now
          await serveOfflineOrders(ctx, {
               sessionId: session.id,
               orderIds: tab.online?.sessionId === session.id ? tab.online.orders : [],
               at,
               by: tab.paid.by,
               note: label,
          })
          const result = await payBill(
               ctx,
               session,
               { method: 'cash', ...tab.paid.cash },
               defaultLocale,
               { at, rate: tab.paid.rate, total: tab.paid.total },
          )
          revalidateRegister()
          if (result.ok) return { ok: true, invoice: result.invoice }
          // Sent before (its bill was paid then): done
          if (result.error === 'alreadyPaid') return { ok: true, invoice: null }
          if (result.error === 'drawerClosed') return { ok: false, problem: 'drawerClosed' }
          if (
               result.error === 'billChanged' ||
               result.error === 'notReady' ||
               result.error === 'nothingToPay' ||
               result.error === 'onlinePending' ||
               result.error === 'notEnough'
          ) {
               return { ok: false, problem: 'billChanged' }
          }
          payload.logger.error({
               msg: 'Billing: an offline table could not be paid',
               error: result,
          })
          return { ok: false, problem: 'failed' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: sending an offline table failed' })
          return { ok: false, problem: 'failed' }
     }
}

/**
 * Sends one tap the staff member made on My shift with no internet (decided 2026-12-17), at the
 * time it was made: clock in — their cash drawer opens first (from the last shift's cash; already
 * taken by someone else → a new drawer with the cash they counted), break on / off, clock out —
 * their drawer is counted and closed first (the cash stays for the next shift). Only the staff
 * member signed in on this device, for their own shift. Sent before (or done on another device
 * meanwhile) saves nothing new.
 */
export async function sendOfflineShift(input: unknown): Promise<OfflineSendResult> {
     const ctx = await getWritableOrgContext()
     const parsed = offlineShiftSchema.safeParse(input)
     if (!parsed.success) return { ok: false, problem: 'failed' }
     const event = parsed.data
     const { payload, organization, outlet, member } = ctx
     if (!ctx.staffMode || !member || member.id !== event.staffId) {
          return { ok: false, problem: 'signedOut' }
     }
     if (event.outletId !== outlet.id) return { ok: false, problem: 'wrongBranch' }

     const at = new Date(event.at)
     const label = getNamespace(defaultLocale, 'billing').offline.activity
     const scope = { organizationId: organization.id, outletId: outlet.id }
     const ownDrawer = () => findOpenDrawer(payload, scope, { overrideAccess: true }, holderOf(ctx))
     try {
          const { step } = event
          if (step.kind === 'clockIn' && step.drawer && ctx.can.processPayments) {
               const d = step.drawer
               if (!(await ownDrawer())) {
                    let opened =
                         d.start === 'carry' && d.fromDrawerId !== null
                              ? await openFromLastShift(
                                     ctx,
                                     d.fromDrawerId,
                                     { usd: d.usd, khr: d.khr },
                                     { usd: 0, khr: 0, reason: label },
                                     at,
                                )
                              : null
                    // Someone else went on from that cash meanwhile: a new drawer with this count
                    if (!opened || (!opened.ok && opened.error === 'carryTaken')) {
                         opened = await openDrawer(
                              ctx,
                              { float: d.usd, floatKhr: d.khr },
                              undefined,
                              {},
                              at,
                         )
                    }
                    if (!opened.ok && opened.error !== 'drawerOpen') {
                         payload.logger.error({
                              msg: 'Billing: an offline clock in could not open the drawer',
                              error: opened,
                         })
                         return { ok: false, problem: 'failed' }
                    }
               }
          }
          if (step.kind === 'clockOut' && step.drawer && ctx.can.processPayments) {
               const open = await ownDrawer()
               // Closed meanwhile (on another device): nothing to count
               if (open) {
                    const { countedUsd, countedKhr } = step.drawer
                    const closed = await closeDrawer(
                         ctx,
                         open.id,
                         {
                              countedUsd,
                              countedKhr,
                              note: [label, step.drawer.note]
                                   .filter(Boolean)
                                   .join(' · ')
                                   .slice(0, 200),
                              left: { usd: countedUsd, khr: countedKhr },
                         },
                         { at },
                    )
                    if (!closed.ok && closed.error !== 'drawerClosed') {
                         payload.logger.error({
                              msg: 'Billing: an offline clock out could not close the drawer',
                              error: closed,
                         })
                         return { ok: false, problem: 'failed' }
                    }
               }
          }
          // staff imports billing: loaded here, so the two never import each other
          const staff = await import('@/modules/staff')
          const done = await staff.applyOfflineShiftStep(
               payload,
               { organization, outlet },
               member.id,
               step.kind === 'break'
                    ? { kind: 'break', on: step.on, at: at.getTime() }
                    : { kind: step.kind, at: at.getTime() },
          )
          revalidateRegister()
          revalidatePath(APP_ROUTES.myShift)
          return done === 'done' ? { ok: true, invoice: null } : { ok: false, problem: 'failed' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: sending an offline shift tap failed' })
          return { ok: false, problem: 'failed' }
     }
}

/**
 * Sends one pay in / pay out made on the drawer with no internet (decided 2026-12-17), at the time
 * it was made, into the seller's open drawer. Sent twice: saved once.
 */
export async function sendOfflineMove(input: unknown): Promise<OfflineSendResult> {
     const ctx = await getWritableOrgContext()
     const parsed = offlineMoveSchema.safeParse(input)
     if (!parsed.success) return { ok: false, problem: 'failed' }
     const move = parsed.data
     if (ctx.staffMode && !ctx.member) return { ok: false, problem: 'signedOut' }
     if (!ctx.can.processPayments) return { ok: false, problem: 'signedOut' }
     if (move.outletId !== ctx.outlet.id) return { ok: false, problem: 'wrongBranch' }
     try {
          const saved = await addMovement(
               ctx,
               {
                    kind: move.kind,
                    currency: move.currency,
                    amount: move.amount,
                    reason: move.reason,
               },
               {},
               { id: move.id, at: new Date(move.at) },
          )
          revalidateRegister()
          revalidatePath(APP_ROUTES.cashDrawer)
          if (saved.ok) return { ok: true, invoice: null }
          if (saved.error === 'drawerClosed') return { ok: false, problem: 'drawerClosed' }
          ctx.payload.logger.error({ msg: 'Billing: an offline pay in / out failed', error: saved })
          return { ok: false, problem: 'failed' }
     } catch (error) {
          ctx.payload.logger.error({
               err: error,
               msg: 'Billing: sending an offline pay in / out failed',
          })
          return { ok: false, problem: 'failed' }
     }
}
