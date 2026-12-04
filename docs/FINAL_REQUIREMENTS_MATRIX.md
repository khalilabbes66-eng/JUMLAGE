# JUMLAGE V1.9 final requirements matrix

Audit date **4 December 2026**. Source references below come from the supplied V1.9 Word document and four-sheet trombinoscope workbook. The private source files and individual records are excluded from this report. The latest audit recorded HTTP 500 on all 38 fixed production routes, so rendered functionality cited below comes from a protected loopback fixture. Hosted draft, database and security observations were verified separately. See [final audit and evidence](FINAL_WEBSITE_AUDIT.md).

**PASS** requires a completed check on the environment named in the row. **PARTIAL** is verified progress with an unmet condition. **FAIL** is an observed defect or unmet requirement. **BLOCKED** identifies an unavailable prerequisite. **NOT TESTED** means the check was outside the available evidence.

## Accueil and navigation

| ID | Requirement | Status | Actual evidence | Remaining correction or validation |
| --- | --- | --- | --- | --- |
| ACC-01 | Add four official logos | PARTIAL | Protected preview rendered acronym slots in ENMV, ENVF, ENVT, OMSA order. No eligible assets in production. | Obtain the official files, rights, and verify rendered originals and proportions. |
| ACC-02 | Reduce the heading size | PARTIAL | Preview heading uses fluid serif type with no horizontal overflow at five widths. | Confirm the balance with approved hero media in the target deployment. |
| ACC-03 | Add subtitle and introduction | PARTIAL | Hosted French draft matched source and rendered in the fixture. English draft exists. | Editorial review and authorization in each language. |
| ACC-04 | Add official photograph | BLOCKED | Fixture image renders with reserved dimensions. Hosted CMS has zero files. | Obtain approval, attribution and working private upload. |
| ACC-05 | Optimize empty space | PARTIAL | Preview stacks the hero and index at mobile widths. Thin news/resources columns reflect the sparse fixture. | Review with a representative authorized feed. |
| ACC-06 | Show 2025–2028 | PARTIAL | Period appears in protected preview hero and footer. | Confirm deployed rendering. |
| ACC-07 | Display the four key figures | PARTIAL | Preview displays 3 years, 2 countries, 5 schools and 3 WPs in both locales. | Confirm deployed rendering. |
| ACC-08 | Display three WP cards | PARTIAL | Three WP translations per locale in CMS and three linked cards in preview. | Review copy and approve public delivery. |
| ACC-09 | Populate latest news | FAIL | One French article translation eligible in SQL, no English eligible articles and both live listings HTTP 500. Fixture demonstrates a news item. | Restore delivery and authorize additional items with rights-cleared media. |
| ACC-10 | Show authorized resources | PARTIAL | Fixture renders a resource. Hosted eligible-file view is empty. | Verify authorized hosted resource and PDF delivery. |
| ACC-11 | Retain Explore the Website | PARTIAL | Seven preview destinations rendered; browser validated internal routes and anchors. | Repeat on restored production. |
| ACC-12 | Complete official institution links | PARTIAL | Header and contact link markup rendered in preview. Six configured destinations returned 200. Both WOAH URLs returned 403 to the audit HTTP client. | Confirm WOAH browser access and official authorization. |
| ACC-13 | Complete legal information and credits | BLOCKED | Both legal texts exist as private drafts, both live legal pages per locale return 500. | Legal review, credits, domain/publisher confirmation and authorization. |
| ACC-14 | Harmonize identity and logos | BLOCKED | Green identity visible in preview with acronym placeholders. | Review balance with all rights-cleared logo files. |
| NAV-01 | Group project, governance and programme | PARTIAL | Desktop disclosure opened on Enter and closed on Escape in fixture. | Validate in live release and confirm grouping institutionally. |
| NAV-02 | Rename first entry “Présentation du projet” | PARTIAL | French preview uses the requested label, English uses “About the Project”. | Confirm on intended release. |
| NAV-03 | Reach subsections from each page | PARTIAL | Fixture validated 162 internal targets, including anchors; mobile contents opened and navigated. | Crawl deployed pages including newly eligible content. |
| NAV-04* | Active state, mobile menu and locale continuity | PARTIAL | Header and locale switch rendered; article cross-language link and keyboard disclosure behavior exercised in fixture. | Recheck published alternate routes and external links. |
| IMG-01 | Obtain ENMV logo | BLOCKED | ENMV acronym slot rendered. Hosted Directus file inventory is empty. | Obtain the official approved original. |
| IMG-02 | Obtain ENVF logo | BLOCKED | ENVF acronym slot rendered. Hosted Directus file inventory is empty. | Obtain the official approved original. |
| IMG-03 | Obtain ENVT logo | BLOCKED | ENVT acronym slot rendered. Hosted Directus file inventory is empty. | Obtain the official approved original. |
| IMG-04 | Obtain OMSA logo | BLOCKED | OMSA acronym slot rendered. Hosted Directus file inventory is empty. | Obtain the official approved original. |
| IMG-05 | Obtain the main project photograph | BLOCKED | Candidate photograph was displayed in the protected fixture. No eligible file or release approval was available. | Obtain the rights-cleared original, caption and credit. |
| FOOT-01* | Permanent green footer, three columns, automatic year, links and common contact | PARTIAL | Preview rendered dark footer, period and links. Source uses dynamic year and CMS-gated contact, support and legal links. | Verify the approved copy and credited assets in production. |

