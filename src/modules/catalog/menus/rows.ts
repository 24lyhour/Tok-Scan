/** The menus table's rows: each menu + its categories + whether guests see it now. Pure. */
import { inMenu } from '../menu/data'
import { type Clock, menuNow } from '../menu/schedule'
import type { MenuCategory, MenuSummary, MenuTable } from '../types'
import type { MenuRow } from './query'

export function menuRows(
     menus: MenuSummary[],
     categories: MenuCategory[],
     clock: Clock,
     tables: MenuTable[] = [],
) {
     const live = new Set(menuNow(menus, clock).current.map((m) => m.id))
     const rows: MenuRow[] = menus.map((menu) => ({
          ...menu,
          // Categories guests see in this menu (hidden ones don't count)
          categories: categories.filter((c) => c.status !== 'hidden' && inMenu(c, menu.id)).length,
          live: live.has(menu.id),
          tables: tables.filter((t) => t.menu === menu.id).map((t) => t.label),
     }))
     return rows
}
