# JUMLAGE backup and restoration

A complete backup contains the PostgreSQL database and the contents of the corresponding file store. The Directus schema snapshot alone can rebuild the schema. It contains no records or files. Keep private backups encrypted with restricted access and verify a restore before relying on one.

For a V1.9 rehearsal, verify the restored relationships, representation uniqueness, private delivery views, and the editorial policy on a separate stack. Use synthetic fixtures to verify publication and withdrawal after restoration. Keep private source material and imported drafts out of version control. [V1.9 isolated rehearsal](BACKEND.md#v19-isolated-rehearsal)

Set `JUMLAGE_DIRECTUS_ENV_FILE` when a disposable stack uses a different environment file from the default. Reuse the same verified Compose project and overlay values for each backup operation. Follow the [production release sequence](PRODUCTION_STABILIZATION.md#release-sequence) for the database and object-store recovery gate.

## Local backup

Pause editorial writes for the duration of the database and uploads capture. From the repository root, on the running Docker stack:

```powershell
node infrastructure/directus/backup.mjs backup
```

The script writes an ignored directory under `infrastructure/.env.backups` with a PostgreSQL custom dump, a compressed uploads archive, and SHA-256 hashes. The original volumes remain mounted. A pre-Phase-1 backup, where present, is stored separately under `infrastructure/.env.phase1-backup`.

## Restore locally into a new stack

Select a fresh Compose project name that starts with `jumlage-restore-`. Leave the original stack running on 8055. The overlay binds the test project to a different loopback port.

```powershell
$env:JUMLAGE_COMPOSE_PROJECT = 'jumlage-restore-rehearsal'
$env:JUMLAGE_VERIFY_PORT = '8057'
$env:JUMLAGE_COMPOSE_OVERRIDE = (Resolve-Path infrastructure/directus/compose.verify.yaml).Path
$env:JUMLAGE_DIRECTUS_URL = 'http://127.0.0.1:8057'
node infrastructure/directus/backup.mjs restore <backup-directory>
docker compose -p jumlage-restore-rehearsal -f infrastructure/compose.yaml -f infrastructure/directus/compose.verify.yaml --env-file infrastructure/.env up -d --wait
node infrastructure/directus/schema.mjs verify
```

Replace the placeholder with the printed backup directory. The restore checks the hashes and rejects a pre-existing public schema with tables. It restores PostgreSQL first and the file archive second. Keep the original service and backups for comparison. Test sign-in, the collection schema, a representative approved translation, a private upload and its expected asset access. When discarding rehearsal data, explicitly target the rehearsal project and its volumes.

The local rehearsal restored a synthetic resource and its file to fresh volumes. Directus returned the expected bytes through guarded delivery, and the raw file request remained denied.

## Hosted backup and restoration

1. Pause editor writes. Use PostgreSQL 17 or newer client tools with a verified TLS connection to the Supabase session pooler. Set PostgreSQL connection variables securely. Export a custom dump using `pg_dump -Fc --no-owner --no-acl --schema=public --schema=jumlage_delivery -f database.dump`. Avoid passing database passwords on the command line.
2. Copy the private bucket with AWS CLI using the exact Supabase S3 endpoint and a protected AWS profile. For example, use `aws s3 sync s3://jumlage-private ./uploads --endpoint-url <s3-endpoint> --profile <private-profile>`. Do not use a public URL or `--delete`. Record checksums for the dump and synchronized objects. Keep keys and backup files outside Git.
3. Provision a fresh dedicated Supabase project with its Data API disabled and a private bucket. Keep Directus stopped or disconnected from this target until data restoration is complete. Confirm the target has no Directus or JUMLAGE tables. With `pg_restore --list database.dump`, save the table of contents to `restore.list`. If the fresh database already has the default `public` schema, comment out only the `SCHEMA - public` entry by prefixing that line with a semicolon. Run `pg_restore --exit-on-error --no-owner --no-acl --single-transaction --use-list=restore.list -d postgres database.dump` against the fresh target. Copy file contents back using the reverse `aws s3 sync` with the new target credentials. Preserve filenames and object keys. The logical Directus storage label stays `local` even when using S3.
4. Use the restored application role to run `psql -X -v ON_ERROR_STOP=1 -f infrastructure/directus/supabase-acl.sql`. Start the isolated Directus service, verify schema and access, and inspect the assets. Use a distinct private delivery token for the rehearsal and keep frontend traffic on the original until verified.
5. If recovery relies on the original Directus session secret, obtain it from the private secret store. For a deliberate rotation, require users to sign in again and rotate the delivery token on Render and Vercel together.

A 1 December 2026 loopback rehearsal restored the production schema-only export into a fresh database. A custom archive of that schema and a synthetic publication then restored into a second empty database, including the eligibility view. The custom archive included one `SCHEMA - public` entry, which the rehearsal excluded to preserve the target's existing schema. Hosted recovery with production records and private files remains an account-dependent acceptance test. See [deployment](DEPLOYMENT.md).

## V1.9 database migration rollback

1. Before applying, verify the connection uses `sslmode=verify-full` and match the authenticated Render administrator's ID to the production Supabase database. Record the installed constraints, existing application records, eligible content, and access grants. Capture and verify an encrypted pre-migration archive of `public` and `jumlage_delivery`.
2. If the Studio metadata phase fails, inspect its current state with `migrate-studio-validation --dry-run`. To reverse completed Studio metadata changes, compare the live schema against the pre-migration snapshot and apply only the reviewed `meta.required` values for the generated fields. Keep the database column definitions and relationship metadata unchanged.
3. If the additive snapshot succeeds and the SQL phase fails, PostgreSQL rolls back the transactional constraints, triggers, and views. Inspect the live schema and fix the reported cause before rerunning `schema.mjs install`. Keep the additive columns and relationships so any records written against them survive.
4. If a post-migration check fails, pause editorial writes and preserve a fresh snapshot of the current state. The pre-V1.9 application can be used with the additive schema when its checks pass. Restoring committee/person uniqueness requires a fresh duplicate-pair check under an exclusive lock. If any valid multi-institution representation exists, keep the V1.9 uniqueness rule. If database recovery is required, restore the verified archive into a separate target, verify constraints, grants and application behavior there, then reconcile intervening legitimate writes before any approved cutover.

The approved database-only migration changes Directus metadata, tables and delivery views. It performs no Storage API calls. Private object backup and restore verification remain part of full service recovery.
