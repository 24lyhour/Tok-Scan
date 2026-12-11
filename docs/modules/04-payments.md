# Module 4 — Online payments (ABA PayWay)

Guide p.5–6 (S08 Payment method, S09 QR payment, S10 Payment success, S11 Digital receipt) and
p.19 (Payments). Decisions taken with the product owner on 2026-12-07 are marked
**(decided)**; the others were taken while building (2026-12-08) and can still change.

## 1. What it does

1. A restaurant connects **its own ABA PayWay merchant account** **(decided: ABA PayWay first)**.
   Guests pay with **ABA Mobile** (deep link) or **any KHQR bank app** (Bakong). The money goes
   straight to the restaurant's account. tok-scan never holds it; it only bills the subscription.
2. On the guest's bill (`/r/{org}/t/{label}/bill`) the guest picks a **payment method** (S08,
   like an online shop's checkout; decided 2026-12-08): **ABA KHQR** (Fastest) ·
   **Credit/Debit Card** · **Cash**, only those the owner switched on. ABA PayWay's style (their
   merchant guideline): one row each with ABA's logo tile (`public/payments/`, unchanged), the name,
   one line of help and a ›; **tapping a row starts it**:
     - ABA KHQR: open once everything is served and ABA PayWay is on. ABA's combined flow
       (`abapay_khqr_deeplink`: one ABA answer with both `abapay_deeplink` and the QR): on a phone
       it opens ABA Mobile at once; the QR stays on the bill as the fallback (no ABA app, or back
       from it) for any bank app. On a computer: the QR only. There is no separate "ABA Pay"
       choice (merged 2026-12-08; the old `guestPayments.aba` switch is hidden and unused).
     - Card / Cash call staff (the card row shows the Visa · Mastercard · UnionPay · JCB logos;
       the card is still paid on the staff's machine, not online). The visit becomes "Bill requested" and
       staff see the method on the POS ("Bill requested · Card", `table-sessions.billMethod`). The
       guest can still change their mind (another method, or pay online).
3. **Pay** shows the S09 card: the KHQR code, the amount, a countdown (5 min), **Open in ABA
   Mobile**, "Waiting for payment… please don't pay twice", and **Change method**.
   ABA's **website** guideline, followed as written (decided 2026-12-10, after the ABA PAY deeplink
   opened from the guest's browser showed "Invalid QR" while the same QR scanned paid):
     - **Guest bill / cart (`flow: web`)**: Pay saves the payment and signs the purchase on the server
       (`payment_option = abapay_khqr`, `continue_success_url` = the guest's bill, `return_url` = the
       callback) — the hash leaves the server, never the key. The guest's browser sends it through
       **ABA's JS plugin** (`checkout.payway.com.kh/plugins/checkout2-0.js`, ABA's published script;
       sandbox or live comes from the form's address): ABA's window opens over the bill — a bottom
       sheet on a phone (it opens ABA Mobile itself), a popup with ABA's QR on a computer. tok-scan
       opens no app link of its own. The bill shows "Paying with ABA KHQR" (no QR), **Pay with ABA
       KHQR** to open ABA's window again (the old payment is given up at ABA first, a new `tran_id`
       signed) and **Change method**;
     - **POS / customer display / counter QR (`flow: qr`)**: the server asks ABA's **QR Payment API**
       (`generate-qr`, JSON, `payment_option = abapay_khqr`, `qr_image_template = template3_color`,
       hash order confirmed by ABA — decided 2026-12-11: two ABA flows, not one) and draws the QR from
       `qrString` exactly, as ABA's POS guideline asks (no hosted page). It needs QR-on-API on the
       merchant profile and the domain whitelisted; if ABA refuses, the server falls back to the
       Purchase API (`abapay_khqr_deeplink`, `qr_string`) and logs why. The local fake bank
       (`ABA_FAKE=1`) uses this flow for guests too;
     - a web payment ABA never received (the guest closed the window before sending) has nothing to
       close: Change method / Pay again just cancel it; it runs out like an unpaid one;
     - sandbox: test with ABA's test app / simulator only, never with the production ABA app.
