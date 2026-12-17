# ordering — Module 1: Customer QR ordering (+ the staff Orders page)

Design: guide S01–S06 (guest), p.10 (Order management), p.19 (lifecycles). Outlet-scoped; guests have no account.

| Folder / file                 | What                                                                                                                                                                                                                        |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `collections/table-sessions/` | a table's **visit** (S-T07-1143): every order of one sitting belongs to it — `open` → `awaiting_payment` → `closed`                                                                                                         |
| `collections/orders/`         | **orders** (ORD-YYMMDD-NNNN per branch per day): lines with copies of dish name + price, totals, step times, activity log                                                                                                   |
| `collections/server-write.ts` | fields only our server writes (`context: { serverWrite: true }`) — nobody can edit them through the API or the admin                                                                                                        |
| `logic/`                      | pure + tested: lifecycle (`canMove`), numbers, totals (subtotal → service → VAT), line pricing, table status, urgency (markers), visits                                                                                     |
| `server/`                     | `findTableEntry` (QR code → table, tenant-safe), `loadTableMenu` (what the table may order now), `loadStaffMenu` (what staff can sell on the POS: every menu, any time), `loadTableOrders`, `visits` (current visit, close) |
| `guest/`                      | `/r/{org}/t/{label}?k=` menu + cart (`CartProvider`, `AddToCart`, `DishSheet`, `CartBar`) · `/orders` = order placed + tracking                                                                                             |
| `guest/order/actions.ts`      | **`placeOrder`**: checks table, menu now, sold out, choices; prices from the database; joins/starts the visit; rate-limited                                                                                                 |
| `orders/`                     | staff **`/orders`**: floor plan with markers (shared `SeatLayer`), order tasks, order detail · `setOrderStatus` · `closeTable`                                                                                              |
| `staff-order/`                | POS order pad (`OrderPad`, `loadOrderPad`) + **`placeStaffOrder`**: a table of the branch or a takeaway (no table, no service charge)                                                                                       |
| `kitchen/`                    | **`/kitchen`** — kitchen display (Module 6, guide p.13): full screen, 3 columns, `kitchenStep` (Accept = Confirmed + Preparing in one tap)                                                                                  |

Rules (guide p.19): Pending → Confirmed → Preparing → Ready → Served → Completed; cancel only from Pending or Confirmed.
Who: guests place orders with the QR key; the owner, or staff whose role may work orders (Module 12), move them. Orders and visits are
never deleted (financial history).
Visits end when the bill is paid (Module 3: served orders → Completed), with staff **Close table** only at $0
(nothing in progress, nothing served left to pay — `logic/visits.ts → isSettled`),
or by themselves after `SESSION_STALE_HOURS` (4) without a new order — the next guests never see the previous guests'
orders. `server/visits.ts → findCurrentVisit` is the one place that decides which visit is current. Live updates: the pages re-read every 10 s (`LiveRefresh`).
Each new order is stamped with its **business day and shift** (`collections/orders/hooks/stamp-shift.ts`, from
the branch's shifts in Settings → Shifts & accounting) for the Sales summary report; older, unstamped orders are
placed by the report with the current shifts.

Demo data (local database only): `SEED_ORG=<slug> yarn seed:demo` — busy tables now, plus the 7 days before
(`SEED_DAYS`): closed visits in Morning / Afternoon / Night shifts served by demo staff (Sokha, Dara, Vanna, Sreypov,
Rithy), a few cancelled. It gives the restaurant those three shifts when it has none (`SEED_SHIFTS=0` keeps them off).

Guest and staff orders are saved by one function, `server/create-order.ts → createOrder` (visit, number, totals; a
takeaway gets its own visit with no table; a staff order at a branch without the Kitchen Display — `usesKitchen` — is saved Served at once). Both pages move orders through `server/move-order.ts` (one place writes the status, step times and activity). Billing voids a served order through `server/void-order.ts → voidOrder` (it checks nothing itself: billing asks for the approval first).
Next: Request bill → bill + cash (Module 3). Entry points: `index.ts` (pages) · `rules.ts`
(browser-safe: statuses, logic, error codes) · `payload.ts` (collections, registry only).

**Kitchen tickets on paper** (decided 2026-12-17, Settings → Printer → Kitchen tickets,
`outlets.autoPrintKitchen`, off by default): the Kitchen display and Orders pages render
`KitchenAutoPrint` — each order the kitchen gets (`forKitchenTicket`: not cancelled, paid first only
once paid) that arrives after the page opened prints `/kitchen/tickets?ids=…&print=1` (80 mm, one
ticket per order, table as the biggest text) in a hidden frame, on a device where "Print on this
device" is on (`src/shared/lib/print`). Printed ids are kept on the device, so both pages open, or a
reload, never print one twice.
