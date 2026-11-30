/**
 * What saving a menu's "Categories in this menu" / "Tables" changes. Pure, so the rules are
 * tested. Membership is explicit: a category is in exactly the menus ticked on it.
 */

/** Stand-in id for a menu that is being created (replaced by the real id after saving it) */
export const NEW_MENU = 0

export function planCategoryMenus(
     categories: readonly { id: number; menus: readonly number[] }[],
     menuId: number,
     /** Categories ticked in the form */
     wanted: readonly number[],
) {
     return categories.flatMap((c): { id: number; menus: number[] }[] => {
          const want = wanted.includes(c.id)
          const has = c.menus.includes(menuId)
          if (want && !has) return [{ id: c.id, menus: [...c.menus, menuId] }]
          // May leave it in no menu: then it is "Not in any menu" (hidden from guests)
          if (!want && has) return [{ id: c.id, menus: c.menus.filter((m) => m !== menuId) }]
          return []
     })
}

/** Tables to point at this menu, and tables to free (they had it, now unticked) */
export function planTableMenus(
     tables: readonly { id: number; menu: number | null }[],
     menuId: number,
     wanted: readonly number[],
): { id: number; menu: number | null }[] {
     return tables.flatMap((t): { id: number; menu: number | null }[] => {
          const want = wanted.includes(t.id)
          if (want && t.menu !== menuId) return [{ id: t.id, menu: menuId }]
          if (!want && t.menu === menuId) return [{ id: t.id, menu: null }]
          return []
     })
}
