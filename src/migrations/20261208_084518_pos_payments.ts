import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" ADD COLUMN "pos_payments_khqr" boolean DEFAULT true;
  ALTER TABLE "organizations" ADD COLUMN "pos_payments_card" boolean DEFAULT true;
  ALTER TABLE "organizations" ADD COLUMN "pos_payments_cash" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP COLUMN "pos_payments_khqr";
  ALTER TABLE "organizations" DROP COLUMN "pos_payments_card";
  ALTER TABLE "organizations" DROP COLUMN "pos_payments_cash";`)
}
