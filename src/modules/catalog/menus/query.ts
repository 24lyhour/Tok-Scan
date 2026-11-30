/** The Menus page's filters live in the URL (?tab, ?q) — the shared list helpers + search. */
import { listHref, type ListQuery, parseListQuery } from '@/shared/lib/list-query'

import type { MenuSummary } from '../types'

/** live = guests see it now · off = not now */
export const MENU_LIST_TABS = ['all', 'live', 'off'] as const
export type MenuListTab = (typeof MENU_LIST_TABS)[number]
export type MenusQuery = ListQuery<MenuListTab>

/** One row: the menu + how many categories it has + whether guests see it now */
export type MenuRow = MenuSummary & {
     categories: number
     live: boolean
     /** Labels of this branch's tables that always show this menu */
     tables: string[]
}

export const parseMenusQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery(params, MENU_LIST_TABS)

export const menusHref = (base: string, query: MenusQuery, change: Partial<MenusQuery>) =>
     listHref(base, { ...query, ...change })

/** Rows for the current tab + search, and how many each tab shows (with the search) */
export function filterMenus(rows: MenuRow[], query: MenusQuery) {
     const needle = query.q.toLowerCase()
     const searched = needle
          ? rows.filter((r) =>
                 [r.name.en, r.name.km, r.name.zh].some((n) => n?.toLowerCase().includes(needle)),
            )
          : rows
     const counts: Record<MenuListTab, number> = {
          all: searched.length,
          live: searched.filter((r) => r.live).length,
          off: searched.filter((r) => !r.live).length,
     }
     const shown =
          query.tab === 'all' ? searched : searched.filter((r) => r.live === (query.tab === 'live'))
     return { rows: shown, counts }
}
