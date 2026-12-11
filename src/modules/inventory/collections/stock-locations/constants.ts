/**
 * Stock locations (Module 17 spec §3.2) — limits and values shared by the collection, validation
 * and forms. Plain data.
 */
export const STOCK_LOCATION_LIMITS = { name: 60, perOutlet: 20 } as const

/** active = in use · archived = kept for history (the stock ledger names it), hidden from lists */
export const STOCK_LOCATION_STATUSES = ['active', 'archived'] as const
export type StockLocationStatus = (typeof STOCK_LOCATION_STATUSES)[number]

/** What kind of place: the store room, the kitchen, the bar */
export const STOCK_LOCATION_KINDS = ['store', 'kitchen', 'bar'] as const
export type StockLocationKind = (typeof STOCK_LOCATION_KINDS)[number]
