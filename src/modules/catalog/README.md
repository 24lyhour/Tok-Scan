# catalog — Module 8: Menu

Spec: [docs/modules/08-menu.md](../../../docs/modules/08-menu.md) · Design: guide p.9, S02–S03

The restaurant's menu, shared by every outlet of the organization.

Layout: the CRUD module standard ([docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)).

| Folder / file             | What                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `collections/menus/`      | `menus` (Lunch, Dinner…): name, schedule (all day / days + times), default · hooks: plan limit (3 on free / Starter), one default                                                          |
| `collections/categories/` | `categories`: name (en · km · zh), order · `constants.ts` · `hooks/block-delete-with-products.ts`                                                                                          |
| `collections/products/`   | `products`: name, description, category, price (USD, to the cent), photo, status, sold out, badge, prep time, **option groups** · `constants.ts` · `hooks/require-same-tenant-category.ts` |
| `validation/errors.ts`    | `MenuErrorCode`: every error code (forms and hooks), translated in `src/i18n/*/catalog.ts`                                                                                                 |
| `types/`                  | Derived types (database, values, forms) + `types.test.ts` (database types == app types)                                                                                                    |

Shared pieces from `@/modules/core`: `translatedTextField` + `adminTitleField` (names in en · km · zh,
English required) and `appendSortOrder` (new rows go to the end). Read names with `pickText()`
(`@/shared/i18n/translated-text`), which falls back to English.

## Who can do what

|                         | owner / admin | member | other restaurant |
| ----------------------- | ------------- | ------ | ---------------- |
| Read categories, dishes | ✅            | ✅     | ❌               |
| Create, change, delete  | ✅            | ❌     | ❌               |

Pages: `menu/` (Menu Management, with the Menus bar; `menu/schedule.ts` = which menu is on now) · `categories/` (`/menu/categories`) · `products/` (`/menu/products`).

Demo data (local databases only): `scripts/seed-demo-menu.ts` — `SEED_ORG=<slug> yarn seed:menu` adds ~40 dishes in 8 categories (en · km · zh, options, badges, one sold out), on every menu; safe to run again.

Tests: `tests/int/catalog.int.spec.ts`, `tests/int/menus.int.spec.ts`. Entry points: `index.ts` (constants) · `payload.ts` (collections, registry only).

Export / Import (Products and Menu pages): **Export to Excel** downloads every dish in the Import template's columns plus a Photo column — a `.zip` with the `.xlsx` and a `photos/` folder when dishes have photos (packed in the browser: Vercel's 4.5 MB limit). **Import from Excel** takes `.xlsx`, `.csv` or that `.zip`: the browser opens the zip, sends the spreadsheet, then each photo on its own onto its new dish (`attachImportedPhoto`). Dishes already on the menu are skipped, never overwritten.
