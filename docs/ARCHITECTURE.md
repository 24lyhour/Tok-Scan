# tok-scan — Code Architecture

Code is organized as **feature modules**. Each product module (see [README](./README.md)) is a folder in `src/modules/`, and each feature inside it is a **sub-module** folder.

```
src/
├─ app/                          # Next.js routes only — thin files that import from modules
│  ├─ (frontend)/                # public site, onboarding, customer QR pages, staff app
│  └─ (payload)/                 # Payload admin + REST/GraphQL (generated, don't edit by hand)
├─ modules/
│  ├─ index.ts                   # registry: imports every module's payload.ts → payload.config.ts
│  ├─ core/                      # platform-wide: access.ts (roles) · plans.ts (limits) · media
│  │  ├─ access.ts               # WHO CAN DO WHAT — role rules used by every collection
│  │  ├─ collections/media/      # Media (tenant-scoped) + Vercel Blob storage
│  │  └─ i18n/
│  ├─ tenancy/                   # Module 14 — Organization / Tenant
│  │  ├─ collections/            # users · organizations · outlets
│  │  ├─ shifts/ · accounting/   # work shifts + business day (stamped on each order) · journal account codes
│  │  ├─ auth/                   # login/ (page·form·schema·actions) · google/ · server/
│  │  ├─ onboarding/             # signup/ organization/ outlet/ tables/ go-live/
│  │  ├─ shared/                 # auth shell + social sign-in (auth and onboarding)
│  │  └─ plugin.ts               # multi-tenant plugin
│  ├─ tables/                    # Module 10 — collections/tables · qr.ts · components/qr-code
│  ├─ workspace/                 # signed-in app: AppShell (sidebar, switcher, top bar) + dashboard
│  ├─ reports/                   # Module 11 — read-only numbers: logic/ (pure + tests) · server/ (loaders, Excel) · sales-summary/ (/reports, export) · analytics/ (/dashboard/analytics, Dashboard → Analytics) · components/
│  ├─ assistant/                 # TOKSCAN chat — reusable (landing: visitor · app: owner)
│  ├─ super-admin/               # super-admin console: texts, data, Payload wiring (UI in shared) — Module 16
│  └─ marketing/landing/         # public landing page (guide p.21–22)
├─ shared/                       # used by 2+ modules, NO business rules, never imports modules
│  ├─ components/ui/             # shadcn + StatCard · StatNote · TrendNote · BarChart · PageTabs · Legend · Note (reusable building blocks)
│  ├─ components/form/           # Field, inputs, Toggle, Stepper, ChoiceChips, useActionForm
│  ├─ components/tok-scan-modal/ # TokScanModal (modal | drawer) · TokScanFormModal · TokScanConfirmModal
│  ├─ components/tok-scan-table/ # TokScanTable (pages by default) · PagedTable · TableTabs · TableSearch · TablePagination
│  ├─ components/seat-layers/    # SeatLayer: floor plan of tables + chairs (react-konva) — edit · pick · view
│  ├─ components/shell/          # app frame for both apps: ShellSidebar (green | charcoal) · ShellTopbar · ShellLayout
│  ├─ components/super-admin/    # super-admin only: logo, theme, login panel, Turnstile, console banner
│  ├─ components/{brand,i18n,illustrations,motion,security}/
│  ├─ lib/                       # utils (cn) · validation (Zod helpers) · payload (exists, relationId…)
│  └─ i18n/ · config/ · security/
└─ payload.config.ts
tests/
├─ int/                          # Vitest + real Payload/Postgres (access rules)
├─ e2e/                          # Playwright (onboarding flow)
└─ helpers/
```

## Module layout (CRUD module standard)

**Every module has the same folders**, so you always know where a thing lives. Data, validation,
types and screens are separate. Example: the Menu module (`catalog`, Module 8).

