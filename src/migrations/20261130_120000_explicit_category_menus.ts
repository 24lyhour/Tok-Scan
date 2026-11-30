import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Menus became explicit (2026-11-30): a category is in exactly the menus ticked on it. Before,
 * "no menu ticked" meant "every menu" — so those categories now get every menu of their
 * restaurant, and guests keep seeing exactly what they saw. Restaurants without menus are
 * untouched (they still show every category). Data only, no schema change.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   INSERT INTO "categories_rels" ("order", "parent_id", "path", "menus_id")
   SELECT
     ROW_NUMBER() OVER (PARTITION BY c."id" ORDER BY m."sort_order", m."id"),
     c."id",
     'menus',
     m."id"
   FROM "categories" c
   JOIN "menus" m ON m."tenant_id" = c."tenant_id"
   WHERE NOT EXISTS (
     SELECT 1 FROM "categories_rels" r WHERE r."parent_id" = c."id" AND r."path" = 'menus'
   );`)
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Nothing to undo: the links are valid under both rules
}
