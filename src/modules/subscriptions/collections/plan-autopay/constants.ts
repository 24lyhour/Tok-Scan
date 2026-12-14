/** Auto-renew values (ABA Credentials on File, tok-scan's plan subscription) — plain data */

/**
 * pending = the first payment is on its way, ABA hasn't sent the saved card yet · active = renews
 * each month · off = turned off (by the owner, or the plan changed) · failed = declined too often,
 * or the card had expired
 */
export const PLAN_AUTOPAY_STATUSES = ['pending', 'active', 'off', 'failed'] as const
export type PlanAutopayStatus = (typeof PLAN_AUTOPAY_STATUSES)[number]

/**
 * Why it stopped: the owner · the plan / period / price changed · declined · removed at ABA ·
 * the card had expired when the renewal was due (never charged — the owner pays it themselves)
 */
export const PLAN_AUTOPAY_STOPS = [
     'owner',
     'planChanged',
     'declined',
     'removedAtAba',
     'expired',
] as const
export type PlanAutopayStop = (typeof PLAN_AUTOPAY_STOPS)[number]

/** How the card / ABA account came: saved with a first payment, or linked without paying */
export const PLAN_AUTOPAY_METHODS = ['subscription', 'linkCard', 'linkAccount'] as const
export type PlanAutopayMethod = (typeof PLAN_AUTOPAY_METHODS)[number]
