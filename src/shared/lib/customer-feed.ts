/**
 * The customer display's live feed (decided 2026-12-08): what the cashier rings up shows on the
 * customer-facing screen, like any POS. Each POS device is a till with its own code; parts of the
 * screen publish their part of the ticket (the bill, the items being added, the payment waiting),
 * and the till's whole feed goes:
 *   - at once to a display window in this browser (the external monitor; BroadcastChannel);
 *   - a moment later to the sink (the server), for a display on another device (a tablet).
 * Generic: it knows lines, totals and a payment reference, not orders or banks. Types and checks
 * (shared with the server); the hooks are in `use-customer-feed.ts`.
 */

export type FeedLine = {
     name: string
     options: string[]
     note?: string
     quantity: number
     amount: number
}
export type FeedTotals = {
     subtotal: number
     discount: number
     serviceCharge: number
     vat: number
     total: number
}

/** The ticket the POS shows: what was sent already (the bill), or just paid */
export type FeedTicket = {
     /** The branch: a display only shows its own branch's tills */
     outlet: number
     /** "Table T01", "New sale" */
     title: string
     /** KHR per USD (0 = no Riel) */
     rate: number
     lines: FeedLine[]
     totals: FeedTotals | null
     /** Just paid: "Thank you" with what was paid */
     paid: { total: number } | null
}

/** The items being added now (the order pad, not sent yet), as the server will price them */
export type FeedAdding = { lines: FeedLine[]; totals: FeedTotals }

/**
 * The payment the cashier is taking now (Take payment open, decided 2026-12-10): the method, what
 * is left to pay after split parts, and for cash what the customer handed over and the change — the
 * customer follows the cashier's count. Not for ABA's QR (that is `paying`).
 */
export type FeedPayment = {
     method: 'cash' | 'khqr' | 'card' | 'other'
     /** The bill's total */
     total: number
     /** Split parts added already */
     parts: { method: 'khqr' | 'card' | 'other'; amount: number }[]
     /** What this payment pays: the total, or what the parts leave */
     due: number
     /** Cash: what the customer handed over (dollars and Riel); null while nothing is typed */
     received: { usd: number; khr: number } | null
     /** Cash: the change to give back; null while not enough is handed over */
     change: { usd: number; khr: number } | null
     /** Cash: how the change goes back (dollars + Riel, dollars, Riel) and its worth in dollars */
     changeIn?: 'mixed' | 'usd' | 'khr'
     changeWorth?: number
}

/** What a till's customer display shows: its whole ticket now */
export type DisplayFeed = FeedTicket & {
     till: string
     /** A payment waiting (its reference; the display asks the server for its QR) */
     paying: string | null
     /** The payment being taken at the counter (cash count, card…); absent in older feeds */
     payment?: FeedPayment | null
     /** The POS's time of this feed: the newest wins */
     at: number
}

const TILL = /^[A-Z0-9]{6}$/
export const isTillCode = (v: unknown): v is string => typeof v === 'string' && TILL.test(v)

/** What was sent (the bill) and what is being added now, as one ticket */
export function mergeTotals(a: FeedTotals | null, b: FeedTotals | null): FeedTotals | null {
     if (!a || !b) return a ?? b
     const add = (x: number, y: number) => Math.round((x + y) * 100) / 100
     return {
          subtotal: add(a.subtotal, b.subtotal),
          discount: add(a.discount, b.discount),
          serviceCharge: add(a.serviceCharge, b.serviceCharge),
          vat: add(a.vat, b.vat),
          total: add(a.total, b.total),
     }
}
