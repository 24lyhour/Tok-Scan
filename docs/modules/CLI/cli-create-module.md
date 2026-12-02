# CLI — `yarn make:module`

Creates a new feature module the tok-scan way — like Laravel's `php artisan make:…`. One command gives a **working
CRUD page** (list · add in a drawer · delete with a confirm) that already follows every rule in
[ARCHITECTURE.md](../../ARCHITECTURE.md): the CRUD module standard, tenant scoping, Zod in every server action,
error codes translated in en / km / zh, access rules only from `@/modules/core`.

> Why not `yarn create module`? `yarn create` is a built-in yarn command (it downloads starter kits), so a script
> with that name would never run. Hence `make:module`, as in Laravel.

## Usage

```bash
yarn make:module <module> --entity <entity> [--plural <plural>] [--route </path>] [--dry-run] [--no-types]
```

| Argument     | What                                                    | Default                      |
| ------------ | ------------------------------------------------------- | ---------------------------- |
| `<module>`   | module folder, kebab-case — `billing`, `loyalty-points` | required                     |
| `--entity`   | the thing it manages, singular — `invoice`              | `<module>` without a final s |
| `--plural`   | collection slug + page folder — `invoices`              | `<entity>` + s (y → ies)     |
| `--route`    | page URL                                                | `/<module>`                  |
| `--dry-run`  | only list what would be created / changed               |                              |
| `--no-types` | skip `payload generate:types` at the end                |                              |
| `--help`     | show the usage                                          |                              |

Examples:

```bash
yarn make:module billing --entity invoice --dry-run    # look first
yarn make:module billing --entity invoice              # → src/modules/billing, page /billing
yarn make:module loyalty --entity reward --route /rewards
```

## What it creates

```
src/modules/<module>/
├─ README.md                         what it does · routes · who can do what (fill in)
├─ payload.ts                        backend entry → src/modules/index.ts
├─ index.ts                          public entry: page + metadata, constants, types
├─ rules.ts                          browser-safe entry: constants, Zod schema, error codes
├─ collections/index.ts              <module>Collections + <module>TenantScoped
├─ collections/<plural>/
│  ├─ collection.ts                  tenant-scoped: name + status, access from @/modules/core
│  └─ constants.ts                   <ENTITY>_LIMITS, <ENTITY>_STATUSES
├─ validation/
│  ├─ errors.ts                      <MODULE>_ERROR_CODES, validate, <Module>FormState
│  ├─ <entity>.schema.ts             Zod schema of the form (browser + server)
│  └─ <entity>.schema.test.ts        unit test (runs in yarn test:unit)
├─ types/index.ts                    derived types: database, values, forms, screen row
└─ <plural>/
   ├─ page.tsx                       server: getOrgContext → load → render
   ├─ data.ts                        server-only loader (as the user, tenant filter)
   ├─ <entity>/actions.ts            'use server': save (Zod) + delete (Zod), owner/admin only
   ├─ <entity>/form.tsx              TokScanFormModal (drawer)
   └─ components/<plural>-workspace.tsx   list + Add + delete (TokScanConfirmModal)

src/i18n/en/<module>.ts              texts (source of truth) — every error code must have a text
src/i18n/km/<module>.ts · zh/        same keys, still English, marked TODO(translate)
src/app/(frontend)/(app)/<route>/page.tsx   thin route
```

It also **wires** the module in: `src/modules/index.ts` (collections + tenant scope), `src/i18n/{en,km,zh}/index.ts`,
`src/i18n/messages.ts` and `src/shared/config/app-routes.ts`. Then it runs Prettier (5 spaces) on every file and
`payload generate:types`, so the new type (e.g. `Invoice`) exists right away.

## Safe by design

- **Nothing is written if any check fails**: name not kebab-case, module folder not empty, route or texts already
  exist, collection slug already used, or a registry it must edit doesn't look as expected.
- **It never touches the database.** The migration is yours to create (below).
- `--dry-run` shows the full list of files first.

## After it runs

1. **Migration** (CI fails without it): `yarn payload migrate:create <module>` — check it sorts last in
   `src/migrations/`. Never edit a migration once it is pushed.
2. **Sidebar link**: give the item an `href` in `src/modules/workspace/shell/nav.ts` (`href: APP_ROUTES.<module>`);
   a new item also needs its id in `NAV_ITEMS` and a label in the `workspace` texts.
3. **Spec**: write `docs/modules/NN-<module>.md` and fill in the module's `README.md`.
4. **Translations**: `src/i18n/km/<module>.ts` and `zh/` are still English — a native speaker should translate them.
5. **Check**: `yarn typecheck && yarn lint && yarn test:unit`, then open the page.
6. Grow it: more fields go in `collection.ts` + `constants.ts` → the schema → the form → the texts, in that order.

The generator lives in [`scripts/make-module.ts`](../../../scripts/make-module.ts).

yarn make:module billing --entity invoice --dry-run # look first
yarn make:module billing --entity invoice # creates it
yarn make:submodule billing --entity receipt # adds receipts/ to the existing billing module

yarn make:submodule ordering --entity kitchen-ticket --dry-run # see the plan first
yarn make:submodule ordering --entity kitchen-ticket # creates /kitchen-tickets inside ordering
