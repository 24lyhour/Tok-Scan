import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_movements" ADD COLUMN "offline_id" varchar;
  CREATE UNIQUE INDEX "cash_movements_offline_id_idx" ON "cash_movements" USING btree ("offline_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "cash_movements_offline_id_idx";
  ALTER TABLE "cash_movements" DROP COLUMN "offline_id";`)
}
