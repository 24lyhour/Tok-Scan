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
     /** Anti-spam: at most this many orders from one table … */
     burst: 3,
     /** … within this many minutes */
     burstMinutes: 2,
} as const
