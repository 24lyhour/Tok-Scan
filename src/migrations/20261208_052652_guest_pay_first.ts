import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlets" ADD COLUMN "guest_pay_first" boolean DEFAULT false;
  ALTER TABLE "orders" ADD COLUMN "pay_first" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlets" DROP COLUMN "guest_pay_first";
  ALTER TABLE "orders" DROP COLUMN "pay_first";`)
}
