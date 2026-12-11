# CLI — every `yarn` command

All the commands of tok-scan in one place: what each does, and when to run it. Always **yarn**, never npm.

## Which one do I need?

| I want to…                                  | Run                                                    |
| ------------------------------------------- | ------------------------------------------------------ |
| work on tok-scan                            | `yarn dev`                                             |
| check my code before a commit               | `yarn typecheck && yarn lint && yarn test:unit`        |
| bring my **local** database up to date      | `yarn db:migrate`                                      |
| see which migrations ran                    | `yarn payload migrate:status`                          |
| add a migration after changing a collection | `yarn payload migrate:create <name>`                   |
| fill a local restaurant with a demo menu    | `SEED_ORG=<slug> yarn seed:menu`                       |
| …and demo inventory tied to that menu       | `SEED_ORG=<slug> yarn seed:inventory`                  |
| check stock levels against the ledger       | `yarn stock:recount` (`APPLY=1` to repair)             |
| exchange rates: scheduled + Automatic now   | `yarn rate:refresh` (what the daily job does)          |
| fill a local restaurant with demo orders    | `SEED_ORG=<slug> yarn seed:demo`                       |
| create a tok-scan staff login (`/admin`)    | `yarn seed:admin`                                      |
| tell search engines about new public pages  | `yarn seo:indexnow` (after the deploy)                 |
| start a new feature module                  | `yarn make:module …` ([guide](./cli-create-module.md)) |
| read production logs / follow a payment     | `vercel logs …` ([guide](./logs.md))                   |

> **Production** (tok-scan.store) needs no command: merging into `main` makes Vercel build, migrate and deploy.

---

## 1. Every day

### `yarn dev`

Starts tok-scan on **http://localhost:3000**. Payload runs in **dev mode**: every new table or column you add to a
collection goes into your local database by itself — no migration needed while you work.

### `yarn devsafe`

Same, but first deletes the `.next` cache. Use it when the dev server acts strangely (old pages, a Turbopack panic).

---

## 2. Checks — run before every commit

| Command          | What it checks                                       | Time    |
| ---------------- | ---------------------------------------------------- | ------- |
| `yarn typecheck` | TypeScript: no type errors anywhere                  | ~30 s   |
| `yarn lint`      | ESLint: code rules (module boundaries, React, …)     | ~1 min  |
| `yarn test:unit` | the fast tests next to the code (`src/**/*.test.ts`) | ~15 s   |
| `yarn test:int`  | tests on a real database (`tests/int`, needs `.env`) | slower  |
| `yarn test:e2e`  | browser tests (Playwright)                           | slowest |
| `yarn test`      | all three test kinds, one after another              | slowest |

All in one line:

```bash
yarn typecheck && yarn lint && yarn test:unit
```

Formatting: Prettier with **5 spaces** — your editor formats on save.

---

## 3. Database

### `yarn db:migrate` — your local database

Use this **instead of** `yarn payload migrate` on your computer. It runs two steps:

1. **`yarn db:sync`** looks at every migration not recorded yet and checks whether `yarn dev` already put its tables
   and columns in your database:

     | It prints | Meaning                  | What it does                      |
     | --------- | ------------------------ | --------------------------------- |
     | ✅        | already in your database | records the migration as applied  |
     | ⏳        | not in your database yet | leaves it for step 2              |
     | ⚠️        | only partly there        | nothing — it lists what's missing |

2. **`payload migrate`** runs what is really new. Payload asks _"…data loss will occur. Would you like to proceed?"_
   — answer **yes**: nothing old is left for it to run again.

Running it twice is safe: the second time it says **"Every migration is recorded. Nothing to do."**

**Safe by design:** it only works on a database on this computer. Pointed anywhere else it stops:
`Refusing: DATABASE_URL points to "…", not this computer.`

> Why this exists: `yarn dev` adds new tables to your database, then `yarn payload migrate` tries to add them again and
> fails with `relation "…" already exists`. `db:sync` fixes that once and for all.

### `yarn db:sync`

Only step 1 above (check and record) — no `payload migrate`.

### `yarn payload migrate:status`

The list of migrations, with **Yes** next to the ones that ran.

### `yarn payload migrate:create <name>`

After you add or change a collection (a new field, a new table), create the migration production needs:

```bash
yarn payload migrate:create branch_prices
```

It writes `src/migrations/<date>_<name>.ts` (+ `.json`) and adds it to `src/migrations/index.ts`. Commit them with the
code — Vercel runs them on the next deploy.

### `yarn generate:types`

Rewrites `src/payload-types.ts` after a collection changed (TypeScript then knows the new fields).

### `yarn generate:importmap`

Rebuilds Payload's admin import map — only needed after adding custom components to the Payload admin.

---

## 4. Demo data (local databases only)

| Command                                       | What it adds                                                                                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `yarn seed:menu`                              | lists your local restaurants (their slug) — adds nothing                                                              |
| `SEED_ORG=<slug> yarn seed:menu`              | ~40 Khmer dishes and drinks in 8 categories, in 3 languages, some with options                                        |
| `SEED_ORG=<slug> yarn seed:inventory`         | ~36 stock items, Store room / Kitchen / Bar per branch, opening stock, a recipe per demo dish (run `seed:menu` first) |
| `yarn seed:demo`                              | lists your local restaurants — adds nothing                                                                           |
| `SEED_ORG=<slug> yarn seed:demo`              | busy orders (every status, a late one) + a week of history for Sales Reports                                          |
| `SEED_ORG=<slug> SEED_FRESH=1 yarn seed:demo` | the same, after deleting that restaurant's orders and visits                                                          |
| `SEED_DAYS=14 SEED_ORG=<slug> yarn seed:demo` | 14 days of history (default 7, `0` = none)                                                                            |
| `yarn seed:admin`                             | a tok-scan staff login for `/admin` (from `SEED_ADMIN_EMAIL` / `_PASSWORD` in `.env`)                                 |

All are safe to run again: dishes already there (same English name) are left alone.

---

## 5. After a deploy

### `yarn seo:indexnow`

Sends every page of the live sitemap to **Bing, Yandex, Seznam…** (IndexNow) in one go. Run it after a deploy that adds
or changes public pages (landing, guides, About):

```text
IndexNow: 25 pages sent (200).
```

If it says _"The key file is not live … deploy first."_, the deploy hasn't finished — wait a minute and run it again.

**Google doesn't use IndexNow:** for Google, use **Search Console → URL inspection → Request indexing**.

---

## 6. Build and run like production

| Command      | What                                                 |
| ------------ | ---------------------------------------------------- |
| `yarn build` | builds the app as Vercel does (catches build errors) |
| `yarn start` | runs that build on http://localhost:3000             |

---

## 7. Making code

| Command                                     | What                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `yarn make:module <module> --entity <x>`    | a new feature module with a working CRUD page — [guide](./cli-create-module.md)            |
| `yarn make:submodule <module> --entity <x>` | a new page inside an existing module — e.g. `yarn make:submodule billing --entity receipt` |

Add `--dry-run` to see what would be created first.

---

## Don't

- ❌ `npm …` — this project uses **yarn** only.
- ❌ `yarn payload migrate` on your computer — use **`yarn db:migrate`**.
- ❌ Running a migration or a seed against production by hand — merging into `main` deploys and migrates.
