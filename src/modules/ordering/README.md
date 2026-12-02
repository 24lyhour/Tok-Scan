# ordering — Module 1: Customer QR ordering (+ the staff Orders page)

Design: guide S01–S06 (guest), p.10 (Order management), p.19 (lifecycles). Outlet-scoped; guests have no account.

| Folder / file                 | What                                                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `collections/table-sessions/` | a table's **visit** (S-T07-1143): every order of one sitting belongs to it — `open` → `awaiting_payment` → `closed`                                 |
| `collections/orders/`         | **orders** (ORD-YYMMDD-NNNN per branch per day): lines with copies of dish name + price, totals, step times, activity log                           |
| `collections/server-write.ts` | fields only our server writes (`context: { serverWrite: true }`) — nobody can edit them through the API or the admin                                |
| `logic/`                      | pure + tested: lifecycle (`canMove`), numbers, totals (subtotal → service → VAT), line pricing, table status, urgency (markers), visits             |
| `server/`                     | `findTableEntry` (QR code → table, tenant-safe), `loadTableMenu` (what the table may order now), `loadTableOrders`, `visits` (current visit, close) |
| `guest/`                      | `/r/{org}/t/{label}?k=` menu + cart (`CartProvider`, `AddToCart`, `DishSheet`, `CartBar`) · `/orders` = order placed + tracking                     |
| `guest/order/actions.ts`      | **`placeOrder`**: checks table, menu now, sold out, choices; prices from the database; joins/starts the visit; rate-limited                         |
| `orders/`                     | staff **`/orders`**: floor plan with markers (shared `SeatLayer`), order tasks, order detail · `setOrderStatus` · `closeTable`                      |

Rules (guide p.19): Pending → Confirmed → Preparing → Ready → Served → Completed; cancel only from Pending or Confirmed.
Who: guests place orders with the QR key; owner / admin move them (staff roles come with Module 12). Orders and visits are
never deleted (financial history).
Visits end with staff **Close table** (only when nothing is waiting, cooking or ready; served orders → Completed),
or by themselves after `SESSION_STALE_HOURS` (4) without a new order — the next guests never see the previous guests'
orders. `server/visits.ts → findCurrentVisit` is the one place that decides which visit is current. Live updates: the pages re-read every 10 s (`LiveRefresh`).

Next: Request bill → bill + cash (Module 3), kitchen screen (Module 6). Entry points: `index.ts` (pages) · `rules.ts`
(browser-safe: statuses, logic, error codes) · `payload.ts` (collections, registry only).
