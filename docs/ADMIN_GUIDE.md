# JUMLAGE administration

| Service | Address and responsibility |
| --- | --- |
| Website | [jumlage.vercel.app](https://jumlage.vercel.app). The static release serves approved French and English content from the Vercel CDN. |
| Editorial workspace | [JUMLAGE administration](https://jumlage.vercel.app/admin/). Decap CMS manages articles, events, translations and their attachments in GitHub. |
| Legacy services | [Directus Studio](https://jumlage-cms.onrender.com/admin/), its Supabase PostgreSQL database and private S3 bucket remain available during the migration and rollback window. |
| Code | [JUMLAGE on GitHub](https://github.com/khalilabbes66-eng/JUMLAGE). Keep provider credentials, source documents, photos in review and backups in restricted storage. |

## Editorial handover

The technical administrator maintains permanent institutional content, provider access, backups and releases. The coordinator uses a separate GitHub account to publish news and events. Confirm both accounts and the private repository before recording handover. [French editorial guide](GUIDE_EDITORIAL_FR.md) · [GitHub CMS setup](GITHUB_CMS_SETUP.md)

## Maintenance and recovery

- Publish or withdraw news and events through Decap. Check the replacement deployment, affected language, listings, detail and files. The developer maintains the permanent content. [Static content guide](STATIC_CONTENT_GUIDE.md)
- Record the production deployment's Git commit. Check both homepages, the admin login, deployment protection and the editor's automatic deployment. Test synthetic material in a protected environment. [Static rollout](STATIC_ARCHITECTURE.md#release-and-rollback)
- For a consistent hosted backup, pause editorial writes and capture a PostgreSQL custom dump and a copy of the private S3 bucket. Record checksums, restrict access and encrypt the archives. Restore into a separate hosted stack and check records, permissions and original file bytes before relying on the backup. [Hosted backup and restore](BACKUP_RESTORE.md#hosted-backup-and-restoration)

## Institutional release items

- Obtain approval for the project designation, French copy, English translations, affiliations and representation roles, the Work Package and clinical funding wording, and the legal and privacy notices.
- Collect the verified WP2 activity descriptions, approved news and event copy, public resources and gallery material, the four official logos, and the remaining 27 portraits. Confirm attribution and publication rights for the supplied group photograph and coordinator portrait.
- Confirm institutional sign-off for each translation and file before changing its authorization state. [Migration report](MIGRATION_REPORT.md)
