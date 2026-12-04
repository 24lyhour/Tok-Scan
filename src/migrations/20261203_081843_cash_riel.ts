import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_cash_movements_currency" AS ENUM('USD', 'KHR');
  ALTER TABLE "payments" ADD COLUMN "received_khr" numeric;
  ALTER TABLE "payments" ADD COLUMN "change_khr" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "float_khr" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "cash_sales_khr" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "pay_ins_khr" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "pay_outs_khr" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "expected_khr" numeric;
  ALTER TABLE "cash_drawers" ADD COLUMN "difference_khr" numeric;
  ALTER TABLE "cash_movements" ADD COLUMN "currency" "enum_cash_movements_currency" DEFAULT 'USD';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payments" DROP COLUMN "received_khr";
  ALTER TABLE "payments" DROP COLUMN "change_khr";
  ALTER TABLE "cash_drawers" DROP COLUMN "float_khr";
  ALTER TABLE "cash_drawers" DROP COLUMN "cash_sales_khr";
  ALTER TABLE "cash_drawers" DROP COLUMN "pay_ins_khr";
  ALTER TABLE "cash_drawers" DROP COLUMN "pay_outs_khr";
  ALTER TABLE "cash_drawers" DROP COLUMN "expected_khr";
  ALTER TABLE "cash_drawers" DROP COLUMN "difference_khr";
  ALTER TABLE "cash_movements" DROP COLUMN "currency";
  DROP TYPE "public"."enum_cash_movements_currency";`)
}
