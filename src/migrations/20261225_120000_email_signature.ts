import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** Editable signature for partner emails. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE "email_signature" (
      "id"           serial PRIMARY KEY NOT NULL,
      "name"         varchar,
      "role"         varchar,
      "organisation" varchar DEFAULT 'International Center for Youth Empowerment Cooperation',
      "phone"        varchar,
      "email"        varchar DEFAULT 'projects.icyec@gmail.com',
      "website"      varchar DEFAULT 'https://ic-yec.com',
      "instagram"    varchar DEFAULT 'https://www.instagram.com/ic.yec/',
      "facebook"     varchar DEFAULT 'https://www.facebook.com/p/IC-YEC-100079584873064/',
      "linkedin"     varchar DEFAULT 'https://www.linkedin.com/company/ic-yec/',
      "updated_at"   timestamp(3) with time zone,
      "created_at"   timestamp(3) with time zone
    );
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE "email_signature";`)
}
