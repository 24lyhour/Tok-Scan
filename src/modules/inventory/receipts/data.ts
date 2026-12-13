import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import type { ReceiptRow, ReceiveItemOption } from '../types/receipt'
import type { StockLocationOption } from '../types/stock'

/** The latest deliveries the Receive tab lists (paged in the table) */
const SHOWN = 500

/**
 * The Receive tab: this branch's latest deliveries, its locations and the organization's items in
 * use (archived ones only to name old lines) — read as the signed-in user, tenant and outlet
 * filtered explicitly (Module 14 §5.2).
 */
export async function loadReceipts(
     payload: Payload,
     user: OrgContext['user'],
     scope: { organizationId: number; outletId: number },
): Promise<{
     receipts: ReceiptRow[]
     locations: StockLocationOption[]
     items: ReceiveItemOption[]
}> {
     const branch = { tenant: { equals: scope.organizationId }, outlet: { equals: scope.outletId } }
     const read = { pagination: false as const, depth: 0, user, overrideAccess: false }
     const [receipts, locations, items] = await Promise.all([
          payload.find({
               collection: 'stock-receipts',
               where: branch,
               sort: '-receivedAt',
               limit: SHOWN,
               ...read,
          }),
          payload.find({
               collection: 'stock-locations',
               where: { ...branch, status: { not_equals: 'archived' } },
               sort: 'createdAt',
               ...read,
          }),
          payload.find({
               collection: 'stock-items',
               where: { tenant: { equals: scope.organizationId } },
               sort: 'title',
               ...read,
          }),
     ])
     return {
          receipts: receipts.docs.map((r) => ({
               id: r.id,
               number: r.number,
               receivedAt: r.receivedAt,
               location: relationId(r.location) ?? 0,
               supplier: r.supplier ?? null,
               invoiceRef: r.invoiceRef ?? null,
               total: r.total,
               by: r.by,
               lines: (r.lines ?? []).map((l) => ({
                    item: relationId(l.item) ?? 0,
                    quantity: l.quantity,
                    cost: l.cost,
                    baseQuantity: l.baseQuantity,
                    buyUnit: l.buyUnit ?? null,
               })),
          })),
          locations: locations.docs.map((l) => ({ id: l.id, name: l.name })),
          items: items.docs.map((i) => ({
               id: i.id,
               name: i.name,
               baseUnit: i.baseUnit,
               buyUnit: i.buyUnit ?? null,
               buyFactor: i.buyFactor,
               averageCost: i.averageCost,
               // Not offered to receive: archived, or not kept at this outlet (Available in) — still
               // named on past receipts
               archived:
                    i.status === 'archived' ||
                    !(i.outlets ?? []).some((o) => relationId(o) === scope.outletId),
          })),
     }
}
