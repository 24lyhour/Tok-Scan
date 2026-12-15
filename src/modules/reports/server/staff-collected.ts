import 'server-only'

import type { Payload } from 'payload'

import { moneyTaken, type TakenPayment } from '@/modules/staff/rules'
import { addDays, placeInShift } from '@/modules/tenancy/rules'
import type { Refund, User } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import {
     type CollectedLine,
     type MethodLine,
     methodLines,
     type PaymentLine,
     shiftToken,
} from '../logic/export-sheets'
import type { SummaryFilters } from '../logic/summary-filters'
import type { SummaryOutlet } from './sales-summary'

/** What payments and refunds have alike */
type Entry = Pick<Refund, 'outlet' | 'at' | 'by' | 'staff' | 'method' | 'amount'>

/**
 * Sales Reports → By staff → Collected (decided 2026-12-04): per person, the payments they confirmed
 * (each split part on its own) and the refunds they gave back, at these branches, in the business
 * days and shifts the report keeps (each placed by its own time, like the orders). Staff by their
 * staff account; the owner (no staff account) by name. Most taken first. Read as the signed-in
 * person (access rules apply). Also the period's payment methods (cash, KHQR, card…): what came in
 * and went back by each.
 */
export async function loadCollected(
     payload: Payload,
     /** null = tok-scan itself (the daily Telegram summary) */
     user: User | null,
     scope: { organizationId: number; outlets: readonly SummaryOutlet[]; filters: SummaryFilters },
): Promise<{ collected: CollectedLine[]; payments: PaymentLine[]; methods: MethodLine[] }> {
     const { organizationId, outlets, filters } = scope
     if (!outlets.length) return { collected: [], payments: [], methods: [] }
     const outletOf = new Map(outlets.map((o) => [o.id, o]))
     // Wide enough for any branch's business days; each entry is then kept by its own day
     const where = {
          tenant: { equals: organizationId },
          outlet: { in: outlets.map((o) => o.id) },
          at: {
               greater_than_equal: new Date(`${filters.from}T00:00:00+07:00`).toISOString(),
               less_than: new Date(`${addDays(filters.to, 2)}T00:00:00+07:00`).toISOString(),
          },
     }
     const read = user
          ? ({ pagination: false, depth: 0, user, overrideAccess: false } as const)
          : ({ pagination: false, depth: 0, overrideAccess: true } as const)
     const [payments, refunds] = await Promise.all([
          payload.find({
               collection: 'payments',
               where: { ...where, status: { equals: 'paid' } },
               select: {
                    outlet: true,
                    invoice: true,
                    number: true,
                    at: true,
                    by: true,
                    staff: true,
                    method: true,
                    amount: true,
               },
               sort: 'at',
               ...read,
          }),
          payload.find({
               collection: 'refunds',
               where,
               select: {
                    outlet: true,
                    invoice: true,
                    number: true,
                    at: true,
                    by: true,
                    staff: true,
                    method: true,
                    amount: true,
               },
               sort: 'at',
               ...read,
          }),
     ])

     // Kept: in the report's business days and shifts — with its day and branch
     const placeOf = (e: Entry) => {
          const branch = outletOf.get(relationId(e.outlet) ?? 0)
          if (!branch) return null
          const placed = placeInShift(Date.parse(e.at), branch.shifts)
          if (placed.businessDay < filters.from || placed.businessDay > filters.to) return null
          if (filters.shifts && !filters.shifts.includes(shiftToken(placed.shift))) return null
          return { day: placed.businessDay, branch: branch.name }
     }
     const kept = (e: Entry) => placeOf(e) !== null
     // Staff by their account (a renamed person stays one line, under their latest name)
     const keyOf = (e: Entry) => {
          const staff = relationId(e.staff)
          return staff ? `staff:${staff}` : `name:${e.by}`
     }
     const people = new Map<string, { name: string; payments: TakenPayment[]; refunds: Entry[] }>()
     const personOf = (e: Entry) => {
          const key = keyOf(e)
          const person = people.get(key) ?? { name: e.by, payments: [], refunds: [] }
          person.name = e.by || person.name
          people.set(key, person)
          return person
     }
     for (const p of payments.docs) {
          if (!kept(p)) continue
          personOf(p).payments.push({
               invoice: relationId(p.invoice) ?? 0,
               method: p.method,
               amount: p.amount,
          })
     }
     for (const r of refunds.docs) {
          if (kept(r)) personOf(r).refunds.push(r)
     }
     const collected = [...people.values()]
          .map((p) => ({ name: p.name, ...moneyTaken(p.payments, p.refunds) }))
          .sort((a, b) => b.net - a.net || a.name.localeCompare(b.name))

     // Each payment and refund on its own line: its invoice, table (or Takeaway / Dine-in) and who
     const keptPayments = payments.docs.filter(kept)
     const keptRefunds = refunds.docs.filter(kept)
     const invoiceIds = [
          ...new Set([...keptPayments, ...keptRefunds].flatMap((d) => relationId(d.invoice) ?? [])),
     ]
     const invoices = invoiceIds.length
          ? (
                 await payload.find({
                      collection: 'invoices',
                      where: { tenant: { equals: organizationId }, id: { in: invoiceIds } },
                      select: { number: true, table: true, orders: true },
                      ...read,
                 })
            ).docs
          : []
     const tableIds = [...new Set(invoices.flatMap((i) => relationId(i.table) ?? []))]
     const orderIds = invoices.flatMap((i) => (i.table ? [] : (relationId(i.orders?.[0]) ?? [])))
     const [tables, orders] = await Promise.all([
          tableIds.length
               ? payload.find({
                      collection: 'tables',
                      where: { id: { in: tableIds } },
                      select: { label: true },
                      ...read,
                 })
               : { docs: [] },
          orderIds.length
               ? payload.find({
                      collection: 'orders',
                      where: { id: { in: orderIds } },
                      select: { type: true },
                      ...read,
                 })
               : { docs: [] },
     ])
     const labelOf = new Map(tables.docs.map((t) => [t.id, t.label]))
     const typeOf = new Map(orders.docs.map((o) => [o.id, o.type]))
     const invoiceOf = new Map(invoices.map((i) => [i.id, i]))
     const line = (
          kind: PaymentLine['kind'],
          e: Entry & { invoice: unknown; number: string },
     ): PaymentLine => {
          const place = placeOf(e)!
          const invoice = invoiceOf.get(relationId(e.invoice as number) ?? 0)
          return {
               day: place.day,
               branch: place.branch,
               at: Date.parse(e.at),
               kind,
               number: e.number,
               invoice: invoice?.number ?? '',
               table: labelOf.get(relationId(invoice?.table) ?? 0) ?? '',
               eatIn:
                    !!invoice &&
                    !invoice.table &&
                    typeOf.get(relationId(invoice.orders?.[0]) ?? 0) === 'dine_in',
               method: e.method,
               amount: kind === 'refund' ? -e.amount : e.amount,
               takenBy: e.by,
          }
     }
     const paymentLines = [
          ...keptPayments.map((p) => line('payment', p)),
          ...keptRefunds.map((r) => line('refund', r)),
     ].sort((a, b) => a.at - b.at)
     // Sales Reports → Payment methods (decided 2026-12-07): the same payments and refunds, per method
     const methods = methodLines(keptPayments, keptRefunds)
     return { collected, payments: paymentLines, methods }
}
