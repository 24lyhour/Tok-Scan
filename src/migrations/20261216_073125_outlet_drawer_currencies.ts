import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlets" ADD COLUMN "cash_drawer_usd" boolean DEFAULT true;
  ALTER TABLE "outlets" ADD COLUMN "cash_drawer_khr" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlets" DROP COLUMN "cash_drawer_usd";
  ALTER TABLE "outlets" DROP COLUMN "cash_drawer_khr";`)
}
