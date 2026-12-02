# Team and editorial import

Keep the Office originals and any extracted JSON in `private-inputs/`. Run the commands from the repository root. The Office reader uses Windows PowerShell on Windows and PowerShell 7 on other platforms. It reads ZIP/XML workbook data without evaluating formulas or resolving external XML entities.

## Validate the workbook

```powershell
node infrastructure/directus/import-team.mjs "private-inputs/Trombinoscopes_jumelage_OMSA_ENMV_ENVF.xlsx" --dry-run
node --test infrastructure/directus/verify-team-import.test.mjs
```

The dry run reports counts, validation errors by sheet and row, and discrepancies without printing identities or contact details. The four sheets reconcile to 28 profiles, 22 team members, 10 restricted committee members and 13 extended committee members with 14 representations. The team distribution is 15 ENMV, four ENVT and one each from VetAgro Sup, Oniris and EnvA. The workbook records one portrait available, 27 to collect and 28 authorizations still pending. The import leaves the portrait fields empty.

The workbook supplies a single display name per person. The import preserves this name and private source provenance. Assign the separate given and family name fields after confirming them. An existing profile with a matching name and a different identifier must be reconciled in Studio before import.

## Import to isolated Directus

Use the [isolated stack](BACKEND.md#v19-isolated-rehearsal), with Directus on loopback port 8056. Run the team import before importing the institutional editorial material, so the contact records can link to the existing institutions.

```powershell
node infrastructure/directus/import-team.mjs "private-inputs/Trombinoscopes_jumelage_OMSA_ENMV_ENVF.xlsx" --apply
node infrastructure/directus/import-editorial-v19.mjs "private-inputs/Recommandations_corrections_site_jumelage_V1.9.docx" --apply --english-json=private-inputs/english-editorial-v19.json
```

The source document is fingerprinted. Review and update the paragraph selections when its contents change. The optional English JSON maps `pages`, `workPackages`, `activities` or `contacts` to objects keyed by the matching French record key. Supply `title` and optionally `description`, `paragraphs` and a Work Package `funding_scope`.

Both commands create only missing records. Repeat the same command after interruption. Existing translations, associations and approved content are preserved. An existing empty draft from the old page seed needs editorial reconciliation before it is replaced. Team identities use deterministic UUIDs derived from the workbook identifiers. A committee association identifies one person and one representation. Project coordination and membership use separate associations, so removing one leaves the profile intact.

Use Directus to review names, assignments, professional contacts and rights. Upload a portrait only when its attribution is confirmed, then link a single file-authorization record from the person's profile. Publish each language and authorize each association only after institutional approval.
