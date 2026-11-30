# Module 8 — Menu / Catalogue

|                      |                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------- |
| **Status**           | In progress (first version: §9)                                                       |
| **Code**             | `src/modules/catalog`                                                                 |
| **Depends on**       | Module 14 (organizations, access rules), `media` (photos)                             |
| **Required by**      | Module 1 (guest QR menu), 6 (kitchen), 3 (bill)                                       |
| **Design reference** | Guide p.9 (owner) · S02–S03 (what guests see) · [design-guide.md](../design-guide.md) |

---

## 1. Purpose

The owner builds the restaurant's menu once — categories and dishes with photos, prices, options and
translations — and every outlet's guests order from it. It is the next item of the dashboard's
"Get {org} live" checklist ("Add menu items").

### In scope (first version)

- `categories` and `products` collections, scoped to the **organization** (shared by every outlet)
- Dish **option groups**: "pick one" (e.g. Portion: Regular / Large +$1.50) and "pick many"
  (e.g. Add-ons: Extra jasmine rice +$0.50) — decided 2026-11-30
- Names and descriptions in **English (required), Khmer and Chinese (optional)** — decided 2026-11-30
- Availability (sold out) and status (active / draft), badges (Signature, Best seller)
- The owner's **Menu** page (guide p.9): categories panel, dishes table, add/edit drawer

### Later

- Per-outlet price / availability overrides (`outlet-product-overrides`, guide p.20) — when an
  organization has a second outlet
- CSV import (dashboard checklist button), drag-to-reorder, bulk actions
- The guest menu itself → Module 1

---

## 2. Data model

All three collections are **org-level**: the multi-tenant plugin adds `tenant` (Module 14 §5.1).

**Translated text** (`{ en, km, zh }` group) is used for every name and description: `en` is
required, `km` and `zh` are optional. Guests see their language and fall back to English.

### 2.0 `menus` (decided 2026-11-30)

Menus like Breakfast, Lunch and Dinner, each with a schedule.

| Field       | Type            | Rules                                                                                                                     |
| ----------- | --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `name`      | translated text | `en` required, max 40                                                                                                     |
| `schedule`  | group           | `type`: `allDay` (always on) or `timed`: `days` (≥ 1), `opens`, `closes` (HH:MM, differ; closes ≤ opens = after midnight) |
| `isDefault` | checkbox        | exactly one per restaurant: the first menu; making another the default clears the old one; deleting it passes it on       |
| `sortOrder` | number          | default: after the last one                                                                                               |

- **Assigning (menu drawer):** "Categories in this menu" (ticking / unticking updates each
  category's `menus`) and "Tables" (this branch's dining tables; sets
  `tables.menu`). Rules: `menu/menus/plan.ts`.
- **Table menus:** `tables.menu` (optional) — guests at that table always see that menu, whatever
  the time (`menuForTable`); no menu = the menu on now.
- **Plan limit:** free trial and Starter **3 menus**, Growth and up unlimited (`MENU_LIMITS`, `core/plans.ts`), enforced by a collection hook (error `menuLimit`).
- **Which menus guests see** (`menu/schedule.ts`): **every** menu that is on now (e.g. Lunch +
  Drinks together); when none is, the **default** menu, with "Dinner from 17:00" for the next timed
  menu today. No menus at all: every category. Restaurant time: Asia/Phnom_Penh.
- **Membership is explicit:** a category is in exactly the menus ticked on it. The **first** menu
  gets every existing category (collection hook). Deleting a menu leaves categories that were only
  in it "Not in any menu" (never spread to other menus). Saving a menu (with its categories and
  tables) is one database transaction.

### 2.1 `categories`

| Field       | Type            | Rules                                                                                                                                                                          |
| ----------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `name`      | translated text | `en` required, max 60                                                                                                                                                          |
| `status`    | select          | `active` (default) or `hidden`: guests don't see a hidden category or its products                                                                                             |
| `menus`     | → menus (many)  | exactly the menus it is in (explicit). With menus, at least one (`menusRequired`); none = "Not in any menu" (hidden from guests). Only this restaurant's menus (`menuInvalid`) |
| `sortOrder` | number          | default: after the last one. Order here = order on the guest menu                                                                                                              |

### 2.2 `products`

| Field          | Type                      | Rules                                                                             |
| -------------- | ------------------------- | --------------------------------------------------------------------------------- |
| `name`         | translated text           | `en` required, max 80                                                             |
| `description`  | translated text           | optional, max 300                                                                 |
| `category`     | relationship → categories | required; same organization only                                                  |
| `price`        | number (USD)              | required, 0 – 10,000, 2 decimals. Prices are entered in USD (guide p.18)          |
| `photo`        | upload → media            | optional; JPG / PNG / WebP, max 2 MB (guide: 1200 × 900)                          |
| `status`       | select                    | `active` (on the menu) · `draft` (hidden from guests). Default `active`           |
| `available`    | checkbox                  | default true. Off = **Sold out**: still shown to guests, greyed, can't be ordered |
| `badge`        | select                    | `none` · `signature` · `bestseller`                                               |
| `prepMinutes`  | number                    | optional, 1 – 180 ("15 min" chip on S03)                                          |
| `optionGroups` | array                     | see 2.3                                                                           |
| `sortOrder`    | number                    | order inside the category                                                         |

