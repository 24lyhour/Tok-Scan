# billing

Module 3 — the bill and cash payment (first version). Spec: [`docs/modules/03-billing.md`](../../../docs/modules/03-billing.md).
Layout: docs/ARCHITECTURE.md. Depends on `ordering` (visits, orders); ordering only links here by URL.

| Folder / file           | What                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `collections/invoices/` | one per payment of a visit: `INV-{CODE}-YYMM-NNNNN`, orders, totals, Riel, `billKey` (unique) |
| `collections/payments/` | the ledger (never edited or deleted): `TXN-…`, method, amount, received, change, who, when    |
| `logic/`                | pure: running bill lines + totals, can it be paid, change, quick amounts, invoice numbers     |
| `server/`               | a visit's bill, `payCash` (invoice + payment + close the visit), the guest's signed link      |
| `validation/`           | error codes + Zod schemas (take cash, request bill)                                           |
| `desk/`                 | `/billing` (owner, Manager, Cashier): tables to pay, the bill, cash with change, Paid today   |
| `guest/`                | `/r/{org}/t/{label}/bill?k=`: the guest's bill, Request bill, the receipt once paid           |

Who: invoices and payments are written only by tok-scan's server (`overrideAccess`) after the
`processPayments` check; staff read them as themselves. The paid receipt shows only on the phone
that asked for the bill (signed `v` link, `server/visit-link.ts`).
Entry points: `index.ts` (pages) · `rules.ts` (browser-safe) · `payload.ts` (collections).
