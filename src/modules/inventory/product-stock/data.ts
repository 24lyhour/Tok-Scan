import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import { portionsLeft, roundQty } from '../logic/stock'
import type { ProductStockRow } from '../types/product-stock'

/**
 * Inventory → Products: every dish of the organization and how many portions this branch can still
 * make — its recipe against what the branch's sales location has (where a served order takes its
 * stock, spec §4.4). Low = one of its items is at or below its low level in the branch (as on the
 * Stock tab). Read as the signed-in user, tenant and outlet filtered explicitly (Module 14 §5.2).
 */
export async function loadProductStock(
     payload: Payload,
     user: OrgContext['user'],
     scope: { organizationId: number; outletId: number },
): Promise<{ rows: ProductStockRow[]; salesLocation: string | null }> {
     const tenant = { tenant: { equals: scope.organizationId } }
     const branch = { ...tenant, outlet: { equals: scope.outletId } }
     const read = { pagination: false as const, depth: 0, user, overrideAccess: false }
     const [products, categories, recipes, items, locations, levels] = await Promise.all([
          payload.find({
               collection: 'products',
               where: tenant,
               sort: 'title',
               select: { name: true, category: true, status: true, photo: true },
               ...read,
               // The photo's address only (the dish's thumbnail)
               depth: 1,
               populate: { media: { url: true } },
          }),
          payload.find({
               collection: 'categories',
               where: tenant,
               select: { name: true },
               ...read,
          }),
          payload.find({ collection: 'recipes', where: tenant, ...read }),
          payload.find({
               collection: 'stock-items',
               where: tenant,
               select: { name: true, baseUnit: true, minLevel: true },
               ...read,
          }),
          payload.find({
               collection: 'stock-locations',
               where: {
                    ...branch,
                    salesDefault: { equals: true },
                    status: { not_equals: 'archived' },
               },
               limit: 1,
               ...read,
          }),
          payload.find({ collection: 'stock-levels', where: branch, ...read }),
     ])
     const sales = locations.docs[0] ?? null
     const atSales = new Map<number, number>()
     const inBranch = new Map<number, number>()
     for (const l of levels.docs) {
          const item = relationId(l.item)
          if (!item) continue
          inBranch.set(item, roundQty((inBranch.get(item) ?? 0) + l.quantity))
          if (sales && relationId(l.location) === sales.id) atSales.set(item, l.quantity)
     }
     const itemOf = new Map(items.docs.map((i) => [i.id, i]))
     const isLow = (id: number) => {
          const min = itemOf.get(id)?.minLevel
          return min != null && (inBranch.get(id) ?? 0) <= min
     }
     const categoryOf = new Map(categories.docs.map((c) => [c.id, c.name]))
     const recipeOf = new Map(
          recipes.docs.flatMap((r) => {
               const product = relationId(r.product)
               const lines = (r.lines ?? []).flatMap((l) => {
                    const item = relationId(l.item)
                    return item ? [{ item, quantity: l.quantity }] : []
               })
               return product ? [[product, lines] as const] : []
          }),
     )
     const rows: ProductStockRow[] = products.docs.map((p) => {
          const lines = recipeOf.get(p.id) ?? []
          const left = portionsLeft(lines, atSales)
          const limit = left ? itemOf.get(left.limit) : undefined
          const category = relationId(p.category)
          return {
               product: {
                    id: p.id,
                    name: p.name,
                    draft: p.status === 'draft',
                    photo: typeof p.photo === 'object' ? (p.photo?.url ?? null) : null,
               },
               category: (category != null && categoryOf.get(category)) || null,
               portions: left?.portions ?? null,
               limit:
                    left && limit
                         ? {
                                name: limit.name,
                                baseUnit: limit.baseUnit,
                                onHand: atSales.get(left.limit) ?? 0,
                           }
                         : null,
               low: lines.some((l) => isLow(l.item)),
          }
     })
     return { rows, salesLocation: sales?.name ?? null }
}
