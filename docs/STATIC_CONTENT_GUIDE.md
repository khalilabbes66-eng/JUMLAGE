# Maintaining permanent JUMLAGE content

The technical maintainer updates permanent institutional content in the repository. Decap CMS manages news, events and their translations, photographs and attachments through private GitHub branches. This replaces the V1.9 Directus workflow.

## Editing permanent content

| Material | Source |
| --- | --- |
| Localized page headings, introductions and paragraphs | `src/content/fr/pages.ts` and `src/content/en/pages.ts` |
| Partner institutions and links | `src/content/shared/institutions.ts` |
| Work Package copy, activities and funding scope | `src/content/shared/programme.ts` |
| People, committees, responsibilities and institutional representations | `src/content/shared/governance.ts` |
| Permanent contact, media and resource entries | `src/content/institutional.ts` |
| Translated navigation and interface labels | `src/i18n/` |

1. Obtain public website approval for the exact text or file, each language, and the individual fields to be published. Obtain separate approval for distribution through the GitHub repository where required. Keep approval records and source originals in restricted storage.
2. Add only approved copy to the corresponding French or English dataset. Preserve existing keys and localized routes. Leave entries or optional fields absent until approved. Keep the complete funding-scope wording together when adding it to WP2.
3. Use stable person identifiers and one record per person. Enter Work Package assignments and committee representations on that record. Use one membership entry per represented institution when a person has two roles. The directory calculates its own totals.
4. Add approved photographs and logos under `src/assets/` using Astro local imports. Set `local` on the `ImageAsset` to the imported metadata, with `src`, `width` and `height` from the same import. Set approval only on the approved locale record and supply localized alternative text and any required credit. Check the optimized derivative and its visual placement. Use priority loading for the hero and lazy loading below the fold. Use the existing initials placeholder when an authorized profile has no authorized photo.
5. Build the site and review both languages, mobile and desktop layouts, and the affected localized routes. Verify that public assets and generated HTML contain only released material. Deploy the reviewed revision through the authorized Vercel release process.

## Private review

The original Word and Excel documents, draft French and English material, and supplied photographs remain in the ignored `private-inputs/` directory. In this workspace, run `node private-inputs/prepare-institutional-review.mjs` to refresh the private `institutional-review.json` manifest and WebP derivatives from the supplied sources. The manifest contains source text, English review drafts, governance records and authorized-use flags. Keep the manifest, derivatives and private review captures out of Git and deployment inputs.

Run `npm run review:institutional` and open `http://127.0.0.1:4388/fr/` or `http://127.0.0.1:4388/en/`. Use `npm run review:institutional -- --port 4389` to choose another port. The review banner identifies draft content. `npm run dev` uses the same approved data as production builds and Vercel previews. Copy only cleared entries when preparing a public release. The two supplied images were JPEG originals and have local WebP derivatives for review.

To check public content parity, install the Playwright Chromium browser. Run `npm run dev` in one terminal and `npm run build` followed by `npm run preview -- --port 4322` in another. Then run `npm run test:content`. Set `JUMLAGE_DEV_URL` and `JUMLAGE_PREVIEW_URL` to override the default ports 4321 and 4322. Set `JUMLAGE_PRODUCTION_URL` to compare a deployed public URL from the same revision.

The source review reconciled all four workbook sheets, including 28 distinct profiles and 14 extended-committee representations. The roster fields and photos remain pending public release. Current public records provide the site structure, institutional identifiers and public links, and the three Work Package labels. The following release items remain open:

- Institutional approval of the V1.9 page copy and English equivalents, legal notices, contact details, profile fields, committee roles, and the WP2 funding paragraph.
- The verified contractual WP2 activity descriptions, cleared permanent resources, and permanent communication and gallery material.
- Publication and repository clearance for the two supplied photos, 27 additional portraits, and four official logo files with clearance.

## Adding an article or event directly

1. In the private repository, run `npm run new:article -- fr titre-court` or `npm run new:event -- en event-title` to create a draft. You can also create the Markdown file under `src/content/articles/` or `src/content/events/`, in the `fr/` or `en/` subfolder. Use a lowercase dash-separated filename and keep `language` consistent with the folder.
2. Include `title`, `language`, `translationKey`, `slug`, `summary`, `publicationDate`, `publicationStatus`, `authorizationStatus`, and a Markdown body. An event also requires `eventDate` and `location`. Dates use `YYYY-MM-DD`. Reuse `translationKey` in the other language, and keep the current localized slug when updating a publication. Optional keys include `workPackages`, `cover`, `coverAlt`, `gallery`, and `attachments`.
3. Put repository-cleared publication files in `src/assets/editorial/`. Use references such as `/src/assets/editorial/example.webp` in metadata. Supply alt text for the cover and gallery images. Give each PDF attachment a `label` and its own `authorizationStatus`. Omit confidential attachments entirely.
4. Start with `publicationStatus: draft` and `authorizationStatus: pending`. After approval, set `publicationStatus: published` and `authorizationStatus: authorized` for that translation. Build and inspect the authorized preview, then merge to trigger the production build. The same data model applies in Decap. [French editorial guide](GUIDE_EDITORIAL_FR.md)

## Withdrawing static content

Remove the affected entry from both authorized locales and delete any withdrawn derivatives from the public source tree. Build and deploy the removal, then confirm the public alias serves the new commit and that affected routes and file URLs no longer return the withdrawn material. Inspect previous Vercel deployment URLs and restrict access or remove affected deployment artifacts as authorized. Handle CDN copies, Git history, external caches and third-party copies through the project's release and incident procedures. A current deployment change cannot recall copies already downloaded by visitors.

For articles and events, change the affected language to `archived` or revoke its authorization and publish the change through Git. The next build excludes that edition and all assets without an eligible reference. [French editorial guide](GUIDE_EDITORIAL_FR.md)
