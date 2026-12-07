import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "outlet_product_overrides" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"outlet_id" integer NOT NULL,
  	"product_id" integer NOT NULL,
  	"price" numeric,
  	"sold_out" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "outlet_product_overrides_id" integer;
  ALTER TABLE "outlet_product_overrides" ADD CONSTRAINT "outlet_product_overrides_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "outlet_product_overrides" ADD CONSTRAINT "outlet_product_overrides_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "outlet_product_overrides" ADD CONSTRAINT "outlet_product_overrides_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "outlet_product_overrides_tenant_idx" ON "outlet_product_overrides" USING btree ("tenant_id");
  CREATE INDEX "outlet_product_overrides_outlet_idx" ON "outlet_product_overrides" USING btree ("outlet_id");
  CREATE INDEX "outlet_product_overrides_product_idx" ON "outlet_product_overrides" USING btree ("product_id");
  CREATE INDEX "outlet_product_overrides_updated_at_idx" ON "outlet_product_overrides" USING btree ("updated_at");
  CREATE INDEX "outlet_product_overrides_created_at_idx" ON "outlet_product_overrides" USING btree ("created_at");
  CREATE UNIQUE INDEX "outlet_product_idx" ON "outlet_product_overrides" USING btree ("outlet_id","product_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_outlet_product_overrides_fk" FOREIGN KEY ("outlet_product_overrides_id") REFERENCES "public"."outlet_product_overrides"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_outlet_product_overrides_i_idx" ON "payload_locked_documents_rels" USING btree ("outlet_product_overrides_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlet_product_overrides" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "outlet_product_overrides" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_outlet_product_overrides_fk";
  
  DROP INDEX "payload_locked_documents_rels_outlet_product_overrides_i_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "outlet_product_overrides_id";`)
}
