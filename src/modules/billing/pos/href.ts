import { APP_ROUTES } from '@/shared/config/app-routes'

/** The panels that slide in from the right over the POS */
export const POS_PANELS = ['drawer', 'takeaway', 'dining', 'earlier'] as const
export type PosPanel = (typeof POS_PANELS)[number]

/** `panel=…` from the address, if it is one of ours */
export const posPanelOf = (v: string | string[] | undefined): PosPanel | null =>
     POS_PANELS.find((p) => p === v) ?? null

/**
 * A POS address (browser-safe, for links and after an order is sent): the chosen visit, or a free
 * table; none = a new sale with no table. `pay` opens Take payment on the visit's bill; `panel`
 * opens the cash drawer / takeaway / dining / earlier days list over it; `paid` (an invoice number)
 * shows "Paid" with Print receipt, just after a payment.
 */
export function posHref(
     at: { visit?: number; table?: number; pay?: boolean; panel?: PosPanel; paid?: string } = {},
): string {
     const query = new URLSearchParams()
     if (at.visit) query.set('visit', String(at.visit))
     else if (at.table) query.set('table', String(at.table))
     if (at.pay && at.visit) query.set('pay', '1')
     if (at.panel) query.set('panel', at.panel)
     if (at.paid) query.set('paid', at.paid)
     const q = query.toString()
     return q ? `${APP_ROUTES.pos}?${q}` : APP_ROUTES.pos
}
