import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "customer_displays" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"outlet_id" integer NOT NULL,
  	"till" varchar NOT NULL,
  	"feed" jsonb NOT NULL,
  	"at" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "customer_displays_id" integer;
  ALTER TABLE "customer_displays" ADD CONSTRAINT "customer_displays_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "customer_displays" ADD CONSTRAINT "customer_displays_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "customer_displays_tenant_idx" ON "customer_displays" USING btree ("tenant_id");
  CREATE INDEX "customer_displays_outlet_idx" ON "customer_displays" USING btree ("outlet_id");
  CREATE INDEX "customer_displays_till_idx" ON "customer_displays" USING btree ("till");
  CREATE INDEX "customer_displays_updated_at_idx" ON "customer_displays" USING btree ("updated_at");
  CREATE INDEX "customer_displays_created_at_idx" ON "customer_displays" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_customer_displays_fk" FOREIGN KEY ("customer_displays_id") REFERENCES "public"."customer_displays"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_customer_displays_id_idx" ON "payload_locked_documents_rels" USING btree ("customer_displays_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "customer_displays" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "customer_displays" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_customer_displays_fk";
  
  DROP INDEX "payload_locked_documents_rels_customer_displays_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "customer_displays_id";`)
}
