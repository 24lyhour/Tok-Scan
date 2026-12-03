# Module 3 — Bill & cash payment (first version)

Guide p.5 (S07 bill), p.6 (S10–S11 paid + receipt), p.11 (Billing), p.14 (POS: cash and change),
p.19 (lifecycles, rules #1–#8). Decisions in `design-guide.md` §7: invoice numbers (#1, #2),
invoice status (#25), rounding (#26), Served → Completed when the bill is paid (#19).

## 1. What it does

1. **Guest:** on their orders page, **View bill** opens the table's bill: every dish of the visit
   (cancelled orders left out), subtotal, service charge, VAT, total and **≈ Riel** at the branch's
   rate. **Request bill** tells the staff (the table turns *Awaiting payment*, "Bill requested").
   The guest's phone keeps a private link to this visit's bill: once paid it shows **Paid** and the
   **receipt** (invoice number, date, method, cash received and change).
2. **Staff (Billing, `/billing`):** the branch's tables with an open visit — *Bill requested* first
   — and the chosen table's bill. **Cash**: amount due, **Received** (typed, or Exact / round
   amounts), **change in USD and ≈ KHR**, **Confirm cash**. Then, at once:
     - an **invoice** `INV-{CODE}-YYMM-NNNNN` (per organization, running number per month) is saved
       as **Paid**, with its orders and totals;
     - a **payment** `TXN-XXXXXXXX` (cash, amount, received, change, who, when) is saved; payments
       are **never edited or deleted** (ledger, rule #8);
     - the visit is **closed**: its served orders become **Completed** (decision #19) and the table
       is free for the next guests.
   Below: **Paid today** (invoice, table, total, method, time).
3. **Orders page:** the chosen table's running bill gets **Take payment** → Billing with that table.

## 2. Rules

- **Who:** the owner, or staff with **Process payments** (Manager, Cashier — guide p.17). The guest
  bill page is public, but only for the table's QR key; the paid receipt only through the signed link
  the guest's phone got when it asked for the bill.
- **Pay only when every order is served or cancelled** (nothing waiting, cooking or ready) and at
  least one is served — the same check as Close table. Received must be ≥ the total.
- **Totals = the sum of the served orders' own totals** (each order was priced, with service charge
  and VAT, when it was placed — the same numbers as Sales Reports). USD exact to the cent; only the
  Riel amount is rounded, to the nearest 100 (decision #26).
- **No duplicate payment (rule #6):** an order is billed once — a second Confirm for the same orders
  is refused ("already paid"); orders that slip in afterwards are billed on their own.
- **Tenant scoping:** invoices and payments carry `tenant` + `outlet` (Module 14 §5); every read and
  write names them; staff read as themselves (`overrideAccess: false`).

## 3. Not in this version (next steps)

- Discounts (≤10% cashier, >10% manager PIN), voids and refunds with reason + audit (p.12).
- KHQR / ABA PayWay / card (Module 4, after bank approval) — the payment `method` field is ready.
- Split and partial payments (Growth plan), Invoice status *Partial*, cash drawer open/close.
- Printed / PDF receipt, receipt verify QR.
