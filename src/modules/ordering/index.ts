/**
 * Module 1 — Customer QR ordering (guide S01–S04). Outlet-scoped, public (guests have no account).
 *
 *   guest/      /r/{orgSlug}/t/{label}?k={qrKey}: the table's menu (browse; ordering next)
 *   server/     findTableEntry — the QR code → restaurant, branch and table (tenant-safe)
 *
 * Public API — what routes in src/app import.
 */
export { GuestTablePage, guestTableMetadata } from './guest/page'
export { GuestOrdersPage, guestOrdersMetadata } from './guest/orders-page'
export { OrdersPage, ordersMetadata } from './orders/page'
export { KitchenPage, kitchenMetadata } from './kitchen/page'
