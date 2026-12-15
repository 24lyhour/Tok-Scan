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
| `logic/pay-methods.ts`       | which ways to pay owners are offered (console → Payment methods) — pure, unit-tested    |
| `server/invoices.ts`         | create, pay (ABA QR or card window), record payment (atomic), apply, void, mark paid    |
| `server/autopay-store.ts`    | auto-renew's record: start saving a card, ABA's token callback, stop (removed at ABA)   |
| `server/autopay.ts`          | auto-renew's monthly charge (MITR_FIX / MITU_FLEX), checked with ABA before it counts   |
| `server/autopay-link.ts`     | "Set up auto-renew" without paying: Link card (signed form) / Link account (ABA's QR)   |
| `server/tokscan-aba.ts`      | tok-scan's ABA account (console → Payment gateways; fake with `ABA_FAKE=1` in dev)      |
| `server/callback.ts`         | ABA's callback → `/payway/plan-callback` (payments, and saved cards)                    |
| `server/cron.ts`             | daily job → `/cron/subscriptions`: booked plans switch, stale invoices void, auto-renew |
| `server/reminders.ts`        | owner emails (auto-renew on): "renews on …" · card expires (30 / 3 days) · card expired |
| `server/staff-alert.ts`      | the daily job's email to tok-scan staff: held, stopped, errors, ABA off, job failed     |
| `receipt/`                   | `/plan-receipt/{number}`: a paid invoice's receipt, A4: Download PDF, Print, Share      |
| `billing/`                   | the `/settings/billing` page (owner / admin in their own browser), actions, components  |
| `console/`                   | the console's Plan & billing block (org panel): Mark paid (with reference) · Cancel     |

## Rules

- **Ways to pay** (console → Payment gateways → **Payment methods**): ABA KHQR, ABA PAY, card and
  auto-renew, each on / off for every restaurant (ABA enables each on the merchant account
  separately — switch off one it hasn't). Only while online payment is on. Off: hidden on Plan &
  billing and refused by the server (`methodOff`); auto-renew needs card or ABA PAY; cards already
  saved keep renewing. Bank transfer is always offered.
- **Prices** come from `core/plans.ts` (`PLAN_PRICES`); a year costs 10 months.
- **New** (trial, or the paid plan has run out): starts when paid, for one period.
- **Renewal** (same plan and period): continues from `paidUntil`.
- **Upgrade** (same period, dearer plan): starts when paid. The amount is the new price for the
  days left, minus what is already paid for them. `paidUntil` stays the same.
- **Anything else** (a cheaper plan, another period) is **booked, not charged** (decided
  2026-12-14, as Stripe and the app stores do). It starts when the current period ends and is paid
  then: by auto-renew 3 days before, or by the owner, who is asked to pay only in its last 14 days.
  Until it starts nothing is locked. Choosing another plan replaces it, and "Keep <plan>" or
  "Cancel change" drops it. The daily job (or the next visit to the page) switches it on its day.
- **A next period already paid** (a change booked and paid earlier) counts as **credit**. Another
  plan for that period costs only the difference, and the old payment is then used up (marked
  applied without switching). A cheaper plan is refused, because there are no refunds online.
- **Auto-renew follows the next plan** when the card or ABA account was *linked* (ABA's flexible
  amount, MITU_FLEX), and renews the new plan afterwards. A card saved with a payment (ABA's fixed
  amount, MITR_FIX) pays only its own plan. If a change is booked, the page warns, and at charge time
  auto-renew stops (`planChanged`) and the owner pays it.
- **A declined card is tried again** (decided 2026-12-14, `AUTO_RENEW_RETRY_DAYS`): 1, then 2, then
  2 days later — 3 days before the end, 2 days before, the last day, the grace period's last day.
  The owner is emailed after each decline (the next try's date, or "stopped") and sees it on Plan &
  billing and the dashboard. After 4 declines auto-renew stops; the invoice stays to pay.
- **An expired card is never charged** (decided 2026-12-14): when the renewal comes due and the
  saved card's date has passed, auto-renew stops (`failed`, `expired`) without asking ABA, the
  renewal invoice stays to pay, and the owner gets one email: pay it yourself, or link a new card.
- **Grace, then locked** (decided 2026-12-14, `core → planLockOf` / `planLockNow`). When a paid
  period ends, every app page shows a red bar for `PLAN_GRACE_DAYS` (2 days). The free trial has no
  grace: it locks the moment it ends, after a week of warnings on the dashboard. A next period
  already paid (a booked change the daily job hasn't switched yet) counts as paid. Once locked,
  every app page shows the lock screen except Plan & billing (to pay) and My shift (to close the
  till), and guests' QR ordering says the restaurant is unavailable. Nothing is deleted, and
  paying unlocks everything at once. Chain is never locked automatically.
- **Paid = active.** Paying activates a restaurant on the trial or waiting for approval, with no
  approval by tok-scan. A suspended or closed restaurant stays that way.
- **Limits:** a plan too small for the outlets / tables / active staff in use is refused.
- **A smaller plan booked keeps its limits from now** (decided 2026-12-14, `core → limitsNow`):
  while a smaller plan is booked for the next period (paid or not), nothing is added past its
  limits — no outlet, table or active staff member it couldn't hold on the day it starts.
  Cancelling the change lifts it. Plan & billing, the switcher and Staff say so.
- **More used than the plan allows** (data from before a change, or a plan set by tok-scan): the
  dashboard and Plan & billing warn; nothing new can be added until the extra ones go or the
  plan grows. Nothing is deleted or locked.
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
     - **Stops waiting (decided 2026-12-14):** ABA can refuse on its own page and never call
       back, e.g. "Service is not enable" (code 32) when COF isn't switched on. So a link still
       without a token after **5 minutes (card)** or **11 minutes (ABA account, its QR lasts 10)**
       shows **"not saved"**, with Set up auto-renew offered again (`abandonedLink` in
       `logic/billing.ts`, asked by the page's 4-second check too). A token that comes later
       still turns auto-renew on.
     - **The callback's token is never trusted (audit 2026-12-14):** `/payway/plan-callback` is
       public and ABA doesn't sign it. For a link it only makes tok-scan ask ABA (Get token details,
       signed); the body's token is ignored. A token saved with a first payment (ABA has no lookup
       for it) is taken only when the callback names that payment's `tran_id`
       (`acceptCallbackToken` in `server/autopay-store.ts`). Confirm on ABA's sandbox that this
       callback carries `tran_id`.
     - **Never charged twice (audit 2026-12-14):** when yesterday's renewal is still waiting, the
       daily job charges it again only once ABA says the old payment failed, or has closed it.
       Otherwise it waits and counts a decline, so the owner is told after 3
       (`renewalInvoice` in `server/autopay.ts`).
     - **Reminders (decided 2026-12-14):** while auto-renew is on, the daily job emails the owner
       once per period **7 days before it ends** ("your plan renews on …", before the first try 3
       days before), and once per expiry date when the saved card or ABA account **expires within
       30 days**, then a **last time 3 days before** (`CARD_EXPIRY_FINAL_DAYS`) while the same card
       is still saved and hasn't expired (a card first seen that late: one email, counted as the
       last). Once its date has passed, **"card expired"** once (link a new card, or pay yourself
       before the period ends) — and no "renews on" for a card that can't pay. A new card has its
       own expiry date and starts again. Both due on the same day: one email. Owners have no saved language, so emails use
       the restaurant's main language (its guest-menu language), else English. An ABA account's
       expiry counts from its last charge (ABA: 90 days), so a monthly charge never warns. Plan &
       billing shows the same "expires on …" note on the auto-renew card.
     - **Staff alert (decided 2026-12-14):** what the daily job can't do by itself (a renewal held,
       auto-renew stopped after declines, a charge error, ABA switched off while auto-renews wait, a
       reminder that can't be sent, the job failing) is emailed once per run to every tok-scan staff
       account (`admins`), in English, and logged. Console → Overview → Needs attention lists
       auto-renews with declined tries, or stopped in the last 14 days.
     - **Sandbox test:** [docs/aba-cof-sandbox-checklist.md](../../../docs/aba-cof-sandbox-checklist.md).
     - **Before going live:** ABA must enable COF on tok-scan's merchant profile, with
       `https://<domain>/payway/plan-callback` as its COF callback. ABA's pages disagree on the hash
       orders and on how the callback is signed, so confirm them on ABA's sandbox
       (`payment-methods/logic/aba-cof.ts`).
- **Receipts (decided 2026-12-14):** each paid invoice has a receipt (Billing history → the
  receipt icon): A4, the restaurant and owner's email; a Subscription block (the plan's badge,
  New / Renewal / Upgrade, billing and its price, service period, the plan's limits); the charges
  (the plan, an upgrade's credit),
  total, how and when it was paid, in the guide's receipt style (p.6 S10/S11, decided 2026-12-15:
  the amount on brand green, dashed rules, a "Scan to verify" QR of its share link, a torn edge).
  **Download PDF** saves an A4 PDF file that the browser draws from the page (modern-screenshot +
  jsPDF, loaded on the first click; a phone's page is laid out A4-wide for it). **Print** uses the
  browser's print dialog, whose "Save as PDF" keeps the text selectable. Both keep Khmer and Chinese
  exactly as on screen, which PDF libraries' own text doesn't (they break Khmer).
  **Share** gives a private link (`?k=`, an HMAC of the invoice signed with `PAYLOAD_SECRET`,
  `logic/receipt-key.ts`): anyone who has it sees that one receipt, read-only, without logging in
  (for an accountant). On a phone it opens the share sheet; on a computer it copies the link. A wrong
  key looks the same as an unknown number. Changing `PAYLOAD_SECRET` ends every shared link.
- **Chain** is arranged with sales and set by tok-scan staff (Edit organization → Plan).

Entry points: `index.ts` (pages, callback, cron, console block) · `rules.ts` (browser-safe) ·
`payload.ts` (collections).
