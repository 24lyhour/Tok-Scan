import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_organizations_plan_period" AS ENUM('month', 'year');
  CREATE TYPE "public"."enum_plan_invoices_plan" AS ENUM('starter', 'growth', 'premium');
  CREATE TYPE "public"."enum_plan_invoices_period" AS ENUM('month', 'year');
  CREATE TYPE "public"."enum_plan_invoices_kind" AS ENUM('new', 'renewal', 'upgrade', 'scheduled');
  CREATE TYPE "public"."enum_plan_invoices_status" AS ENUM('unpaid', 'paid', 'void');
  CREATE TYPE "public"."enum_plan_invoices_paid_via" AS ENUM('aba', 'manual');
  CREATE TABLE "plan_invoices" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"number" varchar NOT NULL,
  	"plan" "enum_plan_invoices_plan" NOT NULL,
  	"period" "enum_plan_invoices_period" NOT NULL,
  	"kind" "enum_plan_invoices_kind" NOT NULL,
  	"amount" numeric NOT NULL,
  	"list_price" numeric NOT NULL,
  	"credit" numeric DEFAULT 0,
  	"period_start" timestamp(3) with time zone NOT NULL,
  	"period_end" timestamp(3) with time zone NOT NULL,
  	"status" "enum_plan_invoices_status" DEFAULT 'unpaid' NOT NULL,
  	"paid_at" timestamp(3) with time zone,
  	"paid_via" "enum_plan_invoices_paid_via",
  	"reference" varchar,
  	"marked_by" varchar,
  	"applied" boolean DEFAULT false,
  	"tran_id" varchar,
  	"qr_string" varchar,
  	"deeplink" varchar,
  	"pay_expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "organizations" ADD COLUMN "plan_period" "enum_organizations_plan_period";
  ALTER TABLE "organizations" ADD COLUMN "paid_until" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "plan_invoices_id" integer;
  ALTER TABLE "plan_invoices" ADD CONSTRAINT "plan_invoices_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "plan_invoices_tenant_idx" ON "plan_invoices" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "plan_invoices_number_idx" ON "plan_invoices" USING btree ("number");
  CREATE INDEX "plan_invoices_status_idx" ON "plan_invoices" USING btree ("status");
  CREATE INDEX "plan_invoices_applied_idx" ON "plan_invoices" USING btree ("applied");
  CREATE INDEX "plan_invoices_tran_id_idx" ON "plan_invoices" USING btree ("tran_id");
  CREATE INDEX "plan_invoices_updated_at_idx" ON "plan_invoices" USING btree ("updated_at");
  CREATE INDEX "plan_invoices_created_at_idx" ON "plan_invoices" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_plan_invoices_fk" FOREIGN KEY ("plan_invoices_id") REFERENCES "public"."plan_invoices"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "organizations_paid_until_idx" ON "organizations" USING btree ("paid_until");
  CREATE INDEX "payload_locked_documents_rels_plan_invoices_id_idx" ON "payload_locked_documents_rels" USING btree ("plan_invoices_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "plan_invoices" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "plan_invoices" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_plan_invoices_fk";
  
  DROP INDEX "organizations_paid_until_idx";
  DROP INDEX "payload_locked_documents_rels_plan_invoices_id_idx";
  ALTER TABLE "organizations" DROP COLUMN "plan_period";
  ALTER TABLE "organizations" DROP COLUMN "paid_until";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "plan_invoices_id";
  DROP TYPE "public"."enum_organizations_plan_period";
  DROP TYPE "public"."enum_plan_invoices_plan";
  DROP TYPE "public"."enum_plan_invoices_period";
  DROP TYPE "public"."enum_plan_invoices_kind";
  DROP TYPE "public"."enum_plan_invoices_status";
  DROP TYPE "public"."enum_plan_invoices_paid_via";`)
}
