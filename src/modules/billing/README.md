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
the dishes without photos, taxes, Riel rate, the cash the seller's drawer should hold, the tables
with today's open bills — `offline/data.ts`, through `server/bill.ts` → `loadVisitBills` — and,
for staff signed in on the device, My shift through staff's `shiftNow`). With no
internet the service worker (`public/sw.js`) opens `/pos-offline` for any `/pos…` address: one
page for everyone, kept with all its files, every language inside. Tabs Sell · Orders · Kitchen ·
My shift. Cash only, with the drawer open and a copy under 7 days old:
- a **new sale** (no table: Takeaway or Dine-in) prints a kitchen ticket (branches with the Kitchen
  Display) and an "offline receipt" (`OFF-<device>-0001`);
- a **table** (decided 2026-12-17, one device): its bill from before the internet went, if any;
  each "Send to kitchen" is a round (`OfflineRound`) and prints its kitchen ticket; Charge takes
  the cash for the bill shown (`tabBill`: the open bill + the rounds, the visit's discount) and
  prints the receipt. One `OfflineTab` per table's guests.
- **Orders** (decided 2026-12-17): what waits on the device, with Print again (receipt, kitchen
  tickets). **Kitchen** (branches with the Kitchen Display): new sales and rounds go New →
  Preparing → Ready → Served (`OfflineKitchen`); charging a table serves its rounds.
- **Cash drawer**: Pay in / Pay out (`OfflineCashMove`), never more out than it holds. While
  charging, **% Discount** (`OfflineDiscount`): up to 10 % by whoever takes payments, more only by
  a manager or the owner signed in here (no PIN can be checked offline: `snapshot.can`). Orders →
  **Remove** a dish sent offline from a table not paid yet (a manager or the owner, with why): a
  "Removed" ticket prints; sent, the round's order notes it, or is voided when nothing is left.
- **My shift** (staff signed in on the device only; no PIN kept): Clock in opens their drawer (from
  the last shift's cash, or a new float), breaks, Clock out counts and closes it
  (`OfflineShiftEvent`). `offlineShiftNow` gives the shift and the drawer's expected cash now (the
  snapshot, then each tap and cash payment in time order); a closed drawer stops only Sell.
Everything waits in the device's IndexedDB (`offline/store.ts`, stores `sales`, `tabs`, `shift`;
persistent storage is asked for, so the browser keeps it). Back online the POS, staff's My shift
(`OfflineSync`) and the offline page itself send it all by themselves (`useOfflineSync`: a popup
while sending, a dialog when the cashier must act) in the
order it happened (a clock in before the sales in its drawer, a clock out after), one by one
(`offline/actions.ts`); a shift tap not sent stops the rest:
- `sendOfflineMove`: `addMovement` at the time made (`cash_movements.offline_id`: saved once);
- `sendOfflineShift`: the drawer opened (`openFromLastShift`, else `openDrawer`) or counted and
  closed (`closeDrawer`) at the tap's time, then staff's `applyOfflineShiftStep`;
- `sendOfflineSale`: ordering's `placeOfflineOrder` saves the order where the Kitchen tab left it
  (Served with no Kitchen Display) at the time sold — still in the kitchen, the Kitchen Display
  carries on —
  with the POS's prices and taxes (a price that differs from today's menu is written in its
  activity), then `payBill` takes the cash into the seller's open drawer at that time;
- `sendOfflineTab`: each round becomes its own order on the table's visit (where the Kitchen tab
  left it; Served once paid); paid, the orders
  of the bill the guest saw that are still in the kitchen are served (`serveOfflineOrders`), then
  `payBill` is told the total paid — a bill that differs now (a guest ordered on their phone, a
  dish was voided) is refused (`billChanged`): the POS names the table, to charge it by hand, and
  Done takes the warning off. Not paid: only the rounds (the table carries on on the POS).
`orders.offlineId` is unique: sending twice saves once. Not sent yet (drawer closed, other branch,
signed out): the POS says why and tries again every 30 s.
Entry points: `index.ts` (pages) · `rules.ts` (browser-safe) · `payload.ts` (collections).
