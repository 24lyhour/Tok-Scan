import 'server-only'

import { startOfRestaurantDay } from '@/modules/ordering/rules'
import type { OrgContext } from '@/modules/tenancy'
import type { Locale } from '@/shared/i18n/locales'
import { relationId } from '@/shared/lib/payload'

import type { PaymentMethod } from '../collections/payments/constants'
import type { BillLine, BillTotals } from '../logic/bill'
import { loadVisitBill } from '../server/bill'

/** A table with an open visit, in the "Tables to pay" list */
export type DeskTable = {
     sessionId: number
     label: string
     requested: boolean
     startedAt: string
     orders: number
     /** Its running bill (every order not cancelled) */
     total: number
}

/** The chosen table's bill */
export type DeskBill = {
     sessionId: number
     label: string
     requested: boolean
     orderNumbers: string[]
     lines: BillLine[]
     totals: BillTotals
     state: 'ok' | 'inProgress' | 'empty'
}

export type PaidInvoice = {
     number: string
     label: string
     total: number
     method: PaymentMethod | null
     paidAt: string
}

/**
 * The Billing page (Module 3): the branch's tables with an open visit — bill requested first, then
 * the longest seated — the chosen one's bill (`visit`, else the first bill requested), and today's
 * paid invoices. Read as the signed-in person (access rules apply).
 */
export async function loadDesk(
     {
          payload,
          user,
          organization,
          outlet,
     }: Pick<OrgContext, 'payload' | 'user' | 'organization' | 'outlet'>,
     visit: number | null,
     locale: Locale,
): Promise<{ tables: DeskTable[]; bill: DeskBill | null; paid: PaidInvoice[]; rate: number }> {
     const readAs = { user, overrideAccess: false } as const
     const scope = { tenant: { equals: organization.id }, outlet: { equals: outlet.id } }
     const [sessions, tables, invoices] = await Promise.all([
          payload.find({
               collection: 'table-sessions',
               where: { ...scope, status: { not_equals: 'closed' } },
               sort: 'startedAt',
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.find({
               collection: 'tables',
               where: { outlet: { equals: outlet.id } },
               select: { label: true },
               pagination: false,
               depth: 0,
               ...readAs,
          }),
          payload.find({
               collection: 'invoices',
               where: {
                    ...scope,
                    status: { equals: 'paid' },
                    paidAt: { greater_than_equal: startOfRestaurantDay().toISOString() },
               },
               sort: '-paidAt',
               limit: 100,
               depth: 0,
               ...readAs,
          }),
     ])
     const labelOf = new Map(tables.docs.map((t) => [t.id, t.label]))
     const label = (table: Parameters<typeof relationId>[0]) =>
          labelOf.get(relationId(table) ?? 0) ?? ''

     const ids = sessions.docs.map((s) => s.id)
     const [orders, payments] = await Promise.all([
          ids.length
               ? payload.find({
                      collection: 'orders',
                      where: {
                           ...scope,
                           session: { in: ids },
                           status: { not_equals: 'cancelled' },
                      },
                      select: { session: true, total: true },
                      pagination: false,
                      depth: 0,
                      ...readAs,
                 })
               : null,
          invoices.docs.length
               ? payload.find({
                      collection: 'payments',
                      where: { ...scope, invoice: { in: invoices.docs.map((i) => i.id) } },
                      select: { invoice: true, method: true },
                      pagination: false,
                      depth: 0,
                      ...readAs,
                 })
               : null,
     ])
     const ofSession = (id: number) =>
          (orders?.docs ?? []).filter((o) => relationId(o.session) === id)

     const list: DeskTable[] = sessions.docs
          .map((s) => ({
               sessionId: s.id,
               label: label(s.table),
               requested: s.status === 'awaiting_payment',
               startedAt: s.startedAt,
               orders: ofSession(s.id).length,
               total: Math.round(ofSession(s.id).reduce((sum, o) => sum + o.total, 0) * 100) / 100,
          }))
          .sort((a, b) => Number(b.requested) - Number(a.requested))

     const chosen =
          sessions.docs.find((s) => s.id === visit) ??
          sessions.docs.find((s) => s.status === 'awaiting_payment') ??
          null
     let bill: DeskBill | null = null
     if (chosen) {
          const visitBill = await loadVisitBill(
               payload,
               { organizationId: organization.id, outletId: outlet.id },
               chosen,
               locale,
               readAs,
          )
          bill = {
               sessionId: chosen.id,
               label: label(chosen.table),
               requested: chosen.status === 'awaiting_payment',
               orderNumbers: visitBill.orders
                    .filter((o) => o.status !== 'cancelled')
                    .map((o) => o.number),
               lines: visitBill.lines,
               totals: visitBill.totals,
               state: visitBill.state,
          }
     }

     const methodOf = new Map(
          (payments?.docs ?? []).map((p) => [relationId(p.invoice), p.method] as const),
     )
     const paid: PaidInvoice[] = invoices.docs.map((inv) => ({
          number: inv.number,
          label: label(inv.table),
          total: inv.total,
          method: methodOf.get(inv.id) ?? null,
          paidAt: inv.paidAt ?? inv.issuedAt,
     }))

     return { tables: list, bill, paid, rate: outlet.currency?.exchangeRate ?? 0 }
}
