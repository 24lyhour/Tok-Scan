import 'server-only'

import type { Payload } from 'payload'

import { exchangeRateNow } from '@/modules/payment-methods'
import type { OrgContext } from '@/modules/tenancy'
import type { CashDrawer, CashMovement } from '@/payload-types'

import type { CashCurrency, MovementKind } from '../collections/cash-movements/constants'
import {
     canPayOut,
     cashDifference,
     cashFlowOf,
     changeOf,
     type DrawerTotals,
     drawerTotals,
} from '../logic/drawer'
import type { BillingErrorCode } from '../validation/errors'
import type { ReadAs } from './bill'

/** Who works the drawer: someone the caller already allowed to take payments */
export type Cashier = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet' | 'member'>

type Scope = { organizationId: number; outletId: number }

/** A cash payment into the drawer (rows from before Riel: received = the amount, no Riel) */
export type DrawerPayment = {
     at: string
     by: string
     invoiceId: number | null
     amount: number
     received: number
     change: number
     receivedKhr: number
     changeKhr: number
}

const whoIs = ({ member, user }: Pick<Cashier, 'member' | 'user'>) => ({
     by: member?.name ?? (user.name?.trim() || user.email),
     staff: member?.id ?? null,
})

/**
 * Whose drawer (decided 2026-12-04: **a drawer per cashier**): each staff member opens, works and
 * closes their own; the owner (and the restaurant's admins) share one. Only their cash goes in it,
 * so closing it is that person's cash-up.
 */
export type DrawerHolder = { staff: number | null }
export const holderOf = ({ member }: Pick<Cashier, 'member'>): DrawerHolder => ({
     staff: member?.id ?? null,
})

/** While open, unique: one open drawer per branch and person (two taps at once can't open two) */
const openKeyOf = (outletId: number, holder: DrawerHolder) =>
     `${outletId}:${holder.staff ? `s${holder.staff}` : 'owner'}`

/**
 * This person's open drawer at the branch, if any. Drawers opened before 2026-12-04 were keyed by
 * the branch alone: they still count for whoever opened them.
 */
export async function findOpenDrawer(
     payload: Payload,
     scope: Scope,
     readAs: ReadAs,
     holder: DrawerHolder,
     tx: Tx = {},
): Promise<CashDrawer | null> {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: scope.organizationId },
               outlet: { equals: scope.outletId },
               status: { equals: 'open' },
               or: [
                    { openKey: { equals: openKeyOf(scope.outletId, holder) } },
                    {
                         and: [
                              { openKey: { equals: String(scope.outletId) } },
                              holder.staff
                                   ? { openedStaff: { equals: holder.staff } }
                                   : { openedStaff: { exists: false } },
                         ],
                    },
               ],
          },
          sort: '-openedAt',
          limit: 1,
          pagination: false,
          depth: 0,
          ...readAs,
          ...tx,
     })
     return docs[0] ?? null
}

/** Every open drawer at the branch (whoever holds it), oldest first */
export async function findOpenDrawers(
     payload: Payload,
     scope: Scope,
     readAs: ReadAs,
): Promise<CashDrawer[]> {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: scope.organizationId },
               outlet: { equals: scope.outletId },
               status: { equals: 'open' },
          },
          sort: 'openedAt',
          pagination: false,
          depth: 0,
          ...readAs,
     })
     return docs
}

