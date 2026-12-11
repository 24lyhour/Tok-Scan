import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "stock_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"name_en" varchar NOT NULL,
  	"name_km" varchar,
  	"name_zh" varchar,
  	"title" varchar,
  	"sort_order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  DROP INDEX "stock_items_group_idx";
  ALTER TABLE "stock_items" ADD COLUMN "group_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_groups_id" integer;
  ALTER TABLE "stock_groups" ADD CONSTRAINT "stock_groups_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "stock_groups_tenant_idx" ON "stock_groups" USING btree ("tenant_id");
  CREATE INDEX "stock_groups_title_idx" ON "stock_groups" USING btree ("title");
  CREATE INDEX "stock_groups_sort_order_idx" ON "stock_groups" USING btree ("sort_order");
  CREATE INDEX "stock_groups_updated_at_idx" ON "stock_groups" USING btree ("updated_at");
  CREATE INDEX "stock_groups_created_at_idx" ON "stock_groups" USING btree ("created_at");
  ALTER TABLE "stock_items" ADD CONSTRAINT "stock_items_group_id_stock_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."stock_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_groups_fk" FOREIGN KEY ("stock_groups_id") REFERENCES "public"."stock_groups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_stock_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_groups_id");
  CREATE INDEX "stock_items_group_idx" ON "stock_items" USING btree ("group_id");
  -- Data: the fixed groups become each restaurant's own (only those its items used), then every
  -- item points at its group — before the old column goes
  INSERT INTO "stock_groups" ("tenant_id", "name_en", "name_km", "name_zh", "title", "sort_order")
  SELECT DISTINCT si."tenant_id", n.en, n.km, n.zh, n.en, n.ord
  FROM "stock_items" si
  JOIN (VALUES
    ('meat_fish', 'Meat & fish', 'សាច់ និងត្រី', '肉类和鱼', 1),
    ('vegetables', 'Vegetables & fruit', 'បន្លែ និងផ្លែឈើ', '蔬菜和水果', 2),
    ('dry_goods', 'Dry goods', 'ទំនិញស្ងួត', '干货', 3),
    ('dairy', 'Dairy & eggs', 'ទឹកដោះគោ និងពង', '乳制品和蛋', 4),
    ('drinks', 'Drinks', 'ភេសជ្ជៈ', '饮料', 5),
    ('packaging', 'Packaging', 'វេចខ្ចប់', '包装', 6),
    ('other', 'Other', 'ផ្សេងៗ', '其他', 7)
  ) AS n(key, en, km, zh, ord) ON n.key = si."group"::text
  WHERE si."tenant_id" IS NOT NULL;
  UPDATE "stock_items" si SET "group_id" = g."id"
  FROM "stock_groups" g, (VALUES
    ('meat_fish', 'Meat & fish'),
    ('vegetables', 'Vegetables & fruit'),
    ('dry_goods', 'Dry goods'),
    ('dairy', 'Dairy & eggs'),
    ('drinks', 'Drinks'),
    ('packaging', 'Packaging'),
    ('other', 'Other')
  ) AS n(key, en)
  WHERE n.key = si."group"::text AND g."tenant_id" = si."tenant_id" AND g."name_en" = n.en;
  ALTER TABLE "stock_items" DROP COLUMN "group";
  DROP TYPE "public"."enum_stock_items_group";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_stock_items_group" AS ENUM('meat_fish', 'vegetables', 'dry_goods', 'dairy', 'drinks', 'packaging', 'other');
  DROP INDEX "payload_locked_documents_rels_stock_groups_id_idx";
  DROP INDEX "stock_items_group_idx";
  ALTER TABLE "stock_items" ADD COLUMN "group" "enum_stock_items_group" DEFAULT 'other' NOT NULL;
  -- Data: back to the fixed groups by English name (any other group → other)
  UPDATE "stock_items" si SET "group" = n.key::"enum_stock_items_group"
  FROM "stock_groups" g, (VALUES
    ('meat_fish', 'Meat & fish'),
    ('vegetables', 'Vegetables & fruit'),
    ('dry_goods', 'Dry goods'),
    ('dairy', 'Dairy & eggs'),
    ('drinks', 'Drinks'),
    ('packaging', 'Packaging'),
    ('other', 'Other')
  ) AS n(key, en)
  WHERE g."id" = si."group_id" AND g."name_en" = n.en;
  CREATE INDEX "stock_items_group_idx" ON "stock_items" USING btree ("group");
  ALTER TABLE "stock_items" DROP CONSTRAINT IF EXISTS "stock_items_group_id_stock_groups_id_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_stock_groups_fk";
  ALTER TABLE "stock_items" DROP COLUMN "group_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stock_groups_id";
  ALTER TABLE "stock_groups" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "stock_groups" CASCADE;`)
}