### 2.3 Option groups (on a product)

| Field      | Type            | Rules                                                                      |
| ---------- | --------------- | -------------------------------------------------------------------------- |
| `name`     | translated text | `en` required, max 40 (e.g. "Portion", "Add-ons")                          |
| `type`     | select          | `single` (pick one — radio) · `multiple` (pick any — checkboxes)           |
| `required` | checkbox        | `single` only: the guest must choose one                                   |
| `choices`  | array, 1–20     | `name` (translated, `en` required, max 40) · `priceDelta` (USD, 0 – 1,000) |

Max 10 option groups per product. The guest's price = `price` + chosen `priceDelta`s.

---

## 3. Access

|                           | owner / admin | member | other restaurant | guest                                             |
| ------------------------- | ------------- | ------ | ---------------- | ------------------------------------------------- |
| Read categories, products | ✅            | ✅     | ❌               | active products only, via Module 1's server reads |
| Create, change, delete    | ✅            | ❌     | ❌               | ❌                                                |

Rules come from `@/modules/core` (`tenantMembers`, `tenantManagers`, `tenantManagersCreate`,
`requireTenantManager`). Price changes go to the audit log once Module 13 exists (guide p.9).

---

## 4. Business rules

1. A category that still has dishes **can't be deleted**: the button says why ("Move or delete its 3 dishes first").
2. A dish's category must belong to the same organization.
3. **Draft** dishes are never shown to guests; **sold-out** dishes are shown but can't be added.
4. Option choices may add to the price, never subtract (`priceDelta ≥ 0`).
5. The checklist step "Add menu items" is done when the organization has **at least one active dish**.
6. Money is stored as USD numbers rounded to the cent (decision 2026-11-30: no USD rounding).

---

## 5. Screen: Menu (`/menu`, guide p.9)

Desktop-first, inside the app shell (sidebar → Catalogue → Menu Management).

- **Page actions** (top, always visible): Menu design · + Add category · + Add product.
- **All menus** (with menus): the menus table (when, categories, tables, showing now, default). Also its own page, sidebar → Menus (`/menu/menus`, tabs All / Showing now / Not now, search).
- **Menus bar**: All menus · each menu (★ default, schedule) · + Add menu (n / limit). Choosing a
  menu shows only its categories (`?menu=`); a new category starts ticked in that menu.
- **Own pages:** sidebar → Categories (`/menu/categories`: status tabs All / Active / Hidden, search in any language, menus, products count, status) and
  Products (`/menu/products`: every product, status tabs, search, category filter).

- **Categories panel** (left): "All dishes" + each category with its dish count; "+" adds a
  category; each row can be renamed or deleted (rule 1). Selecting one filters the table.
- **Dishes table** (shared `TokScanTable`): search, status filter (All / Active / Sold out / Draft);
  columns Dish (photo + name), Category, Price, Available (toggle, saves at once), Status.
- **Add / edit drawer** (side drawer, guide p.28 "side drawers for edit"): photo, name (English *),
  Khmer and Chinese names, category *, price *, description (3 languages), badge, prep time,
  available, draft, and the **option groups** editor (add group → type → choices with extra price).
  Cancel / Save changes. Inline validation, `useActionForm`.
- **Empty state:** "Add your first dish" with one primary button.

---

## 6. Implementation tasks

Layout: the CRUD module standard in [ARCHITECTURE.md](../ARCHITECTURE.md#module-layout-crud-module-standard).

```
src/modules/catalog/
├─ collections/categories/ · products/   collection.ts · constants.ts · hooks/        ✅ built
├─ validation/                           errors.ts · category.schema.ts · dish.schema.ts (+ tests)
├─ types/                                index.ts · types.test.ts
├─ menu/                                 page.tsx · data.ts
│  ├─ category/                          actions.ts · form.tsx (TokScanFormModal)
│  ├─ dish/                              actions.ts · form.tsx (TokScanFormModal, drawer)
│  └─ components/                        categories-panel.tsx · dishes-table.tsx (TokScanTable)
├─ rules.ts · index.ts · payload.ts · README.md
src/i18n/{en,km,zh}/catalog.ts · src/app/(frontend)/(app)/menu/page.tsx
```

1. ✅ Spec, collections, migration, integration tests (Part 1).
2. Shared `TokScanFormModal` in `src/shared/components/tok-scan-modal/`.
3. `validation/` + `types/` with their tests.
4. Menu page: data loader, category and dish actions + forms, categories panel, dishes table.
5. Texts `src/i18n/{en,km,zh}/catalog.ts`; sidebar link; checklist step "Add menu items".
6. E2e: add category → add dish with options → mark sold out.

## 7. Acceptance criteria

- [ ] An owner adds a category and a dish with a "pick one" and a "pick many" option group.
- [ ] Khmer / Chinese names are optional; a missing translation shows the English name.
- [ ] The Available toggle marks a dish Sold out without opening the drawer.
- [ ] A category with dishes can't be deleted; the reason is shown.
- [ ] A member can read the menu but not change it; another restaurant can't read it (integration test).
- [ ] The dashboard step "Add menu items" ticks once an active dish exists.
- [ ] `yarn typecheck`, `yarn lint`, unit, integration and e2e tests pass; migration included.