```
src/modules/<module>/                    e.g. src/modules/catalog/
├─ README.md               what it does · routes · who can do what
├─ payload.ts              BACKEND entry: collections, tenant-scoped slugs → imported ONLY by src/modules/index.ts
├─ index.ts                PUBLIC entry: pages + helpers → what src/app and other modules import
├─ rules.ts                BROWSER-SAFE entry: constants + validation for client forms in OTHER modules
├─ client.ts               (only when needed) CLIENT COMPONENTS for other modules' client components
│
├─ collections/            DATA (Payload) — the database rules, protect every way of saving
│  └─ <name>/              e.g. categories/, products/
│     ├─ collection.ts     fields + access (from @/modules/core) + hooks
│     ├─ constants.ts      options, defaults, limits (`as const`) — used by collection, validation, forms
│     └─ hooks/            one hook per file
│
├─ validation/             FORM VALIDATION (Zod) — the same check runs in the browser and the server action
│  ├─ errors.ts            <Module>ErrorCode (all error codes) + validate()
│  ├─ <entity>.schema.ts   one schema per form, e.g. category.schema.ts, dish.schema.ts
│  └─ <entity>.schema.test.ts
│
├─ types/                  TYPE SAFETY — derived types only, never hand-written copies
│  ├─ index.ts             the module's types in one place:
│  │                         · database:  Category, Product           (re-exported from payload-types.ts)
│  │                         · values:    ProductStatus …             (from constants.ts)
│  │                         · forms:     DishField, DishInput, DishState (from validation/)
│  │                         · screens:   MenuData                    (what a page shows)
│  └─ types.test.ts        type tests: database types == app types (fails to compile if they drift)
│
├─ <feature>/              SCREENS — one folder per page or flow, e.g. menu/
│  ├─ page.tsx             server: check the user → load data → render
│  ├─ data.ts              server-only loader (`import 'server-only'`)
│  ├─ <entity>/            one folder per CRUD form, e.g. dish/, category/
│  │  ├─ actions.ts        'use server': user → validate (validation/) → write → revalidate
│  │  └─ form.tsx          'use client': UI only — TokScanFormModal + fields
│  └─ components/          pieces of this screen, e.g. categories-panel.tsx, dishes-table.tsx
│
├─ server/                 server-only helpers shared by the module's features
└─ routes.ts               the module's URLs
```

Texts live outside the module: `src/i18n/{en,km,zh}/<module>.ts` (labels + every error code's
message). The route is one thin file: `src/app/(frontend)/(app)/<page>/page.tsx`.

### What goes where (CRUD)

| Job                                                   | Folder                          | Tool                                                                                                                                                                                                                                                                                      | Shared building blocks                                                      |
| ----------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Store data, protect every write (API, admin, scripts) | `collections/`                  | Payload fields, access, hooks                                                                                                                                                                                                                                                             | `@/modules/core` (access rules, `translatedTextField`)                      |
| Check form input (browser + server)                   | `validation/`                   | Zod                                                                                                                                                                                                                                                                                       | `@/shared/lib/validation` (`requiredText`, `emailField`, `createValidator`) |
| Types                                                 | `types/`                        | `z.output`, `SchemaField`, generated `payload-types.ts`                                                                                                                                                                                                                                   | `@/shared/lib/validation` (`FormState`)                                     |
| Create / edit / delete                                | `<feature>/<entity>/actions.ts` | server actions                                                                                                                                                                                                                                                                            | `getCurrentUser()`                                                          |
| Form UI                                               | `<feature>/<entity>/form.tsx`   | `TokScanFormModal` + `useActionForm`                                                                                                                                                                                                                                                      | `@/shared/components/tok-scan-modal`, `@/shared/components/form`            |
| List UI                                               | `<feature>/components/`         | `TokScanList` (status tabs + search + filters + pages) around `TokScanTable`; filters in the URL. **Every table has pages** (decided 2026-12-04): `TokScanTable` pages in the browser by default (`paged={false}` when the page pages on the server); a hand-made table uses `PagedTable` | `@/shared/components/tok-scan-table`, `@/shared/lib/list-query`             |
| Confirm (delete…)                                     | inside the list                 | `TokScanConfirmModal`                                                                                                                                                                                                                                                                     | `@/shared/components/tok-scan-modal`                                        |

### Type safety: one chain, each type defined once

```
collections/<name>/constants.ts → validation/*.schema.ts → validation/errors.ts → src/i18n/*/<module>.ts
        (values, as const)            (Zod: fields + data)      (error codes)          (satisfies Record<Code, string>)
                    ↘                           ↓                                          ↓
            payload-types.ts (generated) → types/index.ts → actions.ts · TokScanFormModal<Field, Code> · screen
```

- A type is defined **once**, where its source of truth is; everything else is derived. No hand-written
  copy of a shape that Zod or Payload already describes.
- Form input is typed **only after** Zod parses it (form data is always strings).
- `TokScanFormModal<Field, Code>` only accepts the schema's real field names and the module's real error codes.
- A missing translation of an error code, a wrong database field name or a drifted type fails the build.
- No `as` casts in module code; if a cast seems needed, the types are wrong.

### Validation: two layers, one set of limits

| Layer    | Where                                        | Why                                                                                    |
| -------- | -------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Form** | `validation/*.schema.ts` (Zod)               | Instant, translated errors (en · km · zh); the server action re-checks the same schema |
| **Data** | `collections/<name>/collection.ts` (Payload) | Protects every other way of saving: REST API, Payload admin, scripts                   |

