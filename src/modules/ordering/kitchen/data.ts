import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import { businessDayStart, shiftsFor } from '@/modules/tenancy/rules'
import type { Locale } from '@/shared/i18n/locales'

import { columnOf, type KitchenPrintItem, kitchenGets, kitchenPrintItems } from '../logic/kitchen'
import { loadOutletOrders, paysFirst, type StaffOrder } from '../orders/data'

/** A ticket on the kitchen display: the order + its table's label ("T12"; '' for a takeaway) */
export type KitchenTicket = StaffOrder & { table: string }

/**
 * The branch's tickets for the kitchen display: every order of today's business day still in a
 * column (new, cooking, ready) — one paid first only once paid; never an earlier day's — with its
 * table's label, oldest first (the kitchen cooks in order) — and when they were
 * read, which the board's timers count from. Read as the signed-in person (access rules apply).
 */
/** Today's orders of the branch, each with its table's label (read with the access rules) */
async function ordersWithTables(
     {
          payload,
          user,
          organization,
          outlet,
     }: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>,
     locale: Locale,
): Promise<KitchenTicket[]> {
     const [{ orders }, tables] = await Promise.all([
          loadOutletOrders(payload, user, outlet.id, locale, shiftsFor(organization, outlet)),
          payload.find({
               collection: 'tables',
               where: { outlet: { equals: outlet.id } },
               select: { label: true },
               pagination: false,
               depth: 0,
               user,
               overrideAccess: false,
          }),
     ])
     const labelOf = new Map(tables.docs.map((t) => [t.id, t.label]))
     return orders.map((o) => ({ ...o, table: labelOf.get(o.tableId) ?? '' }))
}

/**
 * The branch's tickets for the kitchen display: every order of today's business day still in a
 * column (new, cooking, ready) — one paid first only once paid; never an earlier day's — with its
 * table's label, oldest first (the kitchen cooks in order) — and when they were
 * read, which the board's timers count from. Read as the signed-in person (access rules apply).
 */
export async function loadKitchen(
     ctx: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>,
     locale: Locale,
): Promise<{ tickets: KitchenTicket[]; syncedAt: number }> {
     const tickets = (await ordersWithTables(ctx, locale))
          .filter((o) => columnOf(o.status) !== null)
          // Paid first (no table, or a pay-first branch's QR order): the kitchen gets it only once
          // it is paid (nothing is cooked for a guest who walked away)
          .filter((o) => !o.payFirst || o.paidAt !== null)
          .sort((a, b) => a.placedAt.localeCompare(b.placedAt))
     return { tickets, syncedAt: Date.now() }
}

/**
 * Today's orders `ids` for their paper kitchen ticket (decided 2026-12-17), oldest first: only
 * this branch's, and only those the kitchen gets (`kitchenGets`: on a tap,
 * one made offline too)
 */
export async function loadTicketsToPrint(
     ctx: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>,
     ids: readonly number[],
     locale: Locale,
): Promise<KitchenTicket[]> {
     if (!ids.length) return []
     const wanted = new Set(ids)
     return (await ordersWithTables(ctx, locale))
          .filter((o) => wanted.has(o.id) && kitchenGets(o))
          .sort((a, b) => a.placedAt.localeCompare(b.placedAt))
}

/**
 * Today's orders of the branch whose kitchen ticket prints by itself (`kitchenPrintItems`, decided
 * 2026-12-17): for the POS, which prints the kitchen's paper ticket of each new one (a counter
 * with one tablet). A light read: no dishes.
 */
export async function loadKitchenToPrint({
     payload,
     user,
     organization,
     outlet,
}: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>): Promise<KitchenPrintItem[]> {
     const since = new Date(businessDayStart(Date.now(), shiftsFor(organization, outlet)))
     const { docs } = await payload.find({
          collection: 'orders',
          where: {
               outlet: { equals: outlet.id },
               placedAt: { greater_than_equal: since.toISOString() },
          },
          select: {
               status: true,
               paidAt: true,
               payFirst: true,
               type: true,
               table: true,
               offlineId: true,
               placedAt: true,
          },
          sort: '-placedAt',
          limit: 300,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return kitchenPrintItems(
          docs.map((o) => ({
               id: o.id,
               placedAt: o.placedAt,
               status: o.status,
               paidAt: o.paidAt ?? null,
               payFirst: paysFirst(o),
               offline: Boolean(o.offlineId),
          })),
     )
}
