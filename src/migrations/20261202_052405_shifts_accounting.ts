import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_outlets_shift_mode" AS ENUM('restaurant', 'own');
  CREATE TABLE "organizations_shifts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"starts" varchar NOT NULL,
  	"ends" varchar NOT NULL,
  	"active" boolean DEFAULT true
  );
  
  CREATE TABLE "outlets_shifts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"starts" varchar NOT NULL,
  	"ends" varchar NOT NULL,
  	"active" boolean DEFAULT true
  );
  
  ALTER TABLE "organizations" ADD COLUMN "accounts_clearing" varchar DEFAULT '1200';
  ALTER TABLE "organizations" ADD COLUMN "accounts_sales" varchar DEFAULT '4000';
  ALTER TABLE "organizations" ADD COLUMN "accounts_service_charge" varchar DEFAULT '4100';
  ALTER TABLE "organizations" ADD COLUMN "accounts_vat" varchar DEFAULT '2100';
  ALTER TABLE "outlets" ADD COLUMN "shift_mode" "enum_outlets_shift_mode" DEFAULT 'restaurant';
  ALTER TABLE "orders" ADD COLUMN "business_day" varchar;
  ALTER TABLE "orders" ADD COLUMN "shift_key" varchar;
  ALTER TABLE "orders" ADD COLUMN "shift_name" varchar;
  ALTER TABLE "organizations_shifts" ADD CONSTRAINT "organizations_shifts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "outlets_shifts" ADD CONSTRAINT "outlets_shifts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."outlets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "organizations_shifts_order_idx" ON "organizations_shifts" USING btree ("_order");
  CREATE INDEX "organizations_shifts_parent_id_idx" ON "organizations_shifts" USING btree ("_parent_id");
  CREATE INDEX "outlets_shifts_order_idx" ON "outlets_shifts" USING btree ("_order");
  CREATE INDEX "outlets_shifts_parent_id_idx" ON "outlets_shifts" USING btree ("_parent_id");
  CREATE INDEX "orders_business_day_idx" ON "orders" USING btree ("business_day");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations_shifts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "outlets_shifts" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "organizations_shifts" CASCADE;
  DROP TABLE "outlets_shifts" CASCADE;
  DROP INDEX "orders_business_day_idx";
  ALTER TABLE "organizations" DROP COLUMN "accounts_clearing";
  ALTER TABLE "organizations" DROP COLUMN "accounts_sales";
  ALTER TABLE "organizations" DROP COLUMN "accounts_service_charge";
  ALTER TABLE "organizations" DROP COLUMN "accounts_vat";
  ALTER TABLE "outlets" DROP COLUMN "shift_mode";
  ALTER TABLE "orders" DROP COLUMN "business_day";
  ALTER TABLE "orders" DROP COLUMN "shift_key";
  ALTER TABLE "orders" DROP COLUMN "shift_name";
  DROP TYPE "public"."enum_outlets_shift_mode";`)
}
