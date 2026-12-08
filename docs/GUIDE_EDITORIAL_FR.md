# Publier une actualité ou un événement JUMLAGE

Après activation par le responsable technique, ouvrez l’espace éditorial et choisissez **Se connecter avec GitHub**. Utilisez votre compte individuel autorisé. À la fin de votre session, utilisez le menu de votre profil pour vous déconnecter. [Ouvrir l’administration JUMLAGE](https://jumlage.vercel.app/admin/)

## Créer et relire une fiche

1. Dans **Actualités** ou **Événements**, créez une fiche. Renseignez son titre, sa langue, son résumé, son texte et sa date de publication. Pour un événement, précisez aussi sa date et son lieu. Sélectionnez les volets de travail concernés.
2. Laissez l’adresse courte vide pour la générer à partir du titre. Laissez aussi l’identifiant de traduction vide à la création. Pour relier la version anglaise à la fiche française, copiez l’**Identifiant de traduction** de la première fiche dans la seconde. Chaque langue garde son propre état de publication.
3. Enregistrez la fiche en brouillon. Quand le texte est prêt, déplacez-le dans la colonne de relecture du flux éditorial.

## Ajouter les fichiers

- Dans **Photo de couverture**, choisissez une image de la bibliothèque ou chargez-la. Ajoutez un texte alternatif dans la langue de la fiche. Dans **Galerie de photos**, renseignez aussi le texte alternatif et la légende de chaque image. Formats JPEG, PNG ou WebP, jusqu’à 5 Mio par image.
- Dans **Documents joints**, ajoutez un PDF de 10 Mio maximum et donnez-lui un nom affiché. Sélectionnez **Autorisée** uniquement après validation de la diffusion du document. Conservez les pièces confidentielles hors du dépôt.
- Avant de publier, vérifiez les droits de diffusion de la couverture et de toutes les photos de la galerie.

## Publier, corriger ou retirer

1. Après validation institutionnelle, choisissez **Autorisée** et **Publié** dans la fiche. Enregistrez, placez la fiche dans la colonne prête à publier, puis utilisez **Publier**. Vercel construit une nouvelle version du site. Attendez la fin du déploiement avant de vérifier la fiche, les photos et les PDF sur le site public.
2. Pour corriger une fiche publiée, ouvrez-la, enregistrez les changements dans le flux éditorial et publiez la mise à jour après validation. Vérifiez l’adresse publique dans la langue concernée.
3. Pour retirer une fiche, passez-la à **Archivé** et sous autorisation **Réservée**, puis publiez la modification pour déclencher le retrait de la version courante. Pour retirer un PDF, passez son autorisation à **Réservée** et publiez la mise à jour. Signalez un retrait au responsable technique pour qu’il vérifie les anciens déploiements et les copies en cache.

Adressez au responsable technique les modifications des pages institutionnelles, des logos, des portraits et de la gouvernance.

## Relire les pages institutionnelles

Sur le poste de travail qui contient les sources institutionnelles, lancez `npm run review:institutional` depuis le dossier du site. Consultez les versions française et anglaise sur `http://127.0.0.1:4388/` et transmettez vos corrections au responsable technique. Les textes et les images en cours de validation restent dans le dossier privé du poste. [Préparer la relecture et intégrer les contenus validés](STATIC_CONTENT_GUIDE.md#private-review)
