# JUMLAGE V1.9 final website audit

**4 December 2026 · JUMELAGE OMSA–ENMV–ENVF · Project period 2025–2028**

| Decision | Verdict |
| --- | --- |
| Technical status | **NOT READY** |
| Editorial status | **PARTIAL** |
| Public launch status | **BLOCKED** |
| Weighted score | **49.22/100** |
| Requirements coverage | **73/88** with an observed result. The other 15 rows are blocked. |

Playwright recorded **HTTP 500 on all 38 fixed public routes**, covering French and English. A direct GET of the single currently eligible French article also returned 500. Render answered on its ping and Studio routes, but authenticated health returned **503** with an S3 signature error. The protected delivery and editor readiness routes rejected the saved delivery credential. Hosted Directus has one active account and no managed editorial role or policy. These independently observed failures block launch.

The database schema and access controls were verified over TLS. The 28 hosted profile identities and 20 WP assignments matched the supplied workbook. French source-backed institutional copy is in hosted drafts, including the full funding paragraph in both required placements. Public approval and complete translations are pending.

## Evidence and environment

- Production sources were the [public frontend](https://jumlage.vercel.app/), [Directus Studio](https://jumlage-cms.onrender.com/admin/), authenticated Directus metadata, and read-only PostgreSQL queries. The repository source was feature branch baseline `85f47a6`. GitHub remote `main` was `f9a056e`.
- The locally extracted Word file had 738 nonempty document paragraphs. The Excel extraction covered all four sheets. Both fresh extracts matched their previously reviewed private extracts. The final matrix tracks each numbered source row individually and adds IDs for unnumbered sections. [Requirements matrix](FINAL_REQUIREMENTS_MATRIX.md)
- The protected loopback fixture runs the built Astro server with Basic authentication and an in-memory CMS response. It includes private draft copy and a candidate hero photo. It exercises rendering and browser behavior. Production permissions, provider integration and approvals require live evidence. No Docker, local PostgreSQL or local Directus was started.
- Raw evidence is retained locally in the ignored directory `private-inputs`. `final-audit-live/live-results.json` lists URL statuses, navigation durations, selected headers, console and request results. `final-audit-live/` contains ten live homepage screenshots. `final-audit-preview/` contains protected screenshots and `visual-contact-sheet.png`. `final-backend-results.json` contains redacted status, schema, draft and governance results.

## Architecture and live availability

| Layer or check | Status | Evidence |
| --- | --- | --- |
| Astro SSR, TypeScript and Tailwind | PASS | Node standalone and Vercel-adapter production builds completed. Protected Astro fixture returned 200 with locale-specific CMS responses. |
| Vercel serving | FAIL | 38 fixed routes and one eligible article returned 500. Root HTTPS redirect was 301 to `/fr/`; HTTP upgraded with 308. Unknown localized paths also returned 500. The failing homepage responses had empty bodies and provided no active content or navigation. |
| Render basic reachability | PASS | HTTPS ping and Studio returned 200. HTTP redirected to HTTPS. Root redirected to Studio. |
| Render content and editor readiness | FAIL | `/jumlage-delivery/content` and `/jumlage-delivery/editor-ready` returned 404 with the saved credential. The same response can mask an absent or mismatched credential. The active secret, extension version and editor guard require provider access. |
| Render authenticated health | FAIL | HTTP 503 and `SignatureDoesNotMatch`. Anonymous health returned 403 while the ping endpoint stayed available. |
| Supabase PostgreSQL | PASS | Connected using `verify-full`; the administrator read from Render matched a database account. Snapshot, grants and views checked below. |
| Supabase S3 | FAIL | Authenticated storage health fails. Directus exposes zero file records, and the DB application role cannot read the storage schema. A real hosted authorized/unauthorized file round trip remains blocked. |
| Provider operating cost | BLOCKED | Versioned Render blueprint specifies Free. Vercel plan eligibility, Supabase plan, usage and actual invoices require provider access. No paid service was introduced. |

The live browser run saw 38 console HTTP errors, no uncaught page JavaScript errors and zero rendered links or images to crawl. Empty 500 responses provide no positive evidence for the absence of broken page assets. Header defaults applied to the failed requests, including HSTS, anti-framing, nosniff, Referrer-Policy, Permissions-Policy and the localized CSP. Provider invocation logs and active runtime settings remain unavailable. The local SSR fixture returned the intended **503** with Retry-After when its upstream was unavailable. Direct invocation of the generated Vercel handler without CMS configuration likewise returned localized 503 pages for FR and EN. The public 500 cause remains unverified.

Direct checks of the configured institutional destinations returned HTTP 200 for UMA/ENMV, ENVF, ENVT, EnvA, Oniris and VetAgro Sup. Both WOAH language URLs returned HTTP 403 to the audit client. Human browser access to WOAH remains unverified.

## Page-by-page results

Every row below represents corresponding French and English routes. **500 / 500** records FR then EN. The sole eligible live article was French and its detail URL returned 500. Fixture columns describe both locales except where stated. All 40 fixture overview/detail URLs had one H1, matching document language and no horizontal overflow at 390, 768, 1024, 1440 and 1920 px.

| Page | FR / EN production | Observed design, content and behavior in the protected fixture | Remaining issue |
| --- | --- | --- | --- |
| Accueil / Home | 500 / 500 | Green editorial hero, period, four figures, project CTA, three linked WP cards, news/resources columns, seven-site index and footer. Layout stacks at 390 px. | Official photo and logos, three eligible articles, approved resources and both editorial approvals. |
| Le projet / About the Project | 500 / 500 | Breadcrumbs and five source-backed sections. Sticky desktop contents and mobile disclosure. Impact anchor followed in browser. | Authorize copy and photographs. |
| Partenaires et gouvernance / Partners and Governance | 500 / 500 | Seven sections, coordinator and team reuse, dynamic counts, separate committee views and initials fallback. | Official institutional assets and profile/role/portrait approvals. |
| Programme de travail / Work Programme | 500 / 500 | Responsive three-card overview with correct detail destinations. | Approve programme subtitle and public WP records. |
| WP1 | 500 / 500 | Six numbered activities. Keyboard expansion and associated fixture entries. | Complete and approve activity bodies. |
| WP2 | 500 / 500 | Full funding paragraph in preview. Shared lead profiles. | Four indicative activities lack hosted translations. Confirm official titles and numbering. |
| WP3 | 500 / 500 | Transversal WP and restitution entry. | Confirm approved scope and associated content. |
| Actualités et événements / News and Events | 500 / 500 | Localized synthetic listing with dates, links and WP filter. | Public article and event workflow, eligible EN content, media and captions. |
| Article detail | Single eligible FR 500 / no eligible EN | Synthetic FR and EN URLs render, body is sanitized and language switch opens equivalent article. | Verify the real eligible article and protected lifecycle. |
| Résultats et ressources / Results and Resources | 500 / 500 | Overview links six topics and uses source-backed introduction in fixture. | Approve copy and fixtures' intended equivalents. |
| Référentiel de compétences / Competency Framework | 500 / 500 | Three stats and seven macro-competencies. | Confirm version and approval. Detailed capabilities remain restricted. |
| Analyse curriculaire / Curriculum Analysis | 500 / 500 | Methodological summary with no public matrix rendered. | Validate final copy and protected documents. |
| Évolution du cursus et de l’internat / Curriculum and Internship Development | 500 / 500 | Three source-backed axes and explicit qualification of scenarios. | Approve each language and editorial version. |
| Innovation pédagogique / Teaching Innovation | 500 / 500 | Source-backed draft structure, with panel copy. | Rights-cleared illustrations and same-topic news links. |
| Modernisation clinique / Clinical Modernisation | 500 / 500 | Clinical sections and the exact French funding scope in CMS. | Approve English equivalence, copy and permitted photos. |
| Bibliothèque documentaire / Document Library | 500 / 500 | Synthetic resource with filters, language and download affordance. Filter/reset exercised. | Verify real PDF upload/delivery and document-detail expectations. |
| Communication et médias / Communication and Media | 500 / 500 | Synthetic gallery, caption/credit handling and localized sections. | Verify rights, real photographs and related articles/videos. |
| Contact | 500 / 500 | Three sections, institution links and mail links from eligible fixture data. | Confirm official destinations, contact details and shared portraits. |
| Mentions légales / Legal Notice | 500 / 500 | Footer route and provisional source-backed drafts in each locale. | Legal review, publisher and credits. |
| Confidentialité / Privacy Policy | 500 / 500 | Footer route and localized provisional drafts. | Verify actual data processing, analytics, contact and legal approval. |

## Editorial, French/English and governance

All **39 French page and section records** selected by the fingerprinted DOCX importer matched the hosted draft title, description and body fields after whitespace normalization. The import preserves source meaning and leaves developer notes outside the selected fields. It organizes some prose into separate panels and line breaks. This comparison covers the selected draft records and does not confer approval. CMS holds 41 page translations per language including overview shells, three WP translations per language, seven activity translations per language and three contact translations per language. These are draft records. WP1 and WP3 activity seeds are six and one respectively. The Word file indicates four WP2 activities but does not provide validated contract descriptions for them.

The complete French OMSA funding limitation matched both the WP2 field and the clinical result funding body. The source distinguishes advisory and planning support from separate funding required for construction or renovation. Confirm the English text and approval before publication.

The private English sidecar prepares 52 page, WP, activity and contact entries. All 39 reviewed English page/section keys exist in the hosted draft table. English professional grades, specialties and committee roles remain incomplete. The comparison found **48 membership rows with French role text and no English role text**. No authorized English article was eligible. Media captions, approved PDF summaries, event translations and English legal approval remain open. Mark only independently approved translations eligible. Neither locale's outage yields rendered HTML suitable for a live mixed-language or editorial crawl.

| Governance reconciliation | Workbook | Hosted draft model |
| --- | ---: | ---: |
| Distinct team members | 22 | 22 |
| Tunisia / France | 15 / 7 | 22 stable team identities matched their source records |
| Restricted committee | 10 | 10 |
| Extended committee people / representations | 13 / 14 | 13 / 14 |
| Unique individual profiles | 28 | 28 |
| WP selections and responsibilities | 20 assignments | 20, zero unmatched |
| Available / still to collect | 1 / 27 portraits | 0 portraits attached |

The Excel validation reported zero duplicate-identity or relationship errors. The CMS has one person per stable identity. Membership comparison found zero missing source person/committee/French-role rows. Separate production row counts preserve the two representations. Team institutions in the workbook are ENMV 15, ENVT 4, EnvA 1, Oniris 1 and VetAgro Sup 1. All hosted membership rows are nonvisible. All 28 source photo permissions await confirmation. No facial recognition was used. Updates to active membership and shared portraits under editorial permissions require a protected hosted test.

## Responsive design and accessibility

Visually reviewed both protected homepage layouts at all five widths and representative project, governance, programme and library views. The green palette, serif headings, readable sans-serif body, consistent margins and restrained dark footer support the institutional style. The hero stacks at 390 px and shifts to text plus image at wider sizes. Mobile acronyms and language links wrap into usable rows, and the project designation wraps at the smallest width. Desktop uses a predictable text measure and sidebar. The sparse fixture leaves unequal visual density in the news and resources columns; final balance depends on actual authorized entries. The group photograph appeared at natural proportions in the fixture. Logo harmony cannot be scored visually with acronym placeholders.

| Protected design criteria | Score | Basis |
| --- | ---: | --- |
| Institutional identity and typography | 19/20 | Forest/sage/white palette, Source Serif 4 and Inter. Final logo harmony unverified. |
| Responsive layout and mobile usability | 18/20 | Five widths, coherent layout and no overflow. Real devices and touch verification pending. |
| Hierarchy and reading clarity | 17/20 | Clear headings, breadcrumb and contents patterns. Sparse body states limit verification. |
| Images and card alignment | 15/20 | Preview proportions and reusable card grid. Official logos and varied media pending. |
| Spacing and composition | 16/20 | Mostly consistent spacing, with the home feeds visually sparse. |
| **Preview visual score** | **85/100** | **Production design score BLOCKED** by empty 500 responses. |

Protected Playwright checks covered Enter/Escape menu behavior, mobile contents navigation, activity disclosure, alternate article link, catalogue operation, language attributes, one H1 and internal anchors. axe-core scans used WCAG 2.2 AA tags and related WCAG 2.0/2.1 A/AA rules. Visible focus was checked in the keyboard flow and source styling. Core foregrounds on the sage canvas are above the text threshold; real image captions and approved logos need manual assessment. Hosted screen-reader behavior, mobile touch sizes across all controls and content-specific alt accuracy remain unverified. No live accessibility conformance claim is made.

## CMS administration, publication and storage

Authenticated Directus metadata returned 25 collections, five folders and 47 relationships. The versioned Studio model carries French labels and descriptions, with stable keys and slug configuration. A current schema check found no hidden required key/slug flags. Previous hosted evidence records a successful studio draft creation and cleanup. This audit inventoried one active account and zero `JUMLAGE Editor` role or `JUMLAGE Editorial` policy. Editor creation, editing, approval, publish, withdrawal, archive, asset upload, events, pages, people, committees, WP associations and translations remain blocked on the intended account and healthy delivery. Confirm permission denials for schema, settings, infrastructure, policy and technical administrator management once the role exists.

The automated approval review rejected a live Studio test that would create and delete a synthetic draft on production. It cited the production data mutation and the requirement for explicit authorization. A protected hosted publication target was unavailable. The production French/English creation, approval, publish/edit, private photo/PDF, withdrawal, archive and cleanup sequence remains **BLOCKED**. The isolated Astro test exercised five eligibility states, immediate changes without a rebuild, both detail URLs, sanitized content, locale-scoped file serving and immediate file denial after withdrawal. It did not exercise the hosted write path. No production fixture was created in this audit.

An anonymous asset GET with a synthetic ID returned 403. Directus has zero file records and the eligible-file view had zero rows. This confirms the observed deny path and inventory, while bucket privacy and signed file lifecycle need provider-side evidence. The authenticated health signature failure requires checking the effective endpoint, signing region, key pair and running driver build. Do not change bucket privacy as a workaround.

## Database and security

- Verified TLS with `verify-full`, 25 tables, 25 primary keys, 47 foreign keys, 36 unique constraints and 77 check constraints, including 99 validated project constraints. Four security-barrier eligibility views were present. No grants to PostgreSQL PUBLIC or the three platform API roles were found across 62 protected relations. Those platform roles also lacked delivery-schema usage.
- The database showed one French eligible article, zero English eligible articles, zero eligible pages and zero eligible files. Anonymous Directus items, translations, files and asset access was denied. The hosted schema verifier also checked registration and anonymous policy, schema drift, constraints and rejected anonymous writes. Protected loopback HTML and assets required authentication and used no-store; preview HTML used noindex.
- The installed delivery configuration and token parity cannot be established from 404. Independent approval and draft confidentiality passed only in the read-only database snapshot and loopback eligibility test. Hosted revision change, withdrawal, archive, signed asset access and editor authorization require a protected environment.
- The credential scan reported 1,052 tracked/generated text files and distinct history objects scanned, with zero exact configured-secret or signature matches. Tracked public static files are fonts and placeholders. Two source JPEGs remain in repository history/current source without a usage reference or evidence of rights in this audit. They were absent from the generated public static tree. Private source and backup files were observed in ignored local paths. Binary photo rights, unrelated credentials outside the signature patterns and provider secret rotation are outside that scan.

## Performance

Playwright measured HTTP 500 navigation for the blank error responses. The first French navigation took **7,525 ms** and the English homepage took **170 ms** in that same run. Median across 38 routes was **167.5 ms**, ranging from 153 to 7,525 ms. These measurements are from one browser location and cannot identify whether Render cold start caused the first delay. Browser observers found no LCP on either homepage, and observed 0 CLS, 0 ms total long-task blocking and 0 transferred JavaScript bytes for the empty documents. These are error-response observations. Healthy-page Lighthouse performance, accessibility, best-practices and SEO scores, production image and font loading, and meaningful LCP/CLS/TBT are **BLOCKED**. No field performance data was available. The fixture showed self-hosted fonts and reserved image dimensions. Provider cold-start characterization remains unverified.

## Code quality and correction

| Check | Status | Evidence |
| --- | --- | --- |
| Astro and standalone TypeScript | PASS | Post-correction Astro check on 115 files produced zero errors, warnings or hints. TypeScript `--noEmit` passed using a check-compatible compiler. |
| Builds | PASS | Node production build and local Vercel adapter build. Local Node was 26; Vercel function target was Node 24. |
| Existing automated tests | PASS | Six assertions across editorial HTML and team import. The default sandbox blocked Node test subprocesses, and the built-in same-process test mode passed. |
| Protected Playwright | PASS | 200 route/viewport visits and 162 internal targets per run, 80 axe scans in the standard fixture and 86 after the correction. Both completed with zero reported errors/violations. |
| Package audit | PASS | `npm audit` reported zero known advisories for the checked dependency graph. |
| Maintainability | PARTIAL | Existing layouts and catalogue filter are shared. Unreferenced competency/curriculum prototype components, preview-only copy and legacy bundled content remain. Removal requires separate scope and a retired-path review. |

**Corrected P1 news filter.** An article assigned to WP1 and WP2 disappeared under WP2 because the catalogue exposed only its primary assignment. Playwright reproduced the failure. The item now exposes every associated WP using the same data format as the document library, with legacy primary-relationship support. Regression checks keep it visible under WP1/WP2 and hidden under unrelated WP3. The change is on the feature branch and does not resolve the production outage.

## GitHub and release

GitHub readback confirmed the feature baseline `85f47a6` and `main` `f9a056e` matched the local remote-tracking refs before changes. GitHub shows successful Vercel statuses for both refs. These statuses do not identify the production alias currently returning 500. The latest successful GitHub Render deployment record for `jumlage-cms` points to `f9a056e`, which differs from the V1.9 feature baseline. Read the actual active SHAs, build logs and invocation errors in the provider dashboards before correlating releases. No merge was authorized. The pre-existing untracked `docs/PROJECT_STATUS.md` was excluded. [GitHub repository](https://github.com/khalilabbes66-eng/JUMLAGE)

## Weighted scorecard

The score credits completed checks at their observed scope. Requirement compliance uses 1 for PASS, 0.5 for a demonstrated PARTIAL and 0 for blocked or failed items. Category criteria below allocate zero to unverified capabilities. Availability and publication are independent release gates.

| Category | Points | Rationale |
| --- | ---: | --- |
| Design and responsive | 12.75/15 | Protected visual score × 15%. |
| Editorial | 8/15 | 6 for verified source-supported drafts and funding, 2 for verified CMS integration; 7 pending content/approvals. |
| V1.9 compliance | 5.97/15 | `15 × (2 + 0.5 × 66) / 88`. |
| CMS and publication | 3/15 | 3 for authenticated metadata and protected renderer behavior; live editor and hosted lifecycle earn 0. |
| Security | 9/15 | 3 for HTTPS/headers, 3 for anonymous restrictions/ACL, 2 for source/bundle scan, 1 for loopback preview. Live file, editor and provider controls remain open. |
| Backend/infrastructure | 5/10 | 3 for PostgreSQL/schema, 1 for Render ping/Studio, 1 for verified local builds. Live Vercel, storage, delivery and deploy parity earn 0. |
| Bilingual | 2.50/5 | 1.5 for verified localized fixture routing, metadata and switch; 1 for hosted paired institutional drafts. Live approved copy and remaining translations earn 0. |
| Performance | 0/5 | No healthy production page to measure. |
| Accessibility | 3/5 | Two points for automated fixture checks and one for manual keyboard/visual checks. Deployed and assistive-technology coverage earn 0. |
| **Total** | **49.22/100** | **88 requirement rows tracked. 2 PASS, 66 PARTIAL, 5 FAIL and 15 BLOCKED.** |

## Release blockers and approvals

Resolve the Vercel 500, authenticated Render delivery rejection and S3 signature failure before rechecking readiness. A protected hosted target is required for the full synthetic workflow. Confirm the editorial manager's account, role, approval authority and training with the institution. Obtain approval for the formal bilingual designation, French and English copy, official logos and photographs, portrait/contact permissions, articles, events, results and resource rights, legal notices, publisher, domain, analytics and final public release. The source validates the green design identity and identifies several provisional editorial texts. The audit does not modify those texts or authorize publication. [Known issues](KNOWN_ISSUES.md)
