import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_products_option_groups_type" AS ENUM('single', 'multiple');
  CREATE TYPE "public"."enum_products_status" AS ENUM('active', 'draft');
  CREATE TYPE "public"."enum_products_badge" AS ENUM('none', 'signature', 'bestseller');
  CREATE TABLE "categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"name_en" varchar NOT NULL,
  	"name_km" varchar,
  	"name_zh" varchar,
  	"title" varchar,
  	"sort_order" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "products_option_groups_choices" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name_en" varchar NOT NULL,
  	"name_km" varchar,
  	"name_zh" varchar,
  	"price_delta" numeric DEFAULT 0
  );
  
  CREATE TABLE "products_option_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name_en" varchar NOT NULL,
  	"name_km" varchar,
  	"name_zh" varchar,
  	"type" "enum_products_option_groups_type" DEFAULT 'single' NOT NULL,
  	"required" boolean DEFAULT false
  );
  
  CREATE TABLE "products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"name_en" varchar NOT NULL,
  	"name_km" varchar,
  	"name_zh" varchar,
  	"title" varchar,
  	"description_en" varchar,
  	"description_km" varchar,
  	"description_zh" varchar,
  	"category_id" integer NOT NULL,
  	"price" numeric NOT NULL,
  	"photo_id" integer,
  	"status" "enum_products_status" DEFAULT 'active' NOT NULL,
  	"available" boolean DEFAULT true,
  	"badge" "enum_products_badge" DEFAULT 'none',
  	"prep_minutes" numeric,
  	"sort_order" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "categories" ADD CONSTRAINT "categories_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_option_groups_choices" ADD CONSTRAINT "products_option_groups_choices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products_option_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_option_groups" ADD CONSTRAINT "products_option_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "categories_tenant_idx" ON "categories" USING btree ("tenant_id");
  CREATE INDEX "categories_title_idx" ON "categories" USING btree ("title");
  CREATE INDEX "categories_sort_order_idx" ON "categories" USING btree ("sort_order");
  CREATE INDEX "categories_updated_at_idx" ON "categories" USING btree ("updated_at");
  CREATE INDEX "categories_created_at_idx" ON "categories" USING btree ("created_at");
  CREATE INDEX "products_option_groups_choices_order_idx" ON "products_option_groups_choices" USING btree ("_order");
  CREATE INDEX "products_option_groups_choices_parent_id_idx" ON "products_option_groups_choices" USING btree ("_parent_id");
  CREATE INDEX "products_option_groups_order_idx" ON "products_option_groups" USING btree ("_order");
  CREATE INDEX "products_option_groups_parent_id_idx" ON "products_option_groups" USING btree ("_parent_id");
  CREATE INDEX "products_tenant_idx" ON "products" USING btree ("tenant_id");
  CREATE INDEX "products_title_idx" ON "products" USING btree ("title");
  CREATE INDEX "products_category_idx" ON "products" USING btree ("category_id");
  CREATE INDEX "products_photo_idx" ON "products" USING btree ("photo_id");
  CREATE INDEX "products_status_idx" ON "products" USING btree ("status");
  CREATE INDEX "products_sort_order_idx" ON "products" USING btree ("sort_order");
  CREATE INDEX "products_updated_at_idx" ON "products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "products" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_categories_fk" FOREIGN KEY ("categories_id") REFERENCES "public"."categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("categories_id");
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload_locked_documents_rels" USING btree ("products_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_option_groups_choices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_option_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "categories" CASCADE;
  DROP TABLE "products_option_groups_choices" CASCADE;
  DROP TABLE "products_option_groups" CASCADE;
  DROP TABLE "products" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_categories_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_products_fk";
  
  DROP INDEX "payload_locked_documents_rels_categories_id_idx";
  DROP INDEX "payload_locked_documents_rels_products_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "categories_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "products_id";
  DROP TYPE "public"."enum_products_option_groups_type";
  DROP TYPE "public"."enum_products_status";
  DROP TYPE "public"."enum_products_badge";`)
}
