import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_checkout_payments_flow" AS ENUM('qr', 'web');
  ALTER TABLE "checkout_payments" ADD COLUMN "flow" "enum_checkout_payments_flow" DEFAULT 'qr' NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checkout_payments" DROP COLUMN "flow";
  DROP TYPE "public"."enum_checkout_payments_flow";`)
}
