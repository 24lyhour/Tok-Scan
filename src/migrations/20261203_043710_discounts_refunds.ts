import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_refunds_method" AS ENUM('cash', 'khqr', 'aba', 'card', 'other');
  CREATE TYPE "public"."enum_refunds_reason" AS ENUM('wrongOrder', 'quality', 'overcharged', 'other');
  CREATE TABLE "discounts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"outlet_id" integer NOT NULL,
  	"session_id" integer NOT NULL,
  	"percent" numeric NOT NULL,
  	"reason" varchar NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL,
  	"by" varchar NOT NULL,
  	"staff_id" integer,
  	"approved_by" varchar NOT NULL,
  	"approved_staff_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "refunds" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"number" varchar NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"invoice_id" integer NOT NULL,
  	"payment_id" integer NOT NULL,
  	"method" "enum_refunds_method" NOT NULL,
  	"amount" numeric NOT NULL,
  	"reason" "enum_refunds_reason" NOT NULL,
  	"note" varchar,
  	"drawer_id" integer,
  	"at" timestamp(3) with time zone NOT NULL,
  	"by" varchar NOT NULL,
  	"staff_id" integer,
  	"approved_by" varchar NOT NULL,
  	"approved_staff_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "orders_activity" ADD COLUMN "note" varchar;
  ALTER TABLE "invoices" ADD COLUMN "discount_percent" numeric;
  ALTER TABLE "invoices" ADD COLUMN "discount_reason" varchar;
  ALTER TABLE "invoices" ADD COLUMN "discount_approved_by" varchar;
  ALTER TABLE "invoices" ADD COLUMN "refunded" numeric DEFAULT 0;
  ALTER TABLE "payments" ADD COLUMN "reference" varchar;
  ALTER TABLE "cash_drawers" ADD COLUMN "refunds" numeric;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "discounts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "refunds_id" integer;
  ALTER TABLE "discounts" ADD CONSTRAINT "discounts_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "discounts" ADD CONSTRAINT "discounts_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "discounts" ADD CONSTRAINT "discounts_session_id_table_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."table_sessions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "discounts" ADD CONSTRAINT "discounts_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "discounts" ADD CONSTRAINT "discounts_approved_staff_id_staff_members_id_fk" FOREIGN KEY ("approved_staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_drawer_id_cash_drawers_id_fk" FOREIGN KEY ("drawer_id") REFERENCES "public"."cash_drawers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "refunds" ADD CONSTRAINT "refunds_approved_staff_id_staff_members_id_fk" FOREIGN KEY ("approved_staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "discounts_tenant_idx" ON "discounts" USING btree ("tenant_id");
  CREATE INDEX "discounts_outlet_idx" ON "discounts" USING btree ("outlet_id");
  CREATE UNIQUE INDEX "discounts_session_idx" ON "discounts" USING btree ("session_id");
  CREATE INDEX "discounts_staff_idx" ON "discounts" USING btree ("staff_id");
  CREATE INDEX "discounts_approved_staff_idx" ON "discounts" USING btree ("approved_staff_id");
  CREATE INDEX "discounts_updated_at_idx" ON "discounts" USING btree ("updated_at");
  CREATE INDEX "discounts_created_at_idx" ON "discounts" USING btree ("created_at");
  CREATE INDEX "refunds_tenant_idx" ON "refunds" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "refunds_number_idx" ON "refunds" USING btree ("number");
  CREATE INDEX "refunds_outlet_idx" ON "refunds" USING btree ("outlet_id");
  CREATE INDEX "refunds_invoice_idx" ON "refunds" USING btree ("invoice_id");
  CREATE INDEX "refunds_payment_idx" ON "refunds" USING btree ("payment_id");
  CREATE INDEX "refunds_drawer_idx" ON "refunds" USING btree ("drawer_id");
  CREATE INDEX "refunds_at_idx" ON "refunds" USING btree ("at");
  CREATE INDEX "refunds_staff_idx" ON "refunds" USING btree ("staff_id");
  CREATE INDEX "refunds_approved_staff_idx" ON "refunds" USING btree ("approved_staff_id");
  CREATE INDEX "refunds_updated_at_idx" ON "refunds" USING btree ("updated_at");
  CREATE INDEX "refunds_created_at_idx" ON "refunds" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_discounts_fk" FOREIGN KEY ("discounts_id") REFERENCES "public"."discounts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_refunds_fk" FOREIGN KEY ("refunds_id") REFERENCES "public"."refunds"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_discounts_id_idx" ON "payload_locked_documents_rels" USING btree ("discounts_id");
  CREATE INDEX "payload_locked_documents_rels_refunds_id_idx" ON "payload_locked_documents_rels" USING btree ("refunds_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "discounts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "refunds" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "discounts" CASCADE;
  DROP TABLE "refunds" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_discounts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_refunds_fk";
  
  DROP INDEX "payload_locked_documents_rels_discounts_id_idx";
  DROP INDEX "payload_locked_documents_rels_refunds_id_idx";
  ALTER TABLE "orders_activity" DROP COLUMN "note";
  ALTER TABLE "invoices" DROP COLUMN "discount_percent";
  ALTER TABLE "invoices" DROP COLUMN "discount_reason";
  ALTER TABLE "invoices" DROP COLUMN "discount_approved_by";
  ALTER TABLE "invoices" DROP COLUMN "refunded";
  ALTER TABLE "payments" DROP COLUMN "reference";
  ALTER TABLE "cash_drawers" DROP COLUMN "refunds";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "discounts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "refunds_id";
  DROP TYPE "public"."enum_refunds_method";
  DROP TYPE "public"."enum_refunds_reason";`)
}
