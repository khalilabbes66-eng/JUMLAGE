# Configuration de GitHub et de Decap CMS

Le site public de JUMLAGE est construit par Astro. Le formulaire de connexion est disponible dans `/admin/`. Seules les routes d’authentification s’exécutent sur le serveur. Decap conserve les modifications en cours dans des branches et des demandes de fusion GitHub. La fusion vers `main` déclenche la construction Vercel lorsque le dépôt et le compte sont correctement connectés. [Fonctionnement du flux éditorial Decap](https://decapcms.org/docs/editorial-workflows/)

## 1. Préparer le dépôt GitHub

1. Conservez `khalilabbes66-eng/JUMLAGE` en visibilité **Private** pour les brouillons Decap. L’API GitHub authentifiée a confirmé cette visibilité après la migration. Le serveur d’authentification vérifie ce réglage lors de la connexion.
2. Donnez un accès individuel en écriture aux deux personnes autorisées. Relevez l’identifiant numérique GitHub de chaque compte. L’autorisation du CMS vérifie ces identifiants et la permission d’écriture sur le dépôt à chaque nouvelle connexion.
3. Utilisez `main` comme branche de publication. Autorisez la méthode de fusion nécessaire au flux Decap. Les règles GitHub en place doivent permettre à l’éditrice de fusionner après la validation institutionnelle. Gardez les validations de construction et les limites d’accès convenues pour le dépôt.

Le scope OAuth `repo` est nécessaire au backend GitHub de Decap pour écrire sur un dépôt privé. Le jeton agissant au nom de l’utilisateur peut aussi accéder aux autres dépôts auxquels ce compte a accès, selon les permissions de ce compte. Les menus de Decap ne limitent pas les écritures GitHub à certains chemins. Une séparation stricte par dossier nécessite un mécanisme de publication distinct qui applique cette règle côté serveur. [Scopes OAuth GitHub](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/scopes-for-oauth-apps)

## 2. Créer l’application OAuth GitHub

1. Dans GitHub, ouvrez **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Renseignez le nom `JUMLAGE – Administration éditoriale`, la page d’accueil `https://jumlage.vercel.app/` et l’URL de rappel `https://jumlage.vercel.app/api/auth/callback/` avec la barre oblique finale.
3. Activez l’application et générez un secret client. Enregistrez le secret dans le gestionnaire de secrets de l’administrateur et dans les variables serveur de Vercel.

## 3. Configurer le projet Vercel

1. Dans **Settings → Git**, reconnectez l’intégration GitHub si nécessaire après le changement de visibilité. Désignez `main` comme branche de production. Configurez une construction Astro avec Node 24 et `npm run build`.
2. Dans **Settings → Environment Variables**, créez les variables ci-dessous dans l’environnement **Production**. Le domaine d’administration et le domaine de rappel doivent correspondre à cette origine.

   | Variable | Valeur attendue |
   | --- | --- |
   | `GITHUB_OAUTH_CLIENT_ID` | Identifiant de l’application OAuth GitHub. |
   | `GITHUB_OAUTH_CLIENT_SECRET` | Secret de l’application OAuth GitHub. |
   | `GITHUB_OAUTH_STATE_SECRET` | Secret aléatoire de 32 octets encodé en base64url sans remplissage, soit 43 caractères. Générez-le localement avec `node -p "require('node:crypto').randomBytes(32).toString('base64url')"`. |
   | `GITHUB_OAUTH_ALLOWED_USER_IDS` | Les deux identifiants GitHub numériques séparés par une virgule. |
   | `GITHUB_OAUTH_ORIGIN` | `https://jumlage.vercel.app`, sans chemin ni barre oblique finale. |

3. Dans **Settings → Deployment Protection**, activez **Standard Protection** avec Vercel Authentication. Vérifiez depuis une session anonyme qu’une URL d’aperçu demande une authentification. Le domaine public de production reste accessible sans compte. [Protection des déploiements Vercel](https://vercel.com/docs/deployment-protection#standard-protection)
4. Vérifiez l’éligibilité de l’usage institutionnel au plan Hobby avant la bascule. Vercel publie des limites pour l’usage personnel non commercial et indique des restrictions de déploiement collaboratif sur dépôt privé. Le dépôt JUMLAGE est détenu par un compte personnel, pour lequel la documentation Git évoque une exception. Vérifiez le comportement avec le compte éditorial réel. [Règles du plan gratuit](https://vercel.com/docs/limits/fair-use-guidelines) · [Déploiement Git privé](https://vercel.com/docs/git#deploying-private-git-repositories) · [Dépannage de la collaboration](https://vercel.com/docs/deployments/troubleshoot-project-collaboration)

## 4. Recette avant ouverture

- Sur le domaine de production autorisé, vérifiez la connexion et la déconnexion avec chacun des deux comptes. Vérifiez qu’un compte tiers est refusé. La page de connexion peut rester publique. Les fichiers et les brouillons passent par les permissions GitHub.
- Dans un environnement de test protégé et avec un dépôt privé, utilisez une fiche fictive et un média synthétique. Vérifiez sa présence dans la branche de brouillon, son absence du site public, puis la fusion, le déploiement, la modification et le retrait depuis le compte éditorial.
- Vérifiez le commit servi par Vercel après chaque transition. Après un retrait, retirez ou protégez les anciennes URL de déploiement qui servaient le contenu. Traitez les copies publiques existantes selon la procédure de retrait du projet.
- En cas de perte d’un appareil ou d’un compte, révoquez l’autorisation de l’application OAuth dans GitHub et retirez l’accès du compte au dépôt. Une déconnexion Decap efface la session du navigateur. La révocation GitHub invalide le jeton auprès du fournisseur.

## 5. Identifier un déploiement bloqué

1. Dans le dépôt, lancez `git var GIT_AUTHOR_IDENT`, `git var GIT_COMMITTER_IDENT` et `git log -1 --format="%h %an <%ae>"`. Comparez l’adresse avec une adresse vérifiée dans **GitHub → Settings → Emails**.
2. Dans **Vercel → Account Settings → Login Connections**, vérifiez que le compte GitHub qui signe le commit est rattaché au compte Vercel du propriétaire du projet. Dans **Project → Deployments**, ouvrez le déploiement bloqué et relevez son commit et son motif. Sur Hobby, l’identité reconnue doit satisfaire les règles de déploiement de dépôt privé. [Diagnostic Vercel](https://vercel.com/docs/deployments/troubleshoot-project-collaboration)
3. Vérifiez ensuite **Project → Settings → Git**, le dépôt associé et la branche `main`. Tant que les vérifications échouent, conservez la dernière production fonctionnelle.