/** A drawer's pay ins / outs (oldest first) and its running totals (cash sales, refunds…) */
export async function loadDrawerActivity(
     payload: Payload,
     scope: Scope,
     drawer: CashDrawer,
     readAs: ReadAs,
     tx: Tx = {},
): Promise<{
     movements: CashMovement[]
     /** Its cash payments, oldest first: what was handed over and given back, per currency */
     payments: DrawerPayment[]
     sales: number
     totals: DrawerTotals
}> {
     const where = {
          tenant: { equals: scope.organizationId },
          outlet: { equals: scope.outletId },
          drawer: { equals: drawer.id },
     }
     const [payments, movements, refunds] = await Promise.all([
          payload.find({
               collection: 'payments',
               where: { ...where, method: { equals: 'cash' }, status: { equals: 'paid' } },
               select: {
                    amount: true,
                    received: true,
                    change: true,
                    receivedKhr: true,
                    changeKhr: true,
                    invoice: true,
                    at: true,
                    by: true,
               },
               sort: 'at',
               pagination: false,
               depth: 0,
               ...readAs,
               ...tx,
          }),
          payload.find({
               collection: 'cash-movements',
               where,
               sort: 'at',
               pagination: false,
               depth: 0,
               ...readAs,
               ...tx,
          }),
          payload.find({
               collection: 'refunds',
               where: { ...where, method: { equals: 'cash' } },
               select: { amount: true },
               pagination: false,
               depth: 0,
               ...readAs,
               ...tx,
          }),
     ])
     return {
          movements: movements.docs,
          payments: payments.docs.map((p) => ({
               at: p.at,
               by: p.by,
               invoiceId: typeof p.invoice === 'number' ? p.invoice : (p.invoice?.id ?? null),
               amount: p.amount,
               received: p.received ?? p.amount,
               change: p.change ?? 0,
               receivedKhr: p.receivedKhr ?? 0,
               changeKhr: p.changeKhr ?? 0,
          })),
          sales: payments.docs.length,
          totals: drawerTotals({
               float: drawer.float,
               floatKhr: drawer.floatKhr,
               sales: payments.docs.map(cashFlowOf),
               movements: movements.docs,
               refunds: refunds.docs.map((r) => r.amount),
               change: payments.docs.map(changeOf),
          }),
     }
}

const scopeOf = ({ organization, outlet }: Pick<Cashier, 'organization' | 'outlet'>) => ({
     organizationId: organization.id,
     outletId: outlet.id,
})

/** The database transaction a step runs in ({} = none: each write saves on its own) */
type Tx = { req?: { transactionID: TransactionID } }
type TransactionID = NonNullable<Awaited<ReturnType<Payload['db']['beginTransaction']>>>

/**
 * Several drawer writes as one: they all save when `run` returns ok, none when it fails or
 * throws — a handover never closes one drawer without opening the next.
 */
async function inTransaction<T extends { ok: boolean }>(
     payload: Payload,
     run: (tx: Tx) => Promise<T>,
): Promise<T> {
     const transactionID = await payload.db.beginTransaction()
     if (transactionID == null) return run({})
     try {
          const result = await run({ req: { transactionID } })
          if (result.ok) await payload.db.commitTransaction(transactionID)
          else await payload.db.rollbackTransaction(transactionID)
          return result
     } catch (error) {
          await payload.db.rollbackTransaction(transactionID)
          throw error
     }
}

/**
 * "Open drawer" with its float, in dollars and in Riel — the person's own drawer. Refused when
 * theirs is already open — also when two devices tap at once (`openKey` is unique while open).
 */
