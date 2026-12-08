# AGENTS.md

## Project Overview

Institutional website for the ENMV–ENVF twinning project
(2025–2028).

The website must be bilingual (French and English),
responsive, accessible, secure and maintainable.

## Technology Stack

- Astro
- TypeScript
- Tailwind CSS
- Lucide Icons
- Directus CMS on Render
- PostgreSQL and S3 storage on Supabase
- Docker packaging for Render deployment
- Vercel for frontend hosting
- Git and GitHub

## Local Infrastructure Policy

- Use the existing hosted services for verification: Directus on Render,
  PostgreSQL and S3 on Supabase, and the frontend on Vercel.
- Do not start Docker Desktop, run Docker containers, or start local PostgreSQL
  or Directus services.
- Mark tests that require unavailable isolated infrastructure as **BLOCKED**.
- Local npm builds, Astro and TypeScript checks, API and HTTP verification,
  and Playwright tests are allowed. Keep local resource use minimal.
- Preserve the Dockerfiles and Docker configuration required for Render deployment.
- Require appropriate safeguards and authorization before modifying production
  data or database schemas.
- Follow this policy when a runbook or historical rehearsal describes starting
  local infrastructure.

## Design System

Use the editorial design tokens in `src/styles/global.css` and the patterns
in `docs/DESIGN_SYSTEM.md`. Forest green (#142F28), sage canvas (#EAF2ED),
white surfaces and green accent (#23674F) provide the interface colors.
Pair self-hosted Source Serif 4 editorial titles with Inter body copy.
Use fluid type and spacing, thin rules, and a clear reading width.
Reserve filled accent buttons for priority actions.

Use restrained transitions and honor reduced-motion preferences.
Use authentic, rights-cleared photography with accurate captions and credits.
Preserve official institutional logos and their colors.
Maintain accessible color contrast.
Check French and English at 390, 768, 1024, 1440 and 1920 px when changing
shared layouts. Inspect captured screenshots before recording visual QA results.

## Development Rules

- Keep the architecture modular and maintainable.
- Use TypeScript with strict typing.
- Prefer reusable Astro components.
- Minimize client-side JavaScript.
- Avoid unnecessary dependencies.
- Never hardcode secrets or credentials.
- Do not overengineer solutions.
- Follow existing project conventions.
- Do not change the technology stack without approval.

## Functional Requirements

The website contains eight main sections:

1. Home
2. Project
3. Partners and Governance
4. Work Programme
5. News and Events
6. Results and Resources
7. Communication and Media
8. Contact

News and events must be manageable by non-technical editors through Decap CMS.
The private GitHub repository holds publication drafts. Public builds include
only authorized content. See `docs/STATIC_ARCHITECTURE.md`.

## Internationalization

- French and English support.
- Separate localized URLs.
- Independent translation publication status.
- Never publish unreviewed automatic translations.

## Security

- Enforce administrator and editor permissions.
- Never expose unpublished content.
- Protect unauthorized files at storage level.
- Never expose private API tokens to the frontend.
- Protect the staging environment with authentication.
- Do not publish unapproved institutional content.

## Quality Standards

- Target WCAG 2.2 AA accessibility.
- Mobile-first responsive design.
- Optimize images and loading performance.
- Use semantic HTML.
- Implement SEO metadata.
- Run available checks and builds within the local infrastructure policy before
  completing changes.

## Agent Workflow

- Inspect the existing code before making changes.
- Read relevant documentation in docs/.
- Work incrementally.
- Stay within the requested task.
- Explain important architectural decisions.
- Report errors and unresolved issues.
- Do not commit, push or deploy without approval.
- Never invent institutional information.

## Source of Truth

The official project requirements take priority over
assumptions or design suggestions.

Refer to docs/REQUIREMENTS.md for detailed requirements.
