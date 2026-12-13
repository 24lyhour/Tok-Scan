/**
 * Server code for `availableInField` (no `server-only` marker: Payload's own tools load the core
 * backend entry). Never imported by a browser file.
 */
import type { PostgresAdapter } from '@payloadcms/db-postgres'
import { sql } from '@payloadcms/db-postgres/drizzle'
import type { Payload, PayloadRequest } from 'payload'

/** The collections with "Available in" → their relationship table */
const RELS_TABLES = {
     categories: 'categories_rels',
     products: 'products_rels',
     'stock-items': 'stock_items_rels',
} as const

export type AvailableInCollection = keyof typeof RELS_TABLES

/**
 * Tick one more outlet on many items at once (Create outlet → "Copy from"): ONE statement, inside
 * the caller's transaction (`req`), only the organization's own items, never twice. Hundreds of
 * dishes one by one would take seconds on a remote database. Returns how many were added.
 */
export async function addOutletTo(
     payload: Payload,
     req: Partial<PayloadRequest> | undefined,
     input: {
          collection: AvailableInCollection
          organizationId: number
          outletId: number
          ids: number[]
     },
): Promise<number> {
     const ids = input.ids.filter((id) => Number.isInteger(id) && id > 0)
     if (ids.length === 0) return 0
     const db = payload.db as unknown as PostgresAdapter
     const transactionID = req?.transactionID != null ? await req.transactionID : undefined
     const session = (transactionID != null && db.sessions[String(transactionID)]?.db) || db.drizzle
     const rels = sql.identifier(RELS_TABLES[input.collection])
     const items = sql.identifier(input.collection.replace('-', '_'))
     const result = await session.execute(sql`
          INSERT INTO ${rels} ("order", "parent_id", "path", "outlets_id")
          SELECT
               COALESCE(
                    (SELECT max(r."order") FROM ${rels} r WHERE r."parent_id" = i."id" AND r."path" = 'outlets'),
                    0
               ) + 1,
               i."id",
               'outlets',
               ${input.outletId}
          FROM ${items} i
          WHERE i."tenant_id" = ${input.organizationId}
               AND i."id" IN (${sql.join(
                    ids.map((id) => sql`${id}`),
                    sql`, `,
               )})
               AND NOT EXISTS (
                    SELECT 1 FROM ${rels} r
                    WHERE r."parent_id" = i."id" AND r."path" = 'outlets' AND r."outlets_id" = ${input.outletId}
               )
     `)
     return (result as { rowCount?: number | null }).rowCount ?? 0
}
