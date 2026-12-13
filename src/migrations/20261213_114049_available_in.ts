import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"outlets_id" integer
  );
  
  CREATE TABLE "stock_items_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"outlets_id" integer
  );
  
  ALTER TABLE "categories_rels" ADD COLUMN "outlets_id" integer;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_outlets_fk" FOREIGN KEY ("outlets_id") REFERENCES "public"."outlets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stock_items_rels" ADD CONSTRAINT "stock_items_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."stock_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stock_items_rels" ADD CONSTRAINT "stock_items_rels_outlets_fk" FOREIGN KEY ("outlets_id") REFERENCES "public"."outlets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "products_rels_order_idx" ON "products_rels" USING btree ("order");
  CREATE INDEX "products_rels_parent_idx" ON "products_rels" USING btree ("parent_id");
  CREATE INDEX "products_rels_path_idx" ON "products_rels" USING btree ("path");
  CREATE INDEX "products_rels_outlets_id_idx" ON "products_rels" USING btree ("outlets_id");
  CREATE INDEX "stock_items_rels_order_idx" ON "stock_items_rels" USING btree ("order");
  CREATE INDEX "stock_items_rels_parent_idx" ON "stock_items_rels" USING btree ("parent_id");
  CREATE INDEX "stock_items_rels_path_idx" ON "stock_items_rels" USING btree ("path");
  CREATE INDEX "stock_items_rels_outlets_id_idx" ON "stock_items_rels" USING btree ("outlets_id");
  ALTER TABLE "categories_rels" ADD CONSTRAINT "categories_rels_outlets_fk" FOREIGN KEY ("outlets_id") REFERENCES "public"."outlets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "categories_rels_outlets_id_idx" ON "categories_rels" USING btree ("outlets_id");`)

  // Available in (decided 2026-12-13): what exists today stays in every outlet of its restaurant
  for (const table of ['categories', 'products', 'stock_items'] as const) {
    await db.execute(
      sql.raw(`
      INSERT INTO "${table}_rels" ("order", "parent_id", "path", "outlets_id")
      SELECT row_number() OVER (PARTITION BY i."id" ORDER BY o."created_at", o."id"), i."id", 'outlets', o."id"
      FROM "${table}" i
      JOIN "outlets" o ON o."tenant_id" = i."tenant_id"
      WHERE NOT EXISTS (
        SELECT 1 FROM "${table}_rels" r WHERE r."parent_id" = i."id" AND r."path" = 'outlets'
      );`),
    )
  }
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "products_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stock_items_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "products_rels" CASCADE;
  DROP TABLE "stock_items_rels" CASCADE;
  ALTER TABLE "categories_rels" DROP CONSTRAINT "categories_rels_outlets_fk";
  
  DROP INDEX "categories_rels_outlets_id_idx";
  ALTER TABLE "categories_rels" DROP COLUMN "outlets_id";`)
}
