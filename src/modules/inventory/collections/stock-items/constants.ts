/**
 * Stock items (Module 17 spec §3.1) — limits and values shared by the collection, validation and
 * forms. Plain data.
 */
export const STOCK_ITEM_LIMITS = {
     name: 80,
     sku: 40,
     buyUnit: 40,
     /** Base units per buying unit (a 25 kg sack = 25 000 g) */
     buyFactorMax: 1_000_000,
     /** USD for one buying unit */
     costMax: 100_000,
     /** A low-stock line, in base units */
     minLevelMax: 10_000_000,
} as const

/** active = in use · archived = kept for history (the stock ledger names it), hidden from lists */
export const STOCK_ITEM_STATUSES = ['active', 'archived'] as const
export type StockItemStatus = (typeof STOCK_ITEM_STATUSES)[number]

/** The unit stock is counted in: grams, millilitres, pieces (decided 2026-12-11: spec §3) */
export const STOCK_UNITS = ['g', 'ml', 'piece'] as const
export type StockUnit = (typeof STOCK_UNITS)[number]

/** How the list groups items */
export const STOCK_GROUPS = [
     'meat_fish',
     'vegetables',
     'dry_goods',
     'dairy',
     'drinks',
     'packaging',
     'other',
] as const
export type StockGroup = (typeof STOCK_GROUPS)[number]
