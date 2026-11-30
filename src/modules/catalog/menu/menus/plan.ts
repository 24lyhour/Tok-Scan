/**
 * What saving a menu's "Categories in this menu" / "Tables" changes. Pure, so the rules are
 * tested: a category with no menus ticked is in EVERY menu; unticking it from one menu therefore
 * means "every other menu". A category may never end up in no menu at all (`orphans`).
 */

/** Stand-in id for a menu that is being created (replaced by the real id after saving it) */
export const NEW_MENU = 0

export function planCategoryMenus(
     categories: readonly { id: number; menus: readonly number[] }[],
     menuId: number,
     /** The restaurant's other menus */
     otherMenus: readonly number[],
     /** Categories ticked in the form */
     wanted: readonly number[],
) {
     const updates: { id: number; menus: number[] }[] = []
     const orphans: number[] = []
     for (const c of categories) {
          const want = wanted.includes(c.id)
          if (c.menus.length === 0) {
               // In every menu already: unticking keeps it in the others
               if (want) continue
               if (otherMenus.length === 0) orphans.push(c.id)
               else updates.push({ id: c.id, menus: [...otherMenus] })
               continue
          }
          const has = c.menus.includes(menuId)
          if (want && !has) updates.push({ id: c.id, menus: [...c.menus, menuId] })
          if (!want && has) {
               const rest = c.menus.filter((m) => m !== menuId)
               if (rest.length === 0) orphans.push(c.id)
               else updates.push({ id: c.id, menus: rest })
          }
     }
     return { updates, orphans }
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
