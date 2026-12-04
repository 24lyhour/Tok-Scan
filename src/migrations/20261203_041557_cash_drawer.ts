import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_cash_drawers_status" AS ENUM('open', 'closed');
  CREATE TYPE "public"."enum_cash_movements_kind" AS ENUM('in', 'out');
  CREATE TABLE "cash_drawers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"outlet_id" integer NOT NULL,
  	"status" "enum_cash_drawers_status" NOT NULL,
  	"open_key" varchar,
  	"float" numeric NOT NULL,
  	"opened_at" timestamp(3) with time zone NOT NULL,
  	"opened_by" varchar NOT NULL,
  	"opened_staff_id" integer,
  	"closed_at" timestamp(3) with time zone,
  	"closed_by" varchar,
  	"closed_staff_id" integer,
  	"counted_usd" numeric,
  	"counted_khr" numeric,
  	"exchange_rate" numeric,
  	"counted" numeric,
  	"cash_sales" numeric,
  	"pay_ins" numeric,
  	"pay_outs" numeric,
  	"expected" numeric,
  	"difference" numeric,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "cash_movements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"outlet_id" integer NOT NULL,
  	"drawer_id" integer NOT NULL,
  	"kind" "enum_cash_movements_kind" NOT NULL,
  	"amount" numeric NOT NULL,
  	"reason" varchar NOT NULL,
  	"at" timestamp(3) with time zone NOT NULL,
  	"by" varchar NOT NULL,
  	"staff_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payments" ADD COLUMN "drawer_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "cash_drawers_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "cash_movements_id" integer;
  ALTER TABLE "cash_drawers" ADD CONSTRAINT "cash_drawers_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_drawers" ADD CONSTRAINT "cash_drawers_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_drawers" ADD CONSTRAINT "cash_drawers_opened_staff_id_staff_members_id_fk" FOREIGN KEY ("opened_staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_drawers" ADD CONSTRAINT "cash_drawers_closed_staff_id_staff_members_id_fk" FOREIGN KEY ("closed_staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_drawer_id_cash_drawers_id_fk" FOREIGN KEY ("drawer_id") REFERENCES "public"."cash_drawers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_staff_id_staff_members_id_fk" FOREIGN KEY ("staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "cash_drawers_tenant_idx" ON "cash_drawers" USING btree ("tenant_id");
  CREATE INDEX "cash_drawers_outlet_idx" ON "cash_drawers" USING btree ("outlet_id");
  CREATE UNIQUE INDEX "cash_drawers_open_key_idx" ON "cash_drawers" USING btree ("open_key");
  CREATE INDEX "cash_drawers_opened_at_idx" ON "cash_drawers" USING btree ("opened_at");
  CREATE INDEX "cash_drawers_opened_staff_idx" ON "cash_drawers" USING btree ("opened_staff_id");
  CREATE INDEX "cash_drawers_closed_staff_idx" ON "cash_drawers" USING btree ("closed_staff_id");
  CREATE INDEX "cash_drawers_updated_at_idx" ON "cash_drawers" USING btree ("updated_at");
  CREATE INDEX "cash_drawers_created_at_idx" ON "cash_drawers" USING btree ("created_at");
  CREATE INDEX "cash_movements_tenant_idx" ON "cash_movements" USING btree ("tenant_id");
  CREATE INDEX "cash_movements_outlet_idx" ON "cash_movements" USING btree ("outlet_id");
  CREATE INDEX "cash_movements_drawer_idx" ON "cash_movements" USING btree ("drawer_id");
  CREATE INDEX "cash_movements_staff_idx" ON "cash_movements" USING btree ("staff_id");
  CREATE INDEX "cash_movements_updated_at_idx" ON "cash_movements" USING btree ("updated_at");
  CREATE INDEX "cash_movements_created_at_idx" ON "cash_movements" USING btree ("created_at");
  ALTER TABLE "payments" ADD CONSTRAINT "payments_drawer_id_cash_drawers_id_fk" FOREIGN KEY ("drawer_id") REFERENCES "public"."cash_drawers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cash_drawers_fk" FOREIGN KEY ("cash_drawers_id") REFERENCES "public"."cash_drawers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cash_movements_fk" FOREIGN KEY ("cash_movements_id") REFERENCES "public"."cash_movements"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payments_drawer_idx" ON "payments" USING btree ("drawer_id");
  CREATE INDEX "payload_locked_documents_rels_cash_drawers_id_idx" ON "payload_locked_documents_rels" USING btree ("cash_drawers_id");
  CREATE INDEX "payload_locked_documents_rels_cash_movements_id_idx" ON "payload_locked_documents_rels" USING btree ("cash_movements_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_drawers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "cash_movements" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "cash_drawers" CASCADE;
  DROP TABLE "cash_movements" CASCADE;
  ALTER TABLE "payments" DROP CONSTRAINT "payments_drawer_id_cash_drawers_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_cash_drawers_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_cash_movements_fk";
  
  DROP INDEX "payments_drawer_idx";
  DROP INDEX "payload_locked_documents_rels_cash_drawers_id_idx";
  DROP INDEX "payload_locked_documents_rels_cash_movements_id_idx";
  ALTER TABLE "payments" DROP COLUMN "drawer_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "cash_drawers_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "cash_movements_id";
  DROP TYPE "public"."enum_cash_drawers_status";
  DROP TYPE "public"."enum_cash_movements_kind";`)
}
