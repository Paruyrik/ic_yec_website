import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Partner management: private contact details on partners, email templates and
 * a history of sent emails. Partners that already exist stay on the website.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "partners" ADD COLUMN "show_on_website" boolean DEFAULT false;
    ALTER TABLE "partners" ADD COLUMN "do_not_email" boolean DEFAULT false;
    ALTER TABLE "partners" ADD COLUMN "country" varchar;
    ALTER TABLE "partners" ADD COLUMN "oid" varchar;
    ALTER TABLE "partners" ADD COLUMN "pif_date" timestamp(3) with time zone;
    ALTER TABLE "partners" ADD COLUMN "pif_id" integer;
    ALTER TABLE "partners" ADD COLUMN "notes" varchar;
    ALTER TABLE "partners" ALTER COLUMN "type" SET DEFAULT 'partner';
    ALTER TABLE "partners" ADD CONSTRAINT "partners_pif_id_documents_id_fk"
      FOREIGN KEY ("pif_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;
    CREATE INDEX "partners_pif_idx" ON "partners" USING btree ("pif_id");
    UPDATE "partners" SET "show_on_website" = true;
  `)

  await db.execute(sql`
    CREATE TABLE "partners_contacts" (
      "_order"     integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id"         varchar PRIMARY KEY NOT NULL,
      "first_name" varchar NOT NULL,
      "last_name"  varchar,
      "email"      varchar NOT NULL,
      "role"       varchar
    );
    ALTER TABLE "partners_contacts" ADD CONSTRAINT "partners_contacts_parent_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."partners"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX "partners_contacts_order_idx" ON "partners_contacts" USING btree ("_order");
    CREATE INDEX "partners_contacts_parent_id_idx" ON "partners_contacts" USING btree ("_parent_id");
  `)

  await db.execute(sql`
    CREATE TABLE "partner_email_templates" (
      "id"         serial PRIMARY KEY NOT NULL,
      "name"       varchar NOT NULL,
      "subject"    varchar NOT NULL,
      "body"       varchar NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
    CREATE INDEX "partner_email_templates_updated_at_idx" ON "partner_email_templates" USING btree ("updated_at");
    CREATE INDEX "partner_email_templates_created_at_idx" ON "partner_email_templates" USING btree ("created_at");
  `)

  await db.execute(sql`
    CREATE TYPE "public"."enum_partner_emails_status" AS ENUM('sending', 'sent', 'failed');
    CREATE TABLE "partner_emails" (
      "id"              serial PRIMARY KEY NOT NULL,
      "to"              varchar NOT NULL,
      "contact_name"    varchar,
      "organisation"    varchar,
      "subject"         varchar NOT NULL,
      "body"            varchar NOT NULL,
      "attachment_name" varchar,
      "status"          "enum_partner_emails_status" NOT NULL,
      "error"           varchar,
      "partner_id"      integer,
      "sent_by"         varchar,
      "sent_at"         timestamp(3) with time zone NOT NULL,
      "dedupe_key"      varchar NOT NULL,
      "updated_at"      timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at"      timestamp(3) with time zone DEFAULT now() NOT NULL
    );
    ALTER TABLE "partner_emails" ADD CONSTRAINT "partner_emails_partner_id_partners_id_fk"
      FOREIGN KEY ("partner_id") REFERENCES "public"."partners"("id") ON DELETE set null ON UPDATE no action;
    CREATE INDEX "partner_emails_partner_idx" ON "partner_emails" USING btree ("partner_id");
    CREATE INDEX "partner_emails_sent_at_idx" ON "partner_emails" USING btree ("sent_at");
    CREATE UNIQUE INDEX "partner_emails_dedupe_key_idx" ON "partner_emails" USING btree ("dedupe_key");
    CREATE INDEX "partner_emails_updated_at_idx" ON "partner_emails" USING btree ("updated_at");
    CREATE INDEX "partner_emails_created_at_idx" ON "partner_emails" USING btree ("created_at");
  `)

  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "partner_email_templates_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "partner_emails_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_partner_email_templates_fk"
      FOREIGN KEY ("partner_email_templates_id") REFERENCES "public"."partner_email_templates"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_partner_emails_fk"
      FOREIGN KEY ("partner_emails_id") REFERENCES "public"."partner_emails"("id") ON DELETE cascade ON UPDATE no action;
    CREATE INDEX "payload_locked_documents_rels_partner_email_templates_id_idx"
      ON "payload_locked_documents_rels" USING btree ("partner_email_templates_id");
    CREATE INDEX "payload_locked_documents_rels_partner_emails_id_idx"
      ON "payload_locked_documents_rels" USING btree ("partner_emails_id");
  `)

  const templates = [
    {
      name: 'Happy New Year',
      subject: 'Happy New Year, {{firstName}}!',
      body: `Dear {{firstName}},

Happy New Year from all of us at IC-YEC!

Thank you for the time and energy you and {{organisation}} put into working with young people. We wish you and your team a healthy and joyful year, and we hope to do something good together in the months ahead.

Warm wishes from Armenia,
{{senderName}}
IC-YEC`,
    },
    {
      name: 'Ask for a PIF',
      subject: 'PIF from {{organisation}} for "{{project}}"',
      body: `Dear {{firstName}},

I hope you are doing well.

We are preparing the application for our next project, "{{project}}", and we would be happy to have {{organisation}} as a partner.

Could you please send us your up-to-date PIF (Partner Identification Form), including your OID number, by {{deadline}}?

If you have any questions about the project, just reply to this email.

Best regards,
{{senderName}}
IC-YEC`,
    },
    {
      name: 'New project',
      subject: 'New project: {{project}}',
      body: `Dear {{firstName}},

I hope all is well with you and everyone at {{organisation}}.

We have a new project coming up and I wanted to tell you about it personally. It is called "{{project}}" and takes place in {{place}}, {{dates}}.

You can read more here: {{link}}

Would {{organisation}} like to take part? Let me know by {{deadline}} and I will send you the next steps.

Best regards,
{{senderName}}
IC-YEC`,
    },
  ]
  for (const t of templates) {
    await db.execute(sql`
      INSERT INTO "partner_email_templates" ("name", "subject", "body")
      VALUES (${t.name}, ${t.subject}, ${t.body});
    `)
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "partner_email_templates_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "partner_emails_id";
    DROP TABLE IF EXISTS "partner_emails";
    DROP TYPE IF EXISTS "public"."enum_partner_emails_status";
    DROP TABLE IF EXISTS "partner_email_templates";
    DROP TABLE IF EXISTS "partners_contacts";
    ALTER TABLE "partners" ALTER COLUMN "type" DROP DEFAULT;
    ALTER TABLE "partners" DROP COLUMN IF EXISTS "show_on_website";
    ALTER TABLE "partners" DROP COLUMN IF EXISTS "do_not_email";
    ALTER TABLE "partners" DROP COLUMN IF EXISTS "country";
    ALTER TABLE "partners" DROP COLUMN IF EXISTS "oid";
    ALTER TABLE "partners" DROP COLUMN IF EXISTS "pif_date";
    ALTER TABLE "partners" DROP COLUMN IF EXISTS "pif_id";
    ALTER TABLE "partners" DROP COLUMN IF EXISTS "notes";
  `)
}
