import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Instagram reels (link, optional cover, caption) on posts and projects.
 * Additive only: two new array tables.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const parent of ['posts', 'projects'] as const) {
    const t = `${parent}_reels`
    await db.execute(sql.raw(`
      CREATE TABLE IF NOT EXISTS "${t}" (
        "_order"     integer NOT NULL,
        "_parent_id" integer NOT NULL,
        "id"         varchar PRIMARY KEY NOT NULL,
        "url"        varchar NOT NULL,
        "cover_id"   integer,
        "caption"    varchar
      );

      DO $$ BEGIN
        ALTER TABLE "${t}" ADD CONSTRAINT "${t}_cover_id_media_id_fk"
          FOREIGN KEY ("cover_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      DO $$ BEGIN
        ALTER TABLE "${t}" ADD CONSTRAINT "${t}_parent_id_fk"
          FOREIGN KEY ("_parent_id") REFERENCES "public"."${parent}"("id") ON DELETE cascade ON UPDATE no action;
      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

      CREATE INDEX IF NOT EXISTS "${t}_order_idx"     ON "${t}" USING btree ("_order");
      CREATE INDEX IF NOT EXISTS "${t}_parent_id_idx" ON "${t}" USING btree ("_parent_id");
      CREATE INDEX IF NOT EXISTS "${t}_cover_idx"     ON "${t}" USING btree ("cover_id");
    `))
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE IF EXISTS "posts_reels";`)
  await db.execute(sql`DROP TABLE IF EXISTS "projects_reels";`)
}
