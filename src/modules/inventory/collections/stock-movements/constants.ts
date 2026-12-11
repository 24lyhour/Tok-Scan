/** The stock ledger (Module 17 spec §3.3) — values shared by the collection, server and texts. Plain data. */

/**
 * Why stock moved: opening (first stock of an item at a location) · adjust (a correction or a count,
 * + or −) · waste (thrown away, −) · receive (goods received, +) · sale / sale_return (a dish sold /
 * voided, phase 3) · transfer_out / transfer_in (phase 2)
 */
export const STOCK_MOVEMENT_KINDS = [
     'opening',
     'adjust',
     'waste',
     'receive',
     'sale',
     'sale_return',
     'transfer_out',
     'transfer_in',
] as const
export type StockMovementKind = (typeof STOCK_MOVEMENT_KINDS)[number]

export const STOCK_MOVEMENT_LIMITS = {
     reason: 200,
     /** One movement, in base units */
     quantityMax: 10_000_000,
} as const
