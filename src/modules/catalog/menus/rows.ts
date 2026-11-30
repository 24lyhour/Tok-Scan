/** The menus table's rows: each menu + its categories count + whether guests see it now. Pure. */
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
     const live = menuNow(menus, clock).current?.id ?? null
     // Categories with no menu ticked are in every menu
     const everyMenu = categories.filter((c) => c.menus.length === 0).length
     const rows: MenuRow[] = menus.map((menu) => ({
          ...menu,
          categories:
               everyMenu +
               categories.filter((c) => c.menus.length > 0 && inMenu(c, menu.id)).length,
          live: menu.id === live,
          tables: tables.filter((t) => t.menu === menu.id).map((t) => t.label),
     }))
     return rows
}
