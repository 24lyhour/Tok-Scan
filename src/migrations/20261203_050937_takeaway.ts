import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_table_sessions_type" AS ENUM('dine_in', 'takeaway');
  CREATE TYPE "public"."enum_orders_type" AS ENUM('dine_in', 'takeaway');
  ALTER TABLE "table_sessions" ALTER COLUMN "table_id" DROP NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "table_id" DROP NOT NULL;
  ALTER TABLE "invoices" ALTER COLUMN "table_id" DROP NOT NULL;
  ALTER TABLE "table_sessions" ADD COLUMN "type" "enum_table_sessions_type" DEFAULT 'dine_in';
  ALTER TABLE "orders" ADD COLUMN "type" "enum_orders_type" DEFAULT 'dine_in';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "table_sessions" ALTER COLUMN "table_id" SET NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "table_id" SET NOT NULL;
  ALTER TABLE "invoices" ALTER COLUMN "table_id" SET NOT NULL;
  ALTER TABLE "table_sessions" DROP COLUMN "type";
  ALTER TABLE "orders" DROP COLUMN "type";
  DROP TYPE "public"."enum_table_sessions_type";
  DROP TYPE "public"."enum_orders_type";`)
}
