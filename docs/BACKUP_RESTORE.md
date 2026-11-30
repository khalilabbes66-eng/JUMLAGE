# JUMLAGE backup and restoration

A complete backup contains the PostgreSQL database and the contents of the corresponding file store. The Directus schema snapshot alone can rebuild the schema. It contains no records or files. Keep private backups encrypted with restricted access and verify a restore before relying on one.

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
3. Provision a fresh dedicated Supabase project with its Data API disabled and a private bucket. Keep Directus stopped or disconnected from this target until data restoration is complete. Restore into the intended role with `pg_restore --exit-on-error --no-owner --no-acl --single-transaction -d postgres database.dump`. Copy file contents back using the reverse `aws s3 sync` with the new target credentials. Preserve filenames and object keys. The logical Directus storage label stays `local` even when using S3.
4. Use the restored application role to run `psql -X -v ON_ERROR_STOP=1 -f infrastructure/directus/supabase-acl.sql`. Start the isolated Directus service, verify schema and access, and inspect the assets. Use a distinct private delivery token for the rehearsal and keep frontend traffic on the original until verified.
5. If recovery relies on the original Directus session secret, obtain it from the private secret store. For a deliberate rotation, require users to sign in again and rotate the delivery token on Render and Vercel together.

Hosted restore remains an account-dependent acceptance test. See [deployment](DEPLOYMENT.md).
