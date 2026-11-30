import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_categories_status" AS ENUM('active', 'hidden');
  ALTER TABLE "categories" ADD COLUMN "status" "enum_categories_status" DEFAULT 'active';
  CREATE INDEX "categories_status_idx" ON "categories" USING btree ("status");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "categories_status_idx";
  ALTER TABLE "categories" DROP COLUMN "status";
  DROP TYPE "public"."enum_categories_status";`)
}
