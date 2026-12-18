/** Stocktakes (Module 17 spec §3.7) — limits and values shared by the collection, validation, forms. */
export const STOCKTAKE_LIMITS = {
     note: 200,
     /** Items in one count (every item a location keeps) */
     lines: 1000,
     /** One counted quantity, in base units */
     quantityMax: 10_000_000,
} as const

/**
 * counting = open: staff enter what they find, saved as they go · completed = stock set to what was
 * counted (one `adjust` line per difference) · cancelled = closed without changing stock
 */
export const STOCKTAKE_STATUSES = ['counting', 'completed', 'cancelled'] as const
export type StocktakeStatus = (typeof STOCKTAKE_STATUSES)[number]
