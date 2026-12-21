# ENMV–ENVF Twinning Project

## Project structure

French is the default locale and `/` redirects to `/fr/`. The French and English
homepages, project, partners and governance, work programme, news, results and
resources, media, and contact pages use the shared layout. Work Package pages,
results subsections, and published article pages use the nested locale routes.

| Directory | Purpose |
| :-------- | :------ |
| `src/pages/` | Localized homepages and shared overview and detail route definitions. |
| `src/components/layout/` | Shared page structure, such as headers and footers. |
| `src/components/ui/` | Reusable interface components. |
| `src/components/sections/` | Components for institutional website sections. |
| `src/layouts/` | Shared page layouts. |
| `src/i18n/` | Locale definitions and shared interface translations. |
| `src/lib/` | Shared TypeScript utilities and service integrations. |
| `src/styles/` | Global styles and design tokens. |
| `src/types/` | Shared TypeScript types. |
| `src/content/` | Approved permanent data with localized records and reusable governance associations. |
| `public/logos/`, `public/images/`, `public/fonts/` | Static assets served at their original paths. |
| `docs/` | Project requirements and technical documentation. |

See the [Astro project structure guide](https://docs.astro.build/en/basics/project-structure/) for details on its file conventions.

## 🧞 Commands

All commands are run from the root of the project, from a terminal:

| Command                   | Action                                           |
| :------------------------ | :----------------------------------------------- |
| `npm ci`                  | Installs the locked dependencies on Node 24      |
| `npm run dev`             | Preview approved public content at `http://localhost:4321/` |
| `npm run review:institutional` | Review private V1.9 drafts and photos at `http://127.0.0.1:4388/` |
| `npm run build`           | Build your production site to `./dist/`          |
| `npm run preview`         | Preview your build locally, before deploying     |
| `npm run check`           | Check Astro and TypeScript files                  |

## Content and CMS integration

Astro prerenders the public website from approved repository data, including Markdown news and events and their eligible assets. Decap CMS edits news and events through GitHub. Only the OAuth start and callback run on demand. Keep private institutional sources and credentials in restricted storage outside Git.

Local V1.9 review uses the supplied manifest and photos in `private-inputs/`. [Local review setup](docs/STATIC_CONTENT_GUIDE.md#private-review)

See [static architecture](docs/STATIC_ARCHITECTURE.md), [GitHub CMS setup](docs/GITHUB_CMS_SETUP.md), [maintaining static content](docs/STATIC_CONTENT_GUIDE.md), and the [French editorial guide](docs/GUIDE_EDITORIAL_FR.md).
