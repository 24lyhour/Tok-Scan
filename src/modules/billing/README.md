# billing

Module 3 — the bill and cash payment (first version). Spec: [`docs/modules/03-billing.md`](../../../docs/modules/03-billing.md).
Layout: docs/ARCHITECTURE.md. Depends on `ordering` (visits, orders); ordering only links here by URL.

| Folder / file                 | What                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------------------- |
| `collections/invoices/`       | one per payment of a visit: `INV-{CODE}-YYMM-NNNNN`, orders, totals, Riel, `billKey` (unique)      |
| `collections/cash-drawers/`   | each opening of the branch's drawer: float, who / when; at closing the count, expected, difference |
| `collections/cash-movements/` | pay in / pay out on an open drawer (ledger): amount, reason, who, when                             |
| `collections/payments/`       | the ledger (never edited or deleted): `TXN-…`, method, amount, received, change, who, when         |
| `logic/`                      | pure: running bill, can it be paid, change, quick amounts, invoice numbers, drawer totals          |
| `server/`                     | a visit's bill, `payCash` (invoice + payment + close the visit), the drawer, the guest's link      |
| `validation/`                 | error codes + Zod schemas (take cash, request bill)                                                |
| `drawer/`                     | `/billing/drawer`: open (float), pay in / out, count and close, closed drawers                     |
| `components/`                 | the Billing tabs (Take payment · Cash drawer)                                                      |
| `desk/`                       | `/billing` (owner, Manager, Cashier): tables to pay, the bill, cash with change, Paid today        |
| `guest/`                      | `/r/{org}/t/{label}/bill?k=`: the guest's bill, Request bill, the receipt once paid                |

Who: invoices and payments are written only by tok-scan's server (`overrideAccess`) after the
`processPayments` check; staff read them as themselves. The paid receipt shows only on the phone
that asked for the bill (signed `v` link, `server/visit-link.ts`).
Entry points: `index.ts` (pages) · `rules.ts` (browser-safe) · `payload.ts` (collections).