## Project and governance

| ID | Requirement | Status | Actual evidence | Remaining correction or validation |
| --- | --- | --- | --- | --- |
| PRO-01 | Retain institutional template | PARTIAL | Shared green layout rendered at five widths in both languages. | Confirm deployed scope. |
| PRO-02 | Retain breadcrumbs | PARTIAL | Fixture rendered localized breadcrumb links covered by route crawl. | Verify on live routes. |
| PRO-03 | Include five specified project sections | PARTIAL | Five French records matched imported source text in hosted drafts. English drafts exist. | Obtain approval and verify public rendering. |
| PRO-04 | Populate the contents menu automatically | PARTIAL | Five source-backed sections rendered in the fixture and the final anchor navigated. | Verify after a real CMS edit on a protected hosted target. |
| PRO-05 | Keep desktop sidebar visible during scroll | PARTIAL | Desktop preview uses the sticky sidebar; screenshot review covered the rendered layout. | Verify scroll and focus in the restored deployment. |
| PRO-06 | Include authorized project photographs | BLOCKED | Image slots render from eligible CMS data; production has zero files. | Obtain image rights and restore storage. |
| PRO-07 | Adapt contents navigation to smartphone | PARTIAL | Playwright at 390 px expanded the contents and followed the impact link. | Verify live touch behavior. |
| PRO-08 | Use the chosen designation | PARTIAL | Header and page shell use the coordinated designation in preview. | Confirm official naming in both languages. |
| GEN-01 | Harmonize the designation sitewide | PARTIAL | Locale constants are shared; source-backed prose also contains contextual uses of ENMV–ENVF. | Review formal versus contextual references and secure bilingual approval. |
| PAR-01 | Retain governance layout | PARTIAL | Governance fixture rendered the green institutional template at five widths. | Verify with production content and logos. |
| PAR-02 | Align subtitle with OMSA–ENMV–ENVF | PARTIAL | Hosted French draft subtitle matched the source-backed import. | Approve both localized drafts. |
| PAR-03 | Present five schools with logos and links | PARTIAL | Workbook and fixture group team by five schools; production has no eligible logos. | Verify official logos, URLs and approved school descriptions. |
| PAR-04 | Explain OMSA support | PARTIAL | French hosted support draft matches source and preview renders the section. | Approve facts, wording and translation. |
| PAR-05 | Reuse two coordinator profiles | PARTIAL | Two coordination memberships in hosted CMS and fixture renders reused profiles. | Approve profiles, portraits and membership visibility. |
| PAR-06 | Name WP leads | PARTIAL | Workbook has three leads each for WP1 and WP2. All 20 WP assignment rows matched source. | Review and approve leads and responsibilities; WP3 is transversal in the source. |
| PAR-07 | Group team trombinoscope by institution | PARTIAL | 22 hosted team records match workbook total, split 15 Tunisia and 7 France in source. Fixture groups by institution. | Approve entries and verify live groups. |
| PAR-08 | Add restricted committee directory | PARTIAL | 10 distinct hosted members and 10 source rows; zero visible memberships. | Approve composition and portraits. |
| PAR-09 | Add extended committee directory | PARTIAL | Hosted CMS counts 13 people with 14 representations, matching source. Zero visible memberships. | Confirm both representations for the shared identity before release. |
| PAR-10 | Add all seven contents entries | PARTIAL | Preview renders seven governance anchors covered by browser crawl. | Verify after authorized content delivery. |
| PAR-11 | Centralize profile and portrait reuse | PARTIAL | 28 stable identity/name pairs in hosted DB match workbook; fixture shows the shared model. | Verify updating one approved portrait across multiple protected hosted views. |
| PAR-12 | Integrate governance paragraphs | PARTIAL | Source-selected French governance drafts matched hosted records; English records exist. | Verify the review and authorization state of responsibilities and prose. |
| PAR-13 | Confirm facts and publication rights | BLOCKED | No profile portrait attached, all workbook photo authorizations pending, all imported memberships nonvisible. | Obtain name, role, portrait and contact approvals. |

