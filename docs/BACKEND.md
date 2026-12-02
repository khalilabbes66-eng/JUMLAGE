# JUMLAGE local backend operations

## Services and delivery

The existing Compose project uses Directus 12.7.0 and PostgreSQL 17.12. Directus Studio is available on [the local loopback address](http://127.0.0.1:8055/admin/). PostgreSQL uses the internal `jumlage_database` network without a host port. The original `jumlage_postgres_data` and `jumlage_directus_uploads` volumes store the database and private files. Astro keeps its existing templates and reads the private Directus delivery extension at request time when the local frontend environment is configured. The existing bundled prototype is available for local development without CMS settings.

The original database contained 33 Directus system tables, one active administrator, zero project collections and zero file records. Compose configuration, version, container health, PostgreSQL connectivity, both mounts and local endpoint were verified. A private database dump and upload archive were collected before changes. The six original Compose environment inputs resolved from the ignored local configuration. [Compose configuration](../infrastructure/compose.yaml) · [Local environment setup](../infrastructure/README.md)

## Install the versioned schema

From the repository root with Node and Docker available:

```powershell
docker compose -f infrastructure/compose.yaml --env-file infrastructure/.env config --quiet
docker compose -f infrastructure/compose.yaml --env-file infrastructure/.env up -d --wait
node infrastructure/directus/schema.mjs install
node infrastructure/directus/schema.mjs verify
```

The installer reads live schema metadata, compares the versioned snapshot and sends additive changes through the administrator-only Directus schema API. Existing unrelated objects are preserved. It rejects proposed edits or removals of existing definitions so a later migration can handle them deliberately. It then applies the transactional PostgreSQL constraints, indexes and views and adds any missing `fr` and `en` records. Repeat installs preserve existing language records, editorial records and files.

The installer uses the current administrator credentials by default. They are read from ignored `infrastructure/.env` or the corresponding process environment variables. If the bootstrap password has been rotated, use the live administrator credentials or inject a short-lived administrator token as `JUMLAGE_DIRECTUS_TOKEN` in the process environment. Local HTTP requests are restricted to loopback. Hosted administration requires explicitly supplied credentials, an HTTPS origin, and verified PostgreSQL TLS. Nothing in the snapshot contains login credentials, tokens, permissions or CMS items. [Directus schema API](https://directus.com/docs/api/schema)

The model occupies all 25 active table-backed collections allowed by Directus Core. The five logical folders are metadata. Additional active tables or a richer split of translation tables require an entitlement with a higher limit. [Directus plan limits](https://directus.com/pricing)

The first implementation attempt reached this limit before creating any relations or content. Eight empty tables created during that attempt were verified to have no records or relations and removed through the Directus API. The resulting 25-table model was installed into the original stack. The original system tables, administrator and volumes were preserved.


## Local delivery and editor setup

Put a newly generated, independent delivery token in ignored infrastructure/.env and the same token in ignored .env. Set JUMLAGE_CMS_URL=http://127.0.0.1:8055 in the root environment.

```powershell
docker compose -f infrastructure/compose.yaml --env-file infrastructure/.env up -d --wait
node infrastructure/directus/schema.mjs install
node infrastructure/directus/editor.mjs
node infrastructure/directus/seed-pages.mjs
npm run dev
```

The installer verifies the private schema and delivery views. The editor command checks the guard before it creates permissions. The page seed creates only missing French and English draft shells. The original service volumes are reused.

For an isolated integration run, configure the verification project as jumlage-delivery-verify on port 8056, build with npm run build, then run node infrastructure/directus/verify-integration.mjs. Point JUMLAGE_DIRECTUS_URL at 127.0.0.1:8056 and set the Compose project and overlay variables as in the schema rehearsal.

## Edit with Data Studio

Open the collection group and create the shared record. In articles, resources and media, select **Français** or **English** in **Traductions** and enable that version. For other content, choose **Créer** in the **Traductions** list, then select a language in the drawer. Each version has its own title, description, slug where applicable, and two workflow selectors. Use the existing-record selectors for institutions, activities, categories, people and file approvals. Choose French in the Studio profile to display French collection and field labels. Field notes and workflow choice labels are in French.

On first sign-in, the Core license and project-owner prompts can be deferred with **Skip** and **Remind Later**.

Upload files through the private file library and create a corresponding **Autorisations des fichiers** record. Record the supporting rights reference, retain the original source, and attach the approval record from the localized content form. Review the [editorial workflow](DATA_MODEL.md) before publishing in Studio. Publishing here makes content eligible for future delivery and the local API remains private.

## Snapshot maintenance and restoration

- `schema.snapshot.json` is the supported Directus export. The companion migration restores rules and views that the snapshot format does not represent. Use the installer so both apply in order.
- Use `node infrastructure/directus/schema.mjs build-model` on a separate empty instance when authoring a new snapshot from `model.mjs`. It creates missing collections and relationships through supported REST APIs and refreshes the local snapshot. Review the snapshot diff before applying it elsewhere. Existing changes requiring edits or removals need an explicit migration.
- For instances with the original Studio validation flags, preview the migration with `node infrastructure/directus/schema.mjs migrate-studio-validation --dry-run`. Run the same command without `--dry-run` to apply it. The migration accepts only changes to the Studio `required` metadata for the hidden fields that Directus or PostgreSQL fills. It preserves the column definitions and relationships. Run `schema.mjs verify` afterward with the same target configuration.
- With Playwright and its Chromium browser installed, run `node infrastructure/directus/verify-studio-article.mjs --live` using the target URL and a privately supplied administrator token. It creates a French and English draft via the Studio form, verifies the generated UUIDs and article references, and removes the fixture. On a target with the original validation flags, `--preview` first reproduces the errors, then overrides the affected article field metadata only in that browser session before testing the save and cleanup.
- A schema snapshot stores structure. For a full recovery, restore a private PostgreSQL dump and the matching uploads archive together. Stop the restore target's Directus service, provision a fresh isolated database and uploads volume, restore the dump with `pg_restore` and place the archived files at the volume root. Start Directus and verify the schema and sample asset metadata through the target. Validate the backup in an isolated instance before replacing a live service or deleting any original volume.
- The Phase 1 pre-install recovery files are under `infrastructure/.env.phase1-backup/`, a Git-ignored path. Treat the database dump as credential-bearing data. The archive was checked with `pg_restore --list`. No original volumes were replaced.

## Reproduce verification in isolation

The [verification override](../infrastructure/directus/compose.verify.yaml) uses port 8056 by default. A different Compose project name creates different containers, networks and volumes.

```powershell
$env:JUMLAGE_COMPOSE_PROJECT = 'jumlage-phase1-verify'
$env:JUMLAGE_COMPOSE_OVERRIDE = (Resolve-Path infrastructure/directus/compose.verify.yaml).Path
$env:JUMLAGE_DIRECTUS_URL = 'http://127.0.0.1:8056'
docker compose -p jumlage-phase1-verify -f infrastructure/compose.yaml -f infrastructure/directus/compose.verify.yaml --env-file infrastructure/.env up -d --wait
node infrastructure/directus/schema.mjs install
node infrastructure/directus/schema.mjs install
node infrastructure/directus/smoke.mjs
```

The smoke test uses uniquely prefixed temporary records and one synthetic file. It deletes only its tracked records and file after the run. To remove the disposable stack and its test volumes, target its explicit project name and both Compose files. Preserve the original `jumlage` project volumes.

### Verified on 30 November 2026

- The original stack has 25 CMS tables, 42 foreign keys, 97 custom constraints, 72 supplemental indexes and four private eligibility views. French and English are enabled. No institutional records or files were seeded.
- The final snapshot installed on a fresh stack and the second install matched without schema changes. Isolated fixtures verified nested translations, required fields, locale and slug uniqueness, file authorization and withdrawal, external resources, and anonymous access denials. The fixture records and upload were removed.
- Playwright checked the shared translation drawer, the native article translation form with French selected by default, both workflow controls, and the private file selector in Studio.
- `npx astro check` reported zero diagnostics and `npm run build` generated 34 localized pages. The SHA-256 fingerprints of all 87 frontend files matched their pre-install values.

## Pre-V1.9 backend workflow

The local stack has a **JUMLAGE Editor** role with a write guard and 60 action-level rules. The existing Administrator reviews, grants authorization and publishes. Public access and public registration remain disabled in Directus. The Astro server and its public file proxy read the token-protected delivery endpoint.

The CMS reads are live and use no shared publication cache. Local Astro will render the installed CMS draft state until an administrator approves real content. The seeded page records are editable shells, and they are unpublished in both languages.

See the [administrator guide](ADMIN_GUIDE.md), [deployment](DEPLOYMENT.md), [security model](SECURITY.md) and [backup and restore](BACKUP_RESTORE.md).

## V1.9 isolated rehearsal

Use a separate ignored environment file with independent test credentials. Set `JUMLAGE_DIRECTUS_ENV_FILE` to that file, `JUMLAGE_DIRECTUS_URL` to `http://127.0.0.1:8056`, `JUMLAGE_COMPOSE_PROJECT` to `jumlage-v19-check`, and `JUMLAGE_COMPOSE_OVERRIDE` to the absolute path of `infrastructure/directus/compose.verify.yaml`.

```powershell
docker compose -p jumlage-v19-check -f infrastructure/compose.yaml -f infrastructure/directus/compose.verify.yaml --env-file infrastructure/.env.v19 up -d --wait
node infrastructure/directus/schema.mjs install
node infrastructure/directus/editor.mjs
npm run build
$env:JUMLAGE_BROWSER_CHECK = '1'
node infrastructure/directus/verify-integration.mjs
```

For an existing pre-V1.9 schema, first rehearse `node infrastructure/directus/schema.mjs migrate-studio-validation --dry-run` and then run it without the flag. This migration changes Studio required flags for generated keys, UUIDs and slugs. PostgreSQL still enforces nullability. Install then applies the additive snapshot and transactional constraints and views. The committee representation constraint replaces the previous pair constraint after the new unique constraint succeeds.

Run the synthetic suite before loading private drafts. The suite creates and cleans up fixture records at the real route keys. To open the private draft preview, start the Node build on loopback with `JUMLAGE_PREVIEW_MODE=local`, the isolated CMS URL, and separate `JUMLAGE_PREVIEW_TOKEN` and `JUMLAGE_PREVIEW_PASSWORD` values. The browser username is `editor`. The verification Compose overlay enables the Directus half of this feature.

## Implementation verification

- Original Docker services and volumes are healthy. Four leftover relationship aliases without physical columns were removed from Directus metadata. The eight site keys have 16 French and English drafts, with no automatic publication.
- The disposable stack verified editor sign-in and draft writes, denial of editor approvals and changes to approved translations, independent bilingual publication, and all eight Astro sections in both languages. The latest-news order, withdrawn article routes, raw file denial, approved download bytes and subsequent access revocation passed. An unavailable CMS returned a safe 503.
- The production Docker image built locally. A loopback S3 mock accepted signed upload, metadata, read and delete calls using the Supabase-style path prefix. Synthetic platform grants were removed by the Supabase ACL script on the rehearsal database.
- The local restore rehearsal recovered a PostgreSQL resource record, its uploaded bytes and the original access rules into fresh volumes. Browser checks loaded 80 locale and viewport combinations without horizontal overflow and the captured homepages were reviewed.
- Astro type checks reported zero diagnostics. Local Node and Vercel adapter builds passed, and the Vercel artifact contained neither the local photo files nor the runtime delivery token. The adapter selected Node 24 for Vercel. The local build host used Node 26.

Render and Supabase credentials, Vercel Hobby eligibility, GitHub deployment authorization, and real editorial approvals are still needed for production. Hosted TLS, actual bucket access, provider persistence and protected previews require acceptance testing in those accounts.
