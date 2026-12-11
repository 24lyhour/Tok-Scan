import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_stock_transfers_status" AS ENUM('sent', 'received', 'cancelled');
  CREATE TABLE "stock_transfers_lines" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"item_id" integer NOT NULL,
  	"sent" numeric NOT NULL,
  	"received" numeric
  );
  
  CREATE TABLE "stock_transfers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"number" varchar NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"from_id" integer NOT NULL,
  	"to_outlet_id" integer NOT NULL,
  	"to_id" integer NOT NULL,
  	"status" "enum_stock_transfers_status" DEFAULT 'sent' NOT NULL,
  	"note" varchar,
  	"sent_at" timestamp(3) with time zone NOT NULL,
  	"by" varchar NOT NULL,
  	"staff_id" integer,
  	"received_at" timestamp(3) with time zone,
  	"received_by" varchar,
  	"received_staff_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_transfers_id" integer;
  ALTER TABLE "stock_transfers_lines" ADD CONSTRAINT "stock_transfers_lines_item_id_stock_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."stock_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_transfers_lines" ADD CONSTRAINT "stock_transfers_lines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."stock_transfers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_from_id_stock_locations_id_fk" FOREIGN KEY ("from_id") REFERENCES "public"."stock_locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_to_outlet_id_outlets_id_fk" FOREIGN KEY ("to_outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_to_id_stock_locations_id_fk" FOREIGN KEY ("to_id") REFERENCES "public"."stock_locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_transfers" ADD CONSTRAINT "stock_transfers_received_staff_id_staff_members_id_fk" FOREIGN KEY ("received_staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "stock_transfers_lines_order_idx" ON "stock_transfers_lines" USING btree ("_order");
  CREATE INDEX "stock_transfers_lines_parent_id_idx" ON "stock_transfers_lines" USING btree ("_parent_id");
  CREATE INDEX "stock_transfers_lines_item_idx" ON "stock_transfers_lines" USING btree ("item_id");
  CREATE INDEX "stock_transfers_tenant_idx" ON "stock_transfers" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "stock_transfers_number_idx" ON "stock_transfers" USING btree ("number");
  CREATE INDEX "stock_transfers_outlet_idx" ON "stock_transfers" USING btree ("outlet_id");
  CREATE INDEX "stock_transfers_from_idx" ON "stock_transfers" USING btree ("from_id");
  CREATE INDEX "stock_transfers_to_outlet_idx" ON "stock_transfers" USING btree ("to_outlet_id");
  CREATE INDEX "stock_transfers_to_idx" ON "stock_transfers" USING btree ("to_id");
  CREATE INDEX "stock_transfers_status_idx" ON "stock_transfers" USING btree ("status");
  CREATE INDEX "stock_transfers_sent_at_idx" ON "stock_transfers" USING btree ("sent_at");
  CREATE INDEX "stock_transfers_staff_idx" ON "stock_transfers" USING btree ("staff_id");
  CREATE INDEX "stock_transfers_received_staff_idx" ON "stock_transfers" USING btree ("received_staff_id");
  CREATE INDEX "stock_transfers_updated_at_idx" ON "stock_transfers" USING btree ("updated_at");
  CREATE INDEX "stock_transfers_created_at_idx" ON "stock_transfers" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_transfers_fk" FOREIGN KEY ("stock_transfers_id") REFERENCES "public"."stock_transfers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_stock_transfers_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_transfers_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "stock_transfers_lines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stock_transfers" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "stock_transfers_lines" CASCADE;
  DROP TABLE "stock_transfers" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_stock_transfers_fk";
  
  DROP INDEX "payload_locked_documents_rels_stock_transfers_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stock_transfers_id";
  DROP TYPE "public"."enum_stock_transfers_status";`)
}