## Programme de travail

| ID | Requirement | Status | Actual evidence | Remaining correction or validation |
| --- | --- | --- | --- |
| PRT-01 | Retain programme layout | PARTIAL | Fixture rendered programme and three WP detail routes in both locales. | Verify live styling and layout. |
| PRT-02 | Align programme subtitle | PARTIAL | Hosted French draft matches source-selected subtitle. | Confirm institutional approval and deployed English. |
| PRT-03 | Integrate three cards | PARTIAL | Three cards rendered in each fixture language. | Approve all three WP records. |
| PRT-04 | Reuse cards on home | PARTIAL | Homepage fixture uses the same programme entries and links as the overview. | Verify public rendering once the feed is restored. |
| PRT-05 | Provide one detail page per WP | PARTIAL | All six localized WP URLs rendered 200 on fixture and 500 on production. | Restore delivery then verify actual programme pages. |
| PRT-06 | Integrate editorial texts | PARTIAL | Three WP descriptions prepared in both languages. WP1 detail body and WP2 activities require source completion. | Supply contractually verified copy without inventing activity details. |
| PRT-07 | Number activities | PARTIAL | Six WP1 and one WP3 activity records per locale; WP1 numbering visible in preview. | Confirm contractual numbering and supply WP2 activity records. |
| PRT-08 | Reuse individual leads | PARTIAL | Hosted assignment rows matched the workbook. Shared people data rendered in fixture. | Validate approved roles and visibility with the editorial manager. |
| PRT-09 | Expand activities | PARTIAL | WP1 activity opened via keyboard in the fixture. | Add authorized detail and verify other activities with real copy. |
| PRT-10 | Associate news with WP and activity | PARTIAL | Fixture displays associated article in programme and tests secondary WP filter. | Verify editing associations and public delivery in hosted staging. |
| PRT-11 | Associate results and resources | PARTIAL | Fixture shows linked document via WP and activity and tested library filtering. | Exercise multiple eligible associations against hosted data. |
| PRT-12 | Preserve the full funding paragraph | PASS | Hosted French WP2 funding field and clinical funding draft body both matched the V1.9 paragraph in full. | Review English equivalence and approve both public placements. |
| PRT-13 | Edit associations through Studio | BLOCKED | Relationship schema exists. Hosted editor role and policy counts are both zero. | Provision intended role after guard recovery and verify through Studio. |

## Results, contact, legal, administration and bilingual coverage

An asterisk denotes a tracking ID assigned for requirements without a numbered source row.

