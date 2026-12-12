# subscriptions — Module 15, Plan & billing (guide p.26)

A restaurant chooses its tok-scan plan and pays **tok-scan**. Paying online uses tok-scan's **own**
ABA PayWay merchant account, set by tok-scan staff in the console → **Payment gateways** (one
record, the `tokscan-billing` global, API key encrypted). It never uses a restaurant's ABA account:
those are for guests paying the restaurant (Module 4). A bank transfer is the other way to pay,
and tok-scan marks it paid in the console.

| Folder / file                | What                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `collections/plan-invoices/` | tok-scan's invoices to restaurants (read: owner / admin; written only by the server)    |
| `collections/plan-autopay/`  | auto-renew: the card a restaurant saved at ABA (token encrypted + hidden), one per org  |
| `logic/billing.ts`           | prices, quotes (new / renewal / upgrade / booked), state, staleness — pure, unit-tested |
| `server/invoices.ts`         | create, pay (ABA QR or card window), record payment (atomic), apply, void, mark paid    |
| `server/autopay-store.ts`    | auto-renew's record: start saving a card, ABA's token callback, stop (removed at ABA)   |
| `server/autopay.ts`          | auto-renew's monthly charge (MITR_FIX / MITU_FLEX), checked with ABA before it counts   |
| `server/autopay-link.ts`     | "Set up auto-renew" without paying: Link card (signed form) / Link account (ABA's QR)   |
| `server/tokscan-aba.ts`      | tok-scan's ABA account (console → Payment gateways; fake with `ABA_FAKE=1` in dev)      |
| `server/callback.ts`         | ABA's callback → `/payway/plan-callback` (payments, and saved cards)                    |
| `server/cron.ts`             | daily job → `/cron/subscriptions`: booked plans switch, stale invoices void, auto-renew |
| `billing/`                   | the `/settings/billing` page (owner / admin in their own browser), actions, components  |
| `console/`                   | the console's Plan & billing block (org panel): Mark paid (with reference) · Cancel     |

## Rules

- **Prices** come from `core/plans.ts` (`PLAN_PRICES`); a year costs 10 months.
- **New** (trial, or the paid plan has run out): starts when paid, for one period.
- **Renewal** (same plan and period): continues from `paidUntil`.
- **Upgrade** (same period, dearer plan): starts when paid. The amount is the new price for the
  days left, minus what is already paid for them. `paidUntil` stays the same.
- **Anything else** (a cheaper plan, another period): it is booked for when the current period
  ends. It can be paid now, and the daily job (or the next visit to the page) switches it on its
  day.
- **Paid = active.** Paying activates a restaurant on the trial or waiting for approval, with no
  approval by tok-scan. A suspended or closed restaurant stays that way.
- **Limits:** a plan too small for the outlets / tables / active staff in use is refused.
- **One open invoice at a time.** Choosing again replaces it. An unpaid invoice that no longer
  fits is voided, but only after ABA has been asked whether it was paid.
- **No double payments.** A payment is claimed in one SQL statement (unpaid → paid). Marking an
  invoice paid by hand first asks ABA, then closes the QR.
- **How to pay** (the shared payment picker, ABA's style): ABA KHQR (a QR in a window), a card
  (ABA's own window, its card form) or bank transfer. In ABA's order: picking Credit/Debit card
  opens ABA's card window at once (its JS plugin), with nothing asked before it. The payer
  details ABA wants come from the owner's account. "Renew automatically" is chosen on the
  invoice first, and ABA's window then shows "Save card for future payments". The local fake bank
  shows a pretend window laid out like ABA's.
- **Auto-renew** (ABA Credentials on File, decided 2026-12-12), tok-scan's plan subscription only.
  It is offered on a **monthly** invoice at the plan's **full** price: ABA charges a fixed amount
  and has no yearly schedule. The owner ticks "Renew automatically", pays by card, and the first
  payment saves the card at ABA (`ctid` tsorg0007, `CITR_FIX`, `1M`). ABA posts the token to
  `/payway/plan-callback`. It is taken only while the record is pending, and it becomes active
  once that first payment is paid. **ABA never charges by itself:** the daily job charges from 3
  days before the month ends, at most once a day (`MITR_FIX`), and the payment counts only when
  check-transaction says approved. After 3 declines in a row it stops and the owner pays the open
  invoice. A change of plan, period or price stops it. The owner can turn it off, which removes
  the card at ABA.
     - **Set up without paying** (ABA Link card / Link account): for a monthly plan still
       running, "Set up auto-renew" on Plan & billing (`server/autopay-link.ts`). For a card, the
       signed Link card form (`CITI_FLEX`) is posted top-level by the owner's browser, and ABA's
       card page takes the card and its 3-D Secure code. For an ABA account, ABA's QR on a
       computer, or ABA Mobile on a phone. The token is active as soon as ABA sends it. If the
       callback never comes, the page asks ABA through Get token details (by the link's
       `request_id`). Linked tokens are charged as `MITU_FLEX`.
     - **Before going live:** ABA must enable COF on tok-scan's merchant profile, with
       `https://<domain>/payway/plan-callback` as its COF callback. ABA's pages disagree on the hash
       orders and on how the callback is signed, so confirm them on ABA's sandbox
       (`payment-methods/logic/aba-cof.ts`).
- **Chain** is arranged with sales and set by tok-scan staff (Edit organization → Plan).

Entry points: `index.ts` (pages, callback, cron, console block) · `rules.ts` (browser-safe) ·
`payload.ts` (collections).
