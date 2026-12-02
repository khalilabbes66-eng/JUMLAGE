# JUMLAGE production audit

**1 December 2026 · Release status: not ready.**

The [2 December stabilization report](PRODUCTION_STABILIZATION.md) records the fresh probes, feature-branch corrections and separate release gate. The observations below describe the 1 December audit.

Production Directus and Supabase are reachable, and the live CMS schema and publication controls passed verification. The French and English Vercel pages returned HTTP 503. Protected Directus delivery rejected the available delivery credential, and the temporary storage upload failed.

## Architecture

Astro SSR on Vercel renders the existing TypeScript and Tailwind frontend. It calls a private Directus 12.7.0 extension on Render at request time. The extension checks a server-only token and the editor write guard, then queries the PostgreSQL eligibility views. Supabase PostgreSQL serves the CMS through its TLS-verified session pooler. The private Supabase S3 bucket is the configured Directus upload store. PostgreSQL records determine which files the Astro proxy may retrieve for each locale.

## Verification

| Component | Test | Status | Evidence |
| --- | --- | --- | --- |
| Repository | History, remote and branches | PASS | At audit start, local and GitHub `main` matched `d139560074aeb9556d55a9cb5e1a2915b81fbb85`. The review branch also matched its remote. Git integrity and whitespace checks passed. |
| Build | Astro diagnostics and builds | PASS | Zero errors, warnings or hints across 87 files. Standalone Node and Vercel adapter builds passed. The Vercel adapter selected Node 24 on a Node 26 build host. |
| Dependencies | npm audit and script syntax | PASS | npm reported zero advisories. Infrastructure JavaScript syntax checks passed. Container and OS package scans were outside the available npm coverage. |
| Secret isolation | Tracked sources, reachable history and generated artifacts | PASS | No matching configured secret values or scanned credential signatures. Production credentials, local environment files and backup paths are ignored. The production environment template contains blank secret placeholders. |
| Supabase | TLS, schema and constraints | PASS | Authenticated with `verify-full`. The Render administrator UUID matched the intended database. All 25 tables, 25 primary keys, 42 foreign keys and 97 versioned custom constraints verified. |
| Directus | Studio, UUIDs and French/English drafts | PASS | Playwright saved a bilingual draft through Studio using the live metadata. Directus generated distinct article and translation UUIDs and assigned both parent references. The fixture was removed. Both languages are enabled, and the 16 seeded page translations remain drafts. |
| Directus and PostgreSQL | Anonymous access and ACLs | PASS | Anonymous CMS reads and writes were denied. No grants for PostgreSQL `PUBLIC` or the Supabase API roles were found across 62 protected relations. |
| Supabase | Data API dashboard toggle | BLOCKED | The application role could verify grants but could not establish the provider dashboard setting. |
| Editorial | Managed editor role and hosted guard | BLOCKED | The role inventory returned zero `JUMLAGE Editor` roles. Provisioning requires a successful protected readiness check. |
| Editorial | Isolated write-hook checks | PASS | The hook accepted draft and review operations, rejected editor approval, publication, deletion, changes to approved content and nested reference mutations, and preserved administrator access. |
| Delivery | Readiness and content endpoints | FAIL | Both returned HTTP 404 with the available delivery credential. Both also returned 404 anonymously, as designed. The 404 does not distinguish an absent or mismatched runtime credential. |
| Publication | Database eligibility and authorization | PASS | Through the API, a unique temporary article exercised six states. PostgreSQL returned no eligible drafts, then French only, both languages, English only after French withdrawal, and neither after archive. A direct SQL test confirmed the named constraint rejected unauthorized publication. The Directus API returned HTTP 500 for that rejected transition, and the stored draft state was unchanged. An approved revision rejected a title edit. The temporary article was removed and its absence verified. |
| Publication | Live listings, article links and updates without redeployment | FAIL | Playwright checked the French and English list and detail URLs after each transition. They returned HTTP 503 throughout, including while both translations were eligible. No test title leaked into the public pages. |
| Astro | Isolated SSR publication and asset proxy | PASS | Playwright checked five eligibility states, both article detail URLs, immediate withdrawal without rebuild, script removal from rich text, and safe 503 handling. The fixture file was served only for its eligible locale and was denied after withdrawal. |
| Vercel | Bilingual routes and link crawl | FAIL | All 16 overview routes rendered the expected language but returned HTTP 503. The 28 unique rendered same-origin link targets returned 503. No external links were exposed by the safe empty pages. Chromium reported zero uncaught JavaScript errors and 16 console HTTP failures. |
| Vercel | Runtime variables and logs | BLOCKED | The public response confirms the fail-closed application path. Account access is required to inspect the values and deployment logs. |
| Vercel | GitHub deployment and response header rollout | PASS | GitHub reported Vercel success for `5be3e21b46487780fc8731908b122e5075bcca76`. The French and English production responses now include `X-Content-Type-Options: nosniff` and `X-Frame-Options: DENY`. The homepage smoke check continued to return 503. |
| Render | Warm reachability and headers | PASS | Health and Studio requests returned HTTP 200. Sampled delivery failures returned 404 in under one second. Render Studio supplied a CSP. |
| Render | Cold-start timing and release logs | BLOCKED | A controlled cold start and deployment logs were unavailable. Cold starts do not explain the sampled sub-second credential rejections. |
| Storage | Temporary upload | FAIL | Directus returned HTTP 503 `SERVICE_UNAVAILABLE`. The test left no file metadata. This response did not expose the signed request or reproduce the original S3 error code. |
| Storage | Active endpoint, region, bucket, credentials and file lifecycle | BLOCKED | The Blueprint calls for a complete path-prefixed endpoint and path-style addressing. The CMS database role lacks access to the bucket catalog. The active configuration, bucket privacy, authorized and unauthorized reads of a real temporary object, and deletion could not be verified. |
| Backup | PostgreSQL schema export | PASS | A schema-only export over verified TLS completed in an ignored operations folder. No production records or credential data were exported. |
| Backup | Isolated restore | PASS | Restored the production schema-only export into a fresh loopback database, then restored a synthetic publication in a second database using a custom archive. The eligibility view returned the restored publication. |
| Backup | Full hosted restore with private files | BLOCKED | Requires a working private object store and a separate restore target. Production was never a restore target. |

