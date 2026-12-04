import 'server-only'

import type { Payload } from 'payload'

import { moneyTaken, type TakenPayment } from '@/modules/staff/rules'
import { addDays, placeInShift } from '@/modules/tenancy/rules'
import type { Refund, User } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

import { type CollectedLine, shiftToken } from '../logic/export-sheets'
import type { SummaryFilters } from '../logic/summary-filters'
import type { SummaryOutlet } from './sales-summary'

/** What payments and refunds have alike */
type Entry = Pick<Refund, 'outlet' | 'at' | 'by' | 'staff' | 'method' | 'amount'>

/**
 * Sales Reports → By staff → Collected (decided 2026-12-04): per person, the payments they confirmed
 * (each split part on its own) and the refunds they gave back, at these branches, in the business
 * days and shifts the report keeps (each placed by its own time, like the orders). Staff by their
 * staff account; the owner (no staff account) by name. Most taken first. Read as the signed-in
 * person (access rules apply).
 */
export async function loadCollected(
     payload: Payload,
     user: User,
     scope: { organizationId: number; outlets: readonly SummaryOutlet[]; filters: SummaryFilters },
): Promise<CollectedLine[]> {
     const { organizationId, outlets, filters } = scope
     if (!outlets.length) return []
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
     const read = { pagination: false, depth: 0, user, overrideAccess: false } as const
     const [payments, refunds] = await Promise.all([
          payload.find({
               collection: 'payments',
               where: { ...where, status: { equals: 'paid' } },
               select: {
                    outlet: true,
                    invoice: true,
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

     const kept = (e: Entry) => {
          const branch = outletOf.get(relationId(e.outlet) ?? 0)
          if (!branch) return false
          const placed = placeInShift(Date.parse(e.at), branch.shifts)
          if (placed.businessDay < filters.from || placed.businessDay > filters.to) return false
          return !filters.shifts || filters.shifts.includes(shiftToken(placed.shift))
     }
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
     return [...people.values()]
          .map((p) => ({ name: p.name, ...moneyTaken(p.payments, p.refunds) }))
          .sort((a, b) => b.net - a.net || a.name.localeCompare(b.name))
}
