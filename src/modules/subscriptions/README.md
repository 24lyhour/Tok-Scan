# subscriptions — Module 15, Plan & billing (guide p.26)

A restaurant chooses its tok-scan plan and pays **tok-scan**. Paying online uses tok-scan's **own**
ABA PayWay merchant account (env `TOKSCAN_ABA_MERCHANT_ID` / `TOKSCAN_ABA_API_KEY` /
`TOKSCAN_ABA_SANDBOX`). It never uses a restaurant's ABA account: those are for guests paying
the restaurant (Module 4). A bank transfer is the other way to pay, and tok-scan marks it paid
in the console.

| Folder / file                | What                                                                                      |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `collections/plan-invoices/` | tok-scan's invoices to restaurants (read: owner / admin; written only by the server)      |
| `logic/billing.ts`           | prices, quotes (new / renewal / upgrade / booked), state, staleness — pure, unit-tested   |
| `server/invoices.ts`         | create, pay (ABA QR), record payment (atomic), apply booked changes, void, mark paid      |
| `server/tokscan-aba.ts`      | tok-scan's ABA account from env (fake with `ABA_FAKE=1` in dev)                           |
| `server/callback.ts`         | ABA's callback → `/payway/plan-callback`                                                  |
| `server/cron.ts`             | daily job → `/cron/subscriptions` (vercel.json): booked plans switch, stale invoices void |
| `billing/`                   | the `/settings/billing` page (owner / admin in their own browser), actions, components    |
| `console/`                   | the console's Plan & billing block (org panel): Mark paid (with reference) · Cancel       |

## Rules

- **Prices** come from `core/plans.ts` (`PLAN_PRICES`); a year costs 10 months.
- **New** (trial, or the paid plan has run out): starts when paid, for one period.
- **Renewal** (same plan and period): continues from `paidUntil`.
- **Upgrade** (same period, dearer plan): starts when paid. The amount is the new price for the
  days left, minus what is already paid for them. `paidUntil` stays the same.
- **Anything else** (a cheaper plan, another period): it is booked for when the current period
  ends. It can be paid now, and the daily job (or the next visit to the page) switches it on its
  day.
- **Limits:** a plan too small for the outlets / tables / active staff in use is refused.
- **One open invoice at a time.** Choosing again replaces it. An unpaid invoice that no longer
  fits is voided, but only after ABA has been asked whether it was paid.
- **No double payments.** A payment is claimed in one SQL statement (unpaid → paid). Marking an
  invoice paid by hand first asks ABA, then closes the QR.
- **Chain** is arranged with sales and set by tok-scan staff (Edit organization → Plan).

Entry points: `index.ts` (pages, callback, cron, console block) · `rules.ts` (browser-safe) ·
`payload.ts` (collection).
