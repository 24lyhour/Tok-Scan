# Module 17 — Inventory (stock)

Not in the design guide: a tok-scan module of its own (proposed 2026-12-11). Scope from
`src/modules/inventory/flow.md`: **raw materials, warehouse locations, stock transfers and
stocktakes**. Points still to decide are marked **(to decide)**; once decided, mark them
**(decided YYYY-MM-DD)** like the other specs.

## 1. What it does

1. The owner lists what the restaurant buys and keeps: **stock items** (raw materials — rice,
   chicken, coffee beans, milk — and ready goods — Coca-Cola cans, water bottles). Each has a
   **base unit** (g, ml, piece) and a **buying unit** (sack 25 kg, case 24 cans) that converts to it.
2. Each branch has **stock locations**: Store room, Kitchen, Bar… Stock is counted per location.
3. **Receive goods**: a delivery adds stock to a location, at its cost (the item's average cost
   follows).
4. **Transfer**: stock moves from one location to another — in the same branch, or to another
   branch of the organization. Sent → in transit → received (with what really arrived).
5. **Stocktake**: staff count a location; the difference with what tok-scan expected becomes an
   adjustment, with a reason.
6. **Waste / spoilage**: a quick "thrown away" entry, with a reason (expired, burnt, spilled).
7. **Recipes** (phase 3): a dish uses stock items (Fish Amok = 180 g fish + 100 ml coconut milk…);
   every dish sold takes its recipe out of the kitchen's stock automatically.
8. **Stock levels** at a glance: on hand per item and location, **low stock** below a minimum, the
   stock's value.

Every change of stock is one line in the **stock ledger** (`stock-movements`): never edited, never
deleted — a mistake is fixed by a new line. On-hand quantities are the sum of the ledger.

## 2. Tenancy (Module 14 §5)

| Collection        | Scope      | Why                                                                   |
| ----------------- | ---------- | --------------------------------------------------------------------- |
| `stock-items`     | **org**    | the same rice everywhere; one list for all branches                   |
| `suppliers`       | **org**    | phase 4                                                               |
| `recipes`         | **org**    | follows the menu (products are org-level)                             |
| `stock-locations` | **outlet** | a branch's store room, kitchen, bar                                   |
| `stock-levels`    | **outlet** | on hand per item × location (kept from the ledger)                    |
| `stock-movements` | **outlet** | the ledger                                                            |
| `stock-receipts`  | **outlet** | goods received at a branch                                            |
| `stock-transfers` | **outlet** | owned by the sending branch; the receiving branch sees it as incoming |
| `stocktakes`      | **outlet** | a count of one location                                               |

Rules (§5.2): every collection registered in the multi-tenant plugin; outlet-level ones use
`outletField()`; no hard delete of movements, receipts, transfers or stocktakes (archive / cancel);
running numbers **per outlet**.

The generator's placeholder collection `inventories` (name + status) has no role in this structure
**(to decide: replace it with `stock-locations` in phase 1 — its table is empty, one migration)**.

## 3. Data

Quantities are stored in the item's **base unit**, 3 decimals. Money in USD, 4 decimals for unit
costs, like the menu's prices elsewhere.

### 3.1 `stock-items` (org)

| Field         | Type                         | Notes                                                                                      |
| ------------- | ---------------------------- | ------------------------------------------------------------------------------------------ |
| `name`        | text, localized (en/km/zh)   | like products                                                                              |
| `sku`         | text, optional, unique / org | barcode or own code                                                                        |
| `group`       | → `stock-groups` (optional)  | the restaurant's own group — **decided 2026-12-11: the owner's own list**, not a fixed one |
| `baseUnit`    | select                       | `g` · `ml` · `piece`                                                                       |
| `buyUnit`     | text, optional               | "sack 25 kg", "case of 24"                                                                 |
| `buyFactor`   | number                       | base units per buying unit (25 000 g; 24 pieces)                                           |
| `averageCost` | number                       | USD per base unit, weighted average, set by receipts only                                  |
| `minLevel`    | number, optional             | low-stock line (default for every location)                                                |
| `status`      | select                       | `active` · `archived` (never deleted: the ledger names it)                                 |

