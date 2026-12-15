# ABA Credentials on File: sandbox test checklist

Run this once ABA has enabled Credentials on File (COF) for tok-scan's merchant profile, before
restaurants use auto-renew. It checks every ABA call auto-renew makes against ABA's real sandbox.
The code is in `src/modules/subscriptions` (see its README) and
`src/modules/payment-methods/server/aba-payway.ts`.

## Before you start

- [ ] ABA has confirmed in writing that COF is enabled:
     - **link card** and **link account** (`CITI_FLEX`, later charged as `MITU_FLEX`);
     - **subscription** (`CITR_FIX` + `frequency: 1M`, later charged as `MITR_FIX`);
     - the callback domain `tok-scan.store` and `https://tok-scan.store/payway/plan-callback` are
       whitelisted.
- [ ] ABA has answered:
     - Is a monthly `MITU_FLEX` charge on a linked card allowed?
     - Does the callback after a first card payment include `tran_id`?
- [ ] The test runs on a server ABA can reach: a Vercel preview, or production with
      **Sandbox** ticked. ABA can't call back to `localhost`.
- [ ] `ABA_FAKE` is **not** set on that server.
- [ ] Console → Payment gateways: tok-scan's **sandbox** merchant ID and API key are saved,
      **Test connection** passes, and the switch is **on**.
- [ ] A test restaurant on a **monthly** plan that is paid and running (Growth monthly is fine).
- [ ] Vercel → Logs is open, filtered on `ABA PayWay` and `Plan & billing`.

## 1. Link a card (unscheduled)

- [ ] Plan & billing → **Link a card**. ABA's card window opens over tok-scan (not error 32).
     - Error 32 "Service is not enable": COF is still off. Stop and go back to ABA.
     - A hash error: the Link card signature order is wrong (`linkCardHashText` in
       `payment-methods/logic/aba-cof.ts`). Note ABA's exact message.
- [ ] Enter ABA's sandbox test card, pass 3-D Secure, press **Done**. The whole tab returns to
      Plan & billing.
- [ ] Within a minute the card shows **Auto-renew · on** with the card's type and last 4 digits.
- [ ] The log shows `Plan & billing: ABA card callback` with `result: saved`, **and** an
      `ABA PayWay: token-details` call. The callback alone is never trusted: the token is fetched from
      ABA.

## 2. Turn it off

- [ ] **Turn off** → confirm. The log shows the remove-token call succeeded (no
      `saved card not removed at ABA` warning).
- [ ] ABA's merchant portal no longer lists the token.

## 3. Link an ABA account (unscheduled)

- [ ] **Link ABA account**. ABA's QR shows, with a 10-minute countdown. On a phone, the
      **Open ABA Mobile** button opens ABA Mobile.
- [ ] Approve in ABA Mobile (the sandbox app or test account ABA gives you).
- [ ] The dialog closes with "saved", and the card reads **ABA ACCOUNT**.
- [ ] Leave one link unanswered for 11 minutes: it shows **not saved**, and linking is offered
      again.

## 4. Pay with "Renew automatically" (scheduled)

- [ ] Turn auto-renew off. Choose the plan again, tick **Renew automatically**, and pay by
      **card**.
- [ ] ABA's window shows "Save card for future payments". Pay.
- [ ] The invoice is **Paid**, and auto-renew turns **on** shortly after.
- [ ] **Important:** the log line `Plan & billing: ABA card callback` shows `result: saved`.
      If it shows `result: ignored`, ABA's callback has no `tran_id`. Tell the developer:
      `acceptCallbackToken` in `server/autopay-store.ts` needs another way to check the token.
- [ ] Repeat with **ABA PAY** + Renew automatically: the ABA account is saved the same way.

## 5. The monthly charge

To charge now instead of waiting a month, a developer sets the test restaurant's `paidUntil` to
within the next 3 days (Payload admin → Organizations) and calls the daily job:
`curl -H "Authorization: Bearer $CRON_SECRET" https://<host>/cron/subscriptions`.

- [ ] A card saved by paying (step 4) is charged as **`MITR_FIX`**. The log shows
      `ABA PayWay: charge` then a check with `status: approved`.
- [ ] A linked card (step 1) is charged as **`MITU_FLEX`**.
- [ ] Billing history shows a new **Paid** invoice with reference `Auto-renew · ABA …`, and the
      plan runs a month longer.
- [ ] Calling the job again the same day charges **nothing** (one try a day).
- [ ] The receipt link (Billing history) opens the receipt. **Download PDF** saves a one-page A4
      PDF (also from a phone), and **Print** gives a clean A4 page.

## 6. Declines and staff alerts

- [ ] With ABA's sandbox **declining** card: the first charge is declined. Plan & billing and the
      dashboard show the error and the next try's date, and the owner gets the email "Auto-renew
      couldn't charge your card". It is tried again 1, then 2, then 2 days later.
- [ ] After 4 declines: **Auto-renew · stopped**, the invoice stays open for the owner, who gets
      "Auto-renew stopped … pay to keep it open", and tok-scan staff get the email "plan billing
      needs a look" naming the restaurant.
- [ ] Console → Overview → Needs attention lists the restaurant under **Auto-renew problems**.

## 7. Reminder emails

Needs `RESEND_API_KEY` on the server, with tok-scan.store verified in Resend.

- [ ] Set `paidUntil` to 5 days ahead and run the daily job. The owner gets **"Your tok-scan plan
      renews on …"** in the restaurant's language, once only (run it again: no second email).
- [ ] With a card expiring within 30 days, the email also says the card expires. Plan & billing
      shows the yellow "expires on …" note.
- [ ] Leave that card saved and move its expiry to 2 days ahead, then run the daily job: the owner
      gets **"Last reminder: your card for tok-scan expires on …"**, once only.
- [ ] Move its expiry to yesterday and run the daily job: **"Your card for tok-scan has expired"**,
      once only, and no "renews on" email. Plan & billing says "… expired on …".
- [ ] Keep it expired and set `paidUntil` to 2 days ahead, then run the daily job: nothing is sent
      to ABA, auto-renew shows **"Stopped: … had expired"**, the renewal invoice waits, and the owner
      gets **"Your card expired: pay … for tok-scan yourself"** once.

## When it all passes

- [ ] Untick **Sandbox** in Console → Payment gateways and save tok-scan's **live** merchant ID
      and API key. Then run **Test connection**.
- [ ] Do one real link-card with a real card, then turn it off.
- [ ] Note the date and the result in `src/modules/subscriptions/README.md` under "Before going
      live".
