# JUMLAGE CMS data model

The local CMS stores one shared record for each entity and one record per language for its editorial content. The parent UUID pairs French and English versions even when their slugs, publication dates, and editorial decisions differ. The database has 25 project tables and five Data Studio folders. The folders hold metadata only. This layout fits the 25-collection Directus Core plan. [Directus plan limits](https://directus.com/pricing)

## Entities and relationships

```mermaid
erDiagram
    LANGUAGES ||--o{ CONTENT_TRANSLATIONS : localizes
    LANGUAGES ||--o{ ARTICLES_TRANSLATIONS : localizes
    LANGUAGES ||--o{ RESOURCES_TRANSLATIONS : localizes
    LANGUAGES ||--o{ MEDIA_TRANSLATIONS : localizes

    PAGES o|--o{ CONTENT_TRANSLATIONS : owns
    INSTITUTIONS o|--o{ CONTENT_TRANSLATIONS : owns
    PEOPLE o|--o{ CONTENT_TRANSLATIONS : owns
    COMMITTEES o|--o{ CONTENT_TRANSLATIONS : owns
    WORK_PACKAGES o|--o{ CONTENT_TRANSLATIONS : owns
    ACTIVITIES o|--o{ CONTENT_TRANSLATIONS : owns
    CATEGORIES o|--o{ CONTENT_TRANSLATIONS : owns
    SITE_SETTINGS o|--o{ CONTENT_TRANSLATIONS : owns
    CONTACT_INFORMATION o|--o{ CONTENT_TRANSLATIONS : owns

    INSTITUTIONS o|--o{ PEOPLE : affiliates
    INSTITUTIONS o|--o{ CONTACT_INFORMATION : hosts
    WORK_PACKAGES ||--o{ ACTIVITIES : contains
    WORK_PACKAGES o|--o{ ARTICLES : relates
    ACTIVITIES o|--o{ ARTICLES : relates
    WORK_PACKAGES o|--o{ RESOURCES : relates
    ACTIVITIES o|--o{ RESOURCES : relates
    ARTICLES ||--o{ ARTICLES_TRANSLATIONS : owns
    RESOURCES ||--o{ RESOURCES_TRANSLATIONS : owns
    MEDIA ||--o{ MEDIA_TRANSLATIONS : owns

    COMMITTEES ||--o{ COMMITTEE_MEMBERS : has
    PEOPLE ||--o{ COMMITTEE_MEMBERS : joins
    WORK_PACKAGES ||--o{ PEOPLE_WORK_PACKAGES : has
    PEOPLE ||--o{ PEOPLE_WORK_PACKAGES : joins
    ARTICLES ||--o{ ARTICLES_CATEGORIES : classifies
    CATEGORIES ||--o{ ARTICLES_CATEGORIES : labels
    RESOURCES ||--o{ RESOURCES_CATEGORIES : classifies
    CATEGORIES ||--o{ RESOURCES_CATEGORIES : labels
    ARTICLES ||--o{ ARTICLES_RESOURCES : cites
    RESOURCES ||--o{ ARTICLES_RESOURCES : appears_in
    ARTICLES ||--o{ ARTICLES_MEDIA : illustrates
    MEDIA ||--o{ ARTICLES_MEDIA : appears_in
    MEDIA_TRANSLATIONS ||--o{ MEDIA_GALLERY_ENTRIES : contains
    FILE_ASSETS ||--o{ MEDIA_GALLERY_ENTRIES : supplies
    DIRECTUS_FILES ||--o| FILE_ASSETS : has_approval
    FILE_ASSETS o|--o{ CONTENT_TRANSLATIONS : supplies
    FILE_ASSETS o|--o{ ARTICLES_TRANSLATIONS : supplies
    FILE_ASSETS o|--o{ RESOURCES_TRANSLATIONS : supplies
    FILE_ASSETS o|--o{ MEDIA_TRANSLATIONS : supplies
```

A row in `content_translations` has exactly one owner among its nine optional foreign keys. Each individual diagram edge shows that a particular owner type is optional. The database enforces ownership across the complete set.

| Area | Design |
| --- | --- |
| Pages and site settings | A stable page key can represent each institutional section without hardcoding its translated slug. A singleton contains shared site configuration and links to localized branding, footer and legal copy. |
| Institutions and governance | A person is entered once and can participate in several committees and Work Packages. Each junction has ordering, and Work Package assignments distinguish members and coordinators. A contact can belong to an institution or represent the project in general. |
| Programme | Each activity belongs to one Work Package. An article or resource links to at most one of an activity or a Work Package. The activity supplies its Work Package when both need to be displayed. |
| Publications and taxonomy | Articles and resources have separate editorial records and reuse categories through junctions. Article resources and media can be reused by multiple articles. |
| Media and documents | A file approval record refers to exactly one private Directus file. Resources can use an approved download or an HTTPS link. A gallery belongs to a specific media translation, so alternative text and captions follow that locale. |

## Translation strategy

- `languages` includes the two technical records `fr` and `en`. French is first in the selector. Disabling a language withdraws its translations from delivery eligibility.
- `content_translations` covers pages, institutions, people, committees, Work Packages, activities, categories, site settings, and contacts. Articles, resources and media have dedicated collections for their specific forms.
- Titles and descriptions are editable within each language. Route-bearing collections have ASCII lowercase slugs unique within a locale and owner collection. The same slug can be used by the corresponding translation in another language.
- Dates shared by the subject, references, ordering and invariant codes stay on the parent. The article publication date belongs to the translated publication. A second language has its own editorial copy and approval.
- Data Studio uses the native Translations interface for articles, resources and media. For the shared collection, use **Traductions** on the parent, create a local version and select its language. The parent is linked automatically. Field notes explain which optional fields apply to the current record. [Directus translations](https://directus.com/docs/guides/content/translations)

## Publication and authorization

1. Draft editorial copy in the appropriate language. `draft` and `not_requested` are the default values.
2. Set publication to `pending_review` when the copy is ready for review and authorization to `pending` when permission is requested. These track separate decisions.
3. Record `granted` after authorization. Set publication to `published` only after editorial review. PostgreSQL rejects `published` paired with any other authorization state.
4. To withdraw published content or a file, set publication to `archived` and authorization to `refused` together when rights have been withdrawn. The data and its relationships are retained.
5. The delivery eligibility views require a live locale, `published`, and `granted`. They also check attachments. An article-resource link requires eligible versions of both records in the same language. Withdrawing a file immediately removes dependent resources and galleries from eligibility.

Directus delivery stays private. Astro reads the approved projection server-side. The editorial manager records institutional approval and publishes each translation. See [security](SECURITY.md) for the role boundaries.

## V1.9 governance and programme

People reuse the same profile, shared portrait approval and primary institution across directories. Committee associations carry a represented institution, a French or English role, and an independent visibility switch. The `team` and `coordination` records use the same association model as the restricted and extended committees. Work Package membership records distinguish leads from members.

Articles and resources select multiple programme associations through the existing Categories picker. The database creates a reference category for each Work Package or activity. That record points to its source and supplies an association without creating another editorial content record. An activity association also resolves its parent Work Package in the delivery projection.

See [database schema](DATABASE_SCHEMA.md) for field definitions and [backend operations](BACKEND.md) for installation and tests.