4. **Paid only after the bank says so (guide p.6):** tok-scan asks ABA (Check transaction) when
   ABA calls back **and** every few seconds while the guest's screen waits. Only ABA's answer
   "approved, this amount, USD" counts. The callback's own body is never trusted.
5. Paid → the same invoice `INV-…` and payment `TXN-…` as at the counter (method **ABA Pay**,
   reference = the bank's approval code), the orders are marked paid, the visit closes, and the
   guest's phone shows **Payment successful** and the receipt (S10 + S11).

### Pay before the kitchen (per branch, decided 2026-12-08)

Settings → Kitchen & service → **Guests pay before the kitchen** (`outlets.guestPayFirst`, off by
default = the guide's flow: eat, then pay once). On (café, fast food), as most QR-ordering systems
do it:

1. The cart is a shop's checkout in two steps: **1 Cart** → **Checkout · $X** → **2 Checkout**: the
   order summary and the payment method rows (ABA KHQR first); tapping a row places the order.
   Only then is the order saved (`payFirst`) and the guest goes on to pay
   it on the bill (`&pay=khqr` starts the QR by itself). No "Send to the kitchen?" question.
2. The kitchen board doesn't show it until it is paid (`paidAt`), like an order with no table.
3. ABA KHQR: paid → the kitchen gets it at once. Cash / Card: it waits on the POS
   ("Bill requested · Cash", "Not in the kitchen yet"), and goes to the kitchen when staff take the
   money.
4. After paying, the guest sees Payment successful ("The kitchen is preparing your order") and
   tracks it in My orders. The table stays open: each new order is its own checkout. Staff close
   the table when the guests leave (Close, once everything is served).
5. An unpaid order waits as "Waiting for payment · Pay now" on the guest's orders. Staff can cancel
   it; nothing was cooked.

## 2. Settings → Payments (`/settings/payments`) and the sidebar's Payments (`/payments`)

Owner / admin only (`canSetUp`), in their own browser (never a staff device).

1. **Keys:** merchant ID, API key (**encrypted at rest** with AES-256-GCM from `PAYLOAD_SECRET`,
   never read back, not even by the owner), sandbox / live. Saving new keys switches online payment
   **off** until a new test.
2. **Test connection:** a signed Check transaction for a made-up id. Answered = the merchant, key
   and this server's domain are accepted. The result and time are saved and shown.
3. **Guests can pay with ABA:** on / off, **on only after a successful test**.
4. **What to give ABA:** this site's domain and the callback URL (`/payway/callback`), with Copy.
5. **Payment methods** (sidebar → Payments, `/payments`, decided 2026-12-08): a card per method
   (ABA KHQR, Card, Cash) with two switches, **where** it can be used: **Guest menu** (the bill
   guests open from the table QR, and pay-first checkout) and **POS** (the cashier; Other is always
   there). Saved on `organizations.guestPayments` and `organizations.posPayments`, all on by
   default. Rules (`switchPayment`):
     - Cash / Card for guests means paying a staff member, who takes it on the POS: on for guests
       turns it on at the POS; off at the POS turns it off for guests. So "no cash from the menu,
       cash at the counter" is: Cash · Guest menu off, Cash · POS on.
     - ABA KHQR: guests pay ABA online (needs ABA PayWay on), the POS shows its own QR: each on
       its own.
     - Each side keeps at least one way to pay (`keepGuestMethod`, `keepPosMethod`). Guests with
       only ABA KHQR, and ABA PayWay switched off later: they are offered Card and Cash (a staff
       member takes it).
       The server checks too: `takePayment` / `startCounterQr` refuse a method off for the POS,
       `requestBill` one not offered to guests (`methodOff`).
6. **Settings → Rates & taxes** (`/settings/rates`, its own tab next to Payments, decided
   2026-12-11) holds the two below; Payments keeps ABA PayWay and the payment methods.
   **Taxes & charges:** VAT and the service charge of this branch (`outlets.taxes`) — each switched
   on / off at once and its % changed (0–100, `percentRange`), with a live $10.00 example. New
   orders use them; orders already placed keep their amounts. Takeaway pays no service charge.
   **Exchange rate** (decided 2026-12-09: the rate moves, so it is set here; 2026-12-11: a list
   with scheduling, and an Automatic option):
   - **A list per branch** (`exchange-rates`: rate 1,000–10,000, `activeFrom`, source `manual` /
     `market`). The rate in use = the row with the latest `activeFrom` that has started. No new
     rate → the last one stays in use. Owner / admin: **Add rate** (now, or **on a date**: from
     00:00 that day in Phnom Penh, tomorrow or later → "Scheduled"), **Use today** (an earlier or
     scheduled rate in use from now on), **Edit** (the number; a scheduled one may move day),
     **Delete** (the one before is in use again; the last rate that started can't go: `lastRate`).
   - **Where it's read:** `exchangeRateNow(payload, outlet)` — new bills, Take payment, the cash
     drawer, the guest bill, the guest menu and Menu Riel prices. A scheduled rate is used from
     00:00 exactly. The number is also copied to `outlets.currency.exchangeRate` on every change
     and by the daily job (previews still read it). Paid invoices keep the rate they were paid at.
   - **Automatic (daily)** (`outlets.currency.rateMode`): the market rate from ExchangeRate-API
     (`open.er-api.com/v6/latest/USD`, no key, daily; NBC's site refuses automated reads), rounded
     to the nearest 1 / 10 / 50 / 100 (default 100) plus an adjustment of ±500. A `market` row is
     added only when the resulting rate changes. Source down → the last rate stays (card says so;
     no market rate yet → `rateSource`). The credit "Rates By Exchange Rate API" is shown (their
     terms). A rate added by hand on Automatic is in use until the next daily update changes it.
   - **Daily job:** `GET /cron/exchange-rate` (vercel.json, 17:05 UTC = 00:05 Phnom Penh), only
     with `Authorization: Bearer $CRON_SECRET`: copies started rates to the branches, then
     Automatic branches get today's market rate. By hand: `yarn rate:refresh`.
   Code: `src/modules/payment-methods/exchange-rate/`, `server/rates.ts`, `server/market-rate.ts`.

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
  Nor can it change the bill under ABA's amount: discount, void, edit items, cancel bill and move
  table are refused the same way (audit 2026-12-08).
- A checkout that never got its QR (ABA didn't answer, or the server stopped mid-way) is marked
  `failed`, and after 30 s it no longer blocks the guest or the counter.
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

## 4b. At the counter: ABA QR on the POS and the customer display (decided 2026-12-08)

ABA's POS flow. With ABA PayWay on, **KHQR** in the POS's Take payment shows **Show ABA QR · $X**
instead of "Confirm KHQR" (a split part is still confirmed by hand):

1. The cashier taps it → the same `startCheckout` as the guest's bill (`source: 'counter'`) → ABA's
   `qr_string`, drawn as a KHQR code.
2. The QR shows on the POS (`KhqrPayCard`), **Full screen** (the tablet turned to the customer;
   the browser's own full screen) and on the **customer display** (`/display`).
3. The POS asks every 3 s (`checkCounterQr` → `settleCheckout`, ABA's Check Transaction); ABA's
   pushback settles it too. Paid → "Paid · INV-…" with Print receipt; the display says **Thank you**.
4. Declined / ran out → back to **Show ABA QR** for a new one. **Cancel QR** closes it at ABA.
5. A reload (or the sheet closed and opened again) shows the same QR at once: it is kept on the
   device per visit, like the rest of Take payment; on another device the QR still waiting at ABA
   comes back (`resumeCounterQr`). The customer display keeps showing it meanwhile.
6. **The guest is paying** (decided 2026-12-09): while the guest's own ABA QR is open on their
   phone (`source: 'guest'`, pending, not expired), the POS ticket and Take payment say "The guest
   is paying $5.78 with ABA on their phone (until 11:19). Wait for it before you charge, or the
   bill is paid twice." (`guestPayingOn` in `billing/desk/data.ts`). Once ABA confirms, the bill is
   paid and Charge goes away; paid twice anyway = `duplicate`, refunded in ABA.

**Customer display** (`/display?till=CODE`, full screen, no sidebar; owner or cashier on the
branch's device), like any POS customer display. Each POS device is a **till** with its own code
(kept on the device). The display shows the first that applies:

1. "Thank you": ABA confirmed the payment, or the POS shows "Paid" (any method);
2. **the order**: on the left each dish as the cashier rings it up (quantity, options, note,
   amount; the one just added glows), then the subtotal, discount, service charge and VAT; on the
   right the **total**, big, in dollars and Riel — or ABA's QR while the payment waits;
3. Welcome, with the restaurant's logo.

**Customer display** on the POS toolbar: **Second screen on this computer** (opens on the external
monitor when the browser can place windows: Chrome / Edge, permission asked once; else drag it
there) or **A tablet facing the customer** (sign in on the tablet as the owner or a cashier, then
scan the code shown, or open the link). The POS sends its till's feed at once to a window in the
same browser (`BroadcastChannel`) and saves it a moment later (`customer-displays`, one row per
till) for a tablet, which asks every 2 s; the newest wins. The QR is always drawn by the server from
ABA's answer (the feed only names the payment); text from the POS is shown as text only.

## 5. Screens

| Route                     | Who          | What                                                                         |
| ------------------------- | ------------ | ---------------------------------------------------------------------------- |
| `/settings/payments`      | owner, admin | keys, Test connection, Guests can pay with ABA, what to give ABA             |
| `/payments`               | owner, admin | what guests can choose only: the same cards (ABA KHQR, Card, Cash), on / off |
| `/r/{org}/t/{label}/bill` | guest        | Payment method (S08) → QR card (S09) → Paid + receipt (S10, S11)             |
| `/payway/callback`        | ABA          | settles a checkout                                                           |
| `/pos` → Take payment     | cashier      | KHQR → Show ABA QR (§4b)                                                     |
| `/display?till=…`         | cashier      | a till's customer display (§4b)                                              |

## 6. Code

- Reusable payment UI: `src/shared/components/payment` — knows nothing of bills or orders:
     - `PaymentMethodPicker` (ABA-style rows, tap to pay), `PaymentMethodTile` + `PAYMENT_LOGOS`;
     - `KhqrCode` (the code in KHQR's frame), `KhqrPayCard` (S09: guest bill, POS),
       `CustomerQrScreen` (big: customer display, POS full screen);
     - `usePaymentStatus` ("paid yet?" every few seconds), `useCountdown` / `mmss`.
- One server flow for every ABA payment: `billing/online/server/start.ts` `startCheckout` (guest
  action and POS action), `checkout.ts` `findPendingCheckout`, `settle.ts` `settleCheckout`.
- POS: `billing/desk/qr-actions.ts` (start / check / cancel / simulate) and
  `desk/components/counter-qr.tsx`; display: `billing/display/` (`open-display.ts` places the
  window on the external monitor, `display-ticket.tsx` the order).
- The till's feed: `src/shared/lib/customer-feed.ts` (types, checks) and `use-customer-feed.ts`:
  `useFeedPart('ticket' | 'adding' | 'paying')` (the POS page, the order pad, the ABA QR),
  `useFeedSink` (saves it: `billing/display/actions.ts` `saveCustomerDisplay`), `useLocalFeed`
  (the display, same browser), `tillCode`. Saved in `customer-displays`; the pairing dialog is
  `billing/display/components/display-pairing.tsx`.

- `src/modules/payment-methods`: the gateway settings, the ABA client (`server/aba-payway.ts`), the
  ABA rules (`logic/aba.ts`) and the `checkout-payments` collection.
- `src/modules/billing/online`: the guest's Pay, the QR card, settling, and the callback. It uses
  the payment-methods public API, and billing's own `saveInvoice` (shared with the counter's
  `payBill`).

- **Local testing without ABA keys:** `ABA_FAKE=1` in `.env` (`server/aba-fake.ts`). Nothing goes
  to ABA: Test connection passes, Pay shows a test QR, and the guest's QR card has **Simulate
  payment / Simulate decline** (settled exactly like a real confirmation). Settings shows a banner
  while it is on. Ignored by a production build (`NODE_ENV=production`, Vercel production).

## 7. Not in this version

Card payments online · other wallets (Wing, Alipay, WeChat Pay; S08) · Bakong KHQR without ABA (direct NBC) · refunds through ABA's API (the owner
refunds in the ABA portal; tok-scan records it with **Refund** as for KHQR) · split the bill online
(S12) · a list of online payments for the owner · PDF / email receipt and verify QR (S11) · rate
your meal (S10).