### 3.1b `stock-groups` (org)

The owner's own groups of stock items (Meat & fish, Dry goods, Bar…): `name` (en/km/zh), `sortOrder`.
Managed on **Inventory → Groups** (owner only, like items): add, rename, delete — refused while an
item in use is in the group. A new restaurant can add the usual seven in one tap (names from the
i18n files). Migration `20261211_074010_stock_groups` turned the old fixed groups into each
restaurant's own (only those its items used) and linked every item to its group.

### 3.2 `stock-locations` (outlet)

`name` (Store room, Kitchen, Bar), `kind` (`store` · `kitchen` · `bar`), `salesDefault` (checkbox:
where sold dishes take their recipe from — one per branch), `status` (`active` · `archived`).
A new branch gets **Store room** and **Kitchen** **(to decide)**.

### 3.3 `stock-movements` (outlet) — the ledger

| Field         | Type                  | Notes                                                                                                |
| ------------- | --------------------- | ---------------------------------------------------------------------------------------------------- |
| `item`        | → stock-items         | required                                                                                             |
| `location`    | → stock-locations     | required                                                                                             |
| `kind`        | select                | `receive` · `sale` · `sale_return` · `transfer_out` · `transfer_in` · `adjust` · `waste` · `opening` |
| `quantity`    | number                | signed: + in, − out (base unit)                                                                      |
| `unitCost`    | number                | the cost it moved at (average cost at that moment; receipt cost on receive)                          |
| `source`      | group                 | what caused it: receipt / transfer / stocktake / order id + its number                               |
| `reason`      | text                  | required for `adjust` and `waste`                                                                    |
| `by`, `staff` | text, → staff-members | who did it (like payments)                                                                           |
| `at`          | date                  | when                                                                                                 |

Read-only for everyone; written only by the module's server code, together with
`stock-levels`, in **one database transaction** (like invoices + payments in billing).

### 3.4 `stock-levels` (outlet)

