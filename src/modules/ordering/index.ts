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
