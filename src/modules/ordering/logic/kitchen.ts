/**
 * Kitchen display (Module 6, guide p.13), pure: which column a ticket is in, and the steps one tap
 * makes. Decided 2026-11-30 (design-guide §7): **Accept = start cooking** — one tap records both
 * Confirmed and Preparing; the kitchen or a waiter taps **Served** (Completed comes with the bill).
 */
import type { OrderStatus } from '../collections/orders/constants'
import { canMove, nextStatus } from './lifecycle'
import { LATE_AFTER_MINUTES } from './urgency'

/** The board's three columns, left to right */
export const KITCHEN_COLUMNS = ['new', 'preparing', 'ready'] as const
export type KitchenColumn = (typeof KITCHEN_COLUMNS)[number]

/** Where an order's ticket is (null = not on the board: served, completed or cancelled) */
export function columnOf(status: OrderStatus): KitchenColumn | null {
     if (status === 'pending') return 'new'
     // An order accepted on the Orders page but not started yet is cooked next: same column
     if (status === 'confirmed' || status === 'preparing') return 'preparing'
     if (status === 'ready') return 'ready'
     return null
}

/** What a kitchen button asks for: Accept, Mark ready, Served, or Reject */
export const KITCHEN_TARGETS = ['preparing', 'ready', 'served', 'cancelled'] as const
export type KitchenTarget = (typeof KITCHEN_TARGETS)[number]

/**
 * The statuses one tap goes through, in order, to reach `to` from `from` — each one is written
 * with its time and in the activity log. Null = not allowed (already moved on by another device,
 * or a jump the kitchen may not make). Reject = cancel, only before cooking starts (guide p.19).
 */
export function kitchenSteps(from: OrderStatus, to: KitchenTarget): OrderStatus[] | null {
     if (to === 'cancelled') return canMove(from, 'cancelled') ? ['cancelled'] : null
     const column = columnOf(from)
     // Each button belongs to one column: Accept on New, Mark ready on Preparing, Served on Ready
     const allowed =
          (to === 'preparing' && column === 'new') ||
          (to === 'ready' && column === 'preparing') ||
          (to === 'served' && column === 'ready')
     if (!allowed) return null
     const steps: OrderStatus[] = []
     for (let at = from; at !== to;) {
          const next = nextStatus(at)
          if (!next) return null
          steps.push(next)
          at = next
     }
     return steps
}

/** Overdue: still waiting or cooking after 15 min (guide p.28 default) — red outline + OVERDUE */
export const isOverdue = (column: KitchenColumn, ageMs: number) =>
     column !== 'ready' && ageMs >= LATE_AFTER_MINUTES * 60_000

/** A ticket's timer: "0:42", "18:20", "1:05:09" */
export function ticketClock(ms: number): string {
     const total = Math.max(0, Math.floor(ms / 1000))
     const h = Math.floor(total / 3600)
     const m = Math.floor((total % 3600) / 60)
     const s = String(total % 60).padStart(2, '0')
     return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

/**
 * Does this branch use the Kitchen Display (Settings → Kitchen & service)? On unless switched
 * off: a counter-service branch (coffee shop, bakery) has staff orders served at once, so they are
 * charged straight away and never wait on a kitchen screen nobody watches.
 */
/**
 * Settings → Printer (decided 2026-12-17): a kitchen ticket prints by itself for each new order,
 * on the Kitchen display and Orders pages (of a device that prints). Off by default.
 */
export const autoPrintsKitchen = (outlet: { autoPrintKitchen?: boolean | null }) =>
     outlet.autoPrintKitchen === true

type TicketOrder = { status: string; payFirst: boolean; paidAt: string | null; offline?: boolean }

/**
 * The orders the kitchen gets: not cancelled, and one paid first only once paid (as the kitchen
 * display). Their paper ticket can be printed on a tap (Kitchen ticket).
 */
export const kitchenGets = (order: TicketOrder) =>
     order.status !== 'cancelled' && (!order.payFirst || order.paidAt !== null)

/**
 * The orders whose paper ticket prints by itself: those the kitchen gets — never one made with no
 * internet (`offline`): the offline POS printed its ticket then, so it isn't printed again when it
 * is sent
 */
export const forKitchenTicket = (order: TicketOrder) => kitchenGets(order) && !order.offline

/** An order whose kitchen ticket prints by itself, and since when the kitchen has it */
export type KitchenPrintItem = { id: number; at: string }

/**
 * The orders whose kitchen ticket prints by itself (`forKitchenTicket`), each with since when the
 * kitchen has it: when it was paid (paid first), else when it was placed
 */
export const kitchenPrintItems = (
     orders: readonly (TicketOrder & { id: number; placedAt: string })[],
): KitchenPrintItem[] =>
     orders
          .filter(forKitchenTicket)
          .map((o) => ({ id: o.id, at: o.payFirst && o.paidAt ? o.paidAt : o.placedAt }))

export const usesKitchen = (outlet: { kitchenDisplay?: boolean | null }) =>
     outlet.kitchenDisplay !== false

/**
 * Does this branch seat guests at tables on the POS (Settings → Kitchen & service)? On unless
 * switched off: off = guests sit where they like, so the POS shows no tables and every sale is a
 * New sale (Dining or Takeaway), paid first. Guests' QR orders at a table still work.
 */
export const usesPosTables = (outlet: { posTables?: boolean | null }) => outlet.posTables !== false

/**
 * Do guests pay their QR order before the kitchen gets it (Settings → Kitchen & service, decided
 * 2026-12-08)? Off by default: guests pay once at the end (the guide's flow). On (café, fast food):
 * each QR order is a checkout — paid by KHQR / ABA Pay, or held until staff take cash or card.
 */
export const guestsPayFirst = (outlet: { guestPayFirst?: boolean | null }) =>
     outlet.guestPayFirst === true
