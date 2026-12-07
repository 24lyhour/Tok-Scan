/**
 * Local database only: mark the migrations that dev mode already applied (decided 2026-12-07).
 *
 * Why: `yarn dev` runs Payload in dev mode, which pushes every new table / column straight into the
 * local database. `yarn payload migrate` then tries to create them again and fails with
 * `relation "…" already exists`. This script reads each migration not recorded yet, checks whether
 * everything its `up` creates is already in the database, and if so records it as applied — the
 * same as running it. A migration with nothing in the database yet is left for `payload migrate`;
 * one that is only partly there is left alone and reported (look at it by hand).
 *
 *   yarn db:sync       check and record (prints what it did)
 *   yarn db:migrate    db:sync, then `payload migrate` for whatever is really new
 *
 * Refuses any database that is not on this computer (production is migrated on deploy).
 */
import 'dotenv/config'

import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import pg from 'pg'

const MIGRATIONS = path.resolve('src/migrations')
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', ''])

type Check = { label: string; sql: string; params: string[]; wantExists: boolean }

/** What a migration's `up` creates (or drops), as checks against the database */
function checksOf(up: string): { checks: Check[]; unknown: string[] } {
     const checks: Check[] = []
     const unknown: string[] = []
     for (const raw of up.split(';')) {
          const st = raw.replace(/\s+/g, ' ').trim()
          if (!st) continue
          let m: RegExpMatchArray | null
          if ((m = st.match(/^CREATE TABLE (?:IF NOT EXISTS )?"?([\w]+)"?/i))) {
               checks.push({
                    label: `table ${m[1]}`,
                    sql: `select to_regclass('public.' || $1) is not null as ok`,
                    params: [m[1]!],
                    wantExists: true,
               })
          } else if ((m = st.match(/^DROP TABLE (?:IF EXISTS )?"?([\w]+)"?/i))) {
               checks.push({
                    label: `table ${m[1]} removed`,
                    sql: `select to_regclass('public.' || $1) is not null as ok`,
                    params: [m[1]!],
                    wantExists: false,
               })
          } else if (
               (m = st.match(/^ALTER TABLE "?([\w]+)"? ADD COLUMN (?:IF NOT EXISTS )?"?([\w]+)"?/i))
          ) {
               checks.push({
                    label: `column ${m[1]}.${m[2]}`,
                    sql: `select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name = $2) as ok`,
                    params: [m[1]!, m[2]!],
                    wantExists: true,
               })
          } else if (
               (m = st.match(/^ALTER TABLE "?([\w]+)"? DROP COLUMN (?:IF EXISTS )?"?([\w]+)"?/i))
          ) {
               checks.push({
                    label: `column ${m[1]}.${m[2]} removed`,
                    sql: `select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = $1 and column_name = $2) as ok`,
                    params: [m[1]!, m[2]!],
                    wantExists: false,
               })
          } else if ((m = st.match(/^ALTER TABLE "?[\w]+"? ADD CONSTRAINT "?([\w]+)"?/i))) {
               checks.push({
                    label: `constraint ${m[1]}`,
                    sql: `select exists (select 1 from pg_constraint where conname = $1) as ok`,
                    params: [m[1]!],
                    wantExists: true,
               })
          } else if ((m = st.match(/^CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?"?([\w]+)"?/i))) {
               checks.push({
                    label: `index ${m[1]}`,
                    sql: `select to_regclass('public.' || $1) is not null as ok`,
                    params: [m[1]!],
                    wantExists: true,
               })
          } else if ((m = st.match(/^CREATE TYPE "?(?:public"?\."?)?([\w]+)"?/i))) {
               checks.push({
                    label: `type ${m[1]}`,
                    sql: `select exists (select 1 from pg_type where typname = $1) as ok`,
                    params: [m[1]!],
                    wantExists: true,
               })
          } else if (
               (m = st.match(
                    /^ALTER TYPE "?(?:public"?\."?)?([\w]+)"? ADD VALUE (?:IF NOT EXISTS )?'([^']+)'/i,
               ))
          ) {
               checks.push({
                    label: `value ${m[1]}.${m[2]}`,
                    sql: `select exists (select 1 from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = $1 and e.enumlabel = $2) as ok`,
                    params: [m[1]!, m[2]!],
                    wantExists: true,
               })
          } else if (/^(DROP INDEX|ALTER TABLE "?[\w]+"? DROP CONSTRAINT)/i.test(st)) {
               // Removing an index / constraint: nothing to look for afterwards that matters here
          } else {
               // Data changes (UPDATE, INSERT…) and anything else: can't be seen in the schema
               unknown.push(st.slice(0, 90))
          }
     }
     return { checks, unknown }
}

