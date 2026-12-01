import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Floor plan (Module 10, guide p.15): each table's shape, which way it faces, and its position on
 * the plan.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
     await db.execute(sql`
   CREATE TYPE "public"."enum_tables_shape" AS ENUM('square', 'round', 'long', 'oval', 'booth', 'bar');
  ALTER TABLE "tables" ADD COLUMN "shape" "enum_tables_shape" DEFAULT 'square';
  ALTER TABLE "tables" ADD COLUMN "rotation" numeric DEFAULT 0;
  ALTER TABLE "tables" ADD COLUMN "floor_x" numeric;
  ALTER TABLE "tables" ADD COLUMN "floor_y" numeric;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
     await db.execute(sql`
   ALTER TABLE "tables" DROP COLUMN "shape";
  ALTER TABLE "tables" DROP COLUMN "rotation";
  ALTER TABLE "tables" DROP COLUMN "floor_x";
  ALTER TABLE "tables" DROP COLUMN "floor_y";
  DROP TYPE "public"."enum_tables_shape";`)
}
