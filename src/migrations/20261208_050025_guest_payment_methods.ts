import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_table_sessions_bill_method" AS ENUM('card', 'cash');
  ALTER TABLE "organizations" ADD COLUMN "guest_payments_khqr" boolean DEFAULT true;
  ALTER TABLE "organizations" ADD COLUMN "guest_payments_aba" boolean DEFAULT true;
  ALTER TABLE "organizations" ADD COLUMN "guest_payments_card" boolean DEFAULT true;
  ALTER TABLE "organizations" ADD COLUMN "guest_payments_cash" boolean DEFAULT true;
  ALTER TABLE "table_sessions" ADD COLUMN "bill_method" "enum_table_sessions_bill_method";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP COLUMN "guest_payments_khqr";
  ALTER TABLE "organizations" DROP COLUMN "guest_payments_aba";
  ALTER TABLE "organizations" DROP COLUMN "guest_payments_card";
  ALTER TABLE "organizations" DROP COLUMN "guest_payments_cash";
  ALTER TABLE "table_sessions" DROP COLUMN "bill_method";
  DROP TYPE "public"."enum_table_sessions_bill_method";`)
}
