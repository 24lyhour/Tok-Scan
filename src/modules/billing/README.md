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
Entry points: `index.ts` (pages) · `rules.ts` (browser-safe) · `payload.ts` (collections).
