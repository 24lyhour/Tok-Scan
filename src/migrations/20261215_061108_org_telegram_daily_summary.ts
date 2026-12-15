import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" ADD COLUMN "telegram_daily" boolean DEFAULT true;
  ALTER TABLE "outlets" ADD COLUMN "daily_summary_sent" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP COLUMN "telegram_daily";
  ALTER TABLE "outlets" DROP COLUMN "daily_summary_sent";`)
}
