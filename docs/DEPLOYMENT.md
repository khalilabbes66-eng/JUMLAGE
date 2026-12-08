# JUMLAGE deployment

For the static release, use the [static rollout and rollback order](STATIC_ARCHITECTURE.md#release-and-rollback) and [GitHub CMS setup](GITHUB_CMS_SETUP.md). The baseline instructions below document the retained Directus infrastructure and earlier releases.

Use the owner's configured author and committer identity. Verify the new commit's GitHub attribution and the protected preview's Vercel result before advancing `main`. After production deployment, check both language homepages, the build log and the commit behind `jumlage.vercel.app`. A blocked deployment requires diagnosing the account or project settings before another release attempt. [Git identity and Vercel troubleshooting](GITHUB_CMS_SETUP.md#5-identifier-un-déploiement-bloqué)

The prepared target uses Astro SSR on Vercel, a Directus Docker image on Render, and one dedicated Supabase project for PostgreSQL and a private Storage bucket. The repository contains provider configuration only. A production deployment requires explicit approval and access to the accounts below.

V1.9 has a separate isolated rehearsal. The production instructions and acceptance history below describe the earlier baseline. Use the [V1.9 migration and rehearsal instructions](BACKEND.md#v19-isolated-rehearsal) during the approved stabilization phase. Production issues are tracked separately. [Known issues](KNOWN_ISSUES.md)

Use the [stabilization release sequence](PRODUCTION_STABILIZATION.md#release-sequence) for the V1.9 upgrade. The hosted `smoke.mjs --editorial-only` flow uses draft and review states. The full smoke test requires isolated loopback Directus.

## Free-tier eligibility and availability

- Render Free web services can sleep and have ephemeral local storage. Render advises against using free instances for production. Directus stores its records and uploads outside Render. [Render Free](https://render.com/docs/free)
- Supabase Free projects can pause after one week of inactivity. Current free quotas include 500 MB of database storage and 1 GB of file storage. Retain independent backups. [Supabase plans](https://supabase.com/pricing)
- Confirm that this institutional use qualifies for Vercel Hobby under the account and terms before importing the repository. If it does not qualify, the requested combination cannot be delivered as a compliant zero-cost production service. [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- Directus Core has 25 collection slots and three seats. JUMLAGE uses all 25 table-backed slots. Use one real account per administrator or editor. [Directus plans](https://directus.com/pricing)

These conditions allow a zero-cost pilot where eligible. They provide neither uninterrupted service nor a production availability guarantee.

## 1. Provision Supabase

1. Create a **dedicated Free project** in the chosen region and retain its database credentials privately. In **Settings → Data API** or the project's API integration settings, disable the Data API. Directus owns its application tables in `public`. The public schema must stay off PostgREST and GraphQL exposure.
2. Use an application-specific login that owns the JUMLAGE tables. In a TLS-verified `psql` session as the project database administrator, create `jumlage_cms` with login, set a long password through `\password jumlage_cms`, and grant `CONNECT, CREATE` on database `postgres` and `USAGE, CREATE` on schema `public`. It needs DDL for Directus bootstrap and the private delivery schema, but no superuser or platform role. Use the Supabase **Connect → Session pooler** host on port 5432 for an IPv4-compatible connection. Use the application role as the pooler username with the required `.PROJECT_REF` suffix. Download the provider database CA from the connection settings. [Supabase database connections](https://supabase.com/docs/guides/database/connecting-to-postgres)
3. In **Storage → Buckets**, create `jumlage-private` with public access off. In Storage's S3 settings enable S3 and generate a dedicated access key. Record the region and complete S3 API URL, including `/storage/v1/s3`. Keep the access key and secret strictly on the CMS server. The long-lived S3 credential is privileged within the dedicated project's storage. [Supabase S3 authentication](https://supabase.com/docs/guides/storage/s3/authentication)
4. Verify the project and deployment region and the institution's data-processing approval before uploading contact information or files.

## 2. Provision Render

Once a reviewed commit is available on the authorized GitHub branch, import [render.yaml](../render.yaml) as a Blueprint or use its settings to create a **Free Docker Web Service**. Use the repository root as Docker context, `infrastructure/directus/Dockerfile` as the Dockerfile, and `/server/ping` as the health route. Autodeploy is off. Use the generated HTTPS Render origin in `PUBLIC_URL` without any path.

Set every `sync: false` variable in Render's private Environment panel using [the sanitized production template](../infrastructure/.env.production.example):

| Variables | Value to supply |
| --- | --- |
| `SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Directus session secret and initial administrator credentials. Generate a separate random session secret. |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD` | Supabase session pooler host, application role plus project suffix, and its password. |
| `DB_SSL__CA` | Provider trust certificate as PEM. Keep certificate and hostname checks enabled. |
| `STORAGE_LOCAL_KEY`, `STORAGE_LOCAL_SECRET`, `STORAGE_LOCAL_REGION`, `STORAGE_LOCAL_ENDPOINT` | Private Supabase S3 credentials, region and complete endpoint. Match the bucket to `STORAGE_LOCAL_BUCKET`. |
| `JUMLAGE_DELIVERY_TOKEN` | A distinct random value of at least 32 bytes. Use the same value in the Astro server environment. |

The image includes both Directus extensions and a pinned S3 compatibility adjustment. The upstream Directus 12.7 driver treats the full endpoint as a hostname and loses the path. The image passes the full endpoint URL to the AWS SDK so the correct path is signed. The patch fails the build if the pinned driver changes. Browser CORS is disabled, and Studio uses same-origin HTTPS. Directus's `local` logical storage location uses S3 on Render, which preserves file metadata when restoring a local backup.

## 3. Install the schema and permissions

1. After launching the reviewed image, verify the Render HTTPS ping and sign in to Studio with the administrator.
2. Create a temporary Directus administrator token in the account profile. In a private terminal session with `psql` on `PATH`, set `JUMLAGE_DIRECTUS_URL` to the Render HTTPS origin and provide the token as `JUMLAGE_DIRECTUS_TOKEN`. Set `JUMLAGE_DELIVERY_TOKEN` to the value already active on Render. For IDE-based operations, enter secrets in the Git-ignored `infrastructure/.env.production-ops/connection.env`. Existing local environment files are for local development.
3. Set `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`, `PGSSLMODE=verify-full`, and `PGSSLROOTCERT` for the same Supabase project. Use the session pooler hostname and the CA PEM downloaded from the provider. Supply passwords outside shell history. Before running the installer, confirm an authenticated `psql` query succeeds and use the authenticated Directus `/schema/snapshot` to inventory existing project collections and confirm the Directus version matches the versioned snapshot. Check in the Supabase dashboard that the Data API is disabled.
4. Run these commands in order from the repository root, after verifying both origins target the intended project:

```sh
node infrastructure/directus/schema.mjs install
psql -X -v ON_ERROR_STOP=1 -f infrastructure/directus/supabase-acl.sql
node infrastructure/directus/editor.mjs
node infrastructure/directus/seed-pages.mjs
node infrastructure/directus/schema.mjs verify
node infrastructure/directus/smoke.mjs --editorial-only
```

5. Confirm the seed produced eight parent pages and sixteen translations, one per language per parent. Each new translation should have `publication_status=draft` and `authorization_status=not_requested`. The seed skips existing parents, so inspect any missing translations on existing pages separately.
6. Confirm the Public policy has no rules and registration is disabled. The hosted editorial-only smoke checks draft and review transitions, editor deletion denial and anonymous denial. It uses the administrator to delete the temporary draft and test account. Run authorization, publication and withdrawal checks on the isolated stack. Revoke the temporary administrator token after verification. Invite approved editors by individual account after acceptance.
7. For a data-bearing migration, follow [backup and restore](BACKUP_RESTORE.md). Complete the hosted asset acceptance checks before opening editorial file workflows.

## 4. Configure Vercel

If the account is eligible and deployment is approved, import the reviewed GitHub branch as an Astro project. The build command is `npm run build`. Vercel selects the server adapter through the platform environment. Leave the output directory at the framework default and select a supported Node version that satisfies the project engine. Set these variables as **server-side environment variables for Production**:

- `JUMLAGE_CMS_URL` with the Render HTTPS origin.
- `JUMLAGE_DELIVERY_TOKEN` with the identical delivery credential used at Render.
- `JUMLAGE_CMS_REQUIRED=true`.

Do not prefix any of them with `PUBLIC_`. Enable Vercel deployment protection for previews. Give preview builds no production CMS credentials. Use a dedicated protected staging data source if the project requires staging.

Astro reads eligible content on requests. Publishing, archiving and withdrawing file rights take effect on the next request without a deployment. Pages respond with safe empty content and a temporary 503 when the CMS is unavailable. Cold starts can require a later retry. File responses are streamed through the Astro route with a conservative 4 MB limit.

## 5. Hosted acceptance checks

Check the Render health endpoint, admin login, scratch editor login, S3 upload and deletion, the raw bucket URL and Directus asset URL returning a denial, the live frontend after publishing and withdrawing a test translation, and the Supabase Data API staying disabled. Verify PostgreSQL and Storage persistence across a Render restart. Avoid using actual institutional documents until these tests pass.

See the [production audit](PRODUCTION_AUDIT.md) for current hosted verification and blockers.

### Production CMS initialization on 1 December 2026

- Render returned HTTP 200 with `pong` at `/server/ping`. Directus reported that public registration was disabled. Anonymous reads of the collection inventory, schema snapshot, pages, translations, resources, file metadata and a synthetic asset URL returned HTTP 403. The protected editor readiness URL returned HTTP 404 without a delivery token.
- The dedicated CMS role authenticated to Supabase with `sslmode=verify-full`. The authenticated Directus administrator account matched the account in that database. The initial Directus inventory showed zero JUMLAGE collections.
- The schema API request timed out after the changes committed. A fresh inventory found all 25 collections. The additive installer then completed and the hosted verifier matched the versioned snapshot, including 5 Studio folders, 42 relationships, 97 custom constraints, and both languages.
- The Supabase ACL script committed. Checks found no grants for PostgreSQL `PUBLIC` or the Supabase `anon`, `authenticated`, and `service_role` roles on 62 project and Directus relations, including the four delivery views. The platform roles also lacked delivery schema usage. The Supabase Data API toggle remains unverified in the dashboard.
- The page seed created eight page records and 16 unpublished translations, eight per language. No page translations were eligible for delivery. Directus anonymous requests were denied.
- The protected editor readiness endpoint returned HTTP 404 with the supplied delivery value. Editor role provisioning and the production editorial smoke test are pending readiness verification with the active Render token.
- Storage issue #001 (`403 SignatureDoesNotMatch`) is deferred. This phase uses draft-only editorial checks without file uploads.
