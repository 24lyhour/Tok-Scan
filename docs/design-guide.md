# Design guide — text reference

Everything in [`/Tok_UIUX_Design_Guide.pdf`](../Tok_UIUX_Design_Guide.pdf) (v1.0, Nov 2026, 28 pages) as text:
every page, token, screen and business rule, so you don't have to reopen the PDF. **The PDF stays the
source of truth for how screens look**; when this file and the PDF disagree, the PDF wins, except where
§7 records a decision.

Mahob Group, Kafe Sabay, Lotus Bakery and the other restaurants are **sample tenants**, never the
product name (always **tok-scan**). Tokens are implemented in `src/app/(frontend)/styles.css` (`@theme`).

---

## 1. Page index

| p   | Section                    | Shows                                                                                                             |
| --- | -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | Cover                      | Logo "tok·scan / SCAN · ORDER · PAY", headline "Scan. Order. Pay. Simply.", tags, Fish Amok + KHQR phone mocks    |
| 2   | 01 · Brand guide           | Colour system: primary/accent/neutral scales, semantic colours, status colour system, usage ratio & contrast      |
| 3   | 02 · Design system         | Typography, spacing/radius/elevation, buttons, inputs & validation, controls, product card, toasts/alerts         |
| 4   | 03 · Customer interface    | S01 QR landing, S02 menu categories, S03 product details, S04 cart                                                |
| 5   | 03 · Customer interface    | S05 order confirmation, S06 order tracking, S07 customer bill, S08 payment method                                 |
| 6   | 04 · Billing & payment     | S09 KHQR pay, S10 payment success, S11 digital receipt, S12 split & partial payments                              |
| 7   | 05 · System states         | ST1 loading, ST2 empty, ST3 error, ST4 confirm sheet + undo toast                                                 |
| 8   | 06 · Admin                 | Admin dashboard (KPIs, sales chart, payment methods, best sellers, recent transactions, live tables)              |
| 9   | 06 · Admin                 | Menu, category & product management + Edit product drawer                                                         |
| 10  | 06 · Admin                 | Order management (status tabs, table, order detail + audit)                                                       |
| 11  | 07 · Billing               | Billing management (invoices list + invoice detail with payments)                                                 |
| 12  | 07 · Billing               | Payment transactions ledger + Refund transaction modal                                                            |
| 13  | 08 · Kitchen               | Kitchen Display (KDS), dark 3-column board                                                                        |
| 14  | 09 · Cashier               | Cashier POS, 3-pane (tables / bill / take payment with keypad)                                                    |
| 15  | 10 · Tables                | Table & QR code management (floor plan + table drawer)                                                            |
| 16  | 11 · Reports               | Sales reports                                                                                                     |
| 17  | 12 · Staff                 | Staff management & permissions matrix                                                                             |
| 18  | 13 · Settings              | System settings (Tax & charges, Currency, Payment gateways, Payment safety)                                       |
| 19  | 14 · Logic                 | Business rules & lifecycles (order/payment/table), ID formats, 10 rules → UI behaviour                            |
| 20  | 15 · Multi-tenant platform | Organizations, outlets & tenancy: hierarchy, data scope, tenant URLs, isolation rules, Payload note               |
| 21  | 15                         | tok·scan landing page (desktop), with a full-page 1280 px thumbnail and section labels                            |
| 22  | 15                         | Mobile landing (L01), mobile menu (L02), owner journey (9 steps), "Get Mahob live" checklist, onboarding messages |
| 23  | 15                         | Restaurant onboarding, 4 steps (account → organization → first outlet → tables & QR)                              |
| 24  | 15                         | Organization & outlet switcher, plus Members & access with the Invite member drawer                               |
| 25  | 15                         | Restaurant branding on customer screens (T01 Mahob theme, T02 Kafe Sabay theme, T03 expired QR / tenant states)   |
| 26  | 15                         | Subscription & plan (Plan & billing page, 4 plans)                                                                |
| 27  | 15                         | tok·scan super-admin console (Organizations list + org detail/verification panel)                                 |
| 28  | 16 · Handoff               | Responsive layout (mobile/tablet/desktop) & motion timings                                                        |

---

## 2. Design tokens (as stated in the guide)

### Colour: brand

"One primary, one accent, warm neutrals, and a strict status palette that is shared by customer, kitchen, cashier and admin interfaces." Palette rationale: "Jasmine Green + Saffron on Rice Paper."

| Token                   | Hex       | Use (guide text)                          |
| ----------------------- | --------- | ----------------------------------------- |
| Primary · Jasmine Green | `#14513F` | Buttons, nav, links, selected states      |
| Accent · Saffron        | `#E09F3E` | Highlights, cart badge, key prices, focus |
| Surface · Rice Paper    | `#FAF8F4` | App background, behind cards              |

**Primary scale** ("Use 700 for actions · 900 for sidebar & kitchen dark mode · 50/100 for tints"):
50 `#EFF7F3` · 100 `#DDEEE6` · 300 `#7DB8A0` · 500 `#1F7A5C` · 600 `#1A6650` · 700 `#14513F` · 800 `#0F3D2F` · 900 `#0B2E24`. The guide defines no 200 or 400.

**Accent scale:** 50 `#FDF8EE` · 100 `#FBEFD9` · 300 `#F2C98A` · 500 `#E09F3E` · 600 `#C9822A`.

**Neutrals:** Ink `#16181D` · Ink 2 · body `#4A505C` · Ink 3 · meta `#8A909C` · Line `#E8E4DC` · Surface `#FFFFFF` · Background `#FAF8F4`.

**Semantic** ("Never use brand green for 'success' on its own — always pair with an icon or label"): Success `#16A34A` · Warning `#D97706` · Error `#DC2626` · Info `#2563EB` · In progress `#7C3AED`.

**Status colour system.** Chips are a tinted background, a coloured dot and coloured text:

- ORDER: Pending (amber/warning), Confirmed (blue/info), Preparing (purple/in-progress), Ready (teal), Served (green), Completed (grey), Cancelled (red).
- PAYMENT: Pending (amber), Paid (green), Partial (amber/orange), Failed (red), Refunded (grey).
- TABLE: Available (green), Occupied (blue), Ordering (purple), Awaiting Payment (amber/orange), Completed (grey).

**Usage ratio:** 60% Rice paper · 25% White · 10% (green bar).

**Contrast:**

- "White on Green 700 · 8.9 : 1 AAA"
- "Ink on Saffron · 8.6 : 1 AAA"
- "Ink 2 on Rice · 7.8 : 1 AAA"
- "✕ Never put white text on Saffron (2.2 : 1)". Saffron buttons therefore use Ink text.

**Per-tenant theme tokens (p25):** `--brand: #14513F /* mahob */`, `--brand: #7A2E3A /* kafe-sabay */`, `--accent, --paper: platform default`.

### Typography (p3)

- Families: "Inter Display for headings · Inter for UI & numbers (tabular figures)". Khmer fallback: **Kantumruy Pro** "(same x-height, pairs with Inter)".
- "All numbers use tabular figures so prices and totals align in bills and tables."

| Style    | Size/line, weight                               | Sample                                  |
| -------- | ----------------------------------------------- | --------------------------------------- |
| Display  | 40/44 Bold                                      | "Grand total $30.67"                    |
| H1       | 28/34 Bold                                      | "Today's revenue"                       |
| H2       | 20/28 Semibold                                  | "Khmer Classics"                        |
| H3       | 16/24 Semibold                                  | "Beef Lok Lak"                          |
| Body     | 14/22 Regular                                   | "Wok-seared beef with lime-pepper dip." |
| Caption  | 12/16 Medium                                    | "Table 07 · 11:43 AM"                   |
| Overline | 11 Semibold (uppercase, letter-spaced, saffron) | "ORDER ORD-251125-0147"                 |
| Price    | 16 Bold tabular                                 | "$6.50 · KHR 26,700"                    |

IDs (ORD-, INV-, TXN-) are set in a monospace face across all screens. The guide does not name that font.

### Spacing / radius / elevation (p3)

- Spacing: 4, 8, 12, 16, 20, 24, 32 on a "4-pt grid".
- Radius: Chip 99 · Input 11 · Button 12 · Card 14 · Sheet 24.
- Elevation: three levels, "Flat · border", "Raised", "Overlay". The guide gives no shadow values.

### Touch targets / buttons (p3)

"Min touch target 44 px (customer) · 56 px (kitchen) · one primary button per view · disabled = explains why on tap". The p13 KDS text says "52 px buttons"; p28 says "52–56 px buttons, glove-friendly".

### Breakpoints & grids (p28)

- **Mobile · customer:** 360–430 px · 4-col grid · 18 px margins.
- **Tablet · kitchen & waiter:** 768–1180 px · 8-col grid · landscape.
- **Desktop · admin & cashier:** 1280–1600 px · 12-col grid · 24 px gutters.
- Landing page full-page frame: 1280 px.

### Motion (p28)

- Micro · 120 ms: buttons, toggles, steppers.
- Standard · 200 ms ease-out: cards, chips, toasts.
- Sheet · 280 ms spring: bottom sheets, drawers.
- Status · 400 ms: order step fill, payment success check.
- "Respect prefers-reduced-motion by replacing movement with fades."

### Icons

The guide does not name an icon set. Everywhere it shows outline/stroke line icons in a Lucide-like style (receipt, hand, bell, shield, printer, QR, etc.). The shield icon marks sensitive/PIN-protected actions, and ✦ marks Premium-only features.

---

## 3. Screens, per page

### Shared admin shell (p8–p18, p24, p26)

- **URL:** `app.tok-scan.app/mahob/bkk1` (org/outlet in path). Org-level pages use `app.tok-scan.app/mahob/settings/members` and `/settings/billing`; cashier uses `/mahob/bkk1/cashier`.
- **Sidebar:** dark green (Primary 900), 218 px, "collapses to icons <1280".
     - Top: logo, then the org/outlet switcher "Mahob Kitchen & … / BKK1 · 1 of 3 outlets ⌄".
     - Groups: **OVERVIEW** Dashboard · **CATALOGUE** Menu Management, Categories, Products · **OPERATIONS** Orders (saffron badge "9"), Billing, Payments, Tables, QR Codes · **PEOPLE & INSIGHTS** Customers, Staff, Sales Reports, Settings.
     - Footer: plan card "✦ Premium plan 3/5 outlets · Renews 1 Dec · Manage", then user card "AD Arnaud D. · Owner · Mahob Group" with a logout icon.
