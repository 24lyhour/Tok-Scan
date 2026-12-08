import 'server-only'

import type { OrgContext } from '@/modules/tenancy'
import { shiftsFor } from '@/modules/tenancy/rules'
import type { Locale } from '@/shared/i18n/locales'

import { columnOf } from '../logic/kitchen'
import { loadOutletOrders, type StaffOrder } from '../orders/data'

/** A ticket on the kitchen display: the order + its table's label ("T12"; '' for a takeaway) */
export type KitchenTicket = StaffOrder & { table: string }

/**
 * The branch's tickets for the kitchen display: every order of today's business day still in a
 * column (new, cooking, ready) — one paid first only once paid; never an earlier day's — with its
 * table's label, oldest first (the kitchen cooks in order) — and when they were
 * read, which the board's timers count from. Read as the signed-in person (access rules apply).
 */
export async function loadKitchen(
     {
          payload,
          user,
          organization,
          outlet,
     }: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>,
     locale: Locale,
): Promise<{ tickets: KitchenTicket[]; syncedAt: number }> {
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
     const tickets = orders
          .filter((o) => columnOf(o.status) !== null)
          // Paid first (no table, or a pay-first branch's QR order): the kitchen gets it only once
          // it is paid (nothing is cooked for a guest who walked away)
          .filter((o) => !o.payFirst || o.paidAt !== null)
          .map((o) => ({ ...o, table: labelOf.get(o.tableId) ?? '' }))
          .sort((a, b) => a.placedAt.localeCompare(b.placedAt))
     return { tickets, syncedAt: Date.now() }
}
