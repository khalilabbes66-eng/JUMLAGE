# JUMLAGE static migration record

## Source reconciliation and preservation

On 8 December 2026, the migration exported the hosted Directus schema and 375 records across 25 collections. It captured both original files, preserved editorial and authorization states, and verified archive decryption and each stored file's checksum. The AES-256-GCM archive and Windows user-protected key are under the ignored migration-backup directory in `private-inputs/`. Preserve both together in restricted storage. The key is bound to the Windows account that created it. Before decommissioning, rehearse recovery and retain a separate approved database and object-store backup. [Backup and restore](BACKUP_RESTORE.md)

The export contained zero eligible institutional, publication, resource, media or file records. V1.9's 738 extracted Word paragraphs and four workbook sheets reconcile to 52 French and 52 English candidate records. The workbook describes 28 profiles, 22 team members, 10 restricted members and 13 extended members across 14 representations. Current public data includes established project identifiers, institutional links, Work Package labels and safe interface copy. Provisional institutional prose, personal profiles, the WP2 funding wording, legal texts and both supplied photos remain in private review pending release clearance. Twenty-seven other portraits, four official logos and any additional public gallery or documentary files need source and permission confirmation. [Static content guide](STATIC_CONTENT_GUIDE.md)

## Release gates

- GitHub currently reports the repository as public. The OAuth handler denies access with that visibility. The owner must set private visibility, configure the OAuth App, allowlist both immutable user IDs and confirm repository write access.
- Verify Vercel preview protection and free-plan eligibility. The personal account and institutional use must satisfy the provider's current conditions. Test a real editorial merge and automatic Vercel build before opening the workflow. [GitHub CMS setup](GITHUB_CMS_SETUP.md)
- Obtain institutional approval for the protected source material and production cutover. A static build cannot revoke files already delivered from a previous URL. [Static architecture](STATIC_ARCHITECTURE.md)

## Local verification

- Clean Node 24 installation, dependency tree and npm audit passed. Astro and TypeScript checks and the Vercel package build passed. The packaged OAuth endpoint failed closed without secrets with `require(ESM)` disabled.
- Playwright verified all 40 public routes in both languages across five widths, with no backend requests. Local fixtures exercised published article and event details, localized counterparts, homepage latest news, WP1 associations, decoded WebP covers and gallery images, and PDF download. Separate builds verified edits and withdrawal. The artifact scan found zero private source matches.
- The bundled French administration login rendered under its CSP. Tests exercised PKCE, expired or invalid state, allowlists, repository privacy, repository write permissions and exact popup origin. Hosted two-account sign-in, logout and GitHub-to-Vercel publishing require private repository setup. [Performance report](PERFORMANCE_REPORT.md)

## Retirement checklist

Keep all legacy services online during the migration and rollback window. Retirement requires explicit owner approval after confirming the following.

1. Restore the encrypted PostgreSQL/Directus application data and corresponding private S3 objects to a separate authorized environment. Verify originals, metadata, timestamps, permissions and checksums.
2. Reconcile all authorized editorial material and stable URLs with the static website. Verify both individual OAuth accounts, anonymous and unauthorized denial, and editorial publishing and withdrawal.
3. Verify the production commit and a working rollback. Resolve old deployments and cached copies that contain withdrawn material.
4. After approval, retire the Render Directus service, then the Supabase database and S3 bucket once recovery retention is confirmed. Revoke Directus and storage credentials and remove obsolete Vercel environment variables. Archive the old Docker configuration and deployment procedures with the retained rollback source.
