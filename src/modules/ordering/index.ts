/**
 * Module 1 — Customer QR ordering (guide S01–S06) + the staff screens that work the orders.
 * Outlet-scoped; guests have no account.
 *
 *   guest/      /r/{orgSlug}/t/{label}?k={qrKey}: the table's menu, cart, Send order, tracking
 *   orders/     /orders: floor plan, order tasks, order detail (owner + staff, guide p.10)
 *   kitchen/    /kitchen: the kitchen display, full screen (Module 6, guide p.13)
 *
 * Public API — what routes in src/app import.
 */
export { GuestTablePage, guestTableMetadata } from './guest/page'
export { GuestOrdersPage, guestOrdersMetadata } from './guest/orders-page'
export { OrdersPage, ordersMetadata } from './orders/page'
export { KitchenPage, kitchenMetadata } from './kitchen/page'
export { KitchenTicketsPage, kitchenTicketsMetadata } from './kitchen/tickets-page'

// For billing (Module 3): the guest page frame (table from the QR link, language bar, notices)
// and the table's visit (find the current one, close it once paid)
export { guestEntry, guestMetadata, type GuestParams, type GuestSearchParams } from './guest/entry'
export { GuestLanguageBar } from './guest/components/guest-language-bar'
export { GuestEntryNotice } from './guest/components/guest-notice'
export { findTableEntry } from './server/table-entry'
export { closeVisit, endPaidVisit, findCurrentVisit } from './server/visits'
export { voidOrder, type VoidResult } from './server/void-order'
export { changeOrderItems, type ChangeItemsResult } from './server/edit-items'
export { moveVisitToTable } from './server/move-table'
export { markOrdersPaid } from './server/paid'

// For the POS (billing, Module 7): staff take an order for a table
export { OrderPad } from './staff-order/components/order-pad'
export { loadOrderPad, type OrderPadData } from './staff-order/data'
// …a sale the POS made with no internet, sent once it is back (billing offline/)
export {
     findOfflineOrder,
     type OfflineLine,
     type OfflineOrder,
     placeOfflineOrder,
     serveOfflineOrders,
} from './server/offline-order'
export type { OfflineKitchen } from './server/create-order'
// …and today's orders, in the POS Orders panel
export { loadOutletOrders, type StaffOrder } from './orders/data'
// …and the kitchen's paper ticket of each new order, printed from the POS too
export { loadKitchenToPrint } from './kitchen/data'
export { KitchenAutoPrint } from './kitchen/components/kitchen-auto-print'
