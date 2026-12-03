import { APP_ROUTES } from '@/shared/config/app-routes'

/** Which tables the POS list shows (guide p.14: All / To pay / Dining) */
export const POS_FILTERS = ['all', 'pay', 'dining'] as const
export type PosFilter = (typeof POS_FILTERS)[number]

export const isPosFilter = (v: unknown): v is PosFilter => POS_FILTERS.includes(v as PosFilter)

/**
 * A POS address: the chosen visit or table, the order pad open, the table filter — browser-safe,
 * for links on the page and after an order is sent.
 */
export function posHref(at: {
     visit?: number
     table?: number
     /** "New order": the order pad with the table optional */
     newOrder?: boolean
     add?: boolean
     show?: PosFilter
}): string {
     const query = new URLSearchParams()
     if (at.visit) query.set('visit', String(at.visit))
     if (at.table) query.set('table', String(at.table))
     if (at.newOrder) query.set('new', '1')
     if (at.add) query.set('add', '1')
     if (at.show && at.show !== 'all') query.set('show', at.show)
     const q = query.toString()
     return q ? `${APP_ROUTES.pos}?${q}` : APP_ROUTES.pos
}
