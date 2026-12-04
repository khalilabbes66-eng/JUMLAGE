# ENMV–ENVF design system

The visual identity uses an academic editorial structure. A forest-green masthead rule anchors the interface, large serif titles establish hierarchy, and a lighter sans-serif guides reading and navigation. Alternate compact data bands, open editorial sections, and ruled lists so each section has a rhythm appropriate to its content.

## Color and typography

| Token | Value | Role |
| --- | --- | --- |
| `primary` | `#142F28` | Headings, wordmark, and footer |
| `ink` | `#202923` | Main body text |
| `accent` | `#23674F` | Primary project action, active states, text links, and focus on light surfaces |
| `accent-hover` | `#174F3B` | Hovered or pressed accent actions |
| `canvas` | `#EAF2ED` | Introductions and grouped editorial regions |
| `surface` | `#FFFFFF` | Reading surface, dropdowns, and controls |
| `tint` | `#E1EBE0` | Key figures strip and selected interaction backgrounds |
| `muted` | `#4C6055` | Summaries, secondary information, and essential control boundaries |
| `divider` | `#CBD5CD` | Decorative rules and group boundaries |

Use Source Serif 4 for editorial titles and figures, with Georgia as the fallback. Use Inter for body copy, navigation, controls, and metadata. Both Latin WOFF2 files are self-hosted and load with `font-display: swap`. The base layout preloads Source Serif 4. Set headings by document order and choose the display, page, or section scale independently. Body copy starts at 1 rem. Keep regularly used labels at 0.875 rem or above and reserve 0.75 rem for short metadata.

## Page composition

- `Container` caps the content area at 81 rem and applies fluid gutters. `editorial-grid` uses 12 tracks from 768 px. Keep long copy close to 65 characters per line. Use the shared fluid section spacing for major transitions and block spacing for related content.
- The homepage pairs the project title, a short bilingual introduction and the primary link with a media slot. While approved media is pending, the slot presents the project’s countries, theme and dates. Place the four figures directly below it. Use open Work Package links, a publication area, and a site index.
- Section pages use breadcrumbs, a compact page title and a short introduction. Long pages use a sticky contents rail from 1024 px and an expandable contents list below that breakpoint. The current section is highlighted as readers scroll. Start a new content group with a thin rule.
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

The rendered accessibility checks cover contrast, headings, link names, controls, and landmarks in both languages. [WCAG 2.2 contrast minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum)

Both font licenses are included in `public/fonts/`. [Source Serif](https://github.com/adobe-fonts/source-serif) · [Inter](https://github.com/rsms/inter)
