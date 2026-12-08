# JUMLAGE static website and Git-based CMS

Astro builds the French and English public site as static HTML, CSS, JavaScript and approved media. Vercel serves these files through its CDN. GitHub stores the source. Decap CMS gives the two authorized editors an interface to write Markdown, manage publication assets and merge editorial changes. The GitHub OAuth start and callback are the only on-demand routes.

| Content | Delivery |
| --- | --- |
| Permanent text, institutional links, governance and programme | Typed public data under `src/content/`. Astro generates pages at build time. |
| News and events | Astro content collections read `src/content/articles/` and `src/content/events/`. The build requires `published` and `authorized`, validates locale and dates, and sanitizes Markdown. It generates both listings, detail pages, latest news and related Work Package entries. |
| Publication photos and PDFs | Decap writes source files under `src/assets/editorial/`. The build reads only files referenced by eligible entries. It checks paths, types and sizes, produces responsive WebP images, and emits only separately authorized attachments. |
| Administration | `/admin/` serves the pinned local Decap bundle. GitHub OAuth uses PKCE, signed state, an expiring browser cookie, exact popup origin, two immutable GitHub user IDs and a private-repository write-permission check. |

The repository replaces Directus as the source for new publications. PostgreSQL, Render and Supabase S3 are outside the public website's request path. The legacy Directus infrastructure and backups remain available for rollback. [Migration report](MIGRATION_REPORT.md)

## Publication boundary

The OAuth callback requires the exact JUMLAGE repository to be private. Configure both allowed accounts before any editor uploads drafts. Decap's GitHub backend requires the OAuth App `repo` scope for a private repository. That gives the browser a token with the signed-in user's GitHub permissions. Repository-wide rights and changes to protected branches must be managed through GitHub. Enforcing content-directory-only access would require a separate publishing mechanism. [GitHub CMS setup](GITHUB_CMS_SETUP.md)

Use an authenticated Vercel preview for review. Repository privacy and `noindex` are different controls. Each static build skips unapproved entries and copies only referenced approved media. Protected previews therefore also show only the public-eligible data set. Review unapproved text and media inside the authorized Git or Decap workflow.

Permanent institutional drafts can also be reviewed on the developer's machine with `npm run review:institutional`. The command binds to `127.0.0.1`. The development server reads the ignored review manifest and delivers the two allowlisted images as responsive WebP variants. Production builds and hosted previews always use the approved static data set, including when the local review flag is present. [Static content guide](STATIC_CONTENT_GUIDE.md#private-review)

## Release and rollback

1. Verify the encrypted Directus content and file export and the authorization list. Preserve the current production deployments.
2. Follow the GitHub and Vercel setup, confirm both logins and a denied unrelated account, then exercise synthetic publication, redeployment and withdrawal in protected staging.
3. Once authorized, merge the reviewed change into `main`. Verify the production deployment commit, localized routes, admin and automatic deployment from the editorial account.
4. For rollback, restore the prior production Vercel deployment while the Directus stack remains online. Reverse any production Git settings separately if required. Keep backup and old deployment access restricted.

Withdrawal takes effect when the replacement static deployment becomes current. Restrict or remove affected older Vercel deployments where authorized, and handle search caches, Git history and public copies separately. [Static content guide](STATIC_CONTENT_GUIDE.md)