Both read their limits from `constants.ts`, so they can't drift. Business rules that need the
database (same restaurant, can't delete while used) live once, in a collection hook; hooks throw
error **codes**, never English text. **Every server action validates its input with Zod.**

> **Existing modules** (`tenancy`, `tables`, `super-admin`) still keep `schema.ts` next to each
> form. They move to this layout when they're next changed; new modules use it from the start.

### Access rules (`src/modules/core/access.ts`)

Every collection uses these — never an inline `({ req }) => …`.

| Collection             | read                                    | create                                    | update / delete                                          |
| ---------------------- | --------------------------------------- | ----------------------------------------- | -------------------------------------------------------- |
| organizations          | members (`orgMembersRead`)              | server only                               | owner/admin (`orgManagersUpdate`), never deleted         |
| outlets, tables, media | members (`tenantMembers`), media public | owner/admin + `requireTenantManager` hook | owner/admin (`tenantManagers`)                           |
| users                  | yourself + colleagues (`usersRead`)     | server only                               | yourself (`selfOrSuperAdmin`); roles only by super-admin |

Roles live in `users.tenants[].orgRole`: `owner` · `admin` · `member`. tok-scan staff are a separate table, `admins` (super-admin module): `isSuperAdmin(user)` = signed in from `admins`.
Server actions write with `overrideAccess: true` **after** checking the user themselves (e.g. `getOnboardingContext`).

### Forms

- Validation is **Zod**, in the module's `validation/` folder (helpers: `src/shared/lib/validation.ts`).
  Schema messages are error **codes** (`'required'`, `'slugTaken'`), translated in
  `src/i18n/<lang>/<namespace>.ts` → `errors`.
- Forms in a pop-up use `TokScanFormModal` (`@/shared/components/tok-scan-modal`): modal or drawer, Zod,
  Cancel / Save and close-on-success built in.
- Every form uses `useActionForm` from `@/shared/components/form`: `<form {...form.formProps}>`,
  `<Field required>` shows the red `*`, `<SubmitButton disabled={!form.ready}>` stays disabled until
  every required field has a value.
- Defaults and limits come from the collection's `constants.ts` — never typed twice.

## Rules

0. **Entry points.** Other modules import `@/modules/<module>` (public: pages, components, helpers), `@/modules/<module>/payload` (backend: collections, access rules) or `@/modules/<module>/rules` (browser-safe: validation rules and constants for a client form — `index.ts` can pull server-only code into the browser) or `@/modules/<module>/client` (client components that another module's **client** component renders, e.g. the POS order pad in billing's offline register; server pages keep importing components from `index.ts`). _Enforced by ESLint._
1. **Routes are thin.** A file in `src/app/` only imports from a module entry point, e.g. `@/modules/tenancy`.
2. **Import modules through their entry point** (`@/modules/<module>`), relative paths inside a module. _Enforced by ESLint._
3. **`src/shared/` never imports `src/modules/`.** _Enforced by ESLint._
4. **Register backend pieces in one place:** each module's `payload.ts` → `src/modules/index.ts` → `payload.config.ts`.
5. **Server code stays on the server:** files in `server/` start with `import 'server-only'` (the build fails if a client file imports them).
6. **Access rules only from `core/access.ts`**, and every change to them gets a test in `tests/int/access.int.spec.ts`.
7. **Every collection change ships with a migration:** `yarn payload migrate:create <name>`. _Checked in CI._
8. **Shared means used twice.** Move code to `src/shared/` only when a second module needs it.
9. **Tenant scoping.** Every business collection follows [Module 14 §5](./modules/14-organization-tenant.md).
10. **Design tokens.** Use the Tailwind tokens in `src/app/(frontend)/styles.css` (`brand-*`, `saffron-*`, `ink`, `line`, `paper`, `success`, `error` …). No hex values in components except brand data. Never white text on saffron.
11. **Formatting.** Prettier, **5-space indentation**. Generated files are in `.prettierignore`.
12. **Package manager.** Yarn only. Never npm or pnpm.

## Quality checks

| Command          | What                                                  | When               |
| ---------------- | ----------------------------------------------------- | ------------------ |
| `yarn typecheck` | TypeScript                                            | CI + before commit |
| `yarn lint`      | ESLint incl. module boundaries                        | CI + before commit |
| `yarn test:unit` | Vitest, `src/**/*.test.ts`, no database               | CI + while coding  |
| `yarn test:int`  | Vitest + Payload + Postgres (`tests/int`)             | CI                 |
| `yarn test:e2e`  | Playwright (`tests/e2e`), starts `yarn dev` if needed | CI                 |

CI (`.github/workflows/ci.yml`) runs all of these on every pull request with a fresh Postgres,
applies every migration, and fails if a collection changed without a migration.

### App pages (signed-in)

Every app page lives in the route group `src/app/(frontend)/(app)/`, whose `layout.tsx` is
`AppShell` (`@/modules/workspace`): sidebar, organization/outlet switcher, top bar, TOKSCAN.
A page renders only its content. To add one (e.g. Menu):

1. Add the URL to `src/shared/config/app-routes.ts`.
2. Give its menu item an `href` in `src/modules/workspace/shell/nav.ts` — the sidebar link and the
   top-bar title ("Catalogue · Menu Management") come from there.
3. Create `src/app/(frontend)/(app)/<page>/page.tsx` that renders the module's page.

### Adding a module (e.g. Menu)

> **Shortcut:** `yarn make:module <module> --entity <entity>` does steps 2 and 4–7 for you (a working list +
> add + delete page) and wires every registry — see [docs/modules/CLI/cli-create-module.md](./modules/CLI/cli-create-module.md).
> You still write the spec, the migration, the sidebar link and the translations.

1. Write the spec `docs/modules/NN-<name>.md`, then the module `README.md` (routes + who can do what).
2. **Data:** `collections/<name>/collection.ts` + `constants.ts` (+ `hooks/`), access from `@/modules/core`;
   list it in `collections/index.ts` → `payload.ts` → `src/modules/index.ts`.
3. **Migration + types:** `yarn payload migrate:create <name>` · `yarn generate:types`.
4. **Validation:** `validation/errors.ts` + `validation/<entity>.schema.ts` (+ `.schema.test.ts`).
5. **Types:** `types/index.ts` (re-export + derive) + `types/types.test.ts`.
6. **Texts:** `src/i18n/en/<name>.ts` + `km/` + `zh/`, exported from each folder's `index.ts`.
7. **Screens:** `<feature>/data.ts` → `<feature>/<entity>/actions.ts` → `form.tsx` (`TokScanFormModal`) →
   `<feature>/page.tsx` → thin route in `src/app/`.
8. **Tests:** access in `tests/int`, e2e for the main flow.

## Translations (i18n)

Languages: **English (`en`) · Khmer (`km`) · Chinese (`zh`)**. The visitor's choice is kept in the `tok-locale` cookie.

```
src/shared/i18n/
  locales.ts      ← THE language list (codes, labels, Intl tags, <html lang>). Add a language here only.
  format.ts       ← interpolate · plural · formatNumber · formatMoney · localizeDigits
  get-locale.ts   ← server: read the cookie
src/i18n/         ← every text of the site + the engine
  messages.ts     ← registry (getNamespace / getMessages) + text types (ConsoleContent …)
  en/             ← English — the source of truth: common.ts · landing.ts · auth.ts · onboarding.ts ·
                    workspace.ts · console.ts · assistant.ts · consent.ts · index.ts
  km/ · zh/       ← the same files, each typed against en (`export const console: ConsoleContent`)
  server.ts       ← getTranslations()
  client.tsx      ← useTranslations(), useLocale()
  provider.tsx    ← <TranslationsProvider namespaces={[…]}>
src/modules/core/i18n/                        ← Payload: content `localization` + admin UI `i18n`
```

### Rules

1. **All text lives in `src/i18n/`, one folder per language** (`en/`, `km/`, `zh/`), one file per namespace. `en/` is the source of truth; `km/` and `zh/` are typed against it, so a missing key, namespace or language is a compile error. A translator works in one folder.
2. **Copy and data are separate.** Links, prices, ids and counts live in the module (e.g. `marketing/landing/data.ts`). Language files hold text only; when their keys come from module ids, they `import type` those ids from the module's entry point.
3. **Words used in many places** (Save, Soon, Log out …) live once in `common`.
4. **Key items by id, never by position.** Use `steps: { scan: {…}, cook: {…} }`, not an array matched to icons by index. Plain lists with no paired data (FAQ items, bullet points) can stay arrays.
5. **Add a namespace** by creating `<name>.ts` in `en/`, `km/` and `zh/` and exporting it from each `index.ts`. Components that take text as props use the types from `@/i18n/messages`.
6. **Reading text**
     - Server: `const { m, t, locale } = await getTranslations('ns')`
     - Client: `const { m, t, locale } = useTranslations('ns')`
     - Use `m.section.key` to read copy, and `t('section.key', { name })` when you need `{placeholders}`.
     - **`t` is always the function.** Name text objects `m`, or `copy` for one screen's slice. Never write `const { m: t }`.
7. **Send only what a page needs to the browser.** The root layout loads `common`. A page wraps itself in `<TranslationsProvider namespaces={['auth']}>` when its client components need that namespace. Server components don't need a provider.
8. **Use the helpers for numbers and money:** `formatMoney(19)` → `$19`, `formatMoney(26700, 'KHR')` → `KHR 26,700`, `plural(locale, n, { one, other })`, and `localizeDigits` for counts (Khmer numerals). Don't build `$` strings by hand.
9. **Page titles and descriptions** come from `generateMetadata` plus `getTranslations`. Never hard-code English metadata.
10. **No hard-coded UI text in components.** That includes illustrations and `aria-label`s. Brand names like tok-scan stay as they are.
