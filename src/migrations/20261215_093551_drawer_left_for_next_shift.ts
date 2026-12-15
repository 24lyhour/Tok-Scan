import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_drawers" ADD COLUMN "left_usd" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "left_khr" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_drawers" DROP COLUMN "left_usd";
  ALTER TABLE "cash_drawers" DROP COLUMN "left_khr";`)
}
