# JUMLAGE security and publication

## Trust boundaries

- PostgreSQL has no published local port. Hosted database connections use the Supabase session pooler with verified TLS. Use a dedicated database role and the [Supabase ACL script](../infrastructure/directus/supabase-acl.sql). Keep Supabase's Data API disabled even after applying the ACL.
- Directus Public remains unprivileged. The frontend uses a separate high-entropy delivery token on its server. The delivery extension queries only approved views and returns a fixed set of fields. It excludes S3 keys, file disk names, internal rights evidence, usernames and any draft copy.
- Directus upload storage is private. The Astro file route validates the locale and approval-record UUID. For each request Directus checks current eligibility and an eligible reference in that locale before streaming. Raw `/assets/<file-id>` and bucket URLs stay private. Do not assign a private institutional upload as Directus public login branding.
- HTML and publication-controlled assets use `Cache-Control: private, no-store`. An outage returns a temporary 503 with safe empty components. Revocation denies future requests. Copies that a visitor previously downloaded cannot be recalled.
- CMS rich-text is converted to plain text before rendering. Astro escapes the result. Inline asset delivery allows known raster image types only, and other supported files are downloaded as attachments with MIME sniffing disabled.

## Directus roles

The built-in Administrator can approve, publish, withdraw, manage rights and users, and maintain shared metadata. Strong separate passwords and MFA are appropriate for its two critical uses. Use administrator access for schema or review work only.

The **JUMLAGE Editor** role uses action-level Core grants, with a Directus write hook enforcing ownership, state, and nested mutation rules. Editors can create shared records, upload files, and create or update draft translations and file-approval records. They can submit translations for review. Provisioning checks that the hook is loaded before granting writes.

The hook denies non-admin approval, publication, deletion, changes to an existing shared parent outside translation operations, updates to approved or archived revisions, changes to a translation's parent or language, and nested writes through foreign-key selectors. Junction maintenance, language availability and site settings remain administrator functions. Editors can read shared private records and the private file library for their editorial work. Grant the role only to trusted institutional editors.

The database makes content bearing a grant or a published status immutable except for workflow-state changes. An administrator withdraws the approval before modifying that revision. The database also requires the `published` and `granted` pair. The delivery extension fails closed when the editor guard is absent. Keep both extensions enabled and repeat the permission and file-access tests after upgrades.

## Credentials and operations

Keep all values in ignored local environment files or private provider settings. The Astro environment receives only the delivery token and origin. It receives no Directus administrator token, database password or S3 key. Use separate passwords for the database, Directus admin, and session signing. If an environment value is displayed outside its intended secret store, identify and rotate it before hosted use.

Before production, approve the provider terms and data residency, enable protected previews, test credentials and file rights, and confirm a recovery drill. See [deployment](DEPLOYMENT.md) and [backup and restore](BACKUP_RESTORE.md).
