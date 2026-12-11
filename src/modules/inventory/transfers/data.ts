import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import type { StockItemOption, StockOnHand } from '../types/stock'
import type { TransferRow, TransfersData } from '../types/transfer'

/** The latest transfers the tab lists (paged in the table) */
const SHOWN = 500

/**
 * The Transfers tab: what this branch sent or was sent (newest first), every location of the
 * organization with its branch (where a transfer can go; archived ones only to name old lines), the
 * items, and this branch's stock per location (the form shows what is there). Read as the
 * signed-in user, tenant and outlet filtered explicitly (Module 14 §5.2).
 */
export async function loadTransfers(
     payload: Payload,
     user: OrgContext['user'],
     scope: { organizationId: number; outletId: number },
): Promise<TransfersData & { items: StockItemOption[] }> {
     const tenant = { tenant: { equals: scope.organizationId } }
     const read = { pagination: false as const, depth: 0, user, overrideAccess: false }
     const [transfers, locations, outlets, items, levels] = await Promise.all([
          payload.find({
               collection: 'stock-transfers',
               where: {
                    ...tenant,
                    or: [
                         { outlet: { equals: scope.outletId } },
                         { toOutlet: { equals: scope.outletId } },
                    ],
               },
               sort: '-sentAt',
               limit: SHOWN,
               ...read,
          }),
          payload.find({
               collection: 'stock-locations',
               where: tenant,
               sort: 'createdAt',
               ...read,
          }),
          payload.find({ collection: 'outlets', where: tenant, select: { name: true }, ...read }),
          payload.find({ collection: 'stock-items', where: tenant, sort: 'title', ...read }),
          payload.find({
               collection: 'stock-levels',
               where: { ...tenant, outlet: { equals: scope.outletId } },
               ...read,
          }),
     ])
     const outletName = new Map(outlets.docs.map((o) => [o.id, o.name]))
     const onHand: StockOnHand = {}
     for (const l of levels.docs) {
          const item = relationId(l.item)
          const location = relationId(l.location)
          if (item && location) onHand[item] = { ...onHand[item], [location]: l.quantity }
     }
     return {
          transfers: transfers.docs.map((t): TransferRow => {
               const fromOutlet = relationId(t.outlet)
               const toOutlet = relationId(t.toOutlet)
               return {
                    id: t.id,
                    number: t.number,
                    status: t.status,
                    direction:
                         fromOutlet === toOutlet
                              ? 'here'
                              : fromOutlet === scope.outletId
                                ? 'out'
                                : 'in',
                    from: relationId(t.from) ?? 0,
                    to: relationId(t.to) ?? 0,
                    lines: (t.lines ?? []).map((l) => ({
                         item: relationId(l.item) ?? 0,
                         sent: l.sent,
                         received: l.received ?? null,
                    })),
                    note: t.note ?? null,
                    sentAt: t.sentAt,
                    by: t.by,
                    receivedAt: t.receivedAt ?? null,
                    receivedBy: t.receivedBy ?? null,
               }
          }),
          locations: locations.docs.flatMap((l) => {
               const outlet = relationId(l.outlet)
               return outlet
                    ? [
                           {
                                id: l.id,
                                name: l.name,
                                outlet: { id: outlet, name: outletName.get(outlet) ?? '' },
                                here: outlet === scope.outletId,
                                archived: l.status === 'archived',
                           },
                      ]
                    : []
          }),
          onHand,
          items: items.docs.map((i) => ({
               id: i.id,
               name: i.name,
               baseUnit: i.baseUnit,
               averageCost: i.averageCost,
               minLevel: i.minLevel ?? null,
          })),
     }
}
