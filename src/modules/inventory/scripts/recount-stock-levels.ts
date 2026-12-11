/**
 * Recount every stock level from the ledger (Module 17 spec §3.3: the movements are the truth, a
 * level is their sum per item × location). Repairs levels that drifted before 2026-12-11, when two
 * sales at the same moment could overwrite each other's level.
 *
 *   yarn stock:recount            shows what differs (changes nothing)
 *   APPLY=1 yarn stock:recount    sets each level to its ledger sum, in one transaction
 *
 * Works on any database (local or production): it prints which one first. Safe to run again.
 */
import config from '@payload-config'
import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import { getPayload } from 'payload'

const host = (() => {
     try {
          return new URL(process.env.DATABASE_URL ?? '').hostname
     } catch {
          return 'unknown'
     }
})()
const apply = process.env.APPLY === '1'
console.log(`Database: ${host} — ${apply ? 'APPLY: levels will be corrected' : 'check only'}`)

const payload = await getPayload({ config })
const db = (payload.db as unknown as PostgresAdapter).drizzle

/** Every item × location with a ledger sum or a level, where the two differ */
const DIFFERENCES = sql`
     WITH ledger AS (
          SELECT tenant_id, outlet_id, item_id, location_id, round(sum(quantity), 3) AS total
          FROM stock_movements
          GROUP BY tenant_id, outlet_id, item_id, location_id
     )
     SELECT coalesce(l.tenant_id, s.tenant_id) AS tenant_id,
          coalesce(l.outlet_id, s.outlet_id) AS outlet_id,
          coalesce(l.item_id, s.item_id) AS item_id,
          coalesce(l.location_id, s.location_id) AS location_id,
          coalesce(l.total, 0) AS ledger,
          s.quantity AS level
     FROM ledger l
     FULL OUTER JOIN stock_levels s
          ON s.item_id = l.item_id AND s.location_id = l.location_id
     WHERE s.id IS NULL OR l.item_id IS NULL OR s.quantity <> l.total
`

type Row = {
     tenant_id: number
     outlet_id: number
     item_id: number
     location_id: number
     ledger: string
     level: string | null
}
const differences = (await db.execute(DIFFERENCES)).rows as Row[]
if (!differences.length) {
     console.log('Every level matches the ledger. Nothing to do.')
     process.exit(0)
}
for (const d of differences)
     console.log(
          `  item ${d.item_id} at location ${d.location_id} (restaurant ${d.tenant_id}): ` +
               `level ${d.level ?? 'missing'} → ledger ${d.ledger}`,
     )
console.log(`${differences.length} level(s) differ from the ledger.`)
if (!apply) {
     console.log('Nothing changed. Run with APPLY=1 to correct them.')
     process.exit(0)
}

// Inside one transaction with stock writes paused (a sale waits a moment): read the ledger again
// and correct — a sale can't slip in between the reading and the writing
const corrected = await db.transaction(async (tx) => {
     await tx.execute(sql`LOCK TABLE stock_levels IN SHARE ROW EXCLUSIVE MODE`)
     const now = (await tx.execute(DIFFERENCES)).rows as Row[]
     for (const d of now) {
          await tx.execute(sql`
               INSERT INTO stock_levels (tenant_id, outlet_id, item_id, location_id, quantity)
               VALUES (${d.tenant_id}, ${d.outlet_id}, ${d.item_id}, ${d.location_id}, ${d.ledger})
               ON CONFLICT (item_id, location_id) DO UPDATE
               SET quantity = excluded.quantity, updated_at = now()
          `)
     }
     return now.length
})
console.log(`Corrected ${corrected} level(s).`)
process.exit(0)
