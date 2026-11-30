/** The Categories page's filters live in the URL (?tab, ?q) — the shared list helpers + search. */
import { listHref, type ListQuery, parseListQuery } from '@/shared/lib/list-query'

import type { MenuCategory } from '../types'

export const CATEGORY_TABS = ['all', 'active', 'hidden'] as const
export type CategoryTab = (typeof CATEGORY_TABS)[number]
export type CategoriesQuery = ListQuery<CategoryTab>

export const parseCategoriesQuery = (params: Record<string, string | string[] | undefined>) =>
     parseListQuery(params, CATEGORY_TABS)

/** The page URL with some filters changed */
export const categoriesHref = (
     base: string,
     query: CategoriesQuery,
     change: Partial<CategoriesQuery>,
) => listHref(base, { ...query, ...change })

/** Search matches the name in any language (case-insensitive) */
export function matchesSearch(category: MenuCategory, q: string): boolean {
     if (!q) return true
     const needle = q.toLowerCase()
     return [category.name.en, category.name.km, category.name.zh].some((name) =>
          name?.toLowerCase().includes(needle),
     )
}

/** Categories for the current tab + search, and how many each tab would show (with the search) */
export function filterCategories(categories: MenuCategory[], query: CategoriesQuery) {
     const searched = categories.filter((c) => matchesSearch(c, query.q))
     const counts: Record<CategoryTab, number> = {
          all: searched.length,
          active: searched.filter((c) => c.status === 'active').length,
          hidden: searched.filter((c) => c.status === 'hidden').length,
     }
     const rows = query.tab === 'all' ? searched : searched.filter((c) => c.status === query.tab)
     return { rows, counts }
}
