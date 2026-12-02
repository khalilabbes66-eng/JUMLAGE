# JUMLAGE security and publication

## Trust boundaries

- PostgreSQL has no published local port. Hosted database connections use the Supabase session pooler with verified TLS. Use a dedicated database role and the [Supabase ACL script](../infrastructure/directus/supabase-acl.sql). Keep Supabase's Data API disabled even after applying the ACL.
- Directus Public remains unprivileged. The frontend uses a separate high-entropy delivery token on its server. The delivery extension queries only approved views and returns a fixed set of fields. It excludes S3 keys, file disk names, internal rights evidence, usernames and any draft copy.
- Directus upload storage is private. The Astro file route validates the locale and approval-record UUID. For each request Directus checks current eligibility and an eligible reference in that locale before streaming. Raw `/assets/<file-id>` and bucket URLs stay private. Do not assign a private institutional upload as Directus public login branding.
- HTML and publication-controlled assets use `Cache-Control: private, no-store`. An outage returns a temporary 503 with safe empty components. Revocation denies future requests. Copies that a visitor previously downloaded cannot be recalled.
- CMS rich-text is converted to plain text before rendering. Astro escapes the result. Inline asset delivery allows known raster image types only, and other supported files are downloaded as attachments with MIME sniffing disabled.

## Directus roles

The built-in Administrator manages the schema, infrastructure, user accounts and policy. Assign each person a separate account and enable MFA.

The **JUMLAGE Editor** role manages editorial records, translations, files and associations. The coordinator records institutional approval in Directus and publishes or withdraws each language directly. Provisioning checks readiness version 19 before updating grants.

The hook guards stable identifiers, translation ownership and foreign-key selectors. Editors can remove junction rows and archive content. System settings, schema, policies, credentials and language availability are reserved for the technical administrator.

The database makes granted or published translations immutable except for workflow-state changes. Withdraw the approval before changing the revision, including the entries of an approved gallery. Delivery requires both `published` and `granted`. The delivery extension fails closed when the editor guard is absent.

The isolated draft preview uses separate browser and service credentials. Astro checks HTTP Basic authentication on loopback before requesting draft data, and Directus serves it only with an explicitly enabled preview mode and separate token. Review responses are private and uncached. Keep the mode and both preview secrets out of hosted environments.

Frontend delivery failures log a category and, when available, an upstream HTTP status in server logs. The error page remains generic and uncached. Request headers, delivery credentials and Directus response bodies stay out of those diagnostics.

## Credentials and operations

Keep all values in ignored local environment files or private provider settings. The Astro environment receives only the delivery token and origin. It receives no Directus administrator token, database password or S3 key. Use separate passwords for the database, Directus admin, and session signing. If an environment value is displayed outside its intended secret store, identify and rotate it before hosted use.

Before production, approve the provider terms and data residency, enable protected previews, test credentials and file rights, and confirm a recovery drill. See [deployment](DEPLOYMENT.md) and [backup and restore](BACKUP_RESTORE.md).
