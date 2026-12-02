import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_staff_members_role" AS ENUM('manager', 'cashier', 'kitchen', 'waiter');
  CREATE TYPE "public"."enum_staff_shifts_mode" AS ENUM('auto', 'manual');
  CREATE TYPE "public"."enum_staff_shifts_status" AS ENUM('open', 'closed');
  CREATE TYPE "public"."enum_staff_shifts_closed_by" AS ENUM('staff', 'owner', 'auto');
  CREATE TABLE "staff_members" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"name" varchar NOT NULL,
  	"role" "enum_staff_members_role" DEFAULT 'waiter' NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"shift_key" varchar,
  	"auto_clock" boolean DEFAULT true,
  	"active" boolean DEFAULT true,
  	"pin_digest" varchar NOT NULL,
  	"last_active_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "staff_shifts_breaks" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"start" timestamp(3) with time zone NOT NULL,
  	"end" timestamp(3) with time zone
  );
  
  CREATE TABLE "staff_shifts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"staff_id" integer NOT NULL,
  	"outlet_id" integer NOT NULL,
  	"business_day" varchar NOT NULL,
  	"shift_key" varchar,
  	"shift_name" varchar,
  	"mode" "enum_staff_shifts_mode" NOT NULL,
  	"planned_from" timestamp(3) with time zone,
  	"planned_to" timestamp(3) with time zone,
  	"clock_in" timestamp(3) with time zone NOT NULL,
  	"clock_out" timestamp(3) with time zone,
  	"status" "enum_staff_shifts_status" DEFAULT 'open' NOT NULL,
  	"closed_at" timestamp(3) with time zone,
  	"closed_by" "enum_staff_shifts_closed_by",
  	"report" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "outlets" ADD COLUMN "staff_devices_epoch" numeric DEFAULT 0;
  ALTER TABLE "orders_activity" ADD COLUMN "staff_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "staff_members_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "staff_shifts_id" integer;
  ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_shifts_breaks" ADD CONSTRAINT "staff_shifts_breaks_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."staff_shifts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "staff_shifts" ADD CONSTRAINT "staff_shifts_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_shifts" ADD CONSTRAINT "staff_shifts_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "staff_shifts" ADD CONSTRAINT "staff_shifts_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "staff_members_tenant_idx" ON "staff_members" USING btree ("tenant_id");
  CREATE INDEX "staff_members_role_idx" ON "staff_members" USING btree ("role");
  CREATE INDEX "staff_members_outlet_idx" ON "staff_members" USING btree ("outlet_id");
  CREATE INDEX "staff_members_active_idx" ON "staff_members" USING btree ("active");
  CREATE INDEX "staff_members_updated_at_idx" ON "staff_members" USING btree ("updated_at");
  CREATE INDEX "staff_members_created_at_idx" ON "staff_members" USING btree ("created_at");
  CREATE UNIQUE INDEX "outlet_pinDigest_idx" ON "staff_members" USING btree ("outlet_id","pin_digest");
  CREATE INDEX "staff_shifts_breaks_order_idx" ON "staff_shifts_breaks" USING btree ("_order");
  CREATE INDEX "staff_shifts_breaks_parent_id_idx" ON "staff_shifts_breaks" USING btree ("_parent_id");
  CREATE INDEX "staff_shifts_tenant_idx" ON "staff_shifts" USING btree ("tenant_id");
  CREATE INDEX "staff_shifts_staff_idx" ON "staff_shifts" USING btree ("staff_id");
  CREATE INDEX "staff_shifts_outlet_idx" ON "staff_shifts" USING btree ("outlet_id");
  CREATE INDEX "staff_shifts_business_day_idx" ON "staff_shifts" USING btree ("business_day");
  CREATE INDEX "staff_shifts_clock_in_idx" ON "staff_shifts" USING btree ("clock_in");
  CREATE INDEX "staff_shifts_status_idx" ON "staff_shifts" USING btree ("status");
  CREATE INDEX "staff_shifts_updated_at_idx" ON "staff_shifts" USING btree ("updated_at");
  CREATE INDEX "staff_shifts_created_at_idx" ON "staff_shifts" USING btree ("created_at");
  ALTER TABLE "orders_activity" ADD CONSTRAINT "orders_activity_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_staff_members_fk" FOREIGN KEY ("staff_members_id") REFERENCES "public"."staff_members"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_staff_shifts_fk" FOREIGN KEY ("staff_shifts_id") REFERENCES "public"."staff_shifts"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "orders_activity_staff_idx" ON "orders_activity" USING btree ("staff_id");
  CREATE INDEX "payload_locked_documents_rels_staff_members_id_idx" ON "payload_locked_documents_rels" USING btree ("staff_members_id");
  CREATE INDEX "payload_locked_documents_rels_staff_shifts_id_idx" ON "payload_locked_documents_rels" USING btree ("staff_shifts_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "staff_members" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "staff_shifts_breaks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "staff_shifts" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "staff_members" CASCADE;
  DROP TABLE "staff_shifts_breaks" CASCADE;
  DROP TABLE "staff_shifts" CASCADE;
  ALTER TABLE "orders_activity" DROP CONSTRAINT "orders_activity_staff_id_staff_members_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_staff_members_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_staff_shifts_fk";
  
  DROP INDEX "orders_activity_staff_idx";
  DROP INDEX "payload_locked_documents_rels_staff_members_id_idx";
  DROP INDEX "payload_locked_documents_rels_staff_shifts_id_idx";
  ALTER TABLE "outlets" DROP COLUMN "staff_devices_epoch";
  ALTER TABLE "orders_activity" DROP COLUMN "staff_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "staff_members_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "staff_shifts_id";
  DROP TYPE "public"."enum_staff_members_role";
  DROP TYPE "public"."enum_staff_shifts_mode";
  DROP TYPE "public"."enum_staff_shifts_status";
  DROP TYPE "public"."enum_staff_shifts_closed_by";`)
}
