import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_inventories_status" AS ENUM('active', 'archived');
  CREATE TABLE "inventories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"name" varchar NOT NULL,
  	"status" "enum_inventories_status" DEFAULT 'active',
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "inventories_id" integer;
  ALTER TABLE "inventories" ADD CONSTRAINT "inventories_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "inventories_tenant_idx" ON "inventories" USING btree ("tenant_id");
  CREATE INDEX "inventories_status_idx" ON "inventories" USING btree ("status");
  CREATE INDEX "inventories_updated_at_idx" ON "inventories" USING btree ("updated_at");
  CREATE INDEX "inventories_created_at_idx" ON "inventories" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_inventories_fk" FOREIGN KEY ("inventories_id") REFERENCES "public"."inventories"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_inventories_id_idx" ON "payload_locked_documents_rels" USING btree ("inventories_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "inventories" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "inventories" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_inventories_fk";
  
  DROP INDEX "payload_locked_documents_rels_inventories_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "inventories_id";
  DROP TYPE "public"."enum_inventories_status";`)
}
