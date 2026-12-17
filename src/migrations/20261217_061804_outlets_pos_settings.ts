import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlets" ADD COLUMN "auto_print_receipt" boolean DEFAULT false;
  ALTER TABLE "outlets" ADD COLUMN "offline_auto_sync" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "outlets" DROP COLUMN "auto_print_receipt";
  ALTER TABLE "outlets" DROP COLUMN "offline_auto_sync";`)
}
