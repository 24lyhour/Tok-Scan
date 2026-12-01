import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Repair: `20261201_100000_table_floor_plan` was edited after an early version of it had already
 * run (a preview deployment on the shared database): that version made only 3 table shapes and no
 * `rotation`. Add what it was missing. Safe to run on any database: every step is skipped when it
 * is already there (fresh databases got everything from the edited migration).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
     await db.execute(sql`
  ALTER TYPE "public"."enum_tables_shape" ADD VALUE IF NOT EXISTS 'oval';
  ALTER TYPE "public"."enum_tables_shape" ADD VALUE IF NOT EXISTS 'booth';
  ALTER TYPE "public"."enum_tables_shape" ADD VALUE IF NOT EXISTS 'bar';
  ALTER TABLE "tables" ADD COLUMN IF NOT EXISTS "rotation" numeric DEFAULT 0;`)
}

/** Nothing to undo: `20261201_100000_table_floor_plan`'s down removes these with the rest. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