- **Top bar:** breadcrumb (e.g. "Overview · Today, 25 Nov 2026") above the page title; global search "Search orders, tables, invoices… ⌘K"; bell with red dot. The dashboard also has a "✦ Premium" pill, a "Today" date button and an "Export" primary button.
- **Desktop patterns (p28):** "Tables paginate at 10/25/50 rows", "Side drawers for edit, modals for confirm", "⌘K global search for orders & invoices", "Print styles for invoices & 80 mm receipts".

### p4: Customer QR menu & ordering (guest, mobile)

Page intro: "Mobile-first, one-hand reachable. The cart bar and primary actions sit in the bottom thumb zone; table identity is always visible."

- **S01 Customer QR menu page** ("Table auto-detected from QR · session starts")
     - Dark green hero with cover image, "EN" language pill and restaurant logo.
     - Copy: "Welcome to Mahob Kitchen", "Modern Khmer kitchen · Street 240, Phnom Penh".
     - Table card: "07 · You're at Table 07 · Indoor · Session started 11:43" with green check.
     - Info tiles: "Open today 10:00 – 22:00", "Kitchen time ~15 min".
     - Primary "View menu"; secondary "Call waiter" (hand icon) and "My bill" (receipt icon).
- **S02 Menu categories** ("Search, filter chips, sold-out state, sticky cart")
     - Header: restaurant logo + name "Mahob KITCHEN & BAR", table chip "Table 07".
     - Search "Search dishes, drinks..." with filter icon. Category chips: All (selected, ink fill), Khmer Classics, Noodles, Drinks…
     - Section header "Khmer Classics · 8 items".
     - Item rows: 4:3 thumbnail, badge ("Signature" or "Best seller", saffron), name, description, price, and a stepper (− 2 +) once the item is in the cart.
     - Sold-out row: greyed out with a "Sold out" pill.
     - Sticky cart bar: "View cart · 5 items · $29.50", with a saffron count badge.
- **S03 Product details** ("Options, add-ons, instructions, qty")
     - Hero image with back and close buttons. Badges "☆ Signature", "Mild" (flame), "15 min" (clock).
     - "Fish Amok $6.50" with description.
     - **Portion:** radio, Regular / Large +$1.50.
     - **Add-ons:** checkbox, "Extra jasmine rice +$0.50".
     - **Special instructions:** textarea ("No chilli please, kid-friendly.").
     - Bottom bar: stepper + "Add to cart · $14.00".
- **S04 Shopping cart** ("Edit qty, remove, notes, live totals")
     - Header "Your cart · Table 07 · Order #2".
     - Line items show thumbnail, modifiers ("Regular · + extra rice · "No chilli""), line total, trash icon and stepper.
     - "Add note for the whole order".
     - Totals: Subtotal (6 items) $27.50 · Service charge 5% $1.38 · VAT 10% $2.89 · **Estimated total $31.77**.
     - Copy: "You'll pay once at the end — all orders join one bill."
     - CTA "Review & place order".

### p5: Confirmation, tracking & bill (guest)

Page intro: "All orders from one table session roll into a single invoice. Discounts, service charge and VAT are itemised so the guest can trust the total."

- **S05 Order confirmation** ("Unique order ID, ETA, add-more path")
     - Check icon, "Order placed!", "The kitchen has received your order. We'll update you as it's prepared."
     - Card: Order ID ORD-251125-0152, Table 07, items, Order subtotal $27.50.
     - Amber ETA box: "Ready in about 15–20 min · Placed 11:52 AM · Status: Confirmed".
     - "Track my order" (primary), "+ Add more items" (link).
- **S06 Order tracking** ("Real-time steps, per-item status, multiple orders")
     - Header "Order status · Table 07 · Live" with a refresh button.
     - Order tabs: "#0152 · Preparing", "#0147 · Served".
     - Card "Being prepared" with Preparing chip and progress bar "Est. ready 12:08 · ~9 min left".
     - Vertical steps: Order placed 11:52 AM → Confirmed by kitchen 11:53 AM → Preparing "Chef Dara · started 11:56" → Ready "Waiter will bring it to you" → Served.
     - Per-item status list: 2× Fish Amok Preparing, 2× Iced Coffee Ready.
     - Bottom: "+ Order more" (outline) and "Request bill" (saffron).
- **S07 Customer billing** ("Auto-generated from all session orders")
     - Header "Your bill" with a split icon.
     - Invoice INV-2611-00482; Table · Guests 07 · 3; order chips ORD-…0147, ORD-…0152.
     - Items: 2× Fish Amok $13.00, 1× Beef Lok Lak $7.00, 2× Iced Coffee $4.00, 1× Fresh Coconut $2.50, 1× Mango Sticky Rice $3.00.
     - Subtotal $29.50 · Member discount 10% −$2.95 (green) · Service charge 5% $1.33 · VAT 10% $2.79.
     - Green Grand total card: "$30.67 · ≈ Riel KHR 125,700 @ 4,100".
     - "Proceed to payment" (saffron), "Split the bill" (link).
- **S08 Payment selection** ("KHQR first, cash calls cashier")
     - Header "Payment method · INV-2611-00482"; "Amount to pay $30.67".
     - Radio cards:
          - **KHQR** "Fastest", "Any Bakong-member bank app" (selected)
          - **ABA Pay**, "Open in ABA Mobile"
          - **Credit / Debit card**, "Visa · Mastercard · UnionPay"
          - **Cash**, "A cashier will come to your table"
          - **Other wallets**, "Wing · Alipay · WeChat Pay"
     - Toggle "Split or pay part · Equally, by item or custom amount".
     - CTA "🔒 Pay $30.67"; footer "Secured · payment confirmed by your bank only".

### p6: Checkout, payment & receipt (guest)

Page intro: "The highest-priority flow. Status changes to Paid only after a verified callback from the bank; the Pay button locks while a transaction is pending to prevent duplicates."

- **S09 QR payment (KHQR / ABA)** ("Dynamic QR, countdown, auto-verify, no double pay")
     - Header "Scan to pay · Expires in 04:52" with close button.
     - KHQR card: red header "KHQR", "MAHOB KITCHEN 30.67 USD", QR with logo in the centre.
     - Amber pill with spinner: "Waiting for payment…".
     - Copy: "Screenshot or download, then open your banking app → Scan. We confirm automatically — **please don't pay twice.**"
     - Buttons "Save QR", "Change method".
- **S10 Payment success** ("Shown only after bank confirmation")
     - Full dark-green screen with saffron check: "Payment successful · $30.67 · Thank you for dining with us!"
     - Card: Status Paid · Method KHQR · ACLEDA · Transaction ID TXN-8F3K29QX · Bank ref. 100FT2633011452 · Invoice INV-2611-00482 · Date 25 Nov 2026 · 12:31.
     - "View digital receipt" (saffron); 5-star "Rate your meal".
- **S11 Digital receipt** ("Download PDF, print or email; verify QR")
     - Header: logo, "Mahob Kitchen & Bar", "#24, Street 240, Phnom Penh · VAT TIN K001-902345671".
     - Receipt RCP-2611-00482 · Table / Guests 07 / 3 · Date 25-11-2026 12:31.
     - Items, then Subtotal 29.50, Discount 10% −2.95, Service 5% 1.33, VAT 10% 2.79.
     - TOTAL USD 30.67 · KHR @4,100 125,700 · "Paid · KHQR 30.67 ✓".
     - Verify QR: "Scan to verify this receipt · Thank you · Awkun!".
     - Buttons: PDF (primary), Print, email icon. Receipt has a zig-zag bottom edge.
- **S12 Split & partial payments** ("By item, equal, custom; multiple methods")
     - Header "Split bill · INV-2611-00482 · $30.67"; segmented Equally / By item / Custom.
     - Progress: "Paid so far $10.23 of $30.67 · 1 of 3 guests paid · Balance $20.44".
     - Guest cards:
          - Sophea $10.23 **Paid** ("Fish Amok, Iced Coffee", "KHQR · ABA · 12:24")
          - Dara (you) $11.95 **Pending** ("Card $6.00 + Cash $5.95 — 2 methods")
          - Vichea $8.49 **Unpaid**
     - Note: "Service charge & VAT are shared proportionally. The table closes only when the balance is $0.00."
     - CTA "Pay my share · $11.95".

### p7: System states (guest)

Page intro: "Every screen defines its loading, empty, error and success states. Copy is short, human and always tells the guest what to do next."

- **ST1 Loading:** "Skeletons match final layout — no spinners". The S02 skeleton keeps the header and table chip real.
- **ST2 Empty:** "Illustration + one clear action". Copy: "Your cart is empty / Browse the menu and tap + to add dishes. Your order goes straight to the kitchen." Button "Browse menu".
- **ST3 Error:** "Say what happened, reassure, offer recovery".
     - Copy: "Payment failed / Your bank declined the transaction. **No money was taken.**"
     - Card: Status Failed · Amount $30.67 · Method Card •••• 4417 · Reason "Insufficient funds (51)".
     - Shield note: "Your bill is still open. Try again or choose another method."
     - "Try again" (primary), "Use another method" (link).
- **ST4 Confirmation dialog + toast:** "Bottom sheet for irreversible actions; undo toast".
     - Toast: "✓ Coconut added · Cart · 4 items · Undo" (Undo in saffron).
     - Sheet: "Send order to kitchen? / 3 items · $21.00 for Table 07. You can't edit items once the kitchen confirms." Amber note "Fish Amok — note: "No chilli please"". Buttons "Go back" / "Confirm order".

### p3: Component inventory

- **Buttons:**
     - Primary green with icon ("Place order")
     - Saffron with Ink text ("Pay with KHQR")
     - Outline ("Add more items")
     - Text link with chevron ("View receipt >")
     - Danger-soft, light red with trash icon ("Cancel order")
     - Disabled grey ("Close order")
     - Large ("Proceed to payment · $30.67")
     - Small ("Accept", "Print", "Edit")
     - Loading with spinner ("Verifying…")
