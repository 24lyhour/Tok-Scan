# catalog — Module 8: Menu

Spec: [docs/modules/08-menu.md](../../../docs/modules/08-menu.md) · Design: guide p.9, S02–S03

The restaurant's menu, shared by every outlet of the organization.

Layout: the CRUD module standard ([docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md)).

| Folder / file             | What                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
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

Tests: `tests/int/catalog.int.spec.ts`. Entry points: `index.ts` (constants) · `payload.ts` (collections, registry only).
