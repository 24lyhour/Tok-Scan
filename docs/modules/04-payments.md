# Module 4 — Online payments (ABA PayWay)

Guide p.5–6 (S08 Payment method, S09 QR payment, S10 Payment success, S11 Digital receipt) and
p.19 (Settings → Payments). Decisions taken with the product owner on 2026-12-07 are marked
**(decided)**; the others were taken while building (2026-12-08) and can still change.

## 1. What it does

1. A restaurant connects **its own ABA PayWay merchant account** **(decided: ABA PayWay first)**.
   Guests pay with **ABA Mobile** (deep link) or **any KHQR bank app** (Bakong). The money goes
   straight to the restaurant's account. tok-scan never holds it; it only bills the subscription.
2. On the guest's bill (`/r/{org}/t/{label}/bill`), once everything is served and ABA is switched
   on, the guest sees **Pay $30.67 · KHQR / ABA** (saffron). **Request bill** stays below it for
   cash and card: "A staff member will come to your table".
3. **Pay** shows the S09 card: the KHQR code, the amount, a countdown (5 min), **Open in ABA
   Mobile**, "Waiting for payment… please don't pay twice", and **Change method**.
4. **Paid only after the bank says so (guide p.6):** tok-scan asks ABA (Check transaction) when
   ABA calls back **and** every few seconds while the guest's screen waits. Only ABA's answer
   "approved, this amount, USD" counts. The callback's own body is never trusted.
5. Paid → the same invoice `INV-…` and payment `TXN-…` as at the counter (method **ABA Pay**,
   reference = the bank's approval code), the orders are marked paid, the visit closes, and the
   guest's phone shows **Payment successful** and the receipt (S10 + S11).

## 2. Settings → Payments (`/settings/payments`)

Owner / admin only (`canSetUp`), in their own browser (never a staff device).

1. **Keys:** merchant ID, API key (**encrypted at rest** with AES-256-GCM from `PAYLOAD_SECRET`,
   never read back, not even by the owner), sandbox / live. Saving new keys switches online payment
   **off** until a new test.
2. **Test connection:** a signed Check transaction for a made-up id. Answered = the merchant, key
   and this server's domain are accepted. The result and time are saved and shown.
3. **Guests can pay with ABA:** on / off, **on only after a successful test**.
4. **What to give ABA:** this site's domain and the callback URL (`/payway/callback`), with Copy.

## 3. The checkout (`checkout-payments`)

One row per **Pay** tap: what ABA was asked to collect. Written only by tok-scan's server; staff
read them. Scoped to the organization (`tenant`) and the branch (`outlet`).

| Field                   | What                                                                      |
| ----------------------- | ------------------------------------------------------------------------- |
| `tranId`                | ABA's `tran_id`, unique, "TS" + 12 letters / digits                       |
| `outlet` · `session`    | the branch and the visit                                                  |
| `orders` · `billKey`    | exactly the orders this payment bills (the same `billKey` as the invoice) |
| `amount`                | USD, what ABA was asked for                                               |
| `status`                | pending · paid · failed · expired · cancelled · duplicate                 |
| `expiresAt`             | when the QR stops working (5 min)                                         |
| `qrString` · `deeplink` | what ABA answered (the KHQR text, the ABA Mobile link)                    |
| `invoice` · `apv`       | once paid: the invoice and the bank's approval code                       |
| `message` · `paidAt`    | ABA's last answer, when it was paid                                       |

Rules:

- **No double pay (guide p.6):** while a checkout of the visit is pending and not expired, a new
  Pay tap shows the same QR (never a second one), and the **counter can't take payment** for that
  visit (`onlinePending`, "The guest is paying online — wait or ask them to change method").
- **Change method** first **closes the transaction at ABA** (close-transaction: a payment after
  that is rejected or reversed by ABA), then asks ABA once more: paid just before → settled as paid;
  else → `cancelled`. ABA can't be reached → it stays pending ("try again").
  The QR still works until it runs out, so ABA's callback for a `cancelled` checkout is still settled
  (decided 2026-12-08): paid if the bill is still open, `duplicate` if the cashier took it meanwhile.
- Past `expiresAt` and still not approved → `expired` (the guest can tap Pay again).
- ABA says declined / cancelled → `failed`.
- **Settling** (callback, the guest's screen, Change method) is one database transaction: the
  invoice, the payment, the paid orders and the checkout's `paid`. Two settles at once can't bill
  twice (the invoice's `billKey` is unique; the loser finds the checkout already paid).
- **Approved, but the orders were already paid another way** (cash taken anyway): the checkout
  becomes `duplicate` and is logged. The owner refunds it in the ABA merchant portal.
- The amount is the bill when Pay was tapped. A dish served after that is not in it; it stays on the
  bill and is paid next.

## 4. Callback (`POST /payway/callback`)

- Public (ABA calls it). Reads only `tran_id` (JSON or form), finds the checkout, then asks ABA
  (Check transaction, signed with the restaurant's key) and settles. Always answers 200 so ABA
  doesn't retry forever; an unknown `tran_id` is ignored.
- ABA endpoints used: purchase, check-transaction-2 (real time; not transaction-detail, which is
  limited to 10 / min) and close-transaction.
- ABA only calls whitelisted domains: the owner gives ABA the domain and URL shown in Settings.

## 5. Screens

| Route                     | Who          | What                                                             |
| ------------------------- | ------------ | ---------------------------------------------------------------- |
| `/settings/payments`      | owner, admin | keys, Test connection, Guests can pay with ABA, what to give ABA |
| `/r/{org}/t/{label}/bill` | guest        | Pay (S08 simplified) → QR card (S09) → Paid + receipt (S10, S11) |
| `/payway/callback`        | ABA          | settles a checkout                                               |

## 6. Code

- `src/modules/payment-methods`: the gateway settings, the ABA client (`server/aba-payway.ts`), the
  ABA rules (`logic/aba.ts`) and the `checkout-payments` collection.
- `src/modules/billing/online`: the guest's Pay, the QR card, settling, and the callback. It uses
  the payment-methods public API, and billing's own `saveInvoice` (shared with the counter's
  `payBill`).

## 7. Not in this version

Card payments online · Bakong KHQR without ABA (direct NBC) · refunds through ABA's API (the owner
refunds in the ABA portal; tok-scan records it with **Refund** as for KHQR) · split the bill online
(S12) · a list of online payments for the owner · PDF / email receipt and verify QR (S11) · rate
your meal (S10).