- **Inputs:** search with icon ("Search dishes, drinks…"); focused (green border, "Price (USD) $ 6.50"); error (red border + alert icon, "STAFF50", message "Code needs manager approval for >10% discount.").
- **Controls:** stepper, toggle on/off, radio, checkbox, filter chips (All selected = Ink fill; "Vegan" leaf icon; "Spicy" flame icon), segmented control (Day / Week / Month).
- **Product card:** "☆ Best seller" badge, Beef Lok Lak, "Wok-seared beef, lime-pepper dip, fried egg.", $7.00, "+ Add".
- **Toast:** dark Ink background, green check: "Order sent to kitchen · ORD-251125-0147 · Table 07".
- **Inline error alert:** light red: "Payment failed · Bank declined. No money was taken."

### p8: Admin dashboard (owner/admin/manager, desktop)

- **KPI cards** (sparklines):
     - Total revenue $4,862.40 ↑12.4%
     - Total orders 318 ↑8.1%
     - Pending orders 9 "↓ 3 >15 min" (red)
     - Completed 296 "↑ 93% rate"
     - Customers 742 ↑5.6%
     - Avg. ticket $15.29 ↓1.2% (red)
- **Sales overview** "✦ Advanced analytics": "Revenue · last 14 days vs previous period", Daily/Weekly/Monthly, "This period $59,180" (green line) vs "Previous $54,070" (saffron line).
- **Payment methods (Today):** donut "$4.86k · 318 payments". KHQR / ABA 58% $2,820 · Cash 24% $1,167 · Card 14% $681 · Other 4% $194.
- **Best sellers** ("View all"): Fish Amok 86, Beef Lok Lak 71, Iced Coffee 64, Kuy Teav 52, Mango Sticky Rice 41 sold, each with a progress bar.
- **Recent transactions** ("View all >"): columns TRANSACTION, INVOICE, TABLE, METHOD, AMOUNT, STATUS, TIME (e.g. TXN-8F3K29QX, INV-2611-00482, T-07, KHQR · ACLEDA, $30.67, Paid, 12:31).
- **Live tables:** "18 of 24 in use", grid 01–24 coloured by table status, with legend Available / Occupied / Ordering / Awaiting Payment.

### p9: Menu, category & product management (admin/manager)

Page intro: "Categories, products, availability and pricing in one workspace. The side drawer edits without leaving the list; required fields validate inline."

- **Categories panel** (+ to add): All products 48, Khmer Classics 8, Starters 6, Noodles 7, Rice 6, Grill 5, Desserts 5, Drinks 11. Copy: "Drag ⋮ to reorder. Order here = order on customer menu."
- **Product table:**
     - Toolbar: "Search 48 products", "Status: All", "Category", "+ Add product".
     - Columns: checkbox, PRODUCT, CATEGORY, PRICE, AVAILABLE (toggle), STATUS, then a truncated "SO…" column.
     - Statuses shown: **Active**, **Sold out** (toggle off), **Draft** (toggle off).
     - Footer: "Showing 1–9 of 48", pages 1 2 3 … 6.
- **Edit product drawer:**
     - Photo with "Replace photo", "JPG/PNG · 1200×900 · max 2 MB".
     - Product name *, Category * (select), Price (USD) *, Description.
     - Khmer name (error state: placeholder "Required for bilingual menu", message "Khmer name is required when bilingual menu is on.").
     - Toggles "Available for ordering" and "Show "Signature" badge".
     - Note: "Price changes are logged to the audit trail (Admin only)."
     - Cancel / Save changes.

### p10: Order management (admin/manager)

Page intro: "Status tabs with live counts, overdue highlighting, and a per-order audit trail showing who changed what and when."

- **Tabs:** All 318 · Pending 3 · Confirmed 2 · Preparing 4 · Ready 2 · Served 11 · Completed 291 · Cancelled 5.
- **Toolbar:** search "Order ID, table or item", Today, Source, CSV.
- **Columns:** ORDER ID, TABLE (chip "T-12"), ITEMS, TOTAL, STATUS, SOURCE (QR / Waiter), PLACED, WAIT, ⋮. Overdue wait shows in red ("18 min").
- **Footer:** "Showing 1–9 of 318 · auto-refresh 10s".
- **Detail panel:**
     - "ORD-251125-0152 · Table 07 · Session S-T07-1143 · 3 guests" with Preparing chip.
     - Lines show per-item status chips and saffron notes (""No chilli · extra rice"", ""Less sugar""). Subtotal $27.50.
     - **Activity & audit:** "Iced Coffee marked Ready · Bar · Sreyneang 12:01", "Started preparing · Kitchen · Chef Dara 11:56", "Accepted · Kitchen · Chef Dara 11:53", "Placed via QR · Guest · Table 07 11:52".
     - Actions: "✕ Cancel" (danger), "KOT" (print), "Mark ready" (primary).

### p11: Billing management (admin/manager/cashier)

Page intro: "Every invoice shows its orders, adjustments and every payment attempt. "Close bill" stays locked while any balance remains."

- **KPIs:** Invoices today 142 · Collected $4,862.40 ↑12.4% · Outstanding $133.45 "↓ 4 open bills" · Discounts given $212.60 "↑ 4.2% of sales".
- **Toolbar:** "Invoice no., table, order ID", "Payment: All", Today.
- **Columns:** INVOICE, TABLE, ORDERS, TOTAL, PAID, BALANCE (red when > 0), STATUS. Statuses shown: **Pending, Paid, Unpaid, Partial, Refunded**.
- **Detail (INV-2611-00478):**
     - "Table 09 · 3 orders · 6 guests", Partial chip.
     - Subtotal (14 items) $84.50 · "Discount — Manager (Sokha)" −$0.00 · Service charge 5% $4.23 · VAT 10% $8.87 · **Rounding −$1.15** · Grand total $96.45.
     - Payments: "KHQR · ABA TXN-8F3K11QA $30.00 Paid", "Cash · Malis TXN-8F3K12CS $20.00 Paid", "Card •• 9120 TXN-8F3K14CD $46.45 Failed".
     - Red band "Balance due $46.45".
     - Actions: print icon, "% Discount", "🔒 Close bill" (disabled), "Take payment" (primary).

### p12: Payment transactions (admin/manager)

Page intro: "A permanent ledger of every attempt — paid, pending, failed, refunded — including blocked duplicates. Sensitive actions open an authorised confirmation dialog."

- **KPIs:** Successful 312 ↑98.1% · Pending verification 3 · Failed 6 ↓1.9% · Refunded $18.40 "↓ 1 refund".
- **Tabs:** All 322 · Paid 312 · Pending 3 · Failed 6 · Refunded 1.
- **Toolbar:** "Transaction ID, bank ref, invoice", "Method: All", "25 Nov 2026", Export.
- **Columns:** TRANSACTION, INVOICE, METHOD, AMOUNT, STATUS, VERIFIED BY, TIME (seconds precision).
- **VERIFIED BY values:** "Auto · Bakong", "Malis (Cashier)", "Gateway · code 51", "Awaiting callback" (with a row **Verify** button), "Duplicate blocked" (red), "Gateway · timeout", "Sokha (Manager)".
- **Footer:** "All transactions are immutable — corrections create new entries".
- **Refund transaction modal:**
     - Subtitle "TXN-8F3K19EF · KHQR · ABA · Invoice INV-2611-00471".
     - Refund amount "$ 18.40 · max $18.40"; Reason * (select, "Dish returned — wrong order"); Manager PIN * (4 boxes).
     - Note: "Refunds require Manager or Admin role and are written to the audit log."
     - Cancel / "Confirm refund" (dark saffron/orange button).

### p13: Kitchen Display (kitchen staff, tablet, dark)

Page intro: "Dark, high-contrast board for bright kitchens. 52 px buttons, table number as the largest element, special instructions and allergies in amber, overdue tickets outlined red."

- **Header:** "Kitchen Display · Mahob · BKK1", green pill "Live · synced 2s ago", station filter "All stations / Hot line / Bar / Dessert", clock "12:04".
- **Columns** with counts:
     - **New orders** (saffron dot)
     - **Preparing** (purple dot)
     - **Ready to serve** (teal dot)
- **Ticket:** large coloured table tag ("T12"), "#0158 · 3 items · QR", elapsed timer "0:42 elapsed", coloured top rule per column. Lines read "2× Kuy Teav" with amber note bars ("Extra bean sprouts, no MSG", "Medium-well", "Allergy: peanuts!").
- **New-order ticket buttons:** "✕ Reject" (dark red) and "✓ Accept" (bright green).
- **Preparing ticket:** "🔔 Mark ready" (teal). Finished items are struck through with a check ("2× Jasmine Rice ✓"). An overdue ticket gets a red outline and the timer reads "18:20 OVERDUE" in red.
- **Ready ticket:** all items struck through, button "✓ Served / Complete".
- **Tablet rules (p28):** "KDS: 3 status columns, swipe between on portrait", "Dark theme on Green 900 for glare", "Sound + flash on new ticket", "Overdue threshold configurable (default 15 min)".

### p14: Cashier POS (cashier, desktop)

Page intro: "Three-pane POS: pick a table, review the auto-built bill, take payment. Cash change is computed in USD and KHR; discounts show who authorised them."

- **Header:** "POS · Shift opened 10:00 by Malis / Cashier · Counter 1", "Drawer: $412.50". Sidebar user "MS Malis S. · Cashier · Counter 1".
- **Left, Active tables** ("8 open"): segmented All / To pay · 4 / Dining. Each card has a coloured number tile, status (Occupied / Ordering / Awaiting Payment), "1–2 orders" or "3 guests · 2 orders", and an amount.
- **Middle, bill:**
     - Header "07 · Table 07 · INV-2611-00482 · Session since 11:43 · 3 guests · ORD-…0147, ORD-…0152", with "Edit order" and "Split".
     - Columns ITEM, ORDER (e.g. "…0147 / 0152"), QTY, PRICE, AMOUNT.
     - Totals: Subtotal $29.50 · "Discount · Member 10% [🛡 Authorised · Sokha]" −$2.95 · Service charge 5% $1.33 · VAT 10% $2.79 · Grand total $30.67 · Paid "$10.23 · KHQR" (green) · Balance due $20.44 (red).
- **Right, Take payment** (Partial chip):
     - Method tiles Cash / KHQR / Card / Other.
     - "Amount to charge $20.44", "Received $25.00".
     - Quick chips: Exact, $25, $30, $50, "៛ KHR".
     - "Change to return $4.56 ≈ KHR 18,700".
     - Numeric keypad (1–9, ".", 0, ⌫).
     - "Confirm cash · $20.44" (primary); "Invoice", "Receipt", "🔒 Close" (disabled).
     - Copy: "Close unlocks when balance = $0.00".

