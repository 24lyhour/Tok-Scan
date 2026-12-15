import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" ADD COLUMN "telegram_payments_chat_id" varchar;
  ALTER TABLE "organizations" ADD COLUMN "telegram_payments_topic_id" numeric;
  ALTER TABLE "organizations" ADD COLUMN "telegram_refunds_chat_id" varchar;
  ALTER TABLE "organizations" ADD COLUMN "telegram_refunds_topic_id" numeric;
  ALTER TABLE "organizations" ADD COLUMN "telegram_daily_chat_id" varchar;
  ALTER TABLE "organizations" ADD COLUMN "telegram_daily_topic_id" numeric;
  ALTER TABLE "organizations" ADD COLUMN "telegram_shifts_chat_id" varchar;
  ALTER TABLE "organizations" ADD COLUMN "telegram_shifts_topic_id" numeric;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP COLUMN "telegram_payments_chat_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_payments_topic_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_refunds_chat_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_refunds_topic_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_daily_chat_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_daily_topic_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_shifts_chat_id";
  ALTER TABLE "organizations" DROP COLUMN "telegram_shifts_topic_id";`)
}