## Findings and corrections

- The live article visibility failure is upstream of rendering. Eligible rows appeared in PostgreSQL, but the hosted delivery endpoint rejected the supplied credential and Astro returned its safe 503. The available evidence does not establish whether the active Render secret is absent, was saved for a future release, or differs from the private copy. Vercel runtime values also remain unverified.
- The Studio migration separates hidden field validation from database constraints. The audit found three blank-language database checks had dropped out of the generator after the Studio flag changes. The generator now derives non-blank checks from database nullability. Production already retained all three, and the verifier now checks all 97 again.
- Vercel returned HSTS and private, no-store responses, with a 30-second retry header on 503. The repository now defines anti-framing, nosniff, referrer and permissions headers, plus a minimal CSP for localized pages. The file proxy retains its stricter attachment CSP.
- The S3 driver compatibility patch already preserves the provider endpoint path. The active Render release and S3 values must be checked before assigning a cause to issue #001. The upload failure did not justify changing credentials, making the bucket public, or altering signature validation.
- An explicitly scoped PostgreSQL dump includes the `public` schema creation entry. The first isolated restore rejected that entry because the fresh database already had `public`. The verified restore procedure now skips only that entry and preserves the target schema.
- The competency and curriculum presentation components lack a CMS feed. The official requirements document referenced by `AGENTS.md` is absent. Provider terms, institutional approvals and official content remain separate readiness conditions.

## Reproduction

Use the private inputs in the [deployment guide](DEPLOYMENT.md). Run `node infrastructure/directus/schema.mjs verify` with the verified PostgreSQL configuration. With Playwright and Chromium available, run `node infrastructure/directus/verify-studio-article.mjs --live` against the production HTTPS origin. Run the editor provisioning and editorial smoke scripts only after the protected readiness endpoint returns `data.ready: true`. The eligible article states are specified in the [publication model](DATA_MODEL.md).

Run `npm exec -- astro check` and `npm run build`. Set `JUMLAGE_ADAPTER=vercel` for a local Vercel build. Recheck both localized homepages and article list/detail routes over HTTPS after hosting changes. Confirm that both publish and withdrawal take effect without a deploy. Follow the [backup guide](BACKUP_RESTORE.md) for recovery into a separate target.

## Deployment and readiness

GitHub main was fast-forwarded with stabilization commit `ca7b5d2810d1acbca1a7ba4456b5ecaa31996976` and audit commit `5be3e21b46487780fc8731908b122e5075bcca76`. Vercel deployed the latter and the public header rollout was observed directly. Render kept serving health and Studio requests. Its Blueprint uses the Free plan and disables automatic deployment, and the active Render release was not verified through the account.

The hosted CMS is available for administrator drafting. Public editorial delivery, the managed editor role, storage, and hosted recovery remain release blockers. Provider account access is needed to diagnose the runtime values and storage settings. [Render Free limitations](https://render.com/docs/free) · [Vercel Hobby eligibility](https://vercel.com/docs/plans/hobby)
