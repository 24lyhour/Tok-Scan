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
`outlets.autoPrintKitchen`, off by default): the POS (billing, via `loadKitchenToPrint`, a light
read), Kitchen display and Orders pages render `KitchenAutoPrint`. Each order the kitchen gets
(`kitchenPrintItems`: not cancelled, paid first only once paid, dated from when the kitchen got it)
prints `/kitchen/tickets?ids=…&print=1` (the device's paper, 80 or 58 mm, one ticket per order,
table as the biggest text) in a hidden frame, on a device where "Print on this device" and its own
**Kitchen tickets here** are on (`src/shared/lib/print`; off on the counter when the kitchen has
its own computer and printer, so a ticket prints once).

Nothing lost (decided 2026-12-18), all kept on the device (localStorage):
- printed ids, so several of these pages open, or a reload, never print one twice;
- when the page hasn't refreshed for 15 s (a dialog open on the POS stops `LiveRefresh`),
  `KitchenAutoPrint` reads the orders itself (`kitchenToPrint`, a read-only action);
- on opening it prints what came since the device last watched (offline, a reload; at most 30
  minutes back), else the last 2 minutes; older is set aside;
- a ticket sent to the printer is "pending" until printed: if its tab closed first, it prints
  again after 3 minutes; one that couldn't print (`printInFrame`'s `onFail`: no internet, signed
  out, never loaded) is tried again up to 3 times, then a message asks to print it by hand —
  **Kitchen ticket** (`KitchenTicketButton`, any order the kitchen gets, `kitchenGets`, an offline
  one too) on the Orders page's order and the POS's Orders panel.

Orders made with no internet (`offlineId`) never print here: with no internet the offline POS
prints the kitchen ticket when the branch uses the Kitchen Display or Kitchen tickets (snapshot
`kitchenPaper`). Prints wait in line (`printInFrame`): a page is done when `AutoPrint` marks it
`data-printed` (afterprint), or 20 s after it called print() with no word (some Android browsers),
or has nothing to print (`data-print-none`). A receipt that didn't print by itself says "Tap Print
receipt"; the test page says to check the internet.
