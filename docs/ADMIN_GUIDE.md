# JUMLAGE editorial guide

Open [local Data Studio](http://127.0.0.1:8055/admin/) and sign in with your own account. In your profile, choose French for the translated collection names and field labels. An administrator creates the editor's user, assigns **JUMLAGE Editor**, and provides the initial credentials through the institution's approved private channel.

## Edit in French or English

1. Open the relevant collection under **Contenus éditoriaux**, **Partenaires et gouvernance**, **Programme de travail**, or **Ressources et médias**.
2. Create the shared record, then add its French or English translation. Articles, resources and media use the native language selector. Other collections use **Traductions → Créer** and require a language selected in the drawer.
3. Enter the local title, summary, body and slug where required. French and English versions can have distinct slugs and publication dates. Website navigation and the eight institutional entry URLs stay stable.
4. Save as **Brouillon**, or move the translation to **En relecture** when ready. An administrator confirms the text and publication rights, sets **Accordée** for authorization and **Publié** for publication. The other language can remain in draft.

The eight draft page records are keyed as `home`, `project`, `partners-and-governance`, `work-programme`, `news-and-events`, `results-and-resources`, `communication-and-media`, and `contact`. Their labels come from the existing site. They start as drafts. The current homepage shows the most recent three eligible articles for the active language. Project subsection pages use `project-overview`, `project-cooperation`, `project-objectives`, `project-methodology`, or `project-impact`. A results-topic landing page can use `result-` followed by its documented topic key.

## Attach files

Upload to the private Studio library and create an **Autorisations des fichiers** item pointing to the file. Add the appropriate credit and supporting rights reference. Attach the approval item from the translation or gallery. Publications use `file_assets`, with direct file URLs kept private. The hosted delivery limit is 4 MB per file. For larger publications, use an individually approved HTTPS destination managed by the institution.

For a resource, select download, external link, or consultation. A download appears only when both the resource translation and its file are eligible. For external resources, enter a secure HTTPS destination. The administrator configures categories, membership and related-resource/media junctions where relevant.

## Correct or withdraw

Ask the administrator to withdraw publication and authorization before changing an approved revision. Move it to a draft or archived state and revoke the `granted` authorization as appropriate. Edit the records, then request approval again. To withdraw a file, set its approval to **Archivé** and **Refusée**. The page link and future downloads stop once the eligible references are withdrawn. Replacing rights documentation, parent metadata or site-wide settings requires administrator review.

See [workflow and data model](DATA_MODEL.md) for collection relationships.
