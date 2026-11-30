import 'server-only'

import type { Payload } from 'payload'

import { relationId } from '@/shared/lib/payload'

import { inMenu, toDish } from '../menu/data'
import type { GuestMenuCategory } from '../types'

/**
 * The menu as guests see it: categories in their order, each with its ACTIVE dishes (drafts are
 * never shown; sold-out dishes are shown, flagged). Used by the guest QR page and the owner's
 * template preview. Only the active categories of the menus on now (null = no menus: all). Reads with
 * overrideAccess, always filtered by `tenant` (Module 14 §5.2).
 */
export async function loadGuestMenu(
     payload: Payload,
     organizationId: number,
     /** The menus on now (null = the restaurant has no menus: every category) */
     menuIds: number[] | null = null,
): Promise<GuestMenuCategory[]> {
     const tenant = { tenant: { equals: organizationId } }
     const [categories, dishes] = await Promise.all([
          payload.find({
               collection: 'categories',
               where: tenant,
               sort: 'sortOrder',
               pagination: false,
               depth: 0,
               overrideAccess: true,
          }),
          payload.find({
               collection: 'products',
               where: { ...tenant, status: { equals: 'active' } },
               sort: 'sortOrder',
               pagination: false,
               depth: 1,
               overrideAccess: true,
          }),
     ])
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
                    dishes: dishes.docs.filter((d) => relationId(d.category) === c.id).map(toDish),
               }))
               .filter((c) => c.dishes.length > 0)
     )
}
