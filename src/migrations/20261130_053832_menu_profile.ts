import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" ADD COLUMN "cover_id" integer;
  ALTER TABLE "organizations" ADD COLUMN "description_en" varchar;
  ALTER TABLE "organizations" ADD COLUMN "description_km" varchar;
  ALTER TABLE "organizations" ADD COLUMN "description_zh" varchar;
  ALTER TABLE "organizations" ADD COLUMN "social_facebook" varchar;
  ALTER TABLE "organizations" ADD COLUMN "social_instagram" varchar;
  ALTER TABLE "organizations" ADD COLUMN "social_tiktok" varchar;
  ALTER TABLE "organizations" ADD COLUMN "social_telegram" varchar;
  ALTER TABLE "outlets" ADD COLUMN "wifi_name" varchar;
  ALTER TABLE "outlets" ADD COLUMN "wifi_password" varchar;
  ALTER TABLE "outlets" ADD COLUMN "wifi_show_on_menu" boolean DEFAULT true;
  ALTER TABLE "organizations" ADD CONSTRAINT "organizations_cover_id_media_id_fk" FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "organizations_cover_idx" ON "organizations" USING btree ("cover_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "organizations" DROP CONSTRAINT "organizations_cover_id_media_id_fk";
  
  DROP INDEX "organizations_cover_idx";
  ALTER TABLE "organizations" DROP COLUMN "cover_id";
  ALTER TABLE "organizations" DROP COLUMN "description_en";
  ALTER TABLE "organizations" DROP COLUMN "description_km";
  ALTER TABLE "organizations" DROP COLUMN "description_zh";
  ALTER TABLE "organizations" DROP COLUMN "social_facebook";
  ALTER TABLE "organizations" DROP COLUMN "social_instagram";
  ALTER TABLE "organizations" DROP COLUMN "social_tiktok";
  ALTER TABLE "organizations" DROP COLUMN "social_telegram";
  ALTER TABLE "outlets" DROP COLUMN "wifi_name";
  ALTER TABLE "outlets" DROP COLUMN "wifi_password";
  ALTER TABLE "outlets" DROP COLUMN "wifi_show_on_menu";`)
}
