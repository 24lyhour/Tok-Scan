import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tokscan_billing" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"aba_merchant_id" varchar,
  	"aba_api_key" varchar,
  	"aba_sandbox" boolean DEFAULT true,
  	"aba_active" boolean DEFAULT false,
  	"checked_at" timestamp(3) with time zone,
  	"check_ok" boolean,
  	"check_message" varchar,
  	"bank_transfer" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "tokscan_billing" CASCADE;`)
}
