import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tables" ADD COLUMN "menu_id" integer;
  ALTER TABLE "tables" ADD CONSTRAINT "tables_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tables_menu_idx" ON "tables" USING btree ("menu_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tables" DROP CONSTRAINT "tables_menu_id_menus_id_fk";
  
  DROP INDEX "tables_menu_idx";
  ALTER TABLE "tables" DROP COLUMN "menu_id";`)
}