/** The SQL inside a migration's `up(…)` */
function upSqlOf(file: string): string {
     const text = readFileSync(file, 'utf8')
     const start = text.indexOf('export async function up')
     const end = text.indexOf('export async function down')
     const body = text.slice(start, end === -1 ? undefined : end)
     return [...body.matchAll(/sql`([\s\S]*?)`/g)].map((m) => m[1]).join(';\n')
}

async function main() {
     const url = process.env.DATABASE_URL
     if (!url) throw new Error('DATABASE_URL is not set (.env).')
     const host = new URL(url).hostname
     if (!LOCAL_HOSTS.has(host)) {
          throw new Error(
               `Refusing: DATABASE_URL points to "${host}", not this computer. Production is migrated on deploy.`,
          )
     }

     const client = new pg.Client({ connectionString: url })
     await client.connect()
     try {
          const done = new Set(
               (
                    await client.query<{ name: string }>('select name from payload_migrations')
               ).rows.map((r) => r.name),
          )
          const pending = readdirSync(MIGRATIONS)
               .filter((f) => /^\d{8}_\d{6}_.+\.ts$/.test(f))
               .map((f) => f.replace(/\.ts$/, ''))
               .sort()
               .filter((name) => !done.has(name))

          if (!pending.length) {
               console.log('✅ Every migration is recorded. Nothing to do.')
               return
          }

          const toRecord: string[] = []
          for (const name of pending) {
               const { checks, unknown } = checksOf(upSqlOf(path.join(MIGRATIONS, `${name}.ts`)))
               // One query at a time (one connection)
               const results: (Check & { there: boolean })[] = []
               for (const c of checks) {
                    const { rows } = await client.query<{ ok: boolean }>(c.sql, c.params)
                    results.push({ ...c, there: rows[0]?.ok === c.wantExists })
               }
               const there = results.filter((r) => r.there).length
               if (checks.length > 0 && there === checks.length && unknown.length === 0) {
                    console.log(
                         `✅ ${name}: already in your database (${there} checks) → recording it`,
                    )
                    toRecord.push(name)
               } else if (there === 0) {
                    console.log(
                         `⏳ ${name}: not in your database yet → \`payload migrate\` will run it`,
                    )
               } else {
                    console.log(
                         `⚠️  ${name}: only partly in your database — left alone, check it by hand:`,
                    )
                    for (const r of results.filter((x) => !x.there))
                         console.log(`     missing: ${r.label}`)
                    for (const u of unknown) console.log(`     can't check: ${u}…`)
               }
          }

          if (toRecord.length) {
               const { rows } = await client.query<{ batch: number }>(
                    'select coalesce(max(batch), 0) + 1 as batch from payload_migrations',
               )
               const batch = rows[0]!.batch
               for (const name of toRecord) {
                    await client.query(
                         `insert into payload_migrations (name, batch, updated_at, created_at)
                          select $1::varchar, $2::numeric, now(), now()
                          where not exists (select 1 from payload_migrations where name = $1::varchar)`,
                         [name, batch],
                    )
               }
               console.log(
                    `\nRecorded ${toRecord.length} migration(s) as applied (batch ${batch}).`,
               )
          }
     } finally {
          await client.end()
     }
}

main().catch((error: unknown) => {
     console.error(`❌ ${error instanceof Error ? error.message : String(error)}`)
     process.exit(1)
})
