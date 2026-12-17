# billing

Module 3 — the bill and payment (cash, KHQR, card, other), discounts, voids and refunds. Spec: [`docs/modules/03-billing.md`](../../../docs/modules/03-billing.md).
Layout: docs/ARCHITECTURE.md. Depends on `ordering` (visits, orders); ordering only links here by URL.

| Folder / file                 | What                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `collections/invoices/`       | one per payment of a visit: `INV-{CODE}-YYMM-NNNNN`, orders, totals, Riel, `billKey` (unique)      |
| `collections/cash-drawers/`   | each opening of the branch's drawer: float, who / when; at closing the count, expected, difference |
| `collections/cash-movements/` | pay in / pay out on an open drawer (ledger): amount, reason, who, when                             |
| `collections/payments/`       | the ledger (never edited or deleted): `TXN-…`, method, amount, received, change, who, when         |
| `collections/discounts/`      | one per visit (unique `session`): percent, reason, who, who approved                               |
| `collections/refunds/`        | refund ledger: `RFD-…`, invoice, payment, amount, reason, drawer (cash), who, who approved         |
| `logic/`                      | pure: running bill, discount, approvals, refunds left, change, numbers, drawer totals              |
| `server/`                     | the bill, `payBill`, `adjust` (discount, void, refund), `approve` (PIN), the drawer, guest's link  |
| `validation/`                 | error codes + Zod schemas (take payment, discount, void, refund, drawer, request bill)             |
| `drawer/`                     | `/billing/drawer`: open (float), pay in / out, count and close, closed drawers                     |
| `components/`                 | the counter tabs (POS · Orders · Paid today · Cash drawer)                                         |
| `pos/`                        | `/pos` (Module 7): tables · bill · take payment, New order (table / takeaway); `/orders` with tabs |
| `desk/`                       | `/billing` = Paid today (refund); the bill, payment panel (keypad), discount, void used by the POS |
| `guest/`                      | `/r/{org}/t/{label}/bill?k=`: the guest's bill, Request bill, the receipt once paid                |
| `offline/`                    | `/pos-offline`: the POS with no internet (new sales, tables, cash), the device's copy, sending later |

Who: invoices and payments are written only by tok-scan's server (`overrideAccess`) after the
`processPayments` check; staff read them as themselves. Big discounts, voids and refunds on a staff
device need an approver's PIN (`server/approve.ts`, through staff's `findApprover`); voids call
ordering's `voidOrder`. The paid receipt shows only on the phone
that asked for the bill (signed `v` link, `server/visit-link.ts`).
Telegram (decided 2026-12-14): once `saveInvoice` has committed a paid bill (counter or ABA
online), `server/telegram-alert.ts` posts it to the restaurant's Telegram group in the background
(Settings → Notifications; message built by `logic/telegram-message.ts`). Since 2026-12-15 the
message is the bill's receipt (`receipt/data.ts` → `receiptForAlert`): the dishes (first 30, then
"+N more"), subtotal / discount / service / VAT, total and ≈ Riel, each payment (cash: received and
change), who took it, and a "View receipt" link (none on localhost: Telegram refuses it). A failed
send is only logged, never the payment's problem. A refund (`server/adjust.ts` → `refundPayment`)
sends `alertRefund` the same way (switch `telegram.refunds`): amount, method, reason and note, who
and who approved it, refunded so far of what was paid (or "whole bill refunded").
Offline sales (decided 2026-12-16): each time `/pos` loads online, `offline/components/offline-keeper.tsx`
saves on the device what selling needs (`logic/offline-sale.ts` → `OfflineSnapshot`: the branch,
the dishes without photos, taxes, Riel rate, whether the seller's drawer is open, and the tables
with today's open bills — `offline/data.ts`, through `server/bill.ts` → `loadVisitBills`). With no
internet the service worker (`public/sw.js`) opens `/pos-offline` for any `/pos…` address: one
page for everyone, kept with all its files, every language inside. Cash only, with the drawer open
and a copy under 7 days old:
- a **new sale** (no table: Takeaway or Dine-in) prints a kitchen ticket (branches with the Kitchen
  Display) and an "offline receipt" (`OFF-<device>-0001`);
- a **table** (decided 2026-12-17, one device): its bill from before the internet went, if any;
  each "Send to kitchen" is a round (`OfflineRound`) and prints its kitchen ticket; Charge takes
  the cash for the bill shown (`tabBill`: the open bill + the rounds, the visit's discount) and
  prints the receipt. One `OfflineTab` per table's guests.
Everything waits in the device's IndexedDB (`offline/store.ts`, stores `sales` and `tabs`;
persistent storage is asked for, so the browser keeps it). Back online the POS sends the sales,
then the tables (oldest first), one by one (`offline/actions.ts`):
- `sendOfflineSale`: ordering's `placeOfflineOrder` saves the order as Served at the time sold,
  with the POS's prices and taxes (a price that differs from today's menu is written in its
  activity), then `payBill` takes the cash into the seller's open drawer at that time;
- `sendOfflineTab`: each round becomes its own Served order on the table's visit; paid, the orders
  of the bill the guest saw that are still in the kitchen are served (`serveOfflineOrders`), then
  `payBill` is told the total paid — a bill that differs now (a guest ordered on their phone, a
  dish was voided) is refused (`billChanged`): the POS names the table, to charge it by hand, and
  Done takes the warning off. Not paid: only the rounds (the table carries on on the POS).
`orders.offlineId` is unique: sending twice saves once. Not sent yet (drawer closed, other branch,
signed out): the POS says why and tries again every 30 s.
Entry points: `index.ts` (pages) · `rules.ts` (browser-safe) · `payload.ts` (collections).
