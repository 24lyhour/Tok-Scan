import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'
import { relationId } from '@/shared/lib/payload'

import { recipeCost, recipeMargin } from '../logic/stock'
import type { RecipeItemOption, RecipeRow } from '../types/recipe'

/**
 * The Recipes tab (Module 17 spec §3.8): every menu dish of the organization (by name), its recipe
 * and what it costs — recipe × the stock items' average cost — against its menu price. Read as the
 * signed-in user, filtered by tenant explicitly (Module 14 §5.2).
 */
export async function loadRecipes(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
): Promise<{ rows: RecipeRow[]; items: RecipeItemOption[] }> {
     const tenant = { tenant: { equals: organizationId } }
     const read = { pagination: false as const, depth: 0, user, overrideAccess: false }
     const [products, recipes, items] = await Promise.all([
          payload.find({ collection: 'products', where: tenant, sort: 'title', ...read }),
          payload.find({ collection: 'recipes', where: tenant, ...read }),
          payload.find({ collection: 'stock-items', where: tenant, sort: 'title', ...read }),
     ])
     const options: RecipeItemOption[] = items.docs.map((i) => ({
          id: i.id,
          name: i.name,
          baseUnit: i.baseUnit,
          averageCost: i.averageCost,
          archived: i.status === 'archived',
     }))
     const costOf = new Map(options.map((i) => [i.id, i.averageCost]))
     const recipeOf = new Map(
          recipes.docs.flatMap((r) => {
               const product = relationId(r.product)
               return product ? [[product, r] as const] : []
          }),
     )
     const rows: RecipeRow[] = products.docs.map((p) => {
          const lines = (recipeOf.get(p.id)?.lines ?? []).flatMap((l) => {
               const item = relationId(l.item)
               return item ? [{ item, quantity: l.quantity }] : []
          })
          const cost = recipeCost(
               lines.map((l) => ({ quantity: l.quantity, averageCost: costOf.get(l.item) ?? 0 })),
          )
          return {
               product: { id: p.id, name: p.name, price: p.price, draft: p.status === 'draft' },
               lines,
               cost,
               margin: recipeMargin(p.price, cost),
          }
     })
     return { rows, items: options }
}
