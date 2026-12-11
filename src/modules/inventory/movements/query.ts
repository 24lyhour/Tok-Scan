import { STOCK_MOVEMENT_KINDS } from '../collections/stock-movements/constants'

/** Ledger lines per page */
export const MOVEMENTS_PER_PAGE = 50

/** The tabs: every line, or one kind */
export const MOVEMENT_TABS = ['all', ...STOCK_MOVEMENT_KINDS] as const
export type MovementTab = (typeof MOVEMENT_TABS)[number]

export type MovementsFilter = {
     tab: MovementTab
     q: string
     location: number | null
     item: number | null
     page: number
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const positive = (v: string | undefined) => {
     const n = Number(v)
     return Number.isInteger(n) && n > 0 ? n : null
}

/** The page's address → its filter (anything unknown ignored) */
export function parseMovementsFilter(
     params: Record<string, string | string[] | undefined>,
): MovementsFilter {
     const tab = first(params.tab)
     return {
          tab: MOVEMENT_TABS.find((t) => t === tab) ?? 'all',
          q: (first(params.q) ?? '').trim().slice(0, 80),
          location: positive(first(params.location)),
          item: positive(first(params.item)),
          page: positive(first(params.page)) ?? 1,
     }
}
