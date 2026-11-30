# ENMV–ENVF visual audit

## Evidence and scope

The audit covers the eight institutional sections, the document library, and the Work Package detail pattern. The local Astro development server ran at `http://127.0.0.1:4321`. The hosted site was unreachable from this environment. The desktop and mobile images available for inspection are archived local reviews at 1440 px and 360 px, from more than one earlier revision. The current checkout was reviewed in source and rendered HTML. For example, the archived homepage shows an ENVT photo and a site index, while the starting checkout renders a photo placeholder, key figures, Work Packages, news, resources, and the site index.

The archived screenshots are in [before/archived](../artifacts/screenshots/before/archived/). Desktop and mobile evidence includes the homepage, all seven section pages, the library, and disclosure states. The [after directory](../artifacts/screenshots/after/) records the capture blocker.

## Findings and implemented responses

| Section | Baseline finding | Redesign |
| --- | --- | --- |
| Home | The archived lead strongly favored the photo and gave little context about the partnership. The starting checkout reserved a large empty rectangle for the unavailable photo. Its full dark figures section and repeated card blocks competed with the hero. | Add the project purpose and primary action beside a compact, typographic project panel with a slot for approved lead photography. Bring a four-figure strip directly below the hero, give the project introduction its own reading width, and pair news and resources in one band. |
| Project | The descriptive text and facts panel competed with a tall lead and a numbered contents rail. Repeated outlined pending labels gave preliminary copy too much emphasis. | Keep the fact panel and anchored sections, tighten the title area, and use sentence-case status text and quieter notice styling. |
| Partners and Governance | The partner directory was easy to scan, but the long mobile contents list delayed it. Pending governance panels repeated the strongest visual treatment and made the page feel heavier than its available information. | Preserve the directory and governance destinations. Simplify the contents rail, use smaller open typography for groups, and reduce contrast and ornament around pending states. |
| Work Programme | Boxed entries repeated the same border and badge, with long names wrapping unevenly. On the starting home page the Work Package summaries had no direct detail links. | Use the same open, ruled link pattern on the home and programme pages. Each entire item links to its own detail page. Preserve recognized WP codes and activity descriptions. |
| News and Events | The mobile view placed three actionable-looking filters and a search result count ahead of a zero-record message. Available stories in the template would have appeared as enclosed cards with multiple badges. | Present a concise empty message for an empty catalogue. With records, keep filters and give stories open typographic entries with category, date, summary, and approved photography where available. |
| Results and Resources | Numbering and directional glyphs added noise to equal-priority topics. The library filter form dominated both captured widths when the inventory was empty. | Group topics in a ruled link list and add a direct homepage path to the library. Render a compact empty library or searchable, ruled document entries with access metadata when records exist. |
| Communication and Media | Four repeated empty blocks and the contents list created a long page with little to act on. | Use a single shared empty message and keep the four category names and fragment IDs. Restore the contents rail and section layouts as approved media is added. |
| Contact | Pending contact blocks came before working partner website links. The archived mobile page required substantial scrolling to reach the links. | Prioritize the partner directory when contact records are unavailable. Restore the contact-first order when public contact details exist. Add a persistent localized contact destination in the footer. |

The archived mobile header dedicated a full row to a collapsed Menu and displaced content when expanded. The redesign places its trigger beside the wordmark and opens the route list under the masthead. Desktop navigation retains its two discovery groups. Both disclosures support Escape, focus return, and dismissal when interaction leaves them. Across templates, differentiated serif headings and sans-serif body text, shorter introductions, and fewer boxed sections establish a clearer reading order.

## Review and validation

The available review proceeded in three implementation passes. The first revised the shared grid, typography, masthead, hero, and figures. The second revised the programme entries, publications, library, and contact priorities. The third simplified all-empty media, reduced repeated status styling, and adjusted focus on the dark footer. These passes were checked in source and rendered HTML. Screenshot-based redesign iterations remain pending.

| Check | Result |
| --- | --- |
| Astro type check and production build | Passed. `npx astro check` reported zero errors, warnings or hints. `npm run build` produced 34 localized pages. |
| Internal navigation and language equivalents | Passed at the HTTP and markup level. All 34 localized routes returned HTTP 200. All 854 same-origin anchors resolved, including fragments. Language equivalents linked back reciprocally. The root redirected to `/fr/`. |
| Accessibility structure | Each localized page rendered one main landmark and one `h1`, the expected document language, native navigation disclosures, unique IDs, and a skip link. This was a markup check. |
| Contrast | The principal text and action token combinations were calculated from the WCAG relative-luminance formula. The sampled light-surface pairs range from 5.49:1 to 14.49:1. The footer uses a white focus outline. Browser-composited and assistive-technology checks remain pending. |
| Empty and loading states | The French and English news and document library pages rendered an empty message without a filter form. The self-hosted font returned HTTP 200. The available public routes emitted no image sources to exercise. Populated catalogue interactions, image decoding, and loading behavior remain browser checks. |
| Playwright at 390, 768, 1024, 1440, and 1920 px | Blocked at all five widths before opening a page. Playwright returned `spawn EPERM`. A direct Chromium launch for connection over its debugging endpoint ended with Windows `Access is denied (0x5)`. Dropdown and mobile-menu interactions, keyboard traversal and focus, overflow, console errors, image loading, responsive layouts, and wider browser accessibility remain unverified. |
| Screenshot comparison | Inspected archived desktop and mobile screenshots. Fresh local before and after screenshots and three visual iterations remain pending because Chromium could not stay running. |

## Pending institutional material

- Official full-color ENMV, ENVF, ENVT and OMSA/WOAH marks with approved public usage.
- Rights-cleared lead photography representing the twinning partnership or both institutions, with localized captions, credits and permission details. The earlier archive shows a credited ENVT campus photograph. The current checkout has no source image for it.
- Approved newsroom, media and document entries, plus public governance details, contact information and legal copy. These affect the final density and rhythm of the populated templates.
