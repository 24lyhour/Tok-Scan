/**
 * The Menu page's filters live in the URL (?menu, ?category, ?tab, ?q, ?outlets=all) — parsed here,
 * plain and testable. `everywhere`: every outlet's categories and dishes, not only this outlet's.
 */
export const MENU_TABS = ['all', 'active', 'soldOut', 'draft'] as const
export type MenuTab = (typeof MENU_TABS)[number]

export type MenuQuery = {
     menu: number | null
     category: number | null
     tab: MenuTab
     q: string
     everywhere: boolean
}

const isMenuTab = (value: unknown): value is MenuTab => MENU_TABS.some((t) => t === value)

type Params = Record<string, string | string[] | undefined>
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

const positiveId = (v: string | string[] | undefined) => {
     const n = Number(first(v))
     return Number.isInteger(n) && n > 0 ? n : null
}

export function parseMenuQuery(params: Params): MenuQuery {
     const tab = first(params.tab)
     return {
          menu: positiveId(params.menu),
          category: positiveId(params.category),
          tab: isMenuTab(tab) ? tab : 'all',
          q: (first(params.q) ?? '').trim().slice(0, 80),
          everywhere: first(params.outlets) === 'all',
     }
}

/** The page URL with some filters changed (null removes one) */
export function menuHref(base: string, query: MenuQuery, change: Partial<MenuQuery>): string {
     const next = { ...query, ...change }
     const params = new URLSearchParams()
     if (next.menu) params.set('menu', String(next.menu))
     if (next.category) params.set('category', String(next.category))
     if (next.tab !== 'all') params.set('tab', next.tab)
     if (next.q) params.set('q', next.q)
     if (next.everywhere) params.set('outlets', 'all')
     const search = params.toString()
     return search ? `${base}?${search}` : base
}
