import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" ADD COLUMN "telegram_chat_id" varchar;
  ALTER TABLE "organizations" ADD COLUMN "telegram_topic_id" numeric;
  ALTER TABLE "organizations" ADD COLUMN "telegram_payments" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP COLUMN "telegram_chat_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_topic_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_payments";`)
}
