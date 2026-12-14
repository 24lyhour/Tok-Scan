import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tokscan_billing" ADD COLUMN "offer_khqr" boolean DEFAULT true;
  ALTER TABLE "tokscan_billing" ADD COLUMN "offer_aba_pay" boolean DEFAULT true;
  ALTER TABLE "tokscan_billing" ADD COLUMN "offer_cards" boolean DEFAULT true;
  ALTER TABLE "tokscan_billing" ADD COLUMN "offer_auto_renew" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tokscan_billing" DROP COLUMN "offer_khqr";
  ALTER TABLE "tokscan_billing" DROP COLUMN "offer_aba_pay";
  ALTER TABLE "tokscan_billing" DROP COLUMN "offer_cards";
  ALTER TABLE "tokscan_billing" DROP COLUMN "offer_auto_renew";`)
}
