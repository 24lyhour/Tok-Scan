/**
 * The cash drawer (guide p.14 "Drawer: $412.50", p.12 "each outlet has a Cash drawer"): one row
 * per time the branch's drawer is opened and closed again (a till session). One drawer per branch
 * in this version; several counters come later.
 */
export const DRAWER_STATUSES = ['open', 'closed'] as const
export type DrawerStatus = (typeof DRAWER_STATUSES)[number]

export const DRAWER_LIMITS = {
     /** The most cash (USD) in a drawer, a pay in / out, or a count */
     amount: 100_000,
     /** The most Riel counted */
     riel: 1_000_000_000,
     /** A dollar float above this gets a "is this Riel?" warning (still allowed) */
     floatWarn: 500,
     note: 200,
} as const
