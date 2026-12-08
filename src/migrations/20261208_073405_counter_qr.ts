import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_checkout_payments_source" AS ENUM('guest', 'counter');
  ALTER TABLE "checkout_payments" ADD COLUMN "source" "enum_checkout_payments_source" DEFAULT 'guest' NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "checkout_payments" DROP COLUMN "source";
  DROP TYPE "public"."enum_checkout_payments_source";`)
}
