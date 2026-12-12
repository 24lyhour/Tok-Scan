import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_plan_autopay_method" AS ENUM('subscription', 'linkCard', 'linkAccount');
  ALTER TABLE "plan_autopay" ADD COLUMN "method" "enum_plan_autopay_method" DEFAULT 'subscription' NOT NULL;
  ALTER TABLE "plan_autopay" ADD COLUMN "request_id" varchar;
  CREATE INDEX "plan_autopay_request_id_idx" ON "plan_autopay" USING btree ("request_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "plan_autopay_request_id_idx";
  ALTER TABLE "plan_autopay" DROP COLUMN "method";
  ALTER TABLE "plan_autopay" DROP COLUMN "request_id";
  DROP TYPE "public"."enum_plan_autopay_method";`)
}
