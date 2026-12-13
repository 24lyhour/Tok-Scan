import 'server-only'

import type { Payload } from 'payload'

import { availableIn } from '@/modules/core/payload'
import { relationId } from '@/shared/lib/payload'

import { atBranch, type BranchOverride } from '../menu/branch-prices'
import { inMenu, toDish } from '../menu/data'
import type { GuestMenuCategory } from '../types'

/**
 * The menu as guests see it: categories in their order, each with its ACTIVE dishes (drafts are
 * never shown; sold-out dishes are shown, flagged). Used by the guest QR page and the owner's
 * template preview. Only the active categories of the menus on now (null = no menus: all). With a
 * branch: its prices and its sold-out dishes (decided 2026-12-07) — the guest menu, the POS and the
 * orders all read this, so a bill charges the branch's price. Only what the branch has: categories
 * and dishes ticked for it (Available in, decided 2026-12-13). Reads with overrideAccess, always
 * filtered by `tenant` (Module 14 §5.2).
 */
export async function loadGuestMenu(
     payload: Payload,
     organizationId: number,
     /** The menus on now (null = the restaurant has no menus: every category) */
     menuIds: number[] | null = null,
     /** The branch whose prices and sold-out dishes apply (none = the menu as set) */
     outletId: number | null = null,
): Promise<GuestMenuCategory[]> {
     const tenant = { tenant: { equals: organizationId } }
     const here = outletId === null ? {} : availableIn(outletId)
     const [categories, dishes, overrides] = await Promise.all([
          payload.find({
               collection: 'categories',
               where: { ...tenant, ...here },
               sort: 'sortOrder',
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'products',
               where: { ...tenant, ...here, status: { equals: 'active' } },
               sort: 'sortOrder',
               pagination: false,
               depth: 1,
               overrideAccess: true,
          }),
          outletId === null
               ? null
               : payload.find({
                      collection: 'outlet-product-overrides',
                      where: { ...tenant, outlet: { equals: outletId } },
                      select: { product: true, price: true, soldOut: true },
                      pagination: false,
                      depth: 0,
                      overrideAccess: true,
                 }),
     ])
     const overrideOf = new Map<number, BranchOverride>(
          (overrides?.docs ?? []).map((o) => [
               relationId(o.product) ?? 0,
               { price: o.price ?? null, soldOut: o.soldOut ?? false },
          ]),
     )
     return (
          categories.docs
               // A hidden category (and its products) isn't on the guest menu
               .filter((c) => c.status !== 'hidden')
               // Only the categories of the menus on now (ticked on the category)
               .filter((c) => {
                    if (menuIds === null) return true
                    const menus = (c.menus ?? []).map((m) => relationId(m))
                    return menuIds.some((id) =>
                         inMenu({ menus: menus.filter((m): m is number => m !== undefined) }, id),
                    )
               })
               .map((c) => ({
                    id: c.id,
                    name: c.name,
                    dishes: dishes.docs
                         .filter((d) => relationId(d.category) === c.id)
                         .map((d) => atBranch(toDish(d), overrideOf.get(d.id))),
               }))
               .filter((c) => c.dishes.length > 0)
     )
}
