# ENMV–ENVF design system

The visual identity uses an academic editorial structure. A forest-green masthead rule anchors the interface, large serif titles establish hierarchy, and a lighter sans-serif guides reading and navigation. Alternate compact data bands, open editorial sections, and ruled lists so each section has a rhythm appropriate to its content.

## Color and typography

| Token | Value | Role |
| --- | --- | --- |
| `primary` and `ink` | `#132E28` | Main text, wordmark, footer, and the homepage project panel |
| `accent` | `#23674F` | Primary project action, active states, text links, and focus on light surfaces |
| `accent-hover` | `#174F3B` | Hovered or pressed accent actions |
| `canvas` | `#F1F4F0` | Introductions and grouped editorial regions |
| `surface` | `#FFFFFF` | Reading surface, dropdowns, and controls |
| `tint` | `#E1EBE0` | Key figures strip and selected interaction backgrounds |
| `muted` | `#4C5E56` | Summaries, secondary information, and essential control boundaries |
| `divider` | `#CBD5CD` | Decorative rules and group boundaries |

Use Georgia with Times New Roman fallback for editorial titles and figures. Use the self-hosted Plus Jakarta Sans variable font for body copy, navigation, controls, and metadata. It supports weights 200–800 and loads with `font-display: swap`. The base layout preloads the Latin WOFF2 for French and English. Set headings by document order and choose the display, page, or section scale independently. Body copy starts at 1 rem. Keep regularly used labels at 0.875 rem or above and reserve 0.75 rem for short metadata.

## Page composition

- `Container` caps the content area at 81 rem and applies fluid gutters. `editorial-grid` uses 12 tracks from 768 px. Keep long copy close to 65 characters per line. Use the shared fluid section spacing for major transitions and block spacing for related content.
- The homepage pairs the project title, a short bilingual introduction and the primary link with a media slot. While approved media is pending, the slot presents the project’s countries, theme and dates. Place the four figures directly below it. Use open Work Package links, a publication area, and a site index.
- Section pages use breadcrumbs, a compact page title and a short introduction. Long pages can use the navigation rail from 1024 px and an inline contents list below that breakpoint. Start a new content group with a thin rule.
- Programme links present the Work Package code, its full title and a clearly labeled action. News uses date and category metadata with optional approved photos. The library uses ruled document entries with title, summary, metadata and access link.
- Use one concise availability message when an entire catalogue is empty. On populated catalogues, keep searchable or filterable records server-rendered and reveal controls after enhancement. Announce filtered result counts with a live status. Native image lazy-loading applies to editorial photography below the first viewport.
- The footer groups the localized project identity, verified institutional destinations, legal status and local contact link.

## Institutional assets

Load official ENMV, ENVF, ENVT and OMSA/WOAH logo files on the light masthead once they are available. Keep their intrinsic proportions and colors. Declare their dimensions in `InstitutionalBanner.astro` and place public files in `public/logos/`. Use text acronyms while the files are pending.

Use authentic, rights-cleared institutional photography. Supply a localized caption, meaningful alt text, the credit and any license terms. Provide responsive sources and intrinsic dimensions. Use an eager image for the homepage lead when supplied, and lazy-load photos below the fold. The hero’s `media` slot accepts the image and caption without changing project content.

## Interaction and accessibility

- Native disclosures group the desktop navigation at 1024 px and above. The smaller layout uses a compact Menu beside the wordmark and lists all eight destinations. Enter and Space activate the disclosures. Escape returns focus to the trigger. Outside pointer interaction or keyboard focus closes an open disclosure.
- Route links use `aria-current` and a visible indicator. Switch languages through the equivalent published route. Use the target-language home in cases where a detail page lacks a published translation.
- Reserve at least 44 × 44 CSS px for standalone controls. Keep visible underlines on editorial links and visible focus outlines on light and dark surfaces. Honor reduced-motion preferences and system colors.
- Check both locales at 390, 768, 1024, 1440 and 1920 px. Exercise the skip link, disclosures, localized routes, keyboard traversal and catalogue controls.

The ratios below come from the token values. Measure composited states and photographed surfaces in the rendered browser. [WCAG 2.2 contrast minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum)

| Foreground on background | Contrast |
| --- | --- |
| Primary on white | 14.49:1 |
| Primary on canvas | 13.07:1 |
| Primary on tint | 11.84:1 |
| Muted on white | 6.90:1 |
| Muted on canvas | 6.22:1 |
| Accent on white, or white on accent | 6.72:1 |
| Accent on canvas | 6.06:1 |
| Accent on tint | 5.49:1 |
| White on hover accent | 9.47:1 |

The Plus Jakarta Sans WOFF2 and SIL Open Font License 1.1 are in `public/fonts/`. [Plus Jakarta Sans project](https://github.com/tokotype/PlusJakartaSans)
