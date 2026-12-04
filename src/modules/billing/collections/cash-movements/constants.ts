/** Cash put into the drawer (change from the bank) or taken out (ice from the market) */
export const MOVEMENT_KINDS = ['in', 'out'] as const
export type MovementKind = (typeof MOVEMENT_KINDS)[number]

export const MOVEMENT_LIMITS = { reason: 120 } as const

/**
 * The two cash currencies in a Cambodian drawer, kept apart (decision 2026-12-03): dollars and
 * Riel are counted separately, so the drawer knows how many of each it should hold
 */
export const CASH_CURRENCIES = ['USD', 'KHR'] as const
export type CashCurrency = (typeof CASH_CURRENCIES)[number]
