import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_stock_receipts_status" AS ENUM('received', 'cancelled');
  CREATE TABLE "stock_receipts_lines" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"item_id" integer NOT NULL,
  	"quantity" numeric NOT NULL,
  	"cost" numeric NOT NULL,
  	"base_quantity" numeric NOT NULL,
  	"buy_unit" varchar
  );
  
  CREATE TABLE "stock_receipts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"number" varchar NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"location_id" integer NOT NULL,
  	"supplier" varchar,
  	"invoice_ref" varchar,
  	"total" numeric NOT NULL,
  	"status" "enum_stock_receipts_status" DEFAULT 'received' NOT NULL,
  	"received_at" timestamp(3) with time zone NOT NULL,
  	"by" varchar NOT NULL,
  	"staff_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_receipts_id" integer;
  ALTER TABLE "stock_receipts_lines" ADD CONSTRAINT "stock_receipts_lines_item_id_stock_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."stock_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_receipts_lines" ADD CONSTRAINT "stock_receipts_lines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."stock_receipts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stock_receipts" ADD CONSTRAINT "stock_receipts_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_receipts" ADD CONSTRAINT "stock_receipts_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_receipts" ADD CONSTRAINT "stock_receipts_location_id_stock_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."stock_locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_receipts" ADD CONSTRAINT "stock_receipts_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "stock_receipts_lines_order_idx" ON "stock_receipts_lines" USING btree ("_order");
  CREATE INDEX "stock_receipts_lines_parent_id_idx" ON "stock_receipts_lines" USING btree ("_parent_id");
  CREATE INDEX "stock_receipts_lines_item_idx" ON "stock_receipts_lines" USING btree ("item_id");
  CREATE INDEX "stock_receipts_tenant_idx" ON "stock_receipts" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "stock_receipts_number_idx" ON "stock_receipts" USING btree ("number");
  CREATE INDEX "stock_receipts_outlet_idx" ON "stock_receipts" USING btree ("outlet_id");
  CREATE INDEX "stock_receipts_location_idx" ON "stock_receipts" USING btree ("location_id");
  CREATE INDEX "stock_receipts_received_at_idx" ON "stock_receipts" USING btree ("received_at");
  CREATE INDEX "stock_receipts_staff_idx" ON "stock_receipts" USING btree ("staff_id");
  CREATE INDEX "stock_receipts_updated_at_idx" ON "stock_receipts" USING btree ("updated_at");
  CREATE INDEX "stock_receipts_created_at_idx" ON "stock_receipts" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_receipts_fk" FOREIGN KEY ("stock_receipts_id") REFERENCES "public"."stock_receipts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_stock_receipts_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_receipts_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "stock_receipts_lines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stock_receipts" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "stock_receipts_lines" CASCADE;
  DROP TABLE "stock_receipts" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_stock_receipts_fk";
  
  DROP INDEX "payload_locked_documents_rels_stock_receipts_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stock_receipts_id";
  DROP TYPE "public"."enum_stock_receipts_status";`)
}
