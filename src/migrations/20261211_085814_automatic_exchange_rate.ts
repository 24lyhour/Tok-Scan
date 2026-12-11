import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_outlets_currency_rate_mode" AS ENUM('manual', 'auto');
  ALTER TABLE "outlets" ADD COLUMN "currency_rate_mode" "enum_outlets_currency_rate_mode" DEFAULT 'manual';
  ALTER TABLE "outlets" ADD COLUMN "currency_rate_rounding" numeric DEFAULT 100;
  ALTER TABLE "outlets" ADD COLUMN "currency_rate_adjust" numeric DEFAULT 0;
  ALTER TABLE "outlets" ADD COLUMN "currency_market_rate" numeric;
  ALTER TABLE "outlets" ADD COLUMN "currency_market_rate_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlets" DROP COLUMN "currency_rate_mode";
  ALTER TABLE "outlets" DROP COLUMN "currency_rate_rounding";
  ALTER TABLE "outlets" DROP COLUMN "currency_rate_adjust";
  ALTER TABLE "outlets" DROP COLUMN "currency_market_rate";
  ALTER TABLE "outlets" DROP COLUMN "currency_market_rate_at";
  DROP TYPE "public"."enum_outlets_currency_rate_mode";`)
}
