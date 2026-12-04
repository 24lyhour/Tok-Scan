/**
 * Bill discounts (guide p.5, p.14, p.17): a % off the bill's subtotal. Up to SMALL_DISCOUNT_MAX %
 * a cashier may give; more needs a manager (or the owner) — with their PIN on a staff device.
 */
export const DISCOUNT_LIMITS = { smallMax: 10, max: 100, reason: 80 } as const
