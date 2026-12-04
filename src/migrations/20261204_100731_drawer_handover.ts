import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_drawers" ADD COLUMN "handed_to" varchar;
  ALTER TABLE "cash_drawers" ADD COLUMN "handed_to_staff_id" integer;
  ALTER TABLE "cash_drawers" ADD COLUMN "continued_from_id" integer;
  ALTER TABLE "cash_drawers" ADD COLUMN "continued_from_by" varchar;
  ALTER TABLE "cash_drawers" ADD CONSTRAINT "cash_drawers_handed_to_staff_id_staff_members_id_fk" FOREIGN KEY ("handed_to_staff_id") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "cash_drawers" ADD CONSTRAINT "cash_drawers_continued_from_id_cash_drawers_id_fk" FOREIGN KEY ("continued_from_id") REFERENCES "public"."cash_drawers"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "cash_drawers_handed_to_staff_idx" ON "cash_drawers" USING btree ("handed_to_staff_id");
  CREATE INDEX "cash_drawers_continued_from_idx" ON "cash_drawers" USING btree ("continued_from_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cash_drawers" DROP CONSTRAINT "cash_drawers_handed_to_staff_id_staff_members_id_fk";
  
  ALTER TABLE "cash_drawers" DROP CONSTRAINT "cash_drawers_continued_from_id_cash_drawers_id_fk";
  
  DROP INDEX "cash_drawers_handed_to_staff_idx";
  DROP INDEX "cash_drawers_continued_from_idx";
  ALTER TABLE "cash_drawers" DROP COLUMN "handed_to";
  ALTER TABLE "cash_drawers" DROP COLUMN "handed_to_staff_id";
  ALTER TABLE "cash_drawers" DROP COLUMN "continued_from_id";
  ALTER TABLE "cash_drawers" DROP COLUMN "continued_from_by";`)
}
