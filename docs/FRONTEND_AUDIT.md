# JUMLAGE frontend audit

**30 November 2026**

The frontend has a coherent bilingual structure and a simpler masthead. The next improvements should help mobile visitors reach the content faster, make sparse pages more useful, and confirm that real publications work in the existing templates. The editorial typography, color palette and navigation can carry those improvements.

## What was verified

| Check | Result |
| --- | --- |
| Build and types | `npx astro check` reported zero diagnostics. `npm run build` generated 34 localized pages. |
| Routes and navigation | Playwright loaded all 34 French and English routes at 390, 768, 1024, 1440 and 1920 CSS px, for 170 page loads. All 854 same-origin links and fragment references resolved. Every language alternate linked back to its equivalent. |
| Responsive behavior | No horizontal document overflow, console warnings or errors, or failed requests appeared in the tested Chromium runs. Desktop dropdowns and the mobile menu passed Enter, Space, Tab, Escape with focus return, and outside-click dismissal. The skip link moved focus to the main landmark. |
| Visual review | Reviewed fresh 390 and 1440 px captures of the eight sections and checked the routes in both locales. The masthead uses spacing to group links and an underline for the current route. |
| Accessibility | axe-core 4.14.1 reported zero violations in 68 WCAG-tagged scans at 390 and 1440 px. Each page had one main landmark and one `h1`. The results cover automated checks and the keyboard interactions above. Screen-reader and cross-browser testing remain open. |
| Media and transfer size | In the local photo-enabled build, the homepage WebP selected at 390 px was about 21 KB and at 1440 px about 35 KB. The Project portrait was about 24 KB. The built stylesheet was about 33 KB and the self-hosted font about 27 KB before transfer compression. These are local asset sizes. Field performance is unmeasured. |

The responsive and photo measurements come from the local checkout, which contains the two supplied photos. The public review branch uses the homepage's existing text panel and omits the Project portrait pending publication clearance. The review branch was validated independently.

## Improvements in order

| Priority | Evidence | Change and acceptance check |
| --- | --- | --- |
| 1. Bring real content forward on mobile | At a 390 × 844 viewport in both languages, the Project overview began at about 856 px and the partner directory at 769 px. Project shows five jump links before its overview and Partners shows seven before its directory. The ruled jump menus also read more heavily than the new masthead. | Use a compact, clearly labeled on-page disclosure on narrow screens and retain the expanded desktop rail. Use spacing and underlined links to match the masthead. At 390 px in both languages, confirm the first substantive section starts within the initial viewport, and test every existing fragment, focus movement and opening from a deep link. |
| 2. Make sparse sections useful now | News and the library have zero items. Media shows four categories without records. Governance has repeated pending blocks. Contact offers partner destinations while project contact and legal copy are still pending. | Give each empty view one relevant next step using an existing destination. Lead with the verified partner and Work Package links and group repetitive pending governance notices. Verify that each of the eight sections offers a clear onward path in both languages. Confirm approved contact and legal copy before release. |
| 3. Finish photo and institutional identity | The local homepage and Project images decode correctly and retain meaningful alt text through their crops. Captions, credits and usage rights are unverified. The English masthead displays OMSA while the English footer and project facts use WOAH. Approved institutional marks are still absent. | Confirm usage rights and credits, add localized captions with `figure` and `figcaption`, and use the approved language-specific branding. Review both crops at all five widths and on a high-density mobile device. Tune the homepage title wrap at desktop widths so it reads as one project identity beside the photo or text panel. |
| 4. Test the populated editorial templates | Current news, resources, media, and governance records are empty. The source implements article routes, news and library filters, pagination, galleries, and the curriculum matrix. Empty-state checks leave those populated flows unexercised. | Use approved records or an isolated fixture build to test long French and English titles, filtering and reset, page navigation, zero matches, translation fallback, downloads and gallery controls. Check keyboard and screen-reader behavior with content visible. |
| 5. Close discoverability and release QA gaps | Published pages have localized titles, descriptions and reciprocal alternate links. Zero generated localized pages have canonical tags, and the checkout has no sitemap, custom localized 404 or browser regression suite. | Configure the intended site origin, canonicals, complete alternate sets and sitemap. Validate a hosting-level French root redirect and add a useful localized error screen. Add repeatable smoke checks for the bilingual routes, empty and populated states, menu focus, and shared layouts. |

## Relevant implementation

- [Navigation and mobile disclosure](../src/components/layout/Navigation.astro) · [Mobile menu](../src/components/layout/MobileMenu.astro) · [On-page contents](../src/components/layout/PageContents.astro)
- [Project](../src/components/layout/ProjectPage.astro) · [Partners](../src/components/layout/PartnersPage.astro) · [Home](../src/components/layout/HomePage.astro)
- [Institutional content](../src/content/institutional.ts) · [Catalogue controls](../src/components/ui/FilterCatalogue.astro) · [Shared metadata](../src/layouts/BaseLayout.astro)