### p15: Table & QR code management (admin/manager)

Page intro: "A live floor plan coloured by table status. Each table owns a unique QR; regenerating the key invalidates old printed codes. Sessions cannot end with an unpaid balance."

- **Zone tabs:** "Indoor · 16", "Terrace · 6", "VIP · 2".
- **Legend counts:** Available 5 · Occupied 3 · Ordering 3 · Awaiting Payment 4 · Completed 1.
- **Tiles:** square or circle (table shape), number, then amount if open or "N seats" if free, with status label below. The selected tile has a highlight ring.
- **Footer:** "Drag tables to rearrange the floor plan · double-click to edit", "Print all QR", "+ Add table".
- **Table drawer:**
     - "Table 07 · Indoor · 4 seats · Zone A", Awaiting Payment chip.
     - "Table QR code": `tok-scan.app/r/mahob/t/07?k=Q7x2`, buttons "PNG", "Stand", "Regenerate key".
     - **Active session:** Session S-T07-1143 · Started "11:43 · 49 min" · Guests 3 · Waiter Vannak.
     - **Orders:** ORD-…0147 Served $12.00; ORD-…0152 Preparing $27.50.
     - "Unpaid balance $20.44" (red).
     - Actions: Edit, Move guests, "🔒 End session" (disabled).

### p16: Sales reports (admin/manager)

Page intro: "Date-range analytics with export. Brand green is the base series; saffron highlights only the single most important value."

