# Known production issues

Production stabilization is a separate phase. V1.9 used disposable local services. The following entries summarize the existing [production audit](PRODUCTION_AUDIT.md), with production verification **BLOCKED** for this phase.

| ID | Existing finding | V1.9 local evidence |
| --- | --- | --- |
| ISSUE-001 | Supabase S3 upload reported `SignatureDoesNotMatch` and HTTP 503. | The local Directus upload, approval and withdrawal lifecycle uses a private Docker volume. |
| ISSUE-002 | Studio previously rejected generated UUIDs in nested article translations. | The isolated schema retains required PostgreSQL columns and separates Studio validation from generated fields. |
| ISSUE-003 | Published articles were absent from the hosted website. | Isolated publication and withdrawal reached Astro without rebuilding it. |
| ISSUE-004 | Protected Render delivery endpoints returned 404. The public frontend previously returned 503. | Isolated delivery passed token and fail-closed checks, including HTTP 503 when the CMS was unavailable. |
| ISSUE-005 | The production editorial role and readiness guard were unavailable. | The V1.9 provisioning command verified the versioned guard and installed the isolated editorial policy. |

Hosted storage, delivery configuration, production editor provisioning, production recovery and the public launch have separate acceptance criteria.
