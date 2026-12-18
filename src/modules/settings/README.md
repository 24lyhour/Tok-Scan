# settings — Settings & audit (Module 13)

Design reference: guide p.18–19 (the Settings sections; only _Tax & charges_ is drawn). Started
2026-11-30 with **Restaurant profile** and **Guest menu**; the other sections come later.

| Folder / file                    | What                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------- |
| `validation/errors.ts`           | Error codes (translated in `src/i18n/*/settings.ts → errors`)                     |
| `validation/restaurant-profile…` | Zod schema: logo, cover, description (en required, km/zh optional), social links  |
| `validation/guest-menu.schema…`  | Zod schema: default design, first language, Riel prices                           |
| `components/`                    | `SettingsHeader` (section tabs + title) · `SettingsSection` (one white card)      |
| `restaurant-profile/`            | `/settings/profile` page, inline form and the `saveRestaurantProfile` action      |
| `guest-menu/`                    | `/settings/menu` page, inline form and the `saveGuestMenu` action                 |
| `validation/shifts.schema…`      | Zod schema: 3 shift slots (restaurant + branch's own), branch mode, account codes |
| `shifts/`                        | `/settings/shifts` page, inline form and the `saveShifts` action                  |
| `validation/service.schema.ts`   | Zod schema: the branch's Kitchen display switch                                   |
| `service/`                       | `/settings/service` page (Kitchen & service), inline form and `saveService`       |
| `validation/notifications…`      | Zod schema: Telegram group chat ID, topic, the alerts' switches                   |
| `notifications/`                 | page, form, `saveNotifications` · `sendTelegramTest` · `sendTodaysSummary`        |
| `printer/`                       | `/settings/printer`: this device's printer, test page, Auto print (branch)        |
| `offline/`                       | `/settings/offline`: send offline sales by themselves, or ask (branch)            |
| `components/switch-cards.tsx`    | `SwitchCards`: a branch's switches, one card each, saved when flipped             |

**Notifications** (decided 2026-12-14, like Thalias) = Telegram alerts. tok-scan has ONE bot
(`TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`; `src/shared/lib/telegram.ts`); each restaurant adds
it to its own group and saves the group's chat ID (+ a topic, optional) on `organizations.telegram`,
for every outlet. Each alert may go to a group of its own (decided 2026-12-15: e.g. receipts to
the cashiers' group, refunds / daily summary / shifts to the owner's): `telegram.<alert>ChatId` +
`<alert>TopicId`, empty = the main group, a topic alone = that topic in the main group
(`alertTarget`, `src/shared/lib/telegram.ts`). "Send a test message" posts to every group typed,
saved or not — each told which alerts it gets — and shows Telegram's own error; "Send test" under
each alert posts to that alert's group only (`sendAlertTest`, decided 2026-12-15). Alerts: **guest payments** — each bill paid (counter or ABA online), sent
by `billing/server/telegram-alert.ts` after the payment is committed, in the background, in the
restaurant's language, as the bill's receipt (decided 2026-12-15); **refunds** — each refund the
moment money goes back (`refundPayment`), with why, who and who approved it (decided 2026-12-15);
**daily sales summary** — each branch's business day once its last shift is over, laid out like a
POS end-of-day report (decided 2026-12-15): net sales, total collected (≈ Riel), orders and average
compared with the same day last week, a ⚠️ line when the cash drawers were short or over; then,
folded (Telegram expandable quote), sales from gross to total, payments by method (counts), the
drawers' check, dine-in / takeaway / cancelled, the busiest hour, each shift (2+), best sellers. The
same numbers as Reports → Sales summary, with the day's Sales summary Excel file attached (the
message is its caption when it fits) (`reports/server/daily-summary.ts`,
sent by `/cron/daily-summary` just after midnight; `outlets.dailySummarySent` stops a second send;
a day with no sales sends nothing). "Send today's summary now" sends this outlet's day so far to the
saved group, and cashiers send it from My shift; the message ends with who sent it, or 🤖 when the
cron sent it (decided 2026-12-15); **shift closed** — each staff shift when it closes (by them, the owner, or by itself):
net sales, orders, the money they took, discounts, and the cash drawer they closed, ⚠️ when short
or over (decided 2026-12-15; `staff/server/shift-alert.ts`, `organizations.telegram.shifts`) — and,
under the same switch ("Staff clock in & out"), each clock-in: who, when, late or on time, or 🤖 Auto. No bot on the server: the page says so and nothing is sent. Once a group is saved
the Telegram card is **locked** (as the ABA keys, `shared/components/form/key-lock.tsx`): "Unlock to
change" first, "Cancel and lock" puts the saved values back; "Send a test message" still tests the
saved group while locked. The alert switches are never locked: each saves the moment it is flipped
(`saveAlertSwitch`, as Kitchen & service) — they change what is sent, never where. Alerts for tok-scan
staff (super-admin) come later.

