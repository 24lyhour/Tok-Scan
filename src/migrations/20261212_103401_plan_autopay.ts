import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_plan_autopay_status" AS ENUM('pending', 'active', 'off', 'failed');
  CREATE TYPE "public"."enum_plan_autopay_stopped" AS ENUM('owner', 'planChanged', 'declined', 'removedAtAba');
  CREATE TYPE "public"."enum_plan_autopay_plan" AS ENUM('starter', 'growth', 'premium');
  CREATE TABLE "plan_autopay" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"customer_id" varchar NOT NULL,
  	"pwt" varchar,
  	"status" "enum_plan_autopay_status" DEFAULT 'pending' NOT NULL,
  	"stopped" "enum_plan_autopay_stopped",
  	"plan" "enum_plan_autopay_plan" NOT NULL,
  	"amount" numeric NOT NULL,
  	"tran_id" varchar,
  	"card_type" varchar,
  	"last4" varchar,
  	"expires_at" timestamp(3) with time zone,
  	"failures" numeric DEFAULT 0,
  	"last_tried_at" timestamp(3) with time zone,
  	"last_charged_at" timestamp(3) with time zone,
  	"last_error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "plan_autopay_id" integer;
  ALTER TABLE "plan_autopay" ADD CONSTRAINT "plan_autopay_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "plan_autopay_tenant_idx" ON "plan_autopay" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "plan_autopay_customer_id_idx" ON "plan_autopay" USING btree ("customer_id");
  CREATE INDEX "plan_autopay_status_idx" ON "plan_autopay" USING btree ("status");
  CREATE INDEX "plan_autopay_tran_id_idx" ON "plan_autopay" USING btree ("tran_id");
  CREATE INDEX "plan_autopay_updated_at_idx" ON "plan_autopay" USING btree ("updated_at");
  CREATE INDEX "plan_autopay_created_at_idx" ON "plan_autopay" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_plan_autopay_fk" FOREIGN KEY ("plan_autopay_id") REFERENCES "public"."plan_autopay"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_plan_autopay_id_idx" ON "payload_locked_documents_rels" USING btree ("plan_autopay_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "plan_autopay" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "plan_autopay" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_plan_autopay_fk";
  
  DROP INDEX "payload_locked_documents_rels_plan_autopay_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "plan_autopay_id";
  DROP TYPE "public"."enum_plan_autopay_status";
  DROP TYPE "public"."enum_plan_autopay_stopped";
  DROP TYPE "public"."enum_plan_autopay_plan";`)
}
