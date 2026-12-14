import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_plan_autopay_stopped" ADD VALUE 'expired';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "plan_autopay" ALTER COLUMN "stopped" SET DATA TYPE text;
  UPDATE "plan_autopay" SET "stopped" = 'declined' WHERE "stopped" = 'expired';
  DROP TYPE "public"."enum_plan_autopay_stopped";
  CREATE TYPE "public"."enum_plan_autopay_stopped" AS ENUM('owner', 'planChanged', 'declined', 'removedAtAba');
  ALTER TABLE "plan_autopay" ALTER COLUMN "stopped" SET DATA TYPE "public"."enum_plan_autopay_stopped" USING "stopped"::"public"."enum_plan_autopay_stopped";`)
}
