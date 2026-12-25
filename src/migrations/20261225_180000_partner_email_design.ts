import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The text the "New project" template started with, minus what the design now shows
const PROJECT_LINK = '\n\nYou can read more here: {{link}}'

const DESIGNS = [
  {
    name: 'Happy New Year', picture: 'fireworks', color: '#1C1947', headline: 'Happy New Year, {{organisation}}!',
    details: null, buttonLabel: null, buttonLink: null,
  },
  {
    name: 'Ask for a PIF', picture: 'documents', color: '#1F5FA8', headline: 'Let’s apply together',
    details: 'Project: {{project}}\nWhat we need: Your PIF with the OID number\nPlease send by: {{deadline}}', buttonLabel: null, buttonLink: null,
  },
  {
    name: 'New project', picture: 'routes', color: '#3D3785', headline: '{{project}}',
    details: 'Where: {{place}}\nWhen: {{dates}}\nReply by: {{deadline}}', buttonLabel: 'Read about the project', buttonLink: '{{link}}',
  },
]

const TEMPLATES = [
  {
    name: 'Invite to a meeting', picture: 'calendar', color: '#8E2F5C', headline: 'Let’s meet and plan',
    subject: 'Meeting about "{{project}}"',
    body: `Dear {{firstName}},

I hope you are doing well.

We would like to invite you and your team at {{organisation}} to an online meeting about "{{project}}".

We will talk about:
- the idea and the programme
- who does what
- the next steps and dates

If the time does not suit you, just reply and we will find another one.

Best regards,
{{senderName}}
IC-YEC`,
    details: 'Date: {{date}}\nTime: {{time}} (Yerevan time)', buttonLabel: 'Join the meeting', buttonLink: '{{meetingLink}}',
  },
  {
    name: 'Thank you after a project', picture: 'heart', color: '#1B5E6B', headline: 'Thank you, {{organisation}}!',
    subject: 'Thank you for "{{project}}"',
    body: `Dear {{firstName}},

"{{project}}" is over, and we want to thank you and everyone at {{organisation}} for making it happen with us.

It was a pleasure to work with you and with the young people you brought along. We would be glad to do another project together.

Warm regards,
{{senderName}}
IC-YEC`,
    details: null, buttonLabel: null, buttonLink: null,
  },
  {
    name: 'Help us find participants', picture: 'people', color: '#2C6A4C', headline: 'Know someone who should go?',
    subject: 'Looking for participants: {{project}}',
    body: `Dear {{firstName}},

We are looking for young people to join "{{project}}", and we thought of {{organisation}}.

Could you please share the open call with your young people? Everything they need to know is on the page below, and they can apply there too.

Thank you for your help!

Best regards,
{{senderName}}
IC-YEC`,
    details: 'Where: {{place}}\nWhen: {{dates}}\nApply by: {{deadline}}', buttonLabel: 'See the open call', buttonLink: '{{link}}',
  },
]

/** Designed partner emails: banner, key details and button, with a design for every starting template. */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TYPE "public"."enum_partner_email_templates_design_style" AS ENUM('plain', 'designed');
    CREATE TYPE "public"."enum_partner_email_templates_design_picture"
      AS ENUM('none', 'fireworks', 'routes', 'rings', 'documents', 'calendar', 'heart', 'people', 'own');
    ALTER TABLE "partner_email_templates"
      ADD COLUMN "design_style" "enum_partner_email_templates_design_style" DEFAULT 'plain' NOT NULL,
      ADD COLUMN "design_headline" varchar,
      ADD COLUMN "design_picture" "enum_partner_email_templates_design_picture" DEFAULT 'none',
      ADD COLUMN "design_image_url" varchar,
      ADD COLUMN "design_color" varchar DEFAULT '#3D3785',
      ADD COLUMN "design_details" varchar,
      ADD COLUMN "design_button_label" varchar,
      ADD COLUMN "design_button_link" varchar;
    ALTER TABLE "partner_emails" ADD COLUMN "design" jsonb;
  `)

  for (const t of DESIGNS) {
    await db.execute(sql`
      UPDATE "partner_email_templates" SET
        "design_style" = 'designed', "design_picture" = ${t.picture}::"enum_partner_email_templates_design_picture",
        "design_color" = ${t.color}, "design_headline" = ${t.headline}, "design_details" = ${t.details},
        "design_button_label" = ${t.buttonLabel}, "design_button_link" = ${t.buttonLink}
      WHERE "name" = ${t.name};
    `)
  }
  // The button shows the link now. Nothing changes where the sentence was already edited.
  await db.execute(sql`
    UPDATE "partner_email_templates" SET "body" = replace("body", ${PROJECT_LINK}, '') WHERE "name" = 'New project';
  `)
  for (const t of TEMPLATES) {
    await db.execute(sql`
      INSERT INTO "partner_email_templates"
        ("name", "subject", "body", "design_style", "design_picture", "design_color", "design_headline", "design_details", "design_button_label", "design_button_link")
      VALUES (${t.name}, ${t.subject}, ${t.body}, 'designed', ${t.picture}::"enum_partner_email_templates_design_picture",
        ${t.color}, ${t.headline}, ${t.details}, ${t.buttonLabel}, ${t.buttonLink});
    `)
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const t of TEMPLATES) {
    await db.execute(sql`DELETE FROM "partner_email_templates" WHERE "name" = ${t.name} AND "body" = ${t.body};`)
  }
  await db.execute(sql`
    ALTER TABLE "partner_emails" DROP COLUMN "design";
    ALTER TABLE "partner_email_templates"
      DROP COLUMN "design_style", DROP COLUMN "design_headline", DROP COLUMN "design_picture", DROP COLUMN "design_image_url",
      DROP COLUMN "design_color", DROP COLUMN "design_details", DROP COLUMN "design_button_label", DROP COLUMN "design_button_link";
    DROP TYPE "public"."enum_partner_email_templates_design_picture";
    DROP TYPE "public"."enum_partner_email_templates_design_style";
  `)
}
