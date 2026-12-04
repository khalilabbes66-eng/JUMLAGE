# JUMLAGE V1.9 final design

The French and English site shares the validated green identity, self-hosted Source Serif 4 headings and Inter body text. The editorial design uses fine rules, restrained page spacing and a reading column near 65 characters. The header presents ENMV, ENVF, ENVT and OMSA in that order, with a permanent language selector, keyboard-operated navigation and labeled acronym placeholders for review.

| Pages | Completed presentation |
| --- | --- |
| Homepage | Exact French heading, subtitle and introduction in the private draft, project period, four key figures, three linked Work Package cards, latest eligible news, authorized resources and the site index. The candidate group photograph retains its full frame in protected preview. |
| Project, governance and contact | Shared breadcrumbs, title and introduction with a sticky or expandable contents list. Five project sections and seven governance sections. Reusable profiles show their institution, responsibilities and Work Packages where available. Contact details use approved CMS records and official institutional links. |
| Programme | Shared overview cards and three detail pages. Work Packages show their independent introductions, coordinators, numbered disclosures and related CMS content. Clinical teaching keeps the complete funding statement. |
| News and media | Structured article markup, optional photos and captions, Work Package and activity links, and related content. Localized media displays eligible photos with credits and alternative text. |
| Results and documentary library | Six topical pages. The competency framework displays 7, 33 and 136 and the seven source macro-competencies. The curriculum page contains the public methodology draft. Library filters cover category, year, Work Package and document language. English pages select English editorial translations independently of the document's original language. |
| Footer and legal | Three columns, project support, approved contact details, institutional links and a dynamic copyright year. Legal notice and privacy drafts appear in protected preview. |

## Editorial workflow

The V1.9 Word document and all four workbook sheets were reconciled against the extracted sources. The repeatable import matches established page keys and workbook identities, creates missing translations as drafts, and fills only empty overview drafts with their original seed titles. Unapproved photos stay in the ignored private input directory. Editorial summaries, profiles, legal copy and supporting files require their normal Directus authorization before public delivery.

Run `import-team.mjs` before `import-editorial-v19.mjs` when preparing a fresh target. Both commands default to a dry run. The explicit `--apply-hosted-drafts` option checks the JUMLAGE Render origin and V1.9 schema and uses the administrator credential supplied privately through the existing Directus client. Use the reviewed DOCX fingerprint and the private English sidecar for editorial copy.

Rich text is filtered on the server before rendering. The markup preserves headings, paragraphs, lists, quotations, tables, captions and links. Inline images use only eligible, locale-scoped file references. The protected loopback preview requires authentication for its pages and proxied assets.

## Verification

The local preview uses the private draft sources and synthetic news, resource and media fixtures. Screenshots are kept under the ignored `private-inputs/final-screenshots/` directory because they contain provisional text and photographs. The responsive suite covers both languages from 390 px through 1920 px, checks internal links and anchors, and includes axe accessibility scans, dropdown keyboard behavior, activity expansion and document filters.

| Check | Result |
| --- | --- |
| Responsive browser verification | 200 visits across 40 localized routes at 390, 768, 1024, 1440 and 1920 px. No horizontal overflow or uncaught browser errors. |
| Visual review | 80 captured mobile and desktop screens reviewed across both languages. |
| Accessibility and links | 80 automated axe scans returned zero violations for the selected WCAG tags. The suite verified 162 internal links and their anchors. The eight official institutional URLs returned HTTP 200, including both WOAH language versions. |
| Technical verification | Astro and TypeScript reported zero errors. Six importer and rich-text tests passed. The standalone and Vercel SSR builds succeeded. Vercel selected Node 24 on the local Node 26 build host. |
| Publication safeguards | The synthetic public-delivery browser test passed five language eligibility states, immediate withdrawal, private asset routing and the safe CMS unavailable response. The private preview denied anonymous page and photo requests. |

The [editorial content status](EDITORIAL_CONTENT_STATUS.md) lists the missing material and approvals. The [production issue log](KNOWN_ISSUES.md) records provider checks separately from the private design preview.
