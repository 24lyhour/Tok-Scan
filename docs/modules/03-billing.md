# Module 3 — Bill & payment

Guide p.5 (S07 bill), p.6 (S10–S11 paid + receipt), p.11 (Billing), p.14 (POS: cash and change),
p.12 (discounts, voids, refunds), p.19 (lifecycles, rules #1–#8). Decisions in `design-guide.md` §7: invoice numbers (#1, #2),
invoice status (#25), rounding (#26), Served → Completed when the bill is paid (#19).

## 1. What it does

1. **Guest:** on their orders page, **View bill** opens the table's bill: every dish of the visit
   (cancelled orders left out), subtotal, service charge, VAT, total and **≈ Riel** at the branch's
   rate. **Request bill** tells the staff (the table turns _Awaiting payment_, "Bill requested").
   The guest's phone keeps a private link to this visit's bill: once paid it shows **Paid** and the
   **receipt** (invoice number, date, method, cash received and change).
2. **Staff (POS, `/pos` — Module 7, guide p.14; was `/billing`):** the branch's tables with an
   open visit — _Bill requested_ first, filter All / To pay / Dining — the chosen table's bill
   (ITEM · ORDER · QTY · PRICE · AMOUNT) and Take payment (with a keypad).
   **`/billing`** is now _Paid today_ (refunds); tabs POS · Orders · Paid today · Cash drawer (the
   Orders page keeps them for cashiers). **Cash**: amount due, **Received** (typed, or Exact / round
   amounts), **change in USD and ≈ KHR**, **Confirm cash**. Then, at once:
     - an **invoice** `INV-{CODE}-YYMM-NNNNN` (per organization, running number per month) is saved
       as **Paid**, with its orders and totals;
     - a **payment** `TXN-XXXXXXXX` (cash, amount, received, change, who, when) is saved; payments
       are **never edited or deleted** (ledger, rule #8);
     - the visit is **closed**: its served orders become **Completed** (decision #19) and the table
       is free for the next guests.
       Below: **Paid today** (invoice, table, total, method, time).
3. **Orders page:** the chosen table's running bill gets **Take payment** → Billing with that table,
   and a **Bill requested** chip. **Close table** works only at $0 (§2).
4. **Cash drawer (`/billing/drawer`, tab next to _Take payment_):** one drawer per branch.
     - **Dollars and Riel are kept apart** (decision 2026-12-03): each has its own float, cash
       sales, pay ins / outs and expected amount — dollars to the cent, Riel whole.
     - **Open drawer** with the cash already in it (the **float**, dollars and Riel, may be 0). Cash
       can be taken only while the drawer is open; every cash payment is saved with its drawer, with
       what was handed over and given back in each currency (`received` / `change` in dollars,
       `receivedKhr` / `changeKhr` in Riel). The POS shows "Drawer: $X + KHR Y · open since 10:00
       by Malis" (guide p.14), or a warning while it is closed.
     - **Pay in / Pay out**: dollars or Riel, amount + reason (change from the bank, ice from the
       market), who, when. Never more out than the drawer holds of that currency. Ledger: never
       edited or deleted.
     - **Expected in drawer**, per currency = float + cash sales (handed over − change given back in
       it) + pay ins − pay outs; cash refunds come out of the dollars. A **Change given** card sits
       next to Cash sales (red border only, no "−", "Already in cash sales": cash sales are
       already net of it — decided 2026-12-04). In green, out red.
     - **Close drawer**: count the dollars and the Riel; each is checked against its own expected
       amount — **Even / Over / Short** per currency ("Dollars short −$1.00 · Riel even"); a
       difference in either needs a **note**. The count starts **empty, never filled in** from the
       expected amount (decided 2026-12-04: a pre-filled count hides missing cash). **Count notes**
       (default): how many of each note — $100 … $1, ៛200,000 … ៛100, plus Other — and the total
       adds itself up; or **Type totals**. The totals are saved with the closed drawer, so it
       reads the same forever (drawers closed before 2026-12-03: one total, Riel at the rate).
     - Below: the last 20 **closed drawers** (opened, closed, by, float, expected, counted, difference,
       note).
     - **Sales Reports → Cash drawers** (`/reports/drawers`, read only, owner / managers): every
       drawer opened on the report's days at the chosen branch(es) — float, cash sales, pay in /
       out, expected, counted and over / short per currency, with totals. Working the drawer stays
       on the POS tabs.
5. **Payment method (Billing, "Take payment"):** **Cash** · **KHQR** · **Card** · **Other**.
     - Cash (needs the open drawer): what the guest handed over in **dollars and / or Riel** (typed,
       the keypad — it fills the field last tapped — or Exact / round amounts in either), then the
       change and how it goes back: **$ + ៛** (whole dollars, the cents in Riel; the default when
       the drawer has that Riel), **dollars**, or **Riel** (to ៛100). Riel counts at the branch's
       rate; within ±៛50 of the bill's Riel total is even. Change in Riel is refused when the
       drawer hasn't that much Riel.
     - KHQR / Card: the staff take it on the bank's own terminal or app, then confirm here; an
       optional **reference** (the bank's transaction number). **Other** (voucher, bank transfer…)
       needs a reference. No drawer needed. Live KHQR / ABA PayWay comes with Module 4.
     - The receipt and Paid today show the method.
6. **Discount (on the bill, before payment):** a percent of the bill (quick 5 / 10 / 15 / 20 % or
   typed) + a reason. One per visit, changed or removed until paid. Order of the maths (guide p.12):
   subtotal → **discount** → service charge → VAT, so service and VAT shrink with it
   ($29.50 at 10 % → $30.67). The guest's bill and receipt show the discount line; the invoice keeps
   percent, reason and who approved it.
7. **Void an order (on the bill):** a served order that is not paid yet → **Cancelled**, with a
   reason. Its activity line keeps "reason · ✓ approver"; the bill drops it.
     - **Edit / Cancel before the charge (POS, decided 2026-12-04):** under a bill not paid yet —
       a table's or a takeaway's. Each dish sent has − qty + **right on the ticket** (0 takes it off,
       no pop-up); a Save / Undo bar shows once something changed: fewer comes off orders the
       kitchen hasn't started first (newest first); more goes onto the newest order not started —
       otherwise add it from the menu (a new order for the kitchen). Each order's money is worked
       out again; an order left with nothing is Cancelled; its activity says "Fish Amok 2 → 1 ·
       reason · ✓ approver". **Cancel** cancels every order and frees the table. Taking off
       anything the kitchen has started (Preparing, Ready, Served) needs a **reason + a manager's
       approval** (decision #17); before that, no PIN. Refused when the bill changed meanwhile
       (another device) or anything on the visit is paid (refund instead). A takeaway not paid
       yet is held from the kitchen: no PIN, and + always works (it keeps its order number).
8. **Refund (Paid today):** part or all of a paid invoice: amount (≤ what is left to refund), reason
   (Wrong order · Quality · Overcharged · Other) + note. Saves a **refund** `RFD-XXXXXXXX` (ledger,
   never edited) and the invoice's _refunded_ amount; fully refunded → invoice **Refunded**. A cash
   refund comes out of the open drawer (never more than it holds); KHQR / card refunds are paid back
   through the bank and only recorded here. The guest's receipt shows "Refunded −$x".

9. **Staff orders (POS):** **Add items** on a table's bill, or **New order** (top right) → the
   order pad with **Table (optional)**: a free table, a table with guests, or **No table**. The order pad: categories, search, dishes (options open the dish
   sheet), quantities, a note → **Send to kitchen**. The pad shows **every dish on any of
   the restaurant's menus**, whatever the time or the table's own menu (staff sell what the
   customer asks for; schedules and table menus only shape the guest's QR page); hidden categories
   and sold-out dishes stay out. Priced on the server from that same list (`loadStaffMenu`,
   `placeStaffOrder`, the same `createOrder` as the guest's order), saved _Pending_ with source
   _waiter_ and who took it; staff orders don't count in the guest anti-spam limit. Owner, or staff
   who may work orders.
10. **Takeaway (decision #28 revised 2026-12-03):** an order with no table — order and visit `type`
    `takeaway`, its own visit and bill ("Takeaway #0007", tile "TA"), **no service charge** (guide
    p.18 "Dine-in only"; VAT stays). The kitchen shows a _Takeaway_ ticket; Paid today shows
    _Takeaway_ in the Table column. One order per takeaway (no "Add items").
11. **Counter service (decision 2026-12-03):** _Settings → Kitchen & service_, per branch — _Send
    orders to the Kitchen Display_ (on by default). Off (coffee shop, bakery): staff orders are
    saved **Served at once** (`createOrder` `servedAtOnce`, both steps in the activity), so the bill
    is charged straight away; the pad's buttons read **Add to bill** / **Charge**; _Kitchen
    display_ leaves the sidebar. Guest QR orders are unchanged (Pending, accepted on the Orders
    page). Logic: `usesKitchen(outlet)` (ordering rules).

12. **Receipt (decided 2026-12-04, guide p.14 "Receipt", p.28 "80 mm receipts"):** after Confirm, the
    POS shows **Paid** (`paid=INV-…`): the total, the method, the change to give back ($ / ៛),
    **Print receipt** and **Next sale**. Print receipt opens `/receipt/{INV-…}?print=1` in a new tab,
    which prints at once (80 mm page) and closes. The receipt: restaurant, branch, address, phone,
    VAT TIN; invoice, date, table / Takeaway, cashier, orders; dishes; subtotal, discount (✓ who),
    service charge, VAT, total, ≈ Riel; method, reference, received and change in $ / ៛, refunded.
    **Paid today** has a **Receipt** button per invoice (to print again).
13. **Move table (decided 2026-12-04):** on a table's bill not paid yet. To a **free table**: the same
    bill, now there. Onto a **table with guests**: every order joins their bill and this table is
    free (a bill asked for stays asked for). Refused while either bill has a discount (it would cover
    the other's dishes), or anything on it is paid. Each order's activity says "Moved T03 → T07" /
    "Joined T07's bill (from T03)". No approval: nothing is taken off.
14. **Transactions tab (decided 2026-12-04, guide p.12):** `/billing/transactions`, next to Paid
    today — today's **payments and refunds** at this branch as a ledger (a payment is never
    changed; a refund is its own entry, negative): transaction (TXN / RFD), invoice (→ its receipt),
    table, method (+ reference), amount, status (Paid · Partly refunded · Refunded · Refund), who
    (✓ approver on a refund), time. Tabs All / Payments / Refunds, a method filter and a search;
    totals collected, refunded, net and by method. Sales Reports → Transactions' **Payment** column
    shows "Cash · INV-…" and opens the receipt.
15. **Tables optional · New sale Takeaway / Dine-in (decided 2026-12-04; industry names "Dine-in" / "Takeaway"):** guests don't always pick
    a table, so Settings → Kitchen & service has **Seat guests at tables on the POS**
    (`outlets.posTables`, on by default). Off: the POS shows no free tables, and the Dine-in chip
    only while a Dine-in sale or a table's bill is open; guests' QR orders at a table still work. **New sale** has two
    tabs (`/pos?eat=takeaway|dine_in`): only how the guest eats, saved as the order's and the
    visit's `type`. No table either way, its own bill, paid first. **Takeaway** has no service
    charge; **Dine-in** has it. Tables off: New sale starts on Dine-in. A no-table dining visit is
    "Dine-in #0007" (tag DI, session `DI-…`) on the POS, the kitchen ticket, Orders, the receipt,
    Paid today, Transactions and the Sales summary; on the POS strip it is under the
    **Dine-in** chip (with the tables), takeaways under **Takeaway**.

     The summary above the strip counts every sale **waiting to pay** (a table that asked for its
     bill, a Takeaway or Dine-in not paid yet) and says "Open sales" with tables off ("Hide open
     sales"). The last New sale tab is remembered on the device (cookie `tok-pos-eat`).

16. **Orders on the POS (decided 2026-12-04):** an **Orders** button next to Hide tables opens
    today's orders at this branch from the right (`/pos?panel=orders`), without leaving the POS:
    tabs All / In progress / Served / Cancelled, a search (number, table, dish), newest first. Tap
    an order for its dishes and actions: **Open bill** (its ticket, while not paid) and **Receipt**
    (the 80 mm receipt in a new tab, once paid).

17. **Name or number on a New sale (decided 2026-12-04):** the New sale ticket has an optional
    **Name or number** box ("Dara", "No. 12", max 30), for Dine-in and Takeaway alike, saved on the
    order (`orders.guestTag`). It shows after the sale's name on the POS ("Dine-in #0007 · Dara"),
    big on the kitchen ticket, on Orders, the POS Orders panel (searchable) and the receipt.

18. **Split payment (decided 2026-12-04):** in Take payment, **Split payment** opens a list of
    parts: KHQR / card / other, each with its amount (and reference; Other needs one), at most 5,
    each less than what is left. The last payment pays **what is left**: cash (with change, into
    the drawer) or any method. Confirm saves it all at once in the same transaction as one invoice
    with **one payment per part** (`splitRemaining`), so each part shows in Transactions and the
    drawer, and is refunded on its own (Paid today: "Refund · KHQR"). The receipt, the guest
    receipt, the Paid screen and Sales Reports list every part ("KHQR + Cash").
    Easier splitting: **Split evenly ÷2 / ÷3 / ÷4** types each guest's share (rounded down to the
    cent, `equalShare`; the cents left go on the last payment) and types it again after each part
    until the last guest; the keypad types the part's amount; **Enter** adds the part; a bar shows
    "$x of $y paid".

19. **Forms kept on the device (decided 2026-12-04):** what the cashier typed in Take payment
    (method, cash received, split parts, reference) is kept in the browser per visit
    (`tok-scan:pay:<visit>`, `usePersistedState`) — closing the sheet, a reload or a crash loses
    nothing; it is cleared once paid (or "already paid"), parts no longer valid for the bill are
    dropped, and drafts over a day old go. The New sale's Name or number is kept with its cart.
    Nothing is saved on the server before Confirm.

20. **A drawer per cashier (decided 2026-12-04):** each staff member opens, works and closes
    **their own** cash drawer (the owner and admins share one). Only their cash payments, cash
    refunds and pay ins / outs go into it, so closing it is that person's cash-up; switching
    cashier = the first closes theirs, the next opens theirs. One open drawer per branch and person
    (`openKey` = `<branch>:s<staff>` or `<branch>:owner`; drawers opened before, keyed by the
    branch alone, still count for whoever opened them). The owner and managers also see
    **Other open drawers** (who, since, expected) and can close one a cashier left open; the
    history lists everyone's drawers for them, a cashier's own for a cashier. My shift warns a
    cashier whose drawer is still open. **On a cashier's device, Paid today, Transactions and the
    Paid today badge show only what they took** (`staff` on invoices, payments, refunds); the
    owner and managers see the whole branch.
21. **Drawer handover (decided 2026-12-04 — who comes and goes is not planned):** while a person's
    own drawer is closed, the Cash drawer page lists the branch's other open drawers with
    **Continue {name}'s drawer**. The count starts **filled in with what the drawer should hold**
    (dollars and Riel); the incoming cashier only changes what differs (a note when over / short;
    counting by notes is still there). An **Add on** button opens two fields to add their own
    cash on top (dollars / Riel; closed = nothing added). That drawer closes with the count — closed by them, `handedTo` / `handedToStaff`
    them — and theirs opens with the counted cash as its float (`continuedFrom` /
    `continuedFromBy`); the added cash goes in as a **pay in** "Added at handover". Closing one's
    own drawer still starts empty (counted by hand). The close only happens while the
    drawer is still open, so two devices can't hand it over twice. Both drawers show "Handed to …"
    / "Continued from …'s drawer" in the drawer history and in **Sales Reports → Cash drawers**.
    **Recorded in full (decided 2026-12-07):** the cash added on top is also kept on the new drawer
    (`handoverAdded` / `handoverAddedKhr`) and shows as **"Added at handover +$…"** next to "Continued
    from …" — on the Cash drawer page (open drawer and history) and in Sales Reports → Cash drawers.
    The closed drawer shows who counted it (Closed by = the incoming cashier) and "Handed to …".
    A drawer **still open** shows its cash sales, pay in / out and expected cash **so far** in the
    report (no longer "totals come when it is closed"). Migration `20261207_093315_handover_added`.
    **Shift to shift (decided 2026-12-15):** closing a drawer also asks what **stays in it for the
    next shift** (`leftUsd` / `leftKhr`, the float by default, never more than counted); the rest is
    **taken out** (to the owner / safe). The next **Open drawer** at the branch starts from it: "Dara
    left $40.00 in the drawer" — filled in to be counted (a difference shows), **Add cash** on top
    (pay ins), or "Start a new drawer instead" (`findCarryOver`, `openFromLastShift`). On My shift a
    cashier on shift without a drawer sees "Open your cash drawer"; **Clock out** with the drawer
    still open asks to count and close it first (refused by the server too). A drawer still open
    from an earlier day shows "Open since 4 Dec" in red. The owner and managers get **Today — all
    drawers**: every cashier's drawer today (cash sales, expected, counted, over / short, left,
    taken out) with the totals — cash sales, over / short, taken out, still in drawers.
    Migration `20261215_093551_drawer_left_for_next_shift`.
    **Clock in opens the drawer (decided 2026-12-15):** staff who take cash are never clocked in
    by Auto clock-in; **Clock in** on My shift asks for their drawer in the same step — from the
    last shift's cash (counted, **Add on**) or a new starting cash — and the Telegram "Clocked in"
    message shows it: "💵 Drawer $35.00 — from Vanna $25.00 + added $10.00".
    **When a cashier forgets (decided 2026-12-16):** a drawer left open by a cashier who is **off
    shift** is offered first at the next Clock in — "take over": count it, a note when it differs,
    Add on (`continueDrawer`, a handover — closing one drawer, opening the next and the cash added
    save in **one transaction**: all or nothing). A shift with a planned time that nobody clocks out is
    closed **1 hour after its planned end**, with the clock-out at the planned end — unless the
    person still took a payment or touched an order after it (then the 16 h rule). The Telegram
    "Shift closed" then warns "⚠️ Didn’t clock out — closed at the end of the shift", and
    "⚠️ Cash drawer still open · expected …" when the drawer wasn't counted.

22. **Sales Reports with the real money (decided 2026-12-07):** the Summary reads the bills, not only
    the orders. A paid order carries its share of its bill's **discount** (split by the orders'
    subtotals, exact to the cent) and the bill's **service charge and VAT** (worked out after the
    discount); **refunds** count in the business day and shift they were given back, split
    like their bill: the sales part under Refunds, their service charge and VAT taken off those columns. Net sales =
    gross − discounts − refunds; total collected = net + service + VAT. The **journal** still
    balances: a day whose refunds are more than its sales puts sales on the debit side. A new
    **Payment methods** table on the Summary tab (guide p.16) and Excel sheet: payments, amount,
    share, refunds and net per method, counted by when the money was received.

## 2. Rules

- **A payment is one database transaction (decided 2026-12-04):** the invoice, its payment and the
  orders marked paid are saved together or not at all (`payBill`, Payload `beginTransaction`), so a
  failure half-way never leaves a "paid" invoice with no payment. Closing the visit comes after,
  best effort (a visit left open shows Close on the POS).

- **Who:** the owner, or staff with **Process payments** (Manager, Cashier — guide p.17). The guest
  bill page is public, but only for the table's QR key; the paid receipt only through the signed link
  the guest's phone got when it asked for the bill.
- **Pay only when every order is served or cancelled** (nothing waiting, cooking or ready) and at
  least one is served. Received must be ≥ the total. The branch's cash drawer must be open.
  **Exception — no table (counter), decided 2026-12-03: pay first.** Its orders can be paid as soon as
  they are sent; the orders get `paidAt`; when the kitchen marks a paid order Served it goes on to
  Completed and the visit closes by itself (the POS shows "Paid · in the kitchen" until then). A
  paid order is off the bill (no Void): if the kitchen rejects it, refund it from Paid today.
- **Visits left from an earlier business day (decided 2026-12-04)** are never a table's current
  visit: new guests (QR or POS) start their own bill, and the table counts as free on the POS. The
  old bill stays open under **Earlier days** until charged or cancelled. An abandoned visit closes
  by itself only when nothing is left to pay (it never marks unpaid dishes Completed).
- **Close table only at $0** (guide p.14 "Close unlocks when balance = $0.00", p.15 "Sessions
  cannot end with an unpaid balance"): staff close a table by hand only when nothing is in progress
  and no served order is left to pay (e.g. every order cancelled). Paying closes it by itself. On the POS, a bill with nothing left to pay (every order cancelled or voided — also a takeaway) gets **🔒 Close** (`closeSettledVisit`).
- **One open drawer per branch**, also when two devices tap "Open drawer" at once (`openKey`,
  unique while open).
- **Totals = the sum of the served orders' own totals** (each order was priced, with service charge
  and VAT, when it was placed — the same numbers as Sales Reports). USD exact to the cent; only the
  Riel amount is rounded, to the nearest 100 (decision #26).
- **No duplicate payment (rule #6):** an order is billed once — a second Confirm for the same orders
  is refused ("already paid"); orders that slip in afterwards are billed on their own.
- **Approvals (guide p.12, p.17):**
     - the owner approves by themselves;
     - on a staff device, a discount up to **10 %** needs **Apply discount** (Cashier, Manager);
     - above 10 %, a **void** and a **refund** need the **PIN of a staff member whose role allows it**
       (Manager: _Big discounts_, _Void paid orders_, _Issue refunds_). A Cashier's own PIN is refused.
       Wrong PINs are throttled like the staff login.
     - The approver's name is saved on the discount, the void line and the refund.
- **Tenant scoping:** invoices, payments, discounts, refunds, cash drawers and pay ins / outs carry `tenant` + `outlet` (Module 14 §5); every read and
  write names them; staff read as themselves (`overrideAccess: false`).

## 3. Not in this version (next steps)

- Live KHQR / ABA PayWay (Module 4, after bank approval): today the staff confirm a bank payment
  by hand.
- Fixed-amount and per-item discounts; a central audit log page.
- Split by items into separate invoices (one per guest), and an invoice left part-paid
  (status _Partial_): a split payment is paid in full at once.
- Several physical counters per branch (a drawer per cashier is done, item 20).
- PDF / emailed receipt, receipt verify QR, printing straight to a printer without the browser dialog.
