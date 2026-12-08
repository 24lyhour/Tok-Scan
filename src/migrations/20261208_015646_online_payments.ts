import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_payment_methods_provider" AS ENUM('aba_payway');
  CREATE TYPE "public"."enum_checkout_payments_status" AS ENUM('pending', 'paid', 'failed', 'expired', 'cancelled', 'duplicate');
  CREATE TABLE "payment_methods" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"provider" "enum_payment_methods_provider" DEFAULT 'aba_payway' NOT NULL,
  	"merchant_id" varchar NOT NULL,
  	"api_key" varchar,
  	"sandbox" boolean DEFAULT true,
  	"active" boolean DEFAULT false,
  	"checked_at" timestamp(3) with time zone,
  	"check_ok" boolean,
  	"check_message" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "checkout_payments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"tran_id" varchar NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"session_id" integer NOT NULL,
  	"bill_key" varchar NOT NULL,
  	"amount" numeric NOT NULL,
  	"status" "enum_checkout_payments_status" DEFAULT 'pending' NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"qr_string" varchar,
  	"deeplink" varchar,
  	"invoice_id" integer,
  	"apv" varchar,
  	"paid_at" timestamp(3) with time zone,
  	"message" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "checkout_payments_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"orders_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "payment_methods_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "checkout_payments_id" integer;
  ALTER TABLE "payment_methods" ADD CONSTRAINT "payment_methods_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "checkout_payments" ADD CONSTRAINT "checkout_payments_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "checkout_payments" ADD CONSTRAINT "checkout_payments_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "checkout_payments" ADD CONSTRAINT "checkout_payments_session_id_table_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."table_sessions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "checkout_payments" ADD CONSTRAINT "checkout_payments_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "checkout_payments_rels" ADD CONSTRAINT "checkout_payments_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."checkout_payments"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "checkout_payments_rels" ADD CONSTRAINT "checkout_payments_rels_orders_fk" FOREIGN KEY ("orders_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payment_methods_tenant_idx" ON "payment_methods" USING btree ("tenant_id");
  CREATE INDEX "payment_methods_provider_idx" ON "payment_methods" USING btree ("provider");
  CREATE INDEX "payment_methods_updated_at_idx" ON "payment_methods" USING btree ("updated_at");
  CREATE INDEX "payment_methods_created_at_idx" ON "payment_methods" USING btree ("created_at");
  CREATE INDEX "checkout_payments_tenant_idx" ON "checkout_payments" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "checkout_payments_tran_id_idx" ON "checkout_payments" USING btree ("tran_id");
  CREATE INDEX "checkout_payments_outlet_idx" ON "checkout_payments" USING btree ("outlet_id");
  CREATE INDEX "checkout_payments_session_idx" ON "checkout_payments" USING btree ("session_id");
  CREATE INDEX "checkout_payments_bill_key_idx" ON "checkout_payments" USING btree ("bill_key");
  CREATE INDEX "checkout_payments_status_idx" ON "checkout_payments" USING btree ("status");
  CREATE INDEX "checkout_payments_invoice_idx" ON "checkout_payments" USING btree ("invoice_id");
  CREATE INDEX "checkout_payments_updated_at_idx" ON "checkout_payments" USING btree ("updated_at");
  CREATE INDEX "checkout_payments_created_at_idx" ON "checkout_payments" USING btree ("created_at");
  CREATE INDEX "checkout_payments_rels_order_idx" ON "checkout_payments_rels" USING btree ("order");
  CREATE INDEX "checkout_payments_rels_parent_idx" ON "checkout_payments_rels" USING btree ("parent_id");
  CREATE INDEX "checkout_payments_rels_path_idx" ON "checkout_payments_rels" USING btree ("path");
  CREATE INDEX "checkout_payments_rels_orders_id_idx" ON "checkout_payments_rels" USING btree ("orders_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payment_methods_fk" FOREIGN KEY ("payment_methods_id") REFERENCES "public"."payment_methods"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_checkout_payments_fk" FOREIGN KEY ("checkout_payments_id") REFERENCES "public"."checkout_payments"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_payment_methods_id_idx" ON "payload_locked_documents_rels" USING btree ("payment_methods_id");
  CREATE INDEX "payload_locked_documents_rels_checkout_payments_id_idx" ON "payload_locked_documents_rels" USING btree ("checkout_payments_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payment_methods" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "checkout_payments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "checkout_payments_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payment_methods" CASCADE;
  DROP TABLE "checkout_payments" CASCADE;
  DROP TABLE "checkout_payments_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_payment_methods_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_checkout_payments_fk";
  
  DROP INDEX "payload_locked_documents_rels_payment_methods_id_idx";
  DROP INDEX "payload_locked_documents_rels_checkout_payments_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "payment_methods_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "checkout_payments_id";
  DROP TYPE "public"."enum_payment_methods_provider";
  DROP TYPE "public"."enum_checkout_payments_status";`)
}
