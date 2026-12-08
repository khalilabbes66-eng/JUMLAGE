# JUMLAGE administration

| Service | Address and responsibility |
| --- | --- |
| Website | [jumlage.vercel.app](https://jumlage.vercel.app). Vercel runs Astro SSR and renders the French and English routes. |
| Editorial workspace | [Directus Studio](https://jumlage-cms.onrender.com/admin/). Directus runs on Render and manages institutional copy, translations, governance, publication and file permissions. |
| Data and files | Supabase PostgreSQL stores records. A private Supabase S3 bucket stores originals. The Directus delivery extension checks publication, authorization, locale and file rights before Astro serves content or downloads. |
| Code | [JUMLAGE on GitHub](https://github.com/khalilabbes66-eng/JUMLAGE). Keep provider credentials, source documents, photos in review and backups in restricted storage. |

## Editorial handover

The two permanent accounts have separate responsibilities. The technical administrator maintains provider access, schema, backups and releases. The coordinator uses a personal **JUMLAGE Editor** account for the site’s editorial workflow. Confirm the coordinator has accepted the invitation and can sign in before recording handover. The [French editorial guide](GUIDE_EDITORIAL_FR.md) covers news, pages, bilingual drafts, photos, PDFs, profiles and withdrawal. See [role boundaries](SECURITY.md) for technical permissions.

## Maintenance and recovery

- Keep editorial changes in Directus. Astro reads eligible records on request. Recheck the affected language, listing, detail page and associated files after publishing or withdrawing content. Preserve stable record keys and reuse profiles across committees and Work Packages.
- Confirm Directus health, the protected V1.9 editor readiness check, and both language homepages after a technical release. Check Vercel request and runtime logs for 5xx responses and CMS timeouts. Record the exact Git commit on the production deployment. Keep tests that include public eligibility separate from production editorial data. [Deployment and acceptance](DEPLOYMENT.md)
- For a consistent hosted backup, pause editorial writes and capture a PostgreSQL custom dump and a copy of the private S3 bucket. Record checksums, restrict access and encrypt the archives. Restore into a separate hosted stack and check records, permissions and original file bytes before relying on the backup. [Hosted backup and restore](BACKUP_RESTORE.md#hosted-backup-and-restoration)

## Institutional release items

- Obtain approval for the project designation, French copy, English translations, affiliations and representation roles, the Work Package and clinical funding wording, and the legal and privacy notices.
- Collect the verified WP2 activity descriptions, approved news and event copy, public resources and gallery material, the four official logos, and the remaining 27 portraits. Confirm attribution and publication rights for the supplied group photograph and coordinator portrait.
- Confirm institutional sign-off before granting authorization in Directus. Record the approval for each translation and each reusable file. [Editorial material status](EDITORIAL_CONTENT_STATUS.md)
