import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import type { CashDrawer, CashMovement } from '@/payload-types'

import type { MovementKind } from '../collections/cash-movements/constants'
import {
     canPayOut,
     cashDifference,
     countedTotal,
     type DrawerTotals,
     drawerTotals,
} from '../logic/drawer'
import type { BillingErrorCode } from '../validation/errors'
import type { ReadAs } from './bill'

/** Who works the drawer: someone the caller already allowed to take payments */
export type Cashier = Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet' | 'member'>

type Scope = { organizationId: number; outletId: number }

const whoIs = ({ member, user }: Pick<Cashier, 'member' | 'user'>) => ({
     by: member?.name ?? (user.name?.trim() || user.email),
     staff: member?.id ?? null,
})

/** The branch's open drawer, if any */
export async function findOpenDrawer(
     payload: Payload,
     scope: Scope,
     readAs: ReadAs,
): Promise<CashDrawer | null> {
     const { docs } = await payload.find({
          collection: 'cash-drawers',
          where: {
               tenant: { equals: scope.organizationId },
               outlet: { equals: scope.outletId },
               status: { equals: 'open' },
          },
          sort: '-openedAt',
          limit: 1,
          depth: 0,
          ...readAs,
     })
     return docs[0] ?? null
}

/** A drawer's pay ins / outs (oldest first) and its running totals (cash sales, refunds…) */
export async function loadDrawerActivity(
     payload: Payload,
     scope: Scope,
     drawer: CashDrawer,
     readAs: ReadAs,
): Promise<{ movements: CashMovement[]; sales: number; totals: DrawerTotals }> {
     const where = {
          tenant: { equals: scope.organizationId },
          outlet: { equals: scope.outletId },
          drawer: { equals: drawer.id },
     }
     const [payments, movements, refunds] = await Promise.all([
          payload.find({
               collection: 'payments',
               where: { ...where, method: { equals: 'cash' }, status: { equals: 'paid' } },
               select: { amount: true },
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.find({
               collection: 'cash-movements',
               where,
               sort: 'at',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.find({
               collection: 'refunds',
               where: { ...where, method: { equals: 'cash' } },
               select: { amount: true },
               pagination: false,
               depth: 0,
               ...readAs,
          }),
     ])
     return {
          movements: movements.docs,
          sales: payments.docs.length,
          totals: drawerTotals(
               drawer.float,
               payments.docs.map((p) => p.amount),
               movements.docs,
               refunds.docs.map((r) => r.amount),
          ),
     }
}

const scopeOf = ({ organization, outlet }: Pick<Cashier, 'organization' | 'outlet'>) => ({
     organizationId: organization.id,
     outletId: outlet.id,
})

/**
 * "Open drawer" with its float. Refused when the branch's drawer is already open — also when two
 * devices tap at once (`openKey` is unique per branch while open).
 */
export async function openDrawer(
     cashier: Cashier,
     float: number,
): Promise<{ ok: true } | { ok: false; error: BillingErrorCode }> {
     const { payload, organization, outlet } = cashier
     if (await findOpenDrawer(payload, scopeOf(cashier), { overrideAccess: true })) {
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
                    openKey: String(outlet.id),
                    float,
                    openedAt: new Date().toISOString(),
                    openedBy: by,
                    openedStaff: staff,
               },
               depth: 0,
               overrideAccess: true,
          })
     } catch (error) {
          if (await findOpenDrawer(payload, scopeOf(cashier), { overrideAccess: true })) {
               return { ok: false, error: 'drawerOpen' }
          }
          payload.logger.error({ err: error, msg: 'Billing: opening the cash drawer failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

/** Pay in / pay out on the open drawer; never more out than it should hold */
export async function addMovement(
     cashier: Cashier,
     movement: { kind: MovementKind; amount: number; reason: string },
): Promise<{ ok: true } | { ok: false; error: BillingErrorCode }> {
     const { payload, organization, outlet } = cashier
     const scope = scopeOf(cashier)
     const drawer = await findOpenDrawer(payload, scope, { overrideAccess: true })
     if (!drawer) return { ok: false, error: 'drawerClosed' }
     if (movement.kind === 'out') {
          const { totals } = await loadDrawerActivity(payload, scope, drawer, {
               overrideAccess: true,
          })
          if (!canPayOut(movement.amount, totals.expected)) {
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
                    at: new Date().toISOString(),
                    by,
                    staff,
               },
               depth: 0,
               overrideAccess: true,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: recording a pay in / out failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true }
}

export type CloseResult =
     { ok: true; difference: number } | { ok: false; error: BillingErrorCode; field?: 'note' }

/**
 * "Close drawer": the cash counted (USD + Riel at the branch's rate) against what's expected.
 * The totals are saved with it, so the closed drawer reads the same forever. A difference needs a
 * note (why the drawer is over or short).
 */
export async function closeDrawer(
     cashier: Cashier,
     drawerId: number,
     count: { countedUsd: number; countedKhr: number; note: string },
): Promise<CloseResult> {
     const { payload, outlet } = cashier
     const scope = scopeOf(cashier)
     const drawer = await findOpenDrawer(payload, scope, { overrideAccess: true })
     // Closed meanwhile on another device (or a different one is open now)
     if (!drawer || drawer.id !== drawerId) return { ok: false, error: 'drawerClosed' }

     const { totals } = await loadDrawerActivity(payload, scope, drawer, { overrideAccess: true })
     const rate = outlet.currency?.exchangeRate ?? 0
     const counted = countedTotal(count.countedUsd, count.countedKhr, rate)
     const difference = cashDifference(counted, totals.expected)
     if (difference !== 0 && !count.note) {
          return { ok: false, error: 'noteRequired', field: 'note' }
     }
     const { by, staff } = whoIs(cashier)
     try {
          await payload.update({
               collection: 'cash-drawers',
               id: drawer.id,
               data: {
                    status: 'closed',
                    openKey: null,
                    closedAt: new Date().toISOString(),
                    closedBy: by,
                    closedStaff: staff,
                    countedUsd: count.countedUsd,
                    countedKhr: count.countedKhr,
                    exchangeRate: rate,
                    counted,
                    cashSales: totals.cashSales,
                    payIns: totals.payIns,
                    payOuts: totals.payOuts,
                    refunds: totals.refunds,
                    expected: totals.expected,
                    difference,
                    note: count.note || null,
               },
               depth: 0,
               overrideAccess: true,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Billing: closing the cash drawer failed' })
          return { ok: false, error: 'generic' }
     }
     return { ok: true, difference }
}
