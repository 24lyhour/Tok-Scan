import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_stock_items_group" AS ENUM('meat_fish', 'vegetables', 'dry_goods', 'dairy', 'drinks', 'packaging', 'other');
  CREATE TYPE "public"."enum_stock_items_base_unit" AS ENUM('g', 'ml', 'piece');
  CREATE TYPE "public"."enum_stock_items_status" AS ENUM('active', 'archived');
  CREATE TYPE "public"."enum_stock_locations_kind" AS ENUM('store', 'kitchen', 'bar');
  CREATE TYPE "public"."enum_stock_locations_status" AS ENUM('active', 'archived');
  CREATE TABLE "stock_items" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"name_en" varchar NOT NULL,
  	"name_km" varchar,
  	"name_zh" varchar,
  	"title" varchar,
  	"sku" varchar,
  	"group" "enum_stock_items_group" DEFAULT 'other' NOT NULL,
  	"base_unit" "enum_stock_items_base_unit" DEFAULT 'piece' NOT NULL,
  	"buy_unit" varchar,
  	"buy_factor" numeric DEFAULT 1 NOT NULL,
  	"average_cost" numeric DEFAULT 0 NOT NULL,
  	"min_level" numeric,
  	"status" "enum_stock_items_status" DEFAULT 'active',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "stock_locations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"outlet_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"kind" "enum_stock_locations_kind" DEFAULT 'store' NOT NULL,
  	"sales_default" boolean DEFAULT false,
  	"status" "enum_stock_locations_status" DEFAULT 'active',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_items_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_locations_id" integer;
  ALTER TABLE "stock_items" ADD CONSTRAINT "stock_items_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "stock_items_tenant_idx" ON "stock_items" USING btree ("tenant_id");
  CREATE INDEX "stock_items_title_idx" ON "stock_items" USING btree ("title");
  CREATE INDEX "stock_items_sku_idx" ON "stock_items" USING btree ("sku");
  CREATE INDEX "stock_items_group_idx" ON "stock_items" USING btree ("group");
  CREATE INDEX "stock_items_status_idx" ON "stock_items" USING btree ("status");
  CREATE INDEX "stock_items_updated_at_idx" ON "stock_items" USING btree ("updated_at");
  CREATE INDEX "stock_items_created_at_idx" ON "stock_items" USING btree ("created_at");
  CREATE INDEX "stock_locations_tenant_idx" ON "stock_locations" USING btree ("tenant_id");
  CREATE INDEX "stock_locations_outlet_idx" ON "stock_locations" USING btree ("outlet_id");
  CREATE INDEX "stock_locations_status_idx" ON "stock_locations" USING btree ("status");
  CREATE INDEX "stock_locations_updated_at_idx" ON "stock_locations" USING btree ("updated_at");
  CREATE INDEX "stock_locations_created_at_idx" ON "stock_locations" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_items_fk" FOREIGN KEY ("stock_items_id") REFERENCES "public"."stock_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_locations_fk" FOREIGN KEY ("stock_locations_id") REFERENCES "public"."stock_locations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_stock_items_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_items_id");
  CREATE INDEX "payload_locked_documents_rels_stock_locations_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_locations_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "stock_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stock_locations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "stock_items" CASCADE;
  DROP TABLE "stock_locations" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_stock_items_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_stock_locations_fk";
  
  DROP INDEX "payload_locked_documents_rels_stock_items_id_idx";
  DROP INDEX "payload_locked_documents_rels_stock_locations_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stock_items_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stock_locations_id";
  DROP TYPE "public"."enum_stock_items_group";
  DROP TYPE "public"."enum_stock_items_base_unit";
  DROP TYPE "public"."enum_stock_items_status";
  DROP TYPE "public"."enum_stock_locations_kind";
  DROP TYPE "public"."enum_stock_locations_status";`)
}
