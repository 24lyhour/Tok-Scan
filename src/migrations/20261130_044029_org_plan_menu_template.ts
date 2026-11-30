import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_organizations_menu_template" AS ENUM('pure-elegance', 'maison-luxe', 'minimal-atelier', 'rustic-harvest', 'urban-bites', 'grand-hospitality');
  CREATE TYPE "public"."enum_organizations_plan" AS ENUM('trial', 'starter', 'growth', 'premium', 'chain');
  ALTER TABLE "organizations" ADD COLUMN "menu_template" "enum_organizations_menu_template" DEFAULT 'pure-elegance';
  ALTER TABLE "organizations" ADD COLUMN "plan" "enum_organizations_plan" DEFAULT 'trial';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP COLUMN "menu_template";
  ALTER TABLE "organizations" DROP COLUMN "plan";
  DROP TYPE "public"."enum_organizations_menu_template";
  DROP TYPE "public"."enum_organizations_plan";`)
}
