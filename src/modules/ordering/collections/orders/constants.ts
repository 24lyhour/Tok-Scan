/**
 * Orders (Module 1, guide p.19 lifecycle): statuses, sources and limits — shared by the collection,
 * the rules, the guest page and the restaurant's Orders page.
 */

/** Pending (guest sends) → Confirmed (kitchen accepts) → Preparing → Ready → Served → Completed */
export const ORDER_STATUSES = [
     'pending',
     'confirmed',
     'preparing',
     'ready',
     'served',
     'completed',
     'cancelled',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/**
 * Dine-in: at a table (its QR, or staff on the POS). Takeaway: no table, taken on the POS — its own
 * bill, no service charge (guide p.18 "Service charge: Dine-in only"; decision #28 revised
 * 2026-12-03)
 */
export const ORDER_TYPES = ['dine_in', 'takeaway'] as const
export type OrderType = (typeof ORDER_TYPES)[number]

/** Where an order came from: the guest's phone (QR) or a waiter */
export const ORDER_SOURCES = ['qr', 'waiter'] as const
export type OrderSource = (typeof ORDER_SOURCES)[number]

export const ORDER_LIMITS = {
     /** Dish lines in one order */
     lines: 50,
     /** Of one dish in one line */
     quantity: 20,
     /** Choices picked on one dish */
     choices: 20,
     lineNote: 140,
     orderNote: 200,
     /** A sale with no table: the guest's name or number ("Dara", "No. 12") */
     guestTag: 30,
     /** Anti-spam: at most this many orders from one table … */
     burst: 3,
     /** … within this many minutes */
     burstMinutes: 2,
} as const