`item`, `location`, `quantity` (sum of the ledger), `minLevel` (optional, overrides the item's),
unique per item × location. A cache for fast screens; `yarn` script to rebuild it from the ledger
**(to decide)**.

### 3.5 `stock-receipts` (outlet)

`number` (`GRN-{CODE}-YYMM-NNNNN`), `location`, `supplier` (text now; → suppliers in phase 4),
`invoiceRef`, `lines[]` {item, quantity in buying units, cost per buying unit}, `total`, `status`
(`draft` · `received` · `cancelled`), `receivedAt`, `by`. **Received** writes one `receive`
movement per line and updates each item's average cost.

### 3.6 `stock-transfers` (outlet = the sending branch)

`number` (`TRF-…`), `from` (location), `to` (location — same branch or another branch of the
organization), `lines[]` {item, sent, received}, `status` (`draft` · `sent` · `received` ·
`cancelled`), `sentAt`, `receivedAt`, `by` / `receivedBy`, `note`.
**Sent** → `transfer_out` at `from`; **Received** → `transfer_in` at `to` with what arrived; a
shortfall stays visible on the transfer. _Decided 2026-12-11 (built): no draft step — inside one
branch a transfer is sent and received at once; to another branch it is `sent` (stock out now) and
that branch's owner / manager receives it from **Incoming** with what arrived (≤ sent); no automatic
`waste` line for a shortfall; the sending branch may **cancel** while it is `sent` (stock back in
`from`). Built: `/inventory/transfers` (tabs All / Incoming / On the way / Done), `server/transfers.ts`._

### 3.7 `stocktakes` (outlet)

`number` (`STK-…`), `location`, `lines[]` {item, expected, counted, difference, reason},
`status` (`counting` · `completed` · `cancelled`), `startedAt`, `completedAt`, `by`.
`expected` is frozen when counting starts. **Complete** writes one `adjust` movement per line with a
difference. Movements during the count **(decided 2026-12-18: neither — Complete compares each count
with the stock AT THAT MOMENT (levels locked), like Adjust stock → Count: the stock becomes what was
counted, a sale during the count is not taken twice; the review warns when stock moved while
counting)**.

_Built 2026-12-18_ (`/inventory/stocktakes`, `server/stocktakes.ts`): **New count** (a location of
this branch + note; one open count per location) lists every item in use available at the branch,
plus any item with stock there, with what was expected. **Count**: grouped shelf by shelf (the
owner's groups), search, "Only not counted", progress, **Same** (= expected), the difference as it
is typed; empty = not counted (its stock doesn't change); **Save counts** keeps it open, typed values
stay on the device until saved. **Complete**: review of what changes (now / counted / difference /
value at average cost, total), then one `adjust` line per difference (`opening` the first time),
reason = the STK number; the stocktake keeps expected / counted / difference / unit cost and the
total value. **Cancel** changes nothing. **View** a completed count. Totals row: counts shown and the
value they found. No Manager PIN: only the owner or a manager can count (`moveStock`).

### 3.8 `recipes` (org, phase 3)

`product` (→ products, unique), `lines[]` {item, quantity in base units}, optional per option
choice (Large = +50 %) **(to decide)**.

## 4. Flows and rules

1. **Receive**: draft → Received. Average cost = (on hand × old cost + received × cost) ÷ (on hand +
   received), per organization.
2. **Transfer** between branches: the receiving branch sees **Incoming** and confirms; its staff
   need no access to the sending branch.
3. **Stocktake**: open → count (phone-friendly list, search) → review differences → Complete
   (no Manager PIN: stocktakes are for the owner and managers only — decided 2026-12-18).
4. **Sales (phase 3)**: when an order is **served** (counter / pay-first: when **paid**), each
   dish's recipe is taken out of the branch's `salesDefault` location as `sale` movements; a
   **void** puts it back (`sale_return`). Cancelled before cooking: nothing moves **(to decide:
   served vs accepted by the kitchen)**.
5. **Never below zero?** Stock may go negative (a sale is never blocked by stock); negative shows
   in red on Stock levels **(to decide)**.
6. **Low stock**: on hand ≤ min → badge on Stock levels and the dashboard **(to decide: Telegram
   alert)**. **Sold out link (to decide)**: a recipe item at 0 → offer to mark the dish Sold out.

## 5. Permissions (Module 12 matrix — new rows)

| Permission                        | Admin | Manager | Cashier | Kitchen | Waiter |
| --------------------------------- | ----- | ------- | ------- | ------- | ------ |
| View stock levels                 | ✓     | ✓       | –       | ✓       | –      |
| Receive goods · record waste      | ✓     | ✓       | –       | ✓       | –      |
| Transfers · stocktakes            | ✓     | ✓       | –       | –       | –      |
| Stock items, recipes, locations 🛡 | ✓     | –       | –       | –       | –      |

**Decided 2026-12-11** as `viewStock`, `receiveStock` and `moveStock` in
`src/modules/core/staff-permissions.ts`. Stock items and locations are 🛡 owner only (like Manage
staff); recipes follow **Edit menu**. Every inventory page checks `viewStock` itself; other roles
see "Your role can’t open Inventory".

Stock levels are written atomically (`INSERT … ON CONFLICT … quantity + n` in one statement; a
count locks its row with `FOR UPDATE`). `yarn stock:recount` checks every level against the
ledger (`APPLY=1` repairs any difference).

## 6. Screens

One sidebar item **Inventory**, tabs like the POS:

| Tab          | Route                   | What                                                                               |
| ------------ | ----------------------- | ---------------------------------------------------------------------------------- |
| Products     | `/inventory/products`   | **first tab; `/inventory` opens it** — portions left per dish, Sold today / 7 days |
| Stock levels | `/inventory/stock`      | per location: item, on hand, min, value; Low stock filter; **All outlets** view    |
| Receive      | `/inventory/receipts`   | goods received: list, new receipt (drawer), Received                               |
| Transfers    | `/inventory/transfers`  | Outgoing / Incoming, send, receive                                                 |
| Movements    | `/inventory/movements`  | the ledger: filters (item, location, kind), Value per line                         |
| Items        | `/inventory/items`      | stock items (add / edit / archive), unit + buying unit                             |
| Stocktakes   | `/inventory/stocktakes` | open counts, count screen, differences, Complete                                   |
| Locations    | `/inventory/locations`  | a branch's locations (owner)                                                       |

**Totals and the All outlets view (decided 2026-12-13).** Lists add up automatically in a totals
row under the table (shared `TokScanTable` `totals` prop), following the tab, search and filters:

- **Products**: the number of dishes and the portions **Sold** (stock out): served / completed
  orders from the POS and the QR menu, by business day (the branch's shifts), Today or Last 7 days.
  No separate "total stock" column for dishes: portions left already is that.
- **Stock**: the value of the rows shown, per location and in all. **All outlets** (`?outlets=all`,
  with 2+ outlets): one column per outlet (its locations added up), Total, Value; "—" where the
  outlet doesn't keep the item (Available in) and holds none. Read only: adjusting is done in the
  outlet. So "how much Angkor Beer does each branch have" is one tap.
- **Receive**: the number of deliveries and their total cost.
- **Movements**: a **Value** column (± quantity × the unit cost it moved at) and its total over
  every matching line, all pages (one SQL `SUM`); a quantity total only when one item is chosen
  (one unit). E.g. the Waste tab totals what waste cost.
- No totals on Transfers, Items, Groups, Locations (nothing meaningful to add up). Recipes already
  compute cost and margin per dish.

Every dialog and form follows the house rule: persistent, typed values kept until Save / Cancel.
Texts in en / km / zh.

## 7. Code layout (docs/ARCHITECTURE.md)

```
src/modules/inventory/
  collections/        stock-items, stock-locations, stock-levels, stock-movements,
                      stock-receipts, stock-transfers, stocktakes (+ recipes, suppliers later)
  logic/              units (buy ↔ base), average cost, stocktake differences — plain, unit-tested
  server/ledger.ts    the only writer of movements + levels (one transaction)
  levels/  items/  receipts/  transfers/  stocktakes/  movements/  locations/   ← one per tab
  validation/  types/  index.ts  rules.ts  payload.ts
```

New submodules: `yarn make:submodule inventory --entity stock-item` (then receipt, transfer…).
**Every collection change ships with its migration** (`yarn payload migrate:create <name>`) in the
same commit — production only gets tables through migrations.

## 8. Phases

1. **Items, locations, levels, ledger** — _built (2026-12-11): **Stock** (`/inventory/stock`: on hand per item × location, value, low, below zero in red; **Adjust stock**: add / remove / waste / count with a reason), **Receive** (`/inventory/receipts`: goods received → `GRN-{CODE}-YYMM-NNNNN`, stock up, average cost per §4.1, one transaction), **Movements** (`/inventory/movements`: the whole ledger, tabs per kind with counts, search, 50 a page), **Items**, **Locations**; **Recipes** and **sales deduction** from phase 3 (an `afterChange` hook on orders: the first time an order becomes served or completed its recipes are taken from the `salesDefault` location as `sale` movements, inside the order's own transaction; voiding a sold order puts them back as `sale_return`). Every list uses the shared `TokScanList` table (tabs, search, pages). **Products** (`/inventory/products`): portions each dish can still make from the sales location (recipe ÷ on hand, whole portions), the item that runs out first, tabs All / Low / Out / No recipe. **Transfers** (`/inventory/transfers`, §3.6) between locations and branches. **Stocktakes** (`/inventory/stocktakes`, §3.7, built 2026-12-18). Next: low stock → Sold out._ stock items, locations, opening stock, Receive, Waste,
   manual adjust, Stock levels, Movements.
2. **Stocktakes and transfers** (between locations and branches).
3. **Recipes and sales deduction**, low stock, the Sold out link.
4. **Suppliers, purchase orders, reports**: stock value, usage vs sales, waste — in Sales Reports
   (Module 11) and Excel.

## 9. Open questions

- Is inventory part of every plan, or a paid plan's feature (Module 15)?
- Which unit list (add `kg`, `L`, `pack`?) and whether the owner can add units.
- Cost per organization or per branch.
- Who may receive goods without the owner (Kitchen?).
- Everything marked **(to decide)** above.