**Restaurant profile** = what is the same for the whole organization (every branch): logo, cover
photo, description and social links. It lives on the `organizations` collection; guests see it on
the menu in every template. Each branch's Wi-Fi, phone, address and hours are edited in
_Menu design → Profile_ (`src/modules/templates`).

Rules: owners / admins only (`getOrgContext().canEdit`), saved with the access rules on. Social
links: a link (https://…) or an @handle, checked by the same `isSocialLink` in the form and in the
Payload field. Photos go through `uploadMedia`; the form reuses the shared `ImageInput`.

**Guest menu** = the menu's defaults for the whole organization, on `organizations`:
`menuTemplate` (the same field Menu design sets; only designs the plan unlocks), `menuLanguage`
(the language guests see first; they can switch) and `menuShowKhr` (≈ KHR under USD prices, at
the branch's exchange rate from onboarding). The owner's preview follows both.

**Shifts & accounting** = the work shifts the Sales summary report (`src/modules/reports`) is cut
by, and its journal's account codes. Up to 3 restaurant shifts (`organizations.shifts`: name,
starts, ends, in use) used by every branch, unless a branch has its own (`outlets.shiftMode` =
`own` + `outlets.shifts`). The first shift in use starts the business day; a shift may end after
midnight (a night order belongs to the day its shift started). No shift in use = one shift,
"All day". Overlaps and more than 24 h are refused (`shiftProblem`, the same check in the form and
the Payload field). Account codes (`organizations.accounts`, defaults 1200 / 4000 / 4100 / 2100):
payments clearing, sales revenue, service charge income, VAT payable. Each new order is stamped
with its business day and shift when placed (`orders.businessDay`, `orders.shift`), so changing
the shifts later never rewrites past reports. Logic: `src/modules/tenancy/shifts/`.

Routes: `/settings` → `/settings/profile` (the sidebar's Settings item) · `/settings/menu` ·
`/settings/shifts`.

**Kitchen & service** = per branch (`outlets.kitchenDisplay`, on by default): do orders go to the
Kitchen Display? Off = counter service (coffee shop, bakery): staff orders on the POS are saved
Served at once and charged straight away, and _Kitchen display_ leaves the sidebar
(`usesKitchen` in `src/modules/ordering/logic/kitchen.ts`; decision 2026-12-03). Guest QR orders
still wait on the Orders page. **Seat guests at tables on the POS** (`outlets.posTables`, on by
default; `usesPosTables`, decision 2026-12-04): off = guests sit where they like, so the POS shows
no tables and every sale is a New sale (Dine-in or Takeaway), paid first. Both switches **save the
moment they are flipped** (`saveServiceSwitch`, one field at a time; decision 2026-12-04): no Save
button, so a page left open can't put an old value back.

**Printer** and **Offline** (decided 2026-12-17: two tabs, as offline sales aren't printing; the
first address `/settings/pos` opens Printer). Printer: first **this device's printer**
(billing's `DevicePrinterControls`, also behind the POS's **Printer** button, as cashiers can't open
Settings): **Print on this device**, saved on the device (localStorage, on by default) — off on
phones and devices with no printer, so nothing prints there by itself — **Kitchen tickets here** (on
by default; off on the counter when the kitchen prints its own) — **Paper width** (80 mm, or
58 mm for small printers; on the device too: `PaperStyle` sizes every receipt, kitchen ticket, test
page and shift slip by it) and **Print a test page** (`/receipt/test`, in a hidden frame; not on the
offline register's Printer button, as it needs the internet). Then the branch's switches
(`outlets.autoPrintReceipt` on Printer, `offlineAutoSync` on Offline, saved by `saveServiceSwitch` like Kitchen &
service): **Kitchen tickets** (off by default) — a paper ticket for each new order from the
POS / Kitchen display / Orders pages (see the ordering README); **Print the receipt after each payment** (off by default) — the POS prints the paid
invoice's receipt by itself in a hidden frame (`printReceipt`, once per invoice), the offline POS
too, on a device that prints (offline the kitchen ticket prints on such a device whatever the
switch); off = Print receipt on a tap. **Send offline sales by themselves** (on by default) — off =
back online, the POS, My shift and the offline page ask first (popup: Send now / Later). The offline
snapshot carries both (`autoPrint`, `autoSync`; missing = on, as before).
