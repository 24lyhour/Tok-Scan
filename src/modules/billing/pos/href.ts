import { APP_ROUTES } from '@/shared/config/app-routes'

/**
 * A POS address (browser-safe, for links and after an order is sent): the chosen visit, or a free
 * table; none = a new sale with no table. `pay` opens Take payment on the visit's bill.
 */
export function posHref(at: { visit?: number; table?: number; pay?: boolean } = {}): string {
     const query = new URLSearchParams()
     if (at.visit) query.set('visit', String(at.visit))
     else if (at.table) query.set('table', String(at.table))
     if (at.pay && at.visit) query.set('pay', '1')
     const q = query.toString()
     return q ? `${APP_ROUTES.pos}?${q}` : APP_ROUTES.pos
}
