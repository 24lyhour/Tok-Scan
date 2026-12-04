import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_staff_sign_ins_ended_how" AS ENUM('signedOut', 'switched', 'expired', 'deviceEnded');
  CREATE TABLE "staff_sign_ins" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"staff_id" integer NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"device_id" varchar NOT NULL,
  	"device_label" varchar,
  	"signed_in_at" timestamp(3) with time zone NOT NULL,
  	"signed_out_at" timestamp(3) with time zone,
  	"ended_how" "enum_staff_sign_ins_ended_how",
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "staff_sign_ins_id" integer;
  ALTER TABLE "staff_sign_ins" ADD CONSTRAINT "staff_sign_ins_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_sign_ins" ADD CONSTRAINT "staff_sign_ins_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_sign_ins" ADD CONSTRAINT "staff_sign_ins_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "staff_sign_ins_tenant_idx" ON "staff_sign_ins" USING btree ("tenant_id");
  CREATE INDEX "staff_sign_ins_staff_idx" ON "staff_sign_ins" USING btree ("staff_id");
  CREATE INDEX "staff_sign_ins_outlet_idx" ON "staff_sign_ins" USING btree ("outlet_id");
  CREATE INDEX "staff_sign_ins_device_id_idx" ON "staff_sign_ins" USING btree ("device_id");
  CREATE INDEX "staff_sign_ins_signed_in_at_idx" ON "staff_sign_ins" USING btree ("signed_in_at");
  CREATE INDEX "staff_sign_ins_signed_out_at_idx" ON "staff_sign_ins" USING btree ("signed_out_at");
  CREATE INDEX "staff_sign_ins_updated_at_idx" ON "staff_sign_ins" USING btree ("updated_at");
  CREATE INDEX "staff_sign_ins_created_at_idx" ON "staff_sign_ins" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_staff_sign_ins_fk" FOREIGN KEY ("staff_sign_ins_id") REFERENCES "public"."staff_sign_ins"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_staff_sign_ins_id_idx" ON "payload_locked_documents_rels" USING btree ("staff_sign_ins_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "staff_sign_ins" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "staff_sign_ins" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_staff_sign_ins_fk";
  
  DROP INDEX "payload_locked_documents_rels_staff_sign_ins_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "staff_sign_ins_id";
  DROP TYPE "public"."enum_staff_sign_ins_ended_how";`)
}