| ID | Requirement | Status | Actual evidence | Remaining correction or validation |
| --- | --- | --- | --- | --- |
| RES-01* | Intro and six results topics | PARTIAL | All 14 overview/detail fixture routes served 200. All 14 corresponding live routes returned 500. | Restore live delivery and approve introductions. |
| RES-02* | Competencies 7/33/136 and seven macro-competencies | PARTIAL | Numbers and high-level list render in fixture. | Review source version and keep detailed capacities restricted. |
| RES-03* | Curriculum methodology only | PARTIAL | Source-selected draft is methodological and fixture omits detailed matrices. | Validate public release edge cases against real resources. |
| RES-04* | Curriculum and internship in three axes | PARTIAL | Three separate source-backed draft panels render. | Review translation and avoid presenting scenarios as adopted. |
| RES-05* | Teaching innovation, four illustrated components and related news | PARTIAL | Four source-backed text blocks exist; no approved illustrations or related results feed verified. | Supply authorized media and confirm associations and distinctions between development stages. |
| RES-06* | Clinical modernization and funding limits | PARTIAL | Source-backed themes and exact French funding text in private CMS. | Relink and verify approved live copy without releasing internal plans. |
| RES-07* | Library facets, document records and downloads | PARTIAL | Fixture tested filter/reset; data model carries category, authors, year, WP and original language. Zero hosted eligible files. | Verify all facets, document detail expectation and approved PDF lifecycle. |
| RES-08* | Restrict internal documents | PARTIAL | Zero eligible files, four security-barrier views and anonymous asset denial verified. | Retest signed upload/delivery/withdrawal with a protected hosted object. |
| NEWS-01* | Localized news listing, dates and article pages | FAIL | One eligible French article in database; listing returned 500 and public details unavailable. Synthetic FR/EN details render locally. | Restore serving, validate real article paths, and exercise events and event-specific data. |
| MEDIA-01* | Galleries, caption, credit, media and associated publications | PARTIAL | Fixture renders synthetic gallery and source-provided metadata; hosted files count zero. | Verify rights, captions and credits per locale and association delivery. |
| CON-01* | Three sections, websites and official logos | PARTIAL | Fixture shows the contact sections and website labels. No logos in hosted files. | Validate official links and rights. |
| CON-02* | Three clickable emails and common footer email | PARTIAL | Per-locale CMS drafts contain three contacts. Fixture renders mail links. | Approve role and address display and recheck with live page and footer. |
| CON-03* | Reuse coordinator portraits | BLOCKED | Fixture renders shared profile records. Hosted linked portraits count zero. | Obtain rights and validate reuse of the same CMS asset. |
| LEG-01* | Legal notice and privacy pages plus permanent links | BLOCKED | Both locales have private legal drafts and path structures; production HTTP 500. | Institutional and legal sign-off, then verify footer navigation and published scope. |
| LEG-02* | Credits, publisher, hosting and data disclosures | BLOCKED | Word text is provisional and no sign-off was provided. | Confirm controller/publisher, hosting, cookies, analytics and rights. |
| ADM-01* | French collections, descriptions, menus and manageable relationships | PARTIAL | Authenticated CMS metadata shows five folders, 25 collections and 47 relations. Local model carries French labels. | Walk through actual French Studio with the intended editor. |
| ADM-02* | UUIDs, stable keys, slugs and nested translations | PARTIAL | Authenticated live metadata has no hidden required key/slug flags. Earlier Studio evidence records successful save. | Repeat synthetic draft save on a protected hosted target. |
| ADM-03* | Editor operations for all content types | FAIL | One active account, zero managed editor roles or policies. | Establish the editorial account, exact allowed operations and approval authority. |
| ADM-04* | Protect schema, settings, secrets, permissions and administrators | PARTIAL | Anonymous reads denied and repository separates editor policy from admin. | Verify authenticated editor denials after role provisioning. |
| ADM-05* | Private preview | PARTIAL | Loopback preview requires authentication, sends no-store and noindex; hosted protected target unavailable. | Verify hosted preview with scoped data and independent credentials. |
| ADM-06* | Publication, update, withdraw and archive without deploy | FAIL | Live delivering protected endpoints return 404 with saved credential; live frontend returns 500. Local fixture demonstrates immediate state changes. | Repeat entire lifecycle on protected hosted infrastructure with storage. |
| ADM-07* | Only designated permanent staff accounts | FAIL | Hosted inventory reports one active account and no managed editor role. | Confirm the designated manager's access and keep the permanent roster to the two intended roles. |
| BIL-01* | Permanent FR/EN selector and equivalent routes | PARTIAL | Static localized paths and fixture article-language continuity tested. | Verify active deployment and one-language-only behavior. |
| BIL-02* | Localized copy, roles, professions, media, PDFs and interface | PARTIAL | 52 English institutional source-side draft entries prepared. Hosted memberships with French responsibilities and no English role field value remain. | Complete and approve source-accurate translations, legal, media and PDF summaries. |
| BIL-03* | Independent eligibility and metadata | PARTIAL | HTML language assertions passed on all fixture visits; isolated lifecycle split locale eligibility. Live database has one eligible French article and no English equivalent. | Repeat independence and confidentiality check on protected hosted target. |
| TRO-01* | Workbook counts and stable identity reconciliation | PASS | Direct extraction and hosted aggregate comparison verified 22 team, 15/7 in workbook, 10 restricted, 13 extended people, 14 representations and 28 unique profiles. | Reconcile subsequent editorial changes against the current workbook. |
| TRO-02* | Dynamic counts, multiple representations and WP responsibilities | PARTIAL | Workbook and DB relationship rows agree by identity/role, and protected fixture renders counts without hardcoded roster totals. | Verify live active/inactive transitions and all institutional labels. |
| TRO-03* | Optional fields and missing portrait fallback | PARTIAL | Fixture shows initials and omits absent fields; hosted records have zero attached portraits. | Verify approved shared portrait with storage. |
| TRO-04* | Editor can add members and update all affiliations | BLOCKED | Schema supports relations; editorial role unavailable. | Exercise create, modify, disable and omit empty fields with the intended editor. |