export async function openDrawer(
     cashier: Cashier,
     float: { float: number; floatKhr: number },
     /** A handover: the drawer this one goes on from, and cash added on top (0 = none) */
     from?: { id: number; by: string; added?: { usd: number; khr: number } },
     tx: Tx = {},
     /** When it opened (a clock in made with no internet: then; else now) */
     at: Date = new Date(),
): Promise<{ ok: true } | { ok: false; error: BillingErrorCode }> {
     const { payload, organization, outlet } = cashier
     const holder = holderOf(cashier)
     if (await findOpenDrawer(payload, scopeOf(cashier), { overrideAccess: true }, holder, tx)) {
          return { ok: false, error: 'drawerOpen' }
     }
     const { by, staff } = whoIs(cashier)
     try {
          await payload.create({
               collection: 'cash-drawers',
               data: {
                    tenant: organization.id,
                    outlet: outlet.id,
                    status: 'open',
                    openKey: openKeyOf(outlet.id, holder),
                    ...float,
                    openedAt: at.toISOString(),
                    openedBy: by,
                    openedStaff: staff,
                    ...(from
                         ? {
                                continuedFrom: from.id,
                                continuedFromBy: from.by,
                                handoverAdded: from.added?.usd || null,
                                handoverAddedKhr: from.added?.khr || null,
                           }
                         : {}),
               },
               depth: 0,
               overrideAccess: true,
               ...tx,
          })
     } catch (error) {
          // Outside the transaction (a failed write ends it): the other device's drawer, saved
          if (await findOpenDrawer(payload, scopeOf(cashier), { overrideAccess: true }, holder)) {
               return { ok: false, error: 'drawerOpen' }
          }
          payload.logger.error({ err: error, msg: 'Billing: opening the cash drawer failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

/** Pay in / pay out (dollars or Riel) on their open drawer; never more out than it holds of it */
export async function addMovement(
     cashier: Cashier,
     movement: { kind: MovementKind; currency: CashCurrency; amount: number; reason: string },
     tx: Tx = {},
     /** Made on the POS with no internet: its device id (saved once) and when. The cash already
      * left the drawer then: not checked against what it holds now */
     offline?: { id: string; at: Date },
): Promise<{ ok: true } | { ok: false; error: BillingErrorCode }> {
     const { payload, organization, outlet } = cashier
     const scope = scopeOf(cashier)
     const drawer = await findOpenDrawer(
          payload,
          scope,
          { overrideAccess: true },
          holderOf(cashier),
          tx,
     )
     if (!drawer) return { ok: false, error: 'drawerClosed' }
     if (offline) {
          const { totalDocs } = await payload.count({
               collection: 'cash-movements',
               where: { offlineId: { equals: offline.id } },
               overrideAccess: true,
               ...tx,
          })
          // Sent before: done
          if (totalDocs > 0) return { ok: true }
     }
     if (movement.kind === 'out' && !offline) {
          const { totals } = await loadDrawerActivity(
               payload,
               scope,
               drawer,
               { overrideAccess: true },
               tx,
          )
          const held = movement.currency === 'KHR' ? totals.khr.expected : totals.expected
          if (!canPayOut(movement.amount, held)) {
               return { ok: false, error: 'notEnoughCash' }
          }
     }
     const { by, staff } = whoIs(cashier)
     try {
          await payload.create({
               collection: 'cash-movements',
               data: {
                    tenant: organization.id,
                    outlet: outlet.id,
                    drawer: drawer.id,
                    ...movement,
                    at: (offline?.at ?? new Date()).toISOString(),
                    by,
                    staff,
                    offlineId: offline?.id ?? null,
               },
               depth: 0,
               overrideAccess: true,
               ...tx,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: recording a pay in / out failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

export type CloseResult =
     | { ok: true; difference: number; differenceKhr: number }
     | { ok: false; error: BillingErrorCode; field?: 'note' | 'leftUsd' | 'leftKhr' }

/**
 * "Close drawer": the dollars counted against the dollars expected, the Riel against the Riel
 * (decision 2026-12-03 — never one mixed at the rate). The totals are saved with it, so the closed
 * drawer reads the same forever. A difference in either needs a note (why it is over or short).
 * Their own drawer — or, for the owner and managers (`anyDrawer`), anyone's open drawer at the
 * branch (a cashier who left without closing).
 */
export async function closeDrawer(
     cashier: Cashier,
     drawerId: number,
     count: DrawerCount & { left: CashPair },
     {
          anyDrawer = false,
          at = new Date(),
     }: {
          anyDrawer?: boolean
          /** When it was counted (a clock out made with no internet: then; else now) */
          at?: Date
     } = {},
): Promise<CloseResult> {
     const { payload } = cashier
     const scope = scopeOf(cashier)
     const drawer = anyDrawer
          ? ((await findOpenDrawers(payload, scope, { overrideAccess: true })).find(
                 (d) => d.id === drawerId,
            ) ?? null)
          : await findOpenDrawer(payload, scope, { overrideAccess: true }, holderOf(cashier))
     // Closed meanwhile on another device (or a different one is open now)
     if (!drawer || drawer.id !== drawerId) return { ok: false, error: 'drawerClosed' }
     return closeCounted(cashier, drawer, count, undefined, {}, at)
}

type DrawerCount = { countedUsd: number; countedKhr: number; note: string }
type CashPair = { usd: number; khr: number }

/**
 * Close an open drawer with the cash counted. Only while it is still open: two devices closing it
 * at once close it once (the other is told it is closed).
 */
async function closeCounted(
     cashier: Cashier,
     drawer: CashDrawer,
     count: DrawerCount & { left?: CashPair },
     handedTo?: { by: string; staff: number | null },
     tx: Tx = {},
     at: Date = new Date(),
): Promise<CloseResult> {
     // What stays for the next shift: never more than was counted (a handover: all of it)
     const left = count.left ?? { usd: count.countedUsd, khr: count.countedKhr }
     if (left.usd > count.countedUsd + 1e-9)
          return { ok: false, error: 'leftTooMuch', field: 'leftUsd' }
     if (left.khr > count.countedKhr) return { ok: false, error: 'leftTooMuch', field: 'leftKhr' }
     const { payload, outlet } = cashier
     const { totals } = await loadDrawerActivity(
          payload,
          scopeOf(cashier),
          drawer,
          { overrideAccess: true },
          tx,
     )
     const rate = await exchangeRateNow(payload, outlet)
     const difference = cashDifference(count.countedUsd, totals.expected)
     const differenceKhr = cashDifference(count.countedKhr, totals.khr.expected, 'KHR')
     if ((difference !== 0 || differenceKhr !== 0) && !count.note) {
          return { ok: false, error: 'noteRequired', field: 'note' }
     }
     const { by, staff } = whoIs(cashier)
     try {
          const { docs, errors } = await payload.update({
               collection: 'cash-drawers',
               where: { id: { equals: drawer.id }, status: { equals: 'open' } },
               data: {
                    status: 'closed',
                    openKey: null,
                    closedAt: at.toISOString(),
                    closedBy: by,
                    closedStaff: staff,
                    countedUsd: count.countedUsd,
                    countedKhr: count.countedKhr,
                    exchangeRate: rate,
                    counted: count.countedUsd,
                    cashSales: totals.cashSales,
                    payIns: totals.payIns,
                    payOuts: totals.payOuts,
                    refunds: totals.refunds,
                    expected: totals.expected,
                    difference,
                    cashSalesKhr: totals.khr.cashSales,
                    payInsKhr: totals.khr.payIns,
                    payOutsKhr: totals.khr.payOuts,
                    expectedKhr: totals.khr.expected,
                    differenceKhr,
                    note: count.note || null,
                    leftUsd: left.usd,
                    leftKhr: left.khr,
                    ...(handedTo ? { handedTo: handedTo.by, handedToStaff: handedTo.staff } : {}),
               },
               depth: 0,
               overrideAccess: true,
               ...tx,
          })
          if (errors.length) throw errors[0]
          if (docs.length === 0) return { ok: false, error: 'drawerClosed' }
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: closing the cash drawer failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true, difference, differenceKhr }
}

/**
 * "Continue {name}'s drawer" (decided 2026-12-04 — who comes and goes is not planned): the next
 * cashier counts the cash in another person's open drawer at the branch. That drawer closes with
 * the count (closed by them, "handed to" them — over / short shows on it, with a note), and theirs
 * opens with the counted cash as its float, naming the drawer it went on from; cash they add goes
 * in as a pay in ("Added at handover"). Both stay in
 * Sales Reports → Cash drawers. Refused while their own drawer is open. One transaction: the
 * drawer never closes without theirs opening (nor opens without the cash added).
 */
export async function continueDrawer(
     cashier: Cashier,
     fromDrawerId: number,
     count: DrawerCount,
     /** Cash they add on top (a pay in each, with this reason), 0 = none */
     added: { usd: number; khr: number; reason: string },
): Promise<CloseResult> {
     const { payload } = cashier
     const scope = scopeOf(cashier)
     const holder = holderOf(cashier)
     if (await findOpenDrawer(payload, scope, { overrideAccess: true }, holder)) {
          return { ok: false, error: 'drawerOpen' }
     }
     const from = (await findOpenDrawers(payload, scope, { overrideAccess: true })).find(
          (d) => d.id === fromDrawerId,
     )
     if (!from) return { ok: false, error: 'drawerClosed' }
     return inTransaction(payload, async (tx): Promise<CloseResult> => {
          const closed = await closeCounted(cashier, from, count, whoIs(cashier), tx)
          if (!closed.ok) return closed
          const opened = await openDrawer(
               cashier,
               { float: count.countedUsd, floatKhr: count.countedKhr },
               { id: from.id, by: from.openedBy, added: { usd: added.usd, khr: added.khr } },
               tx,
          )
          if (!opened.ok) return opened
          const paid = await addOnTop(cashier, added, tx)
          return paid.ok ? closed : paid
     })
}

/** Cash put in on top when a drawer goes on from another: a pay in per currency */
async function addOnTop(
     cashier: Cashier,
     added: CashPair & { reason: string },
     tx: Tx,
): Promise<{ ok: true } | { ok: false; error: BillingErrorCode }> {
     for (const [currency, amount] of [
          ['USD', added.usd],
          ['KHR', added.khr],
     ] as const) {
          if (amount > 0) {
               const saved = await addMovement(
                    cashier,
                    { kind: 'in', currency, amount, reason: added.reason },
                    tx,
               )
               if (!saved.ok) return saved
          }
     }
     return { ok: true }
}

/**
 * The cash the last shift left in the drawer (decided 2026-12-15): the branch's latest closed
 * drawer, when it left some and no drawer has gone on from it yet. The next "Open drawer" starts
 * from it. null: nothing left (or already taken on).
 */
export async function findCarryOver(
     payload: Payload,
     scope: Scope,
     readAs: ReadAs,
): Promise<CashDrawer | null> {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: scope.organizationId },
               outlet: { equals: scope.outletId },
               status: { equals: 'closed' },
          },
          sort: '-closedAt',
          limit: 1,
          pagination: false,
          depth: 0,
          ...readAs,
     })
     const last = docs[0]
     if (!last || !((last.leftUsd ?? 0) > 0 || (last.leftKhr ?? 0) > 0)) return null
     const { totalDocs } = await payload.count({
          collection: 'cash-drawers',
          where: { continuedFrom: { equals: last.id } },
          ...readAs,
     })
     return totalDocs === 0 ? last : null
}

/**
 * "Open drawer" from the last shift's cash (decided 2026-12-15): the incoming cashier counts what
 * was left (filled in, fixed when different); their drawer opens with that count as its float,
 * naming the drawer it went on from, plus any cash added on top (a pay in each), in one
 * transaction. Refused when the cash was taken on meanwhile (another device) or their own drawer
 * is open.
 */
export async function openFromLastShift(
     cashier: Cashier,
     fromDrawerId: number,
     count: CashPair,
     added: CashPair & { reason: string },
     /** When it opened (a clock in made with no internet: then; else now) */
     at: Date = new Date(),
): Promise<{ ok: true } | { ok: false; error: BillingErrorCode }> {
     const from = await findCarryOver(cashier.payload, scopeOf(cashier), { overrideAccess: true })
     if (!from || from.id !== fromDrawerId) return { ok: false, error: 'carryTaken' }
     return inTransaction(cashier.payload, async (tx) => {
          const opened = await openDrawer(
               cashier,
               { float: count.usd, floatKhr: count.khr },
               { id: from.id, by: from.openedBy, added: { usd: added.usd, khr: added.khr } },
               tx,
               at,
          )
          if (!opened.ok) return opened
          return addOnTop(cashier, added, tx)
     })
}