- **Range:** Today / 7 days / 30 days / Quarter / Custom; date "27 Oct – 25 Nov 2026"; "All outlets"; CSV; "PDF report" (primary).
- **KPIs:** Gross sales $128,460 ↑9.8% · Net sales $117,920 ↑8.6% · Orders 8,412 ↑6.2% · Avg. ticket $15.27 ↑3.4% · Refunds $214.30 ↓0.17%.
- **Revenue by day:** "Last 15 days · peak highlighted", Revenue / Orders toggle; green bars with the peak bar in saffron.
- **Sales by category (30 days):** Khmer Classics $41,107 32% · Noodles $23,120 18% · Drinks $21,840 17% · Rice & Grill $19,270 15% · Desserts $11,560 9% · Starters $11,563 9%.
- **Top products** (#, PRODUCT, QTY, REVENUE): Fish Amok 2,140 $13,910; Beef Lok Lak 1,780 $12,460; Iced Coffee 1,960 $3,920; Kuy Teav 1,310 $5,240.
- **Payment methods** (METHOD, TXNS, AMOUNT, SHARE): KHQR / ABA 4,880 $74,510 58%; Cash 2,020 $30,830 24%; Card 1,180 $17,980 14%; Other 332 $5,140 4%.
- **Peak hours:** "Avg orders / hour", hours 10–21, peak (19) in saffron.

### p17: Staff management & permissions (admin)

Page intro: "Role-based access controls every sensitive operation. Refunds, large discounts, voids and price edits are restricted and fully audited."

- **Toolbar:** "Search staff", "Role: All", "+ Invite staff".
- **Columns:** NAME (avatar + email), ROLE, STATUS (On shift / Off shift), LAST ACTIVE.
- **Roles shown:** Admin, Manager, Cashier, Kitchen, "Kitchen · Bar", Waiter.
- **Footer:** "7 staff · 2 pending invites".
- **Roles & permissions matrix:** "Sensitive operations are marked 🛡 and require PIN re-entry", with an "Edit roles" button. In the matrix below, 🛡 marks the sensitive rows.

| Permission                 | Admin | Manager | Cashier | Kitchen | Waiter |
| -------------------------- | ----- | ------- | ------- | ------- | ------ |
| View dashboard             | ✓     | ✓       | –       | –       | –      |
| Edit menu & prices 🛡       | ✓     | ✓       | –       | –       | –      |
| Accept / reject orders     | ✓     | ✓       | –       | ✓       | ✓      |
| Apply discount ≤10%        | ✓     | ✓       | ✓       | –       | –      |
| Apply discount >10% 🛡      | ✓     | ✓       | –       | –       | –      |
| Process payments           | ✓     | ✓       | ✓       | –       | –      |
| Issue refunds 🛡            | ✓     | ✓       | –       | –       | –      |
| Void / cancel paid order 🛡 | ✓     | ✓       | –       | –       | –      |
| View sales reports         | ✓     | ✓       | –       | –       | –      |
| Manage staff & roles 🛡     | ✓     | –       | –       | –       | –      |

### p18: System settings (admin)

Page intro: "Grouped settings with clear defaults. Every change records who made it, and payment-safety rules are switched on by default."

- **Settings nav:** Restaurant profile · Tax & charges (active) · Payment gateways · Invoice & receipt · Language & currency · Notifications · Security & audit.
- **Tax & service charges** ("Applied automatically on every invoice"):
     - VAT 10% ON, "Applied after service charge · shown on receipt".
     - Service charge 5% ON, "Dine-in only · before VAT".
     - Public lighting tax 3% OFF, "Not applicable for this outlet".
     - Calculation order "Subtotal → Discount → Service → VAT → Rounding" with a [Preview] button.
- **Currency:** Primary currency "USD — US Dollar"; Secondary "KHR — Riel"; Exchange rate (1 USD) "4,100 KHR"; KHR rounding "Nearest 100".
- **Payment gateways** ("Credentials are encrypted · Admin only"):
     - Bakong KHQR, "Merchant ID ••••2231 · webhook OK", **Active**
     - ABA PayWay, "Deep-link + card · sandbox off", **Active**
     - Card terminal, "Counter 1 · Counter 2", **Active**
     - Wing / Alipay, "Not configured", **Inactive**
- **Payment safety:**
     - Block duplicate payments ON, "Lock invoice while a transaction is pending".
     - Bank-confirmed status only ON, "Mark Paid only after verified callback".
     - Auto-expire QR ON, "Dynamic QR valid for 5 minutes".
     - Allow tips on card OFF.
- **Footer:** "Last changed by Arnaud D. · 24 Nov 18:20", Discard / Save settings.

### p21: Landing page, desktop (prospective restaurant owner, public)

Page intro: "The public marketing site at tok-scan.app. It sells to restaurant owners — not guests — and every button leads into the self-serve onboarding."

- **Nav:** logo; Features · How it works · Pricing · For chains · FAQ; language toggle "EN | ខ្មែរ"; "Log in"; "Start free trial" (saffron).
- **Hero:**
     - Pill "QR ordering & billing for Cambodian restaurants".
     - Headline "Scan. Order. Pay. **Every table.**" (second line saffron).
     - Copy: "Guests order from their phone, the kitchen sees it instantly, and bills are paid by KHQR before they ask for the check — across one restaurant or twenty outlets."
     - "Start 14-day free trial >" (saffron), "Book a demo" (outline).
     - Ticks: "No card needed · Set up in 15 minutes · Khmer & English".
     - Payment chips: KHQR, ABA PayWay, Visa · Mastercard, Cash.
     - Visuals: product mocks of menu card, KDS ticket and KHQR "Paid".
- **Thumbnail sections in order:**
     - Social proof: "RUNNING IN RESTAURANTS ACROSS PHNOM PENH & SIEM REAP", then Mahob Group, Kafe Sabay, Lotus Bakery, Riverside Kitchen Co., Sen Sok Eatery.
     - How it works: "From table to paid in three taps". 1 Guests scan ("Each table has its own QR. No app to install —…"), 2 Kitchen cooks ("Orders land on the kitchen display with table…"), 3 Pay by KHQR ("One bill for the whole table, split if needed,…").
     - Features: "Everything a busy floor needs" ("See all features"). QR menu & ordering ("Photos, options, sold-out, Khmer/English"); Kitchen display ("Live tickets, timers, allergy highlights"); Cashier & split bills ("Partial and mixed payments, receipts"); KHQR & ABA PayWay; Multi-outlet; Sales reports.
     - Pricing: "Simple plans per organization", toggle "Monthly | Yearly · 2 months free". Starter $19 (1 outlet · 15 tables); Growth $49 "Most popular" (3 outlets · 60 tables); Premium $89 "✦ Premium" (5 outlets · 150 tables; "Custom domain, no footer"); Chain Custom (Unlimited outlets). CTAs "Start free trial", with "Talk to sales" for Chain.
     - FAQ: "Questions owners ask", "Still unsure? Message us on Telegram." Questions: "Do guests need to download an app?", "Where does the money go when guests pay by KHQR?", "Can I run several branches with one menu?", "Does it print to my kitchen and receipt printers?"
     - Final CTA: "Put your menu on every table this week. · 14-day trial · set up in 15 minutes · cancel anytime", with "Start free trial" and "Talk to sales".
     - Footer: Product (Features, Pricing, For chains) · Company (About, Contact, Telegram) · Legal (Terms, Privacy).
- **Principles:**
     - "One goal per page: Every CTA leads to Start free trial → onboarding step 1. "Book a demo" is for chains."
     - "Show the product: Real screens (menu, KHQR, kitchen) instead of stock photos."
     - "Local trust: KHQR, ABA, Khmer/English toggle and Telegram contact in the first screen and footer."

### p22: Mobile landing & owner journey

- **L01 Landing, mobile hero** ("Same promise, stacked; CTA in thumb zone"):
     - Header "Free trial" button + ⋮; pill "For Cambodian restaurants".
     - Copy: "Guests order from their phone and pay by KHQR — no app, no waiting for the check."
     - "Start 14-day free trial", "Book a demo"; chips KHQR · ABA PayWay · Cards · Cash.
- **L02 Mobile menu** ("Nav, language, plan teaser, sticky CTA"):
     - Links Features / How it works / Pricing / For chains / FAQ; Language EN | KH.
     - Plan teaser "✦ Premium · $89 / month · 5 outlets · custom domain · advanced analytics".
     - "Start free trial", "Log in"; footer "Questions? Telegram @tokscan".
- **Owner journey and checklist:** see §4.

### p23: Restaurant onboarding (owner)

Page intro: "Opened from any "Start free trial" button… Self-serve sign-up in four steps… A new organization starts as Trial and needs platform approval before taking live payments." Each step shows "Step N of 4" and a 4-segment progress bar.

1. **`tok-scan.app/signup`, "Create your account"** **[Decided → §7]**
     - Subtitle "14-day free trial · no card needed".
     - "Continue with Google", then "or".
     - Fields: Full name; Work email; Phone (Telegram) "+855 12 345 678"; Password ("At least 10 characters").
     - Checkbox "I agree to the Terms and Privacy Policy".
     - Button "Create account".
2. **`/onboarding/organization`, "Your organization"** **[Decided → §7]**
     - Business name.
     - Menu web address "tok-scan.app/r/ mahob" with ✓ and "Available" (live slug check).
     - Logo upload ("Square, min 512 px").
     - Brand colour: 5 swatches (green, maroon, blue, orange, black) with "Contrast checked ✓".
     - Business type: Restaurant / Café / Bar / Food court.
     - Button "Continue".
3. **`/onboarding/outlet`, "Your first outlet"**
     - Outlet name "BKK1"; Address; Currency "USD + KHR"; Rate "4,100".
     - Toggles: VAT after service 10% ON; Service charge dine-in 5% ON; Lighting tax 3% OFF.
     - VAT TIN "K001-902345671" ("Printed on every receipt").
     - Opening hours "Mon–Sun · 10:00 – 22:00".
     - Button "Save outlet".
4. **`/onboarding/tables`, "Tables & QR codes"**
     - Zone "Indoor"; Tables stepper 16; QR grid T01–T08.
     - "Download all QR (A6 table stands, PDF)".
     - Go-live checklist: ✓ Organization & outlet · ✓ Tables & QR codes · ○ Add menu (or import CSV) · ○ Connect KHQR / ABA PayWay · ○ Invite staff.
     - Button "Finish & open dashboard".

### p24: Organization & outlet switcher, members (owner/org admin)

Page intro: "The sidebar header switches organization and outlet. Members are invited to the organization and given a role per outlet — Sokha is Manager at BKK1 and Cashier at Riverside."

- **Switcher dropdown:**
     - ORGANIZATIONS: Mahob Group "Owner · 3 outlets" ✓; Kafe Sabay "Manager · 1 outlet".
     - OUTLETS · MAHOB GROUP: All outlets "reports only"; BKK1 16 tables ✓; Riverside 12 tables; Aeon Mall 2 10 tables.
     - "+ Create outlet · 3 / 5 used".
- **Members & access page** (breadcrumb "Mahob Group · Organization settings"):
     - Filters "Outlet: All", "Role: All".
     - Columns: name/email, ORG ROLE (Owner / Member), OUTLET ACCESS & ROLE (chips such as "All outlets · Admin", "BKK1 · Manager", "Riverside · Cashier", "BKK1 · Kitchen", "Aeon Mall 2 · Kitchen", "BKK1 · Waiter"), STATUS (Active / Invited, e.g. "bopha@… Invited 2 days ago").
     - Footer "Seats used 7 of 50 (✦ Premium plan)".
     - Role chip colours: Manager blue, Cashier saffron, Kitchen purple, Waiter teal.
- **Invite member drawer:**
     - Email; Organization role segmented Member | Admin ("Admins manage billing, menu and all outlets.").
     - Outlet access rows (outlet select + role select + ✕): BKK1 / Cashier, Riverside / Waiter; "+ Add outlet".
     - Note: "One login, different role per outlet. Kitchen & cashier devices can also sign in with a 4-digit PIN."
     - Cancel / "✉ Send invite".

### p25: Restaurant branding on customer screens (guest)

Page intro: "Guests see the restaurant first. Each organization themes the customer menu with its own logo and colour; tok·scan keeps layout, payment screens and a small "Powered by" footer."

- **T01 Mahob tenant theme:** `tok-scan.app/r/mahob/t/07`, hero card "Mahob Kitchen & Bar · BKK1 · Table 07", chips, items with "+" buttons in brand green, footer "Powered by tok·scan".
- **T02 Kafe Sabay:** `tok-scan.app/r/kafe-sabay/t/03`, maroon brand `#7A2E3A`, serif heading font, "Russian Market · Table 03", promo card "Today's special · Palm-sugar latte · $2.25 · Kampot pepper cookie on the side", chips Coffee / Tea / Bakery.
- **T03 Tenant & QR states:** `…/t/07?k=old`, "This QR code has expired / The restaurant has printed new table codes. Please scan the QR on your table stand or ask a staff member.", button "Call a waiter". Box "Other tenant states":
     - Suspended org → "Online menu temporarily unavailable"
     - Outlet closed → shows opening hours
     - Unknown slug → tok·scan 404
- **What a restaurant can brand:** "Logo, cover photo and restaurant name"; "Primary colour (auto contrast check, falls back to tok·scan green)"; "Heading font: 4 curated choices"; "Menu languages: English · Khmer · Chinese"; "Receipt header, footer text and VAT TIN".
- **Always tok·scan:** "Layout, components, status colours"; "Payment screens & KHQR card (trust)"; ""Powered by tok·scan" footer — removable on Premium & Chain".

### p26: Subscription & plan (owner/org admin)

- URL `/mahob/settings/billing`, breadcrumb "Mahob Group · Organization settings / Plan & billing".
- **Banner:** "✦ You're on Premium. Custom domain, advanced analytics, loyalty and priority support are switched on." with "Set up custom domain" (saffron).
- **Current plan:** "✦ Premium $89 / month", Active; "Upgraded from Growth on 12 Nov · renews 1 Dec 2026"; Payment method "Visa •• 4417"; Billing email; buttons "Change plan", "Update card".
- **Usage this period** (meters): Outlets 3 / 5 · Tables 38 / 150 · Staff seats 7 / 50 · Orders (unlimited) 6,240 / ∞.
- **Billing history** ("All" download): TS-2611-0128 Nov 2026 · Premium $89.00 Paid; TS-2610-0119 Oct 2026 · Growth $49.00 Paid; TS-2609-0102 Sep 2026 · Starter $19.00 Paid; TS-2608-0087 Aug 2026 $0.00 **Trial**.
- **Plan cards:** see §4. Buttons: Downgrade (Starter, Growth), disabled "Current plan" (Premium, with "✦ CURRENT PLAN" ribbon), "Talk to sales" (Chain).
- **Footnote:** "Sample prices for design only. Customer payments (KHQR, ABA, cash) go straight to each restaurant's merchant account — tok·scan bills only the subscription."

---

## 4. Business rules & flows

### Guest ordering flow

1. Scan the table QR (`tok-scan.app/r/{orgSlug}/t/{table}?k={key}`). The table is auto-detected and a session starts (S01).
2. Browse the menu (S02) and open a product (S03): portion, add-ons, special instructions, quantity.
3. Cart (S04): line notes, a whole-order note and live estimated totals.
4. Confirm sheet "Send order to kitchen?": "You can't edit items once the kitchen confirms." The order is created as **Pending**.
5. Confirmation (S05) shows the order ID and ETA. Tracking (S06) is live, with one tab per order and per-item status. "Order more" adds another order to the same session.
6. "Request bill" (S06) moves the table to **Awaiting Payment**.
7. The bill (S07) is auto-built from all session orders.
8. Payment method (S08) → KHQR/ABA dynamic QR (S09), card, cash (cashier comes to the table) or other wallets. The guest can split.
9. Success (S10) appears only after the bank callback, then the receipt (S11).
10. The table becomes **Completed** when the balance is $0.

### Lifecycles (p19)

- **Order:** Pending ("Guest sends") → Confirmed ("Kitchen accepts") → Preparing ("Cooking") → Ready ("At pass") → Served ("At table") → Completed ("Bill paid"). "Cancelled is allowed from Pending or Confirmed only; after that a manager must void."
- **Payment:** Pending ("QR / request sent") → Paid ("Callback verified") → Refunded ("Manager + reason"). Separately, "Pending → Failed on decline / timeout → guest may retry". "Status changes on verified bank / gateway callback only — never on the client redirect."
- **Table:** Available ("QR scanned") → Ordering ("Cart open") → Occupied ("Orders in") → Awaiting Payment ("Bill requested") → Completed ("Balance $0"). "The session ties every order and payment to one table and one invoice."
- **Invoice statuses seen (p11):** Pending, Paid, Unpaid, Partial, Refunded.
- **Per-item statuses (p5, p10):** Preparing / Ready. Order sources: QR or Waiter.

### Business rules → UI behaviour (p19, verbatim)

1. **Unique order ID & invoice number:** shown on confirmation, tracking, bill, receipt, KDS ticket and every admin table.
2. **Every order belongs to a table:** the table chip is persistent in the customer header; orders without a session are rejected.
3. **Many orders per session:** tracking shows tabs per order; the bill groups all session orders automatically.
4. **Bill calculates itself:** no manual totals; the discount → service → VAT order is fixed in Settings.
5. **Paid only after valid confirmation:** the QR screen shows "Waiting…"; the success page appears only on a verified callback.
6. **No duplicate payments:** the Pay button locks during Pending; duplicate attempts are logged as "Duplicate blocked".
7. **No close with unpaid balance:** "Close bill / End session" is disabled with a reason until balance = $0.00.
8. **All transactions recorded:** the ledger is append-only; refunds and corrections create new entries.
9. **Admin controls sensitive actions:** shield icon + PIN dialog for refunds, >10% discounts, voids and price edits.
10. **Complete audit trail:** the per-order activity feed and the settings change log show who · what · when.

### ID formats (p19)

| Type        | Example           | Rule                  |
| ----------- | ----------------- | --------------------- |
| Order       | `ORD-251125-0152` | "date + daily seq."   |
| Invoice     | `INV-2611-00482`  | "month + running no." |
| Transaction | `TXN-8F3K29QX`    | "random, unique"      |
| Session     | `S-T07-1143`      | "table + start time"  |

Also seen: receipt `RCP-2611-00482`, platform subscription invoice `TS-2611-0128`. p20 shows org-prefixed versions `INV-MHB-2611-00482` and `ORD-MHB-251125-0152`.

### KDS behaviour (p13, p28)

- Three columns: New orders → Preparing → Ready to serve.
- New tickets offer Reject / Accept. Preparing tickets offer "Mark ready". Ready tickets offer "Served / Complete".
- Items can be checked off individually (strike-through + ✓).
- Station filter: All stations / Hot line / Bar / Dessert. Items are routed per station (the audit shows "Iced Coffee marked Ready · Bar · Sreyneang").
- Elapsed timer per ticket. Overdue threshold is configurable (default 15 min); overdue tickets get a red outline and "OVERDUE".
- Allergies and instructions show in amber bars. Sound + flash on new ticket. "Live · synced Ns ago" indicator.
- Kitchen device URL `app.tok-scan.app/{org}/{outlet}/kitchen`, signed in to one outlet; 4-digit PIN sign-in.
- Admin orders list auto-refreshes every 10 s. Print "KOT" from the order detail.

### Payments

- **Methods:** KHQR (Bakong, "Any Bakong-member bank app", e.g. via ACLEDA/ABA), ABA Pay / ABA PayWay (deep-link + card), Credit/Debit card (Visa · Mastercard · UnionPay; card terminals per counter), Cash, Other wallets (Wing · Alipay · WeChat Pay).
- **Dynamic QR:** valid 5 minutes (countdown "Expires in 04:52"), with "Save QR" and "Change method".
- **Verification:** "Auto · Bakong" via webhook. Pending transactions show "Awaiting callback" with a manual **Verify** action in the ledger. Failures carry gateway codes ("code 51", "timeout"). A failed payment leaves the bill open.
- **Safety toggles (default ON):** block duplicates (lock invoice while pending), bank-confirmed status only, auto-expire QR. "Allow tips on card" defaults OFF.
- **Refunds:** amount (max = transaction amount), Reason * and Manager PIN *, Manager or Admin only, audit-logged.
- **Cash at POS:** amount to charge, received amount, quick amounts (Exact, $25, $30, $50, KHR), change in USD and KHR. Shifts ("Shift opened 10:00 by Malis") and drawer balance ("Drawer: $412.50"); each outlet has a "Cash drawer".
- **Money flow:** customer payments go straight to each restaurant's merchant account; tok·scan bills only the subscription. Each outlet may have its own merchant ID.

### Bill splitting (p6, p5, p14)

- Modes: Equally / By item / Custom.
- One guest can pay with several methods ("Card $6.00 + Cash $5.95 — 2 methods").
- Per-guest status Paid / Pending / Unpaid, with a "Paid so far" progress bar and the balance.
- "Service charge & VAT are shared proportionally."
- The table closes only at $0.00. Partial payments make the invoice **Partial**.
- Split is a Growth+ plan feature ("Split & partial bills").

### Taxes, charges, discounts, rounding, currency

- Calculation order: **Subtotal → Discount → Service → VAT → Rounding**.
- VAT 10% (applied after service, shown on receipt). Service charge 5% (dine-in only, before VAT). Public lighting tax 3% (optional per outlet, off for the sample outlet).
- Worked example (p5/p11/p14): 29.50 − 2.95 = 26.55; service 1.33; VAT 2.79; total **$30.67**.
- Discounts: "Member discount 10%" is shown with the authoriser ("Authorised · Sokha", "Discount — Manager (Sokha)"). Discount codes exist ("STAFF50"). ≤10% is allowed for Cashier; >10% needs Manager/Admin + PIN ("Code needs manager approval for >10% discount.").
- Currency: Primary USD, secondary KHR, rate 4,100 KHR per 1 USD (editable). KHR rounding "Nearest 100": $30.67 → KHR 125,700; $6.50 → KHR 26,700; $4.56 change → KHR 18,700. Prices are entered in USD.
- Tax, currency and service charge default at org level; an outlet may override.

### Plans & limits (p21, p22, p26; "Sample prices for design only")

| Plan                               | Price  | Limits                            | Features                                                                                                 |
| ---------------------------------- | ------ | --------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Starter                            | $19/mo | 1 outlet · 15 tables · 5 staff    | QR menu & ordering; Kitchen & cashier; KHQR / cash                                                       |
| Growth ("Most popular" on landing) | $49/mo | 3 outlets · 60 tables · 25 staff  | Everything in Starter; Split & partial bills; Reports & exports                                          |
| ✦ Premium                          | $89/mo | 5 outlets · 150 tables · 50 staff | Everything in Growth; Custom domain · no tok·scan footer; Advanced analytics & loyalty; Priority support |
| Chain                              | Custom | Unlimited outlets · API           | Everything in Premium; API & accounting integrations; Dedicated manager & SLA                            |

- Billing: Monthly or "Yearly · 2 months free".
- **Free trial: 14 days, no card needed** (signup 25 Nov → "Trial ends 9 Dec 2026"). Trial shows as a $0.00 "Trial" billing row.
- Orders are unlimited on every plan.
- Usage is shown as meters. Premium-only features are marked ✦ across the dashboard (e.g. "✦ Advanced analytics").
- Custom domain (e.g. `menu.mahob.com.kh`) is Premium & Chain only.

### Tenancy (p20)

- **Hierarchy:** tok·scan platform ("Super-admin console · plans & billing · approvals · gateway partners") → Organization ("Tenant · owner & members · subscription · logo, colours, slug /r/mahob · shared menu") → Outlets ("Tables & QR · Orders · Invoices · Payments · Cash drawer").
- "A single restaurant is simply an organization with one outlet — same code path, no migration when it opens a second branch."

**Data scope:**

| Entity                        | Scope        | Notes                                   |
| ----------------------------- | ------------ | --------------------------------------- |
| Organization                  | Platform     | Tenant root · plan, branding, owner     |
| User (login)                  | Global       | One account can belong to many orgs     |
| Membership                    | Org + outlet | Role per outlet (e.g. Manager @ BKK1)   |
| Categories & products         | Organization | Shared menu for every outlet            |
| Price / availability override | Outlet       | Branch-specific price or "sold out"     |
| Tables & QR codes             | Outlet       | Key per table, can be regenerated       |
| Orders · invoices · payments  | Outlet       | Also stamped with org id for reports    |
| Payment gateway (KHQR / ABA)  | Outlet       | Each branch may use its own merchant ID |
| Tax, currency, service charge | Org → outlet | Org default, outlet may override        |
| Audit log                     | Organization | Who · what · when · which outlet        |

**Tenant URLs:**

| Surface           | URL                                   | Note                         |
| ----------------- | ------------------------------------- | ---------------------------- |
| Customer QR       | `tok-scan.app/r/mahob/t/07?k=Q7x2`    | org → outlet → table         |
| Restaurant admin  | `app.tok-scan.app/mahob/bkk1/orders`  | org / outlet in path         |
| Kitchen · cashier | `app.tok-scan.app/mahob/bkk1/kitchen` | device signed in to 1 outlet |
| Custom domain     | `menu.mahob.com.kh`                   | Premium & Chain              |
| Platform console  | `console.tok-scan.app`                | super-admin only, 2FA        |

**Isolation rules:**

- "Every query is filtered by **organization**; staff only see outlets they are members of."
- "Numbers are unique per organization: INV-MHB-2611-00482, ORD-MHB-251125-0152."
- "Super-admin access to tenant data is read-only by default, time-limited and logged."
- "Suspending an organization disables its QR menus and logins; data is kept."
- Payload note: "`@payloadcms/plugin-multi-tenant` with Organizations as the tenant collection, plus an `outlet` field and access rules on outlet-scoped collections."

**Switcher:** org + outlet picker in the sidebar header. "All outlets" is "reports only". "Create outlet" is limited by plan (3 / 5 used).

### Roles & permissions

- **Org roles:** Owner, Admin ("Admins manage billing, menu and all outlets"), Member.
- **Outlet roles:** Admin, Manager, Cashier, Kitchen (optionally with a station, e.g. "Kitchen · Bar"), Waiter. A member can hold a different role per outlet.
- Permission matrix: see p17 above. Sensitive (🛡 + PIN re-entry): Edit menu & prices, Apply discount >10%, Issue refunds, Void / cancel paid order, Manage staff & roles.
- "Price changes are logged to the audit trail (Admin only)." Payment gateway credentials: "Admin only".
- Kitchen & cashier devices: 4-digit PIN sign-in.
- Staff list has an On shift / Off shift presence status.

### Approval / verification by tok-scan staff (p22, p23, p27)

- A new org starts as **Trial** and needs platform approval before taking live payments.
- "Before approval the restaurant can build everything and take **cash** orders; online payments switch on only after verification." Approval is "Usually < 1 day".
- Verification checklist (p27): Business licence / patent · Owner ID verified · Phone & email confirmed · KHQR merchant ID.
- Super-admin actions: Request info · Approve · View as tenant · Suspend….

### Owner journey & onboarding (p22)

**Nine steps:**

1. Landing (tok-scan.app, "CTA: Start free trial")
2. Sign up (Email · Google · phone; "Trial starts")
3. Verify ("6-digit code by email / Telegram")
4. Organization (Name, slug, logo, colour)
5. First outlet (Address, VAT, currency)
6. Tables & QR (Zones, count, print stands)
7. Dashboard ("Setup checklist · Menu · payments · staff")
8. Approval ("tok·scan team verifies · Usually < 1 day")
9. Live ("Payments enabled")

"Steps 2–6 = onboarding screens (next page)."

**Dashboard checklist "Get Mahob live 3 / 6"** ("Shown on the dashboard until finished"): ✓ Create organization · ✓ Add first outlet · ✓ Tables & QR codes · ○ Add menu items [Import CSV] · ○ Connect KHQR / ABA PayWay [Connect] · ○ Invite staff [Invite].

### Notifications

- **Onboarding messages (email + Telegram):**
     - Day 0: "Welcome + verify code"
     - Day 1: ""Add your menu in 5 minutes" (CSV template)"
     - Day 3: "Connect KHQR — step-by-step"
     - Day 12: "Trial ends in 2 days · choose a plan"
- **In-app:**
     - Bell with unread dot in every admin top bar.
     - Toasts: "Order sent to kitchen", "Coconut added … Undo".
     - KDS sound + flash on new tickets.
     - Orders sidebar badge (9).
     - Guest-side "Call waiter" and "Request bill".
- The "Notifications" settings group exists, but its content is not shown.

### Languages

- Customer menu languages: **English · Khmer · Chinese** (p25). Products carry a "Khmer name", required when the bilingual menu is on.
- Customer UI has an "EN" pill (S01). Landing toggle "EN | ខ្មែរ" / "EN KH"; "Khmer & English".
- Khmer font fallback: Kantumruy Pro. Receipt copy includes "Awkun!".
- Settings has a "Language & currency" group (not shown).

### Other implied entities

Customers (sidebar item, "Customers 742" KPI, "Member discount", Premium "loyalty") · zones (Indoor / Terrace / VIP) and table seats/shape · floor-plan positions · waiter assigned to a session · guest count per session · "Move guests" · ratings ("Rate your meal") · KOT printing · 80 mm receipt printing · A6 table-stand QR PDF · CSV menu import · CSV/PDF exports · business type (Restaurant / Café / Bar / Food court) · opening hours (closed outlet state).

---

## 5. Super-admin / platform console (p27)

Page intro: "A separate console for the tok·scan team, visually distinct (charcoal sidebar). List, approve, suspend and support restaurants; every action on tenant data is logged."

- **URL:** `console.tok-scan.app/organizations`. Breadcrumb "Platform · All tenants", title "Organizations".
- **Sidebar** (charcoal / near-Ink, not green):
     - Logo, then an amber badge "🛡 Platform console · 2FA".
     - **PLATFORM:** Overview · Organizations (active) · Approvals (badge 3).
     - **REVENUE:** Plans & billing · Subscriptions · Gateway partners.
     - **OPERATIONS:** Support tickets (badge 5) · Audit log · Platform team · Platform settings.
     - Footer user card: initials avatar, name, "Super-admin · tok·scan", logout icon.
- **Top bar:** search "Search orders, tables, invoices… ⌘K" and bell.
- **KPI cards:**
     - Active organizations **128** "↑ 9 this month"
     - Outlets live **214** ↑6.0%
     - MRR **$7,840** ↑11.2%
     - GMV processed (30d) **$1.42M** ↑14.8%
     - Pending approvals **3** "↓ oldest 2 days" (red)
- **Tabs:** All 141 · Active 128 · Trial 6 · Pending 3 · Overdue 2 · Suspended 2.
- **Toolbar:** search "Organization, owner email, slug", "Plan: All", "CSV".
- **Table columns:** ORGANIZATION (initials avatar + name + owner email), PLAN (Starter / Chain / "✦ Premium" chip), OUTLETS, STATUS, GMV 30D, SINCE, ⋮.

| Organization          | Owner email         | Plan      | Outlets | Status           | GMV 30D  | Since    |
| --------------------- | ------------------- | --------- | ------- | ---------------- | -------- | -------- |
| Mahob Group           | arnaud@mahob.com.kh | ✦ Premium | 3       | Active           | $184,210 | Aug 2026 |
| Kafe Sabay (selected) | dalin@kafesabay.com | Starter   | 1       | Pending approval | —        | Today    |
| Num Banh Chok Mae     | info@numbanh.kh     | Starter   | 1       | Trial            | $1,240   | Nov 2026 |
| Riverside Kitchen Co. | ops@rkc.asia        | Chain     | 6       | Active           | $412,880 | Mar 2026 |
| Lotus Bakery          | hello@lotus.kh      | ✦ Premium | 4       | Overdue          | $38,400  | May 2026 |
| Tuk Pub               | admin@tukpub.com    | Starter   | 1       | Suspended        | $0       | Jun 2026 |
| Sen Sok Eatery        | owner@sensok.kh     | Starter   | 1       | Active           | $12,960  | Sep 2026 |

Pagination: "Showing 1–7 of 141", pages 1 2 3 … 21.

- **Org status values and chip colours:** Active (green), Pending approval (amber), Trial (purple), Overdue (red), Suspended (red).
- **Detail panel (Kafe Sabay):**
     - Header: logo, name, "tok-scan.app/r/kafe-sabay · Starter", chip "Pending approval".
     - **Verification:** Business licence / patent ✓ · Owner ID verified ✓ · Phone & email confirmed ✓ · KHQR merchant ID **Missing** (orange).
     - Facts: Owner Dalin Meas · Outlets / tables 1 / 8 · Signed up Today 09:12 · Trial ends 9 Dec 2026.
     - Info note (eye icon): ""View as tenant" opens read-only, expires in 30 min, and is written to the audit log."
     - Actions: "Request info" (outline), "✓ Approve" (primary green), "👁 View as tenant" (outline), "Suspend…" (danger-soft; the ellipsis implies a confirm dialog).
- **Related rules (p20):** super-admin only, 2FA; read-only, time-limited, logged access to tenant data; suspending disables QR menus and logins while keeping data; the platform owns plans & billing, approvals and gateway partners.
- **Not shown:** the Overview, Approvals queue, Plans & billing, Subscriptions, Gateway partners, Support tickets, Audit log, Platform team and Platform settings pages appear only as sidebar items.

---

## 6. Open questions (the guide contradicts itself or says nothing)

Settle the questions for a module **before** building it, and record the answer in §7.

**Numbering and IDs**

1. **Order ID date encoding (p3, p5, p10, p19).** `ORD-251125-…` is used for orders on 25 Nov **2026**. YYMMDD would give 261125 and DDMMYY would give 251126. Invoice `INV-2611` is clearly YYMM = 2026-11, so the two formats disagree on date order and/or year.
2. **Org prefix (p19 vs p20).** p19 has `ORD-251125-0152` / `INV-2611-00482` with no org code. p20 has `INV-MHB-2611-00482` / `ORD-MHB-251125-0152`. It is also unclear whether the order "daily seq." runs per org or per outlet; p20 says numbers are unique per organization.
3. **Missing ID formats (p11, p26).** Receipt `RCP-2611-00482` and subscription invoice `TS-2611-0128` are not in the ID-format table. The ledger's Verify/refund flows also do not say whether a refund gets its own TXN.

**Customer QR URL and slugs**

4. **Outlet missing from QR URL (p15, p20).** `tok-scan.app/r/mahob/t/07?k=Q7x2` has no outlet segment, yet p20 labels it "org → outlet → table". Table numbers would need to be unique per org, or the outlet resolved from the key `k`.
5. **Slug confusion (p20, p24).** "slug /r/mahob" vs outlet "BKK1"; outlet slugs (`bkk1`) appear only in admin URLs.

**Onboarding**

6. **Missing Verify screen (p22 vs p23).** p22 says "Steps 2–6 = onboarding screens (next page)" (6 steps including Verify, a 6-digit code). p23 shows 4 steps (account, org, outlet, tables) and no verify screen. p22 also lists "phone" sign-up, but p23 offers only Google or email (phone is just a contact field).
7. **Checklists differ (p22 vs p23).** p22 has 6 items ("3 / 6"); p23 has 5 items, with "Organization & outlet" merged.
8. **Brand colour input (p23 vs p25).** p23 offers 5 preset swatches; p25 says "Primary colour (auto contrast check, falls back to tok·scan green)", which implies free choice. Unclear whether brand colour is picked from presets or entered freely.

**Approval and org status**

9. **Kafe Sabay status (p27 vs p21, p24, p25).** p27 shows Kafe Sabay "Pending approval · Today". p21 lists it as a running customer, p24 has the owner as its Manager, and p25 shows its live menu. Sample-data clash.
10. **Trial vs Pending approval (p23, p27).** A new org "starts as Trial" yet appears under "Pending approval" (also on trial, "Trial ends 9 Dec"). The tabs treat these as mutually exclusive statuses (Trial 6, Pending 3). Num Banh Chok Mae is "Trial" with $1,240 GMV, consistent with cash-only before approval, but the guide never defines the status model (trial/approved/active/overdue/suspended as one field or several).
11. **Approve with missing KHQR ID (p27).** KHQR merchant ID is "Missing" but **Approve** is enabled. Unclear whether a merchant ID is required for approval.

**Roles and permissions**

12. **Cashier sees full admin sidebar (p17 vs p14).** The matrix denies Cashier "View dashboard", "Edit menu", "View sales reports", yet the cashier screen shows the full admin sidebar (Dashboard, Menu Management, etc.) for "Malis S. · Cashier".
13. **Two staff screens (p17 vs p24).** p17 Staff gives one role per person (including Admin for the owner), emails @mahob.app, "On shift" status, "7 staff · 2 pending invites". p24 Members gives org role (Owner/Member/Admin) plus a role per outlet, emails @mahob.com.kh, Active/Invited status, 1 invite shown. Both highlight the "Staff" sidebar item. Need to decide whether p17 is the outlet-scoped view and p24 the org-scoped one.
14. **Admin naming (p17, p24).** "Admin" is both an org role (p24) and an outlet role column (p17). The owner is "Admin" on p17, "Owner" in the sidebar, and "Owner · All outlets · Admin" on p24.
15. **Seat count (p20 vs p24/p26).** p20 shows 9 + 6 + 5 = 20 staff across outlets; p24/p26 show "Seats used 7 of 50".
16. **Who can accept orders (p17).** Waiter has "Accept / reject orders" but Cashier does not. The guide defines no permission for placing orders (source "Waiter" exists).
17. **Cancel vs void (p19 vs p10).** **[Decided → §7]** p19 allows Cancel only from Pending/Confirmed, "after that a manager must void". p10 shows a plain "Cancel" button on a **Preparing** order. p17's permission is "Void / cancel paid order", which leaves voiding an unpaid Preparing order undefined.

**KDS and order states**

18. **Confirmed → Preparing trigger (p13, p19).** **[Decided → §7]** The lifecycle has a separate Confirmed state, but the KDS "Accept" moves straight into the Preparing column, with no "Start" action. The audit on p10 has "Accepted 11:53" and "Started preparing 11:56" as separate events, so the trigger is undefined.
19. **Served vs Completed (p13 vs p19).** **[Decided → §7]** The KDS Ready button is "Served / Complete", while p19 defines Served ("At table") and Completed ("Bill paid") as different states. It is also unclear who marks Served (waiter vs kitchen). S06 says "Waiter will bring it to you".
20. **Ticket item counts (p13).** "#0152 · 2 items" lists 2 lines, but the order has 6 items (p10). This implies station routing (Iced Coffee → Bar, Fresh Coconut → ?), but the routing rules and how items map to stations are not specified.
21. **Orders badge "9" (p8, p10).** p10 tabs give Pending 3 + Confirmed 2 + Preparing 4 = 9, so the badge probably counts active, not-yet-ready orders. Not stated.
22. **KDS sizes and colours (p3, p13, p28).** Button size: 56 px (p3) vs 52 px (p13) vs 52–56 px (p28). p28 says "Dark theme on Green 900" (`#0B2E24`), but the KDS image reads as a near-black charcoal-green. KDS colours (saffron new, purple preparing, teal ready, bright-green Accept `#16A34A`-like, dark-red Reject) are not tokenised.

**Colours**

23. **Missing status-chip hexes (p2).** Only five semantic hexes are given. Ready (teal), Served (green), Completed/Refunded (grey), Awaiting Payment (orange-amber) and all chip tint backgrounds have no hex. The KHQR card red header (p1, p6) and the charcoal console sidebar (p27) also have no hex.
24. **Usage ratio (p2).** 60 / 25 / 10 sums to 95%. The remaining 5% (presumably saffron) is unstated.

**Invoices, taxes and rounding**

25. **Unpaid vs Pending invoice (p11).** **[Decided → §7]** Invoice status "**Unpaid**" is not in the p2 payment palette (Pending, Paid, Partial, Failed, Refunded). Pending vs Unpaid is undefined (it looks like Pending = a transaction in flight, Unpaid = no successful payment).
26. **Rounding (p11 vs p18).** **[Decided → §7]** The invoice shows "Rounding −$1.15" on a USD total ($97.60 → $96.45), which does not match "KHR rounding: Nearest 100". The USD rounding rule is undefined. The same panel shows "Discount — Manager (Sokha) −$0.00".
27. **Open bill count (p11).** "Outstanding $133.45 · 4 open bills", but the list shows 3 invoices with a balance (64.90 + 22.10 + 46.45 = 133.45).
28. **Takeaway (p18).** **[Decided → §7]** Service charge is "Dine-in only", which implies takeaway or other order types, but no takeaway flow exists anywhere.
29. **Public lighting tax (p18).** It is listed, but its place in the calculation order (Subtotal → Discount → Service → VAT → Rounding) is not given.

**Sample-data inconsistencies**

30. S02 cart bar says "5 items $29.50" but S04 says "Subtotal (6 items) $27.50".
31. The S04 Fish Amok line is $14.00 (with extra rice) but the bill (S07) shows 2× Fish Amok $13.00.
32. On p15, ORD-0147 $12.00 + ORD-0152 $27.50 = $39.50 ≠ the bill subtotal of $29.50.
33. ST4 shows "3 items · $21.00".
34. Live-table colours differ between p8 and p15 (e.g. table 09, 12).
35. **Sales reports colour rule (p16).** "Saffron highlights only the single most important value", yet in Sales by category "Drinks" (3rd) has a saffron bar and the bars use several colours. Starters $11,563 is listed below Desserts $11,560. "Rice & Grill" is merged, while the menu has separate Rice and Grill categories. Top products are sorted by neither qty nor revenue.

**Screen and page counts**

36. **Staff screen count (p1).** The cover says "10 staff & admin screens", but pp. 8–18 show 11 (dashboard, menu, orders, billing, payments, KDS, cashier, tables, reports, staff, settings).
37. **Screens with no design.** Sidebar items Categories, Products, QR Codes and Customers have none (Menu Management covers categories/products). Settings groups other than Tax & charges (Restaurant profile, Payment gateways detail, Invoice & receipt, Language & currency, Notifications, Security & audit) are not designed. Of the console pages, only Organizations is shown.

**Zones, languages, layout, plans**

38. **Zones (p15).** Zone tabs say "Indoor", while the table drawer says "Indoor · 4 seats · Zone A". Two zone concepts, or one zone with a sub-area?
39. **Languages (p25, p21, p22).** Menu content supports English · Khmer · Chinese, but the UI language toggle shows only EN / KH (ខ្មែរ). The guide does not specify whether the guest UI chrome supports Chinese. S01 shows only an "EN" pill.
40. **Loading indicators (p7 vs p3, p6).** "Skeletons … no spinners", while the "Verifying…" button and "Waiting for payment…" pill use spinners. Presumably: skeletons for content loading, spinners for in-flight actions.
41. **Sidebar breakpoint (p28).** The sidebar "collapses to icons <1280", but the 430–768 and 1180–1280 ranges are unspecified, as is admin/cashier behaviour on tablets.
42. **Plan details (p21 vs p26).** The landing thumbnail omits staff limits (p26 has 5 / 25 / 50 staff). It shows "Yearly · 2 months free", which p26 never mentions. Prices are explicitly "Sample prices for design only".
43. **Console search placeholder (p27).** The console reuses the tenant search placeholder "Search orders, tables, invoices… ⌘K", probably a copy-paste. The console's search scope is undefined.

---

## 7. Decisions

Answers to the §6 questions. Newest first. Code and specs follow these.

| Date       | Question (§6 #)                                                     | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-04 | Visits left open from an earlier day                                | The POS, Orders page and kitchen show **today's business day only** (it starts at the first shift). Visits left open from an earlier day (started before today, no order since) go under a red **Earlier days** chip on the POS, opening their list from the right, to charge them or cancel their orders; the Orders page shows a banner with their count. Nothing is closed automatically.                                                                                                                                                                                                            |
| 2026-12-03 | Counter service: no kitchen step (coffee shop, bakery)              | **Settings → Kitchen & service**, per branch: _Send orders to the Kitchen Display_ (on by default). **Off** = counter service: orders taken on the POS are saved **Served at once** (placed + served in one step), so a table's bill or a sale with no table is **charged straight away**; the POS buttons read **Add to bill** / **Charge**; _Kitchen display_ leaves the sidebar. QR orders still wait on the Orders page for staff. Per-dish routing (food to the kitchen, drinks to the bar) comes later with KDS stations (#20).                                                                   |
| 2026-12-03 | Cash in Riel: two currencies in the drawer                          | Cash is taken in **dollars and / or Riel** (the Riel counts at the branch's rate; within ±៛50 of the Riel total is even). The change goes back in **$ + ៛** (whole dollars, the cents in Riel: the default when the drawer has the Riel), **dollars** or **Riel**. The drawer keeps **each currency apart**: float, cash sales (handed over − change given back in it), pay ins / outs and expected; cash refunds are in dollars. **Close** compares each currency on its own (“Dollars short −$1.00 · Riel even”); a difference in either needs a note. Drawers closed before keep their single total. |
| 2026-12-03 | POS layout (#43, departs from p.14's three panes)                   | The POS is a **register**: the tables strip on top (New sale, open visits, free tables), the **dishes always on the left**, the **ticket on the right** (what was sent, new items, totals). **Charge** opens Take payment over it; a sale with no table is **Send & charge** (paid first). Staff sell every dish on any of the org's menus, whatever the schedule.                                                                                                                                                                                                                                      |
| 2026-11-30 | Menu membership & what guests see (audit fix)                       | A category is in **exactly the menus ticked on it** (no hidden “none = every menu” rule). The first menu gets every existing category; deleting a menu leaves its own categories “Not in any menu” instead of spreading them. Guests see **every menu on now** (e.g. Lunch + Drinks); the default + “next menu” note only when none is on.                                                                                                                                                                                                                                                              |
| 2026-11-30 | Several menus with schedules                                        | A restaurant can have **menus** (e.g. Breakfast, Lunch, Dinner), each **all day** or on **chosen days and times**. Free trial and Starter: **3 menus**; Growth and up: unlimited. A category can be in **several menus** (none ticked = every menu). Guests see the menu that is on now; when no schedule matches, the **default menu** with a note like “Dinner from 17:00”.                                                                                                                                                                                                                           |
| 2026-11-30 | Guest menu defaults                                                 | **Settings → Guest menu** sets, for the whole organization: the default design (same field as Menu design; only designs the plan unlocks), the **language guests see first** (en / km / zh, default English; guests can switch) and **Riel prices** (≈ KHR under each USD price at the branch's exchange rate, on by default).                                                                                                                                                                                                                                                                          |
| 2026-11-30 | Where the restaurant profile is edited (#37, Settings not designed) | **Settings → Restaurant profile** holds what is the same for the whole organization: logo, cover, description (en required, km/zh optional) and social links. Each branch's phone, address, opening hours and Wi-Fi are edited in _Menu design → Profile_. The guest menu shows both. Missing photos get themed fallbacks (monogram logo, patterned hero and dish panels).                                                                                                                                                                                                                              |
| 2026-11-30 | Order and invoice numbers (#1, #2)                                  | Restaurant code + **YYMMDD**, counted **per organization**: `ORD-MHB-261125-0152` (daily sequence), `INV-MHB-2611-00482` (monthly running number). The code is `organizations.code`.                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-11-30 | KDS "Accept" (#18)                                                  | **Accept = start cooking**: one tap sets the order to Confirmed and Preparing at once; both times are recorded (audit shows "Accepted" and "Started preparing").                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-11-30 | Served vs Completed (#19)                                           | The kitchen/waiter taps **Served**. The order becomes **Completed automatically when the table's bill is paid**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-11-30 | Cancel vs void (#17)                                                | **p.19 rule**: cancel only while Pending or Confirmed. After cooking starts, only a manager can **void** it, with a reason, written to the audit log.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-11-30 | Invoice status (#25)                                                | Invoice: **Unpaid → Partial → Paid** (→ Refunded). "Pending" describes only a **payment attempt** waiting for the bank, never the invoice.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-11-30 | Rounding (#26)                                                      | **USD exact to the cent** (no rounding line). Only the Riel amount is rounded, to the nearest 100 (`$30.67 ≈ KHR 125,700`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-11-30 | Takeaway (#28)                                                      | **Dine-in only** in the first version: every order belongs to a table session (rule #2). Takeaway comes later as its own order type (no table, no service charge). **Revised 2026-12-03:** takeaway exists on the POS — order `type` `takeaway`, no table, its own visit and bill ("Takeaway #0007"), no service charge (VAT stays); guests can't order takeaway by QR.                                                                                                                                                                                                                                 |
| 2026-11-30 | Guest menu templates (beyond p.25 "layout always tok-scan")         | **6 menu templates** the owner chooses in _Menu → Menu design_: Pure Élégance (**free**, the default), Maison Luxe, Minimal Atelier, Rustic Harvest, Urban Bites, Grand Hospitality. The free trial and Starter get the free one; **Growth and up get all six**. tok-scan staff set the restaurant's **plan** in the console (unlocks templates and limits). Payment / KHQR screens, status colours and "Powered by tok-scan" stay tok-scan's in every template. Every template's text colours must pass WCAG AA (tested); gold is an accent only. Serif headings are paired with a Khmer serif.        |
| 2026-12-02 | Pure Élégance buttons (owner feedback: black text on gold)          | Buttons and the selected category use a **deeper gold `#8C6A2F` with white text** (5 : 1). The soft champagne gold `#C5A46D` with white text is only 2.4 : 1 (unreadable), so it is no longer the fill.                                                                                                                                                                                                                                                                                                                                                                                                 |
