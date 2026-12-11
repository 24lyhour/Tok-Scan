import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_exchange_rates_source" AS ENUM('manual', 'market');
  CREATE TABLE "exchange_rates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"outlet_id" integer NOT NULL,
  	"rate" numeric NOT NULL,
  	"active_from" timestamp(3) with time zone NOT NULL,
  	"source" "enum_exchange_rates_source" DEFAULT 'manual' NOT NULL,
  	"market_rate" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "exchange_rates_id" integer;
  ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_tenant_id_organizations_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "exchange_rates" ADD CONSTRAINT "exchange_rates_outlet_id_outlets_id_fk" FOREIGN KEY ("outlet_id") REFERENCES "public"."outlets"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "exchange_rates_tenant_idx" ON "exchange_rates" USING btree ("tenant_id");
  CREATE INDEX "exchange_rates_outlet_idx" ON "exchange_rates" USING btree ("outlet_id");
  CREATE INDEX "exchange_rates_active_from_idx" ON "exchange_rates" USING btree ("active_from");
  CREATE INDEX "exchange_rates_updated_at_idx" ON "exchange_rates" USING btree ("updated_at");
  CREATE INDEX "exchange_rates_created_at_idx" ON "exchange_rates" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_exchange_rates_fk" FOREIGN KEY ("exchange_rates_id") REFERENCES "public"."exchange_rates"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_exchange_rates_id_idx" ON "payload_locked_documents_rels" USING btree ("exchange_rates_id");`)
  // Data: every branch starts its list with the rate it uses today (in use from now on)
  await db.execute(sql`
   INSERT INTO "exchange_rates" ("tenant_id", "outlet_id", "rate", "active_from", "source")
   SELECT "tenant_id", "id", COALESCE("currency_exchange_rate", 4100), now(), 'manual'
   FROM "outlets";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "exchange_rates" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "exchange_rates" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_exchange_rates_fk";
  
  DROP INDEX "payload_locked_documents_rels_exchange_rates_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "exchange_rates_id";
  DROP TYPE "public"."enum_exchange_rates_source";`)
}
