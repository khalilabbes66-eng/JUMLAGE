# ENMV–ENVF design system

The V3 visual identity pairs warm white with soft black and forest green. Outfit establishes the reading hierarchy across pages and controls. Open editorial sections, rounded cards and restrained pastel backgrounds give each section room to breathe.

## Color and typography

| Token | Value | Role |
| --- | --- | --- |
| `primary` | `#292524` | Headings, wordmark, main actions, and footer |
| `ink` | `#44403C` | Main body text |
| `accent` | `#2D6A4F` | Active states, text links, and focus on light surfaces |
| `accent-hover` | `#1E503A` | Hovered or pressed accent actions |
| `canvas` | `#FDFCF8` | Reading canvas and introductions |
| `surface` | `#FFFFFF` | Reading surface, dropdowns, and controls |
| `sage` | `#E8EFE8` | Selected controls and restrained feature surfaces |
| `lavender` | `#EFEDF4` | Decorative gradients and selected cards |
| `soft-surface` | `#F5F5F4` | Secondary surfaces |
| `muted` | `#78716C` | Secondary text on white or warm white |
| `muted-readable` | `#6C655F` | Secondary text on tinted surfaces |
| `divider` | `#E7E5E4` | Decorative rules and neutral boundaries |

Outfit is self-hosted as variable Latin and Latin Extended WOFF2 subsets. The base layout preloads the Latin file, and each subset uses `font-display: swap`. Choose display, page, section and card sizes by hierarchy. Use `soft-card` for a 24 px white card, or use a compact 16 px or feature 32 px radius through the card size. Apply `soft-card-interactive` to whole-card actions so their hover and focus treatment reflects the link behavior.

## Page composition

- `Container` caps the content area at 81 rem and applies fluid gutters. `editorial-grid` uses 12 tracks from 768 px. Keep long copy close to 65 characters per line. Use the shared fluid section spacing for major transitions and block spacing for related content.
- The homepage pairs the project title, bilingual introduction and primary action with the group photograph. The four project figures sit under the introduction on desktop and under the photograph on mobile. The media slot uses a labeled placeholder while a photograph is unavailable. Paper grain is limited to the home and interior introductions, and the hero uses static sage and lavender washes.
- Section pages use breadcrumbs, a compact page title and a short introduction. Long pages use a sticky contents rail from 1024 px and an expandable contents list below that breakpoint. The current section is highlighted as readers scroll. Start a new content group with a thin rule.
- Programme links present the Work Package code, its full title and a clearly labeled action. News uses date and category metadata with optional approved photos. The library uses ruled document entries with title, summary, metadata and access link.
- Use one concise availability message when an entire catalogue is empty. On populated catalogues, keep searchable or filterable records server-rendered and reveal controls after enhancement. Announce filtered result counts with a live status. Native image lazy-loading applies to editorial photography below the first viewport.
- The footer groups the localized project identity, verified institutional destinations, legal status and local contact link.

## Institutional assets

The approved ENMV, ENVF, ENVT and OMSA/WOAH WebP logos live in `src/assets/logos/` and are referenced centrally in `src/content/shared/institutional-partners.ts`. `InstitutionLogo` uses their intrinsic proportions and colors in the warm-white masthead, homepage and governance cards, and light footer tiles. The full OMSA/WOAH wordmark is used in all four placements. The supplied compact icon is available for a layout with explicit branding clearance.

Use authentic, rights-cleared institutional photography. Supply a localized caption, meaningful alt text, the credit and any license terms. Provide responsive sources and intrinsic dimensions. Use an eager image for the homepage lead when supplied, and lazy-load photos below the fold. The hero’s `media` slot accepts the image and caption without changing project content.

## Interaction and accessibility

- The floating sticky pill holds the official wordmark, the FR/EN selector and the desktop disclosure groups or compact mobile menu. The partner strip stays above it. Enter and Space activate disclosures, Escape returns focus to the trigger, and outside interaction closes the menu. Use the native accordion with a plus icon for existing expandable material.
- Route links use `aria-current` and a visible indicator. Switch languages through the equivalent published route. Use the target-language home in cases where a detail page lacks a published translation.
- Reserve at least 44 × 44 CSS px for standalone controls. Keep visible underlines on editorial links and visible focus outlines on light and dark surfaces. Honor reduced-motion preferences and system colors.
- Check both locales at 390, 768, 1024, 1440 and 1920 px. Exercise the skip link, disclosures, localized routes, keyboard traversal and catalogue controls.

The rendered accessibility checks cover contrast, headings, link names, controls, and landmarks in both languages. [WCAG 2.2 contrast minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum)

The Outfit license is included in `public/fonts/Outfit-OFL.txt`. [Outfit font and license](https://github.com/google/fonts/tree/main/ofl/outfit)
