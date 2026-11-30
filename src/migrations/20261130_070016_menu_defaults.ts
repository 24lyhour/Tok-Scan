import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_organizations_menu_language" AS ENUM('en', 'km', 'zh');
  ALTER TABLE "organizations" ADD COLUMN "menu_language" "enum_organizations_menu_language" DEFAULT 'en';
  ALTER TABLE "organizations" ADD COLUMN "menu_show_khr" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP COLUMN "menu_language";
  ALTER TABLE "organizations" DROP COLUMN "menu_show_khr";
  DROP TYPE "public"."enum_organizations_menu_language";`)
}
