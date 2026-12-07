import 'server-only'

import type { Payload } from 'payload'

import {
     type GuestMenuCategory,
     loadGuestMenu,
     loadMenus,
     type MenuDish,
     menuForTable,
     type MenuNow,
     type MenuSummary,
     restaurantClock,
} from '@/modules/catalog'
import type { Table } from '@/payload-types'
import { relationId } from '@/shared/lib/payload'

export type TableMenu = {
     menus: MenuSummary[]
     now: MenuNow<MenuSummary>
     categories: GuestMenuCategory[]
     /** Every dish guests at this table can see right now, by id */
     dishes: Map<number, MenuDish>
}

/**
 * The menu guests at this table see right now — the table's own menu, or the menus on now — the
 * SAME rules for what the guest page shows and what "Send order" accepts.
 */
export async function loadTableMenu(
     payload: Payload,
     organizationId: number,
     table: Pick<Table, 'menu' | 'outlet'>,
): Promise<TableMenu> {
     const menus = await loadMenus(payload, organizationId)
     const now = menuForTable(menus, relationId(table.menu) ?? null, restaurantClock())
     const categories = await loadGuestMenu(
          payload,
          organizationId,
          menus.length > 0 ? now.current.map((m) => m.id) : null,
          // The table's branch: its prices and sold-out dishes
          relationId(table.outlet) ?? null,
     )
     const dishes = new Map(categories.flatMap((c) => c.dishes.map((d) => [d.id, d] as const)))
     return { menus, now, categories, dishes }
}

/**
 * What staff can sell at the POS (staff order pad, "Send to kitchen"): every dish on any of the
 * restaurant's menus, whatever the time or the table's own menu — the cashier sells what the
 * customer asks for (a breakfast dish after 11:00, a counter order with no table). Hidden
 * categories and sold-out dishes stay out. The SAME list for what the pad shows and what it
 * accepts.
 */
export async function loadStaffMenu(
     payload: Payload,
     organizationId: number,
     /** The branch the POS is at: its prices and sold-out dishes */
     outletId: number,
): Promise<Pick<TableMenu, 'categories' | 'dishes'>> {
     const menus = await loadMenus(payload, organizationId)
     const categories = await loadGuestMenu(
          payload,
          organizationId,
          menus.length > 0 ? menus.map((m) => m.id) : null,
          outletId,
     )
     const dishes = new Map(categories.flatMap((c) => c.dishes.map((d) => [d.id, d] as const)))
     return { categories, dishes }
}
