import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_stocktakes_status" AS ENUM('counting', 'completed', 'cancelled');
  CREATE TABLE "stocktakes_lines" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"item_id" integer NOT NULL,
  	"expected" numeric DEFAULT 0 NOT NULL,
  	"counted" numeric,
  	"difference" numeric,
  	"unit_cost" numeric
  );
  
  CREATE TABLE "stocktakes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"number" varchar NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"location_id" integer NOT NULL,
  	"status" "enum_stocktakes_status" DEFAULT 'counting' NOT NULL,
  	"note" varchar,
  	"value" numeric,
  	"started_at" timestamp(3) with time zone NOT NULL,
  	"by" varchar NOT NULL,
  	"staff_id" integer,
  	"counted_at" timestamp(3) with time zone,
  	"completed_at" timestamp(3) with time zone,
  	"completed_by" varchar,
  	"completed_staff_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stocktakes_id" integer;
  ALTER TABLE "stocktakes_lines" ADD CONSTRAINT "stocktakes_lines_item_id_stock_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."stock_items"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stocktakes_lines" ADD CONSTRAINT "stocktakes_lines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."stocktakes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_location_id_stock_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."stock_locations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stocktakes" ADD CONSTRAINT "stocktakes_completed_staff_id_staff_members_id_fk" FOREIGN KEY ("completed_staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "stocktakes_lines_order_idx" ON "stocktakes_lines" USING btree ("_order");
  CREATE INDEX "stocktakes_lines_parent_id_idx" ON "stocktakes_lines" USING btree ("_parent_id");
  CREATE INDEX "stocktakes_lines_item_idx" ON "stocktakes_lines" USING btree ("item_id");
  CREATE INDEX "stocktakes_tenant_idx" ON "stocktakes" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "stocktakes_number_idx" ON "stocktakes" USING btree ("number");
  CREATE INDEX "stocktakes_outlet_idx" ON "stocktakes" USING btree ("outlet_id");
  CREATE INDEX "stocktakes_location_idx" ON "stocktakes" USING btree ("location_id");
  CREATE INDEX "stocktakes_status_idx" ON "stocktakes" USING btree ("status");
  CREATE INDEX "stocktakes_started_at_idx" ON "stocktakes" USING btree ("started_at");
  CREATE INDEX "stocktakes_staff_idx" ON "stocktakes" USING btree ("staff_id");
  CREATE INDEX "stocktakes_completed_staff_idx" ON "stocktakes" USING btree ("completed_staff_id");
  CREATE INDEX "stocktakes_updated_at_idx" ON "stocktakes" USING btree ("updated_at");
  CREATE INDEX "stocktakes_created_at_idx" ON "stocktakes" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stocktakes_fk" FOREIGN KEY ("stocktakes_id") REFERENCES "public"."stocktakes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_stocktakes_id_idx" ON "payload_locked_documents_rels" USING btree ("stocktakes_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "stocktakes_lines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stocktakes" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "stocktakes_lines" CASCADE;
  DROP TABLE "stocktakes" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_stocktakes_fk";
  
  DROP INDEX "payload_locked_documents_rels_stocktakes_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "stocktakes_id";
  DROP TYPE "public"."enum_stocktakes_status";`)
}
