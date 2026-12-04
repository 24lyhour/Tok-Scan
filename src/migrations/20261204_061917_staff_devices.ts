import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_staff_devices_ended_reason" AS ENUM('exited', 'signedOut', 'signedOutAll');
  CREATE TABLE "staff_devices" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"device_id" varchar NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"label" varchar NOT NULL,
  	"started_by_id" integer,
  	"started_by_name" varchar,
  	"started_at" timestamp(3) with time zone NOT NULL,
  	"last_seen_at" timestamp(3) with time zone,
  	"staff_name" varchar,
  	"staff_at" timestamp(3) with time zone,
  	"ended_at" timestamp(3) with time zone,
  	"ended_reason" "enum_staff_devices_ended_reason",
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "staff_devices_id" integer;
  ALTER TABLE "staff_devices" ADD CONSTRAINT "staff_devices_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_devices" ADD CONSTRAINT "staff_devices_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_devices" ADD CONSTRAINT "staff_devices_started_by_id_users_id_fk" FOREIGN KEY ("started_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "staff_devices_tenant_idx" ON "staff_devices" USING btree ("tenant_id");
  CREATE UNIQUE INDEX "staff_devices_device_id_idx" ON "staff_devices" USING btree ("device_id");
  CREATE INDEX "staff_devices_outlet_idx" ON "staff_devices" USING btree ("outlet_id");
  CREATE INDEX "staff_devices_started_by_idx" ON "staff_devices" USING btree ("started_by_id");
  CREATE INDEX "staff_devices_last_seen_at_idx" ON "staff_devices" USING btree ("last_seen_at");
  CREATE INDEX "staff_devices_ended_at_idx" ON "staff_devices" USING btree ("ended_at");
  CREATE INDEX "staff_devices_updated_at_idx" ON "staff_devices" USING btree ("updated_at");
  CREATE INDEX "staff_devices_created_at_idx" ON "staff_devices" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_staff_devices_fk" FOREIGN KEY ("staff_devices_id") REFERENCES "public"."staff_devices"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_staff_devices_id_idx" ON "payload_locked_documents_rels" USING btree ("staff_devices_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "staff_devices" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "staff_devices" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_staff_devices_fk";
  
  DROP INDEX "payload_locked_documents_rels_staff_devices_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "staff_devices_id";
  DROP TYPE "public"."enum_staff_devices_ended_reason";`)
}
