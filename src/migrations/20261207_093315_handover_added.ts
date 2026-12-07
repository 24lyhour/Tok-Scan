import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_drawers" ADD COLUMN "handover_added" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "handover_added_khr" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_drawers" DROP COLUMN "handover_added";
  ALTER TABLE "cash_drawers" DROP COLUMN "handover_added_khr";`)
}
