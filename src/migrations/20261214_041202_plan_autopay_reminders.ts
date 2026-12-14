import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "plan_autopay" ADD COLUMN "reminded_for" timestamp(3) with time zone;
  ALTER TABLE "plan_autopay" ADD COLUMN "expiry_warned_for" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "plan_autopay" DROP COLUMN "reminded_for";
  ALTER TABLE "plan_autopay" DROP COLUMN "expiry_warned_for";`)
}
