const labels = (en, fr) => [
  { language: 'en-US', translation: en },
  { language: 'fr-FR', translation: fr },
];

function field(name, en, fr, note, options = {}) {
  const type = options.type ?? 'string';
  return {
    field: name,
    type,
    schema: {
      is_nullable: !options.required,
      ...(options.primary && { is_primary_key: true }),
      ...(options.unique && { is_unique: true }),
      ...(options.length && { max_length: options.length }),
      ...(options.default !== undefined && { default_value: options.default }),
    },
    meta: {
      translations: labels(en, fr),
      note,
      required: options.studioRequired ?? options.required ?? false,
      hidden: options.hidden ?? false,
      interface: options.interface ?? 'input',
      ...(options.interfaceOptions && { options: options.interfaceOptions }),
      ...(options.special && { special: options.special }),
      ...(options.validation && { validation: { [name]: { _regex: options.validation } } }),
    },
    rule: options.rule,
    relation: options.relation,
  };
}

const id = () => field('id', 'ID', 'Identifiant', 'Identifiant technique généré automatiquement.', {
  type: 'uuid', primary: true, required: true, studioRequired: false, hidden: true, special: ['uuid'],
});
const format = (name, en, fr, note, regex, options = {}) =>
  field(name, en, fr, note, { ...options, validation: regex, rule: { regex } });
const stableKey = (note = 'Clé technique stable. Format en minuscules, séparé par des tirets.') =>
  format('key', 'Stable key', 'Clé stable', note, '^[a-z0-9]+(-[a-z0-9]+)*$', { required: true, studioRequired: false, unique: true, length: 100 });
const text = (name, en, fr, note, options = {}) =>
  field(name, en, fr, note, { type: 'text', interface: 'input-multiline', ...options });
const shortText = (name, en, fr, note, options = {}) =>
  field(name, en, fr, note, { length: 255, ...options });
const body = () => text('body', 'Body', 'Contenu', 'Texte éditorial dans la langue sélectionnée.', {
  interface: 'input-rich-text-html',
});
const url = (name, en, fr, note) => field(name, en, fr, note, {
  type: 'text', interface: 'input', validation: '^https://\\S+$', rule: { regex: '^https://[^[:space:]]+$' },
});
const date = (name, en, fr, note) => field(name, en, fr, note, { type: 'date', interface: 'datetime' });
const toggle = (name, en, fr, note, defaultValue) =>
  field(name, en, fr, note, { type: 'boolean', interface: 'boolean', required: true, default: defaultValue });
const position = () => field('position', 'Order', 'Ordre', 'Les valeurs les plus basses sont affichées en premier.', {
  type: 'integer', required: true, default: 0, rule: { min: 0 },
});

function choice(name, en, fr, note, entries, defaultValue) {
  return field(name, en, fr, note, {
    length: 32, required: true, default: defaultValue, interface: 'select-dropdown',
    interfaceOptions: { choices: Object.entries(entries).map(([value, text]) => ({ value, text })) },
    rule: { values: Object.keys(entries) },
  });
}

const publication = () => choice('publication_status', 'Publication status', 'État de publication',
  'Publier uniquement après validation éditoriale et autorisation accordée.',
  { draft: 'Brouillon', pending_review: 'En relecture', published: 'Publié', archived: 'Archivé' }, 'draft');
const authorization = () => choice('authorization_status', 'Authorization status', 'État de l’autorisation',
  'Autorisation de diffusion distincte de la validation du contenu.',
  { not_requested: 'Non demandée', pending: 'En attente', granted: 'Accordée', refused: 'Refusée' }, 'not_requested');

function reference(name, en, fr, note, target, options = {}) {
  const isLanguage = target === 'languages';
  const isFile = target === 'directus_files';
  return field(name, en, fr, note, {
    type: isLanguage ? 'string' : 'uuid',
    length: isLanguage ? 2 : undefined,
    required: options.required,
    studioRequired: options.studioRequired,
    unique: options.unique,
    hidden: options.hidden,
    interface: isFile ? 'file' : 'select-dropdown-m2o',
    special: [isFile ? 'file' : 'm2o'],
    interfaceOptions: options.template ? { template: options.template } : undefined,
    relation: { target, onDelete: options.onDelete ?? 'RESTRICT', reverse: options.reverse, junction: options.junction, sort: options.sort },
  });
}

function alias(name, en, fr, note, ui, special, options = {}) {
  return {
    field: name,
    type: 'alias',
    meta: { translations: labels(en, fr), note, interface: ui, special: [special], options },
  };
}

function translations(def) {
  const note = 'Préparer et valider indépendamment chaque version linguistique.';
  if (translationTable(def) === 'content_translations') {
    return alias('translations', 'Translations', 'Traductions', note, 'list-o2m', 'o2m',
      { template: '{{language_code.name}} · {{title}}', enableCreate: true, enableSelect: false });
  }
  return alias('translations', 'Translations', 'Traductions', note, 'translations', 'translations',
    { languageField: 'name', languageDirectionField: 'direction', defaultLanguage: 'fr' });
}
const asset = () => reference('asset_id', 'Approved file record', 'Fiche du fichier',
  'Sélectionner une fiche de fichier avec autorisation de diffusion. Le fichier brut reste privé.',
  'file_assets', { template: '{{label}}' });

const groups = [
  ['editorial', 'Editorial', 'Contenus éditoriaux', 'Pages, actualités et paramètres du site.', 'article'],
  ['governance', 'Partners and governance', 'Partenaires et gouvernance', 'Institutions, équipes et contacts.', 'groups'],
  ['programme', 'Work programme', 'Programme de travail', 'Volets et activités du jumelage.', 'calendar_month'],
  ['library', 'Resources and media', 'Ressources et médias', 'Documents, médias et autorisations des fichiers.', 'perm_media'],
  ['reference_data', 'Reference data', 'Référentiels', 'Langues et catégories réutilisables.', 'list'],
].map(([name, en, fr, note, icon], index) => ({
  collection: 'jumlage_' + name,
  schema: null,
  meta: { translations: labels(en, fr), note, icon, sort: index + 1, collapse: 'open' },
}));

const dedicatedTranslations = new Set(['articles', 'resources', 'media']);
export const translationTable = def => dedicatedTranslations.has(def.name) ? def.name + '_translations' : 'content_translations';

const definitions = [
  { name: 'pages', parent: 'page_id', en: 'Pages', fr: 'Pages', group: 'editorial', icon: 'description', slug: true,
    fields: [stableKey(), position()], local: [body(), asset()] },
  { name: 'institutions', parent: 'institution_id', en: 'Institutions', fr: 'Institutions', group: 'governance', icon: 'account_balance',
    fields: [stableKey(), shortText('acronym', 'Acronym', 'Sigle', 'Sigle institutionnel officiel.'),
      format('country_code', 'Country code', 'Code pays', 'Code ISO à deux lettres en majuscules.', '^[A-Z]{2}$', { length: 2 }),
      url('website_url', 'Website', 'Site web', 'Adresse HTTPS du site institutionnel.'),
      toggle('is_partner_school', 'Partner school', 'École partenaire', 'Afficher parmi les établissements partenaires.', false), position()],
    local: [shortText('country_name', 'Country name', 'Nom du pays', 'Nom du pays dans cette langue.'), asset()] },
  { name: 'people', parent: 'person_id', en: 'People', fr: 'Personnes', group: 'governance', icon: 'person', display: 'full_name',
    fields: [shortText('full_name', 'Full name', 'Nom complet', 'Nom autorisé pour la fiche institutionnelle.', { required: true }),
      shortText('first_name', 'Given name', 'Prénom', 'Prénom, selon la fiche validée.'),
      shortText('last_name', 'Family name', 'Nom', 'Nom de famille, selon la fiche validée.'),
      text('source_notes', 'Source notes', 'Sources internes', 'Provenance privée et vérifications.', { hidden: true }),
      toggle('active', 'Active', 'Actif', 'Désactiver pour retirer la fiche de tous les annuaires.', true),
      reference('portrait_id', 'Portrait', 'Portrait', 'Fiche de droits du portrait commun aux deux langues.', 'file_assets', { template: '{{label}}' }),
      reference('institution_id', 'Institution', 'Institution', 'Établissement principal.', 'institutions', { template: '{{key}}' }), position()],
    local: [shortText('academic_title', 'Academic title', 'Titre académique', 'Titre académique dans cette langue.'),
      shortText('grade', 'Grade', 'Grade', 'Grade professionnel dans cette langue.'),
      shortText('professional_email', 'Professional email', 'Adresse professionnelle', 'Adresse autorisée pour cette version.'),
      shortText('discipline', 'Discipline', 'Discipline', 'Discipline ou domaine de spécialité.'),
      text('expertise', 'Expertise', 'Expertise', 'Expertise professionnelle autorisée.'), asset()] },
  { name: 'committees', parent: 'committee_id', en: 'Committees', fr: 'Comités', group: 'governance', icon: 'groups',
    fields: [stableKey(), position()] },
  { name: 'work_packages', parent: 'work_package_id', en: 'Work packages', fr: 'Volets de travail', group: 'programme', icon: 'work', slug: true,
    fields: [stableKey(), position()], local: [body(), text('funding_scope', 'Funding scope', 'Périmètre du financement', 'Texte intégral validé dans cette langue.')] },
  { name: 'activities', parent: 'activity_id', en: 'Activities', fr: 'Activités', group: 'programme', icon: 'event_available', slug: true,
    fields: [stableKey(), reference('work_package_id', 'Work package', 'Volet de travail', 'Volet de rattachement.', 'work_packages',
      { required: true, reverse: 'activities', template: '{{key}}', sort: 'position' }), position()], local: [body()] },
  { name: 'articles', parent: 'article_id', en: 'News and events', fr: 'Actualités et événements', group: 'editorial', icon: 'newspaper', slug: true,
    fields: [stableKey(), date('event_date', 'Event date', 'Date de l’événement', 'Date commune aux traductions.'),
      reference('work_package_id', 'Work package', 'Volet de travail', 'Sélectionner uniquement si aucune activité ne rattache l’article.', 'work_packages', { template: '{{key}}' }),
      reference('activity_id', 'Activity', 'Activité', 'Le volet est déduit de l’activité renseignée.', 'activities', { template: '{{key}}' })],
    local: [date('publication_date', 'Publication date', 'Date de publication', 'Date affichée pour cette traduction.'),
      shortText('location', 'Location', 'Lieu', 'Lieu dans la langue choisie.'), body(), asset()] },
  { name: 'categories', parent: 'category_id', en: 'Categories', fr: 'Catégories', group: 'reference_data', icon: 'sell', slug: true,
    fields: [stableKey(),
      reference('programme_package_id', 'Programme association', 'Association à un volet', 'Laisser vide pour une catégorie ordinaire.',
        'work_packages', { unique: true, template: '{{key}}', onDelete: 'CASCADE' }),
      reference('programme_activity_id', 'Activity association', 'Association à une activité', 'Sélectionner le volet ou l’activité.',
        'activities', { unique: true, template: '{{key}}', onDelete: 'CASCADE' }), position()] },
  { name: 'resources', parent: 'resource_id', en: 'Resources', fr: 'Ressources', group: 'library', icon: 'library_books', slug: true,
    fields: [stableKey(), date('document_date', 'Document date', 'Date du document', 'Date du document ou de son édition.'),
      shortText('version_label', 'Version', 'Version', 'Version de la ressource, si connue.'),
      reference('work_package_id', 'Work package', 'Volet de travail', 'Sélectionner si la ressource ne dépend pas d’une activité.', 'work_packages', { template: '{{key}}' }),
      reference('activity_id', 'Activity', 'Activité', 'Le volet est déduit de l’activité renseignée.', 'activities', { template: '{{key}}' })],
    local: [choice('access_mode', 'Access mode', 'Mode de consultation', 'Choisir le lien HTTPS ou un fichier autorisé selon le mode.',
      { consultation: 'Consultation', download: 'Téléchargement', external: 'Lien externe' }, 'consultation'),
    url('external_url', 'External URL', 'Lien externe', 'Lien HTTPS public dans la langue voulue.'),
    text('authors', 'Authors', 'Auteurs', 'Un nom d’auteur par ligne.'),
    field('document_language', 'Document language', 'Langue du document', 'Langue originale du fichier.', {
      length: 16, interface: 'select-dropdown', interfaceOptions: { choices: [
        { value: 'fr', text: 'Français' }, { value: 'en', text: 'English' }, { value: 'multilingual', text: 'Multilingue' },
      ] }, rule: { values: ['fr', 'en', 'multilingual'] },
    }), asset()] },
  { name: 'media', parent: 'media_id', en: 'Media', fr: 'Médias', group: 'library', icon: 'perm_media', slug: true,
    fields: [stableKey(), choice('kind', 'Media type', 'Type de média', 'Détermine le format du média.',
      { image: 'Image', gallery: 'Galerie', video: 'Vidéo', press: 'Presse', communication: 'Communication' }, 'image'),
    date('media_date', 'Media date', 'Date du média', 'Date de création ou de publication du média.'),
    reference('work_package_id', 'Work package', 'Volet de travail', 'Volet directement associé à ce média.', 'work_packages', { template: '{{key}}' })],
    local: [asset(), shortText('alt_text', 'Alternative text', 'Texte alternatif', 'Décrire les informations visuelles utiles.'),
      text('caption', 'Caption', 'Légende', 'Légende éditoriale dans cette langue.'),
      shortText('outlet', 'Outlet', 'Organe de presse', 'Nom de la publication ou du diffuseur.'),
      url('external_url', 'External URL', 'Lien externe', 'Lien HTTPS vers la publication ou la vidéo.'),
      url('transcript_url', 'Transcript URL', 'Lien de transcription', 'Lien HTTPS vers la transcription de la vidéo.')] },
  { name: 'site_settings', parent: 'setting_id', en: 'Site settings', fr: 'Paramètres du site', group: 'editorial', icon: 'settings', singleton: true,
    fields: [field('key', 'Singleton key', 'Clé unique', 'Identifiant fixe des paramètres du site.', {
      length: 4, required: true, studioRequired: false, unique: true, hidden: true, default: 'site', rule: { values: ['site'] },
    })],
    local: [text('footer_text', 'Footer text', 'Texte du pied de page', 'Texte institutionnel autorisé.'), body(), asset()] },
  { name: 'contact_information', parent: 'contact_id', en: 'Contact information', fr: 'Coordonnées', group: 'governance', icon: 'contact_mail',
    fields: [stableKey(), reference('institution_id', 'Institution', 'Institution', 'Laisser vide pour le contact général.', 'institutions', { template: '{{key}}' }),
      format('email', 'Email', 'Adresse électronique', 'Adresse institutionnelle autorisée.',
        '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$', { length: 255 }),
      shortText('phone', 'Phone', 'Téléphone', 'Numéro institutionnel autorisé, avec indicatif.'), position()],
    local: [text('address', 'Address', 'Adresse postale', 'Adresse à afficher dans cette langue.')] },
];

const links = [
  ['committee_members', 'committees', 'committee_id', 'members', 'people', 'person_id', 'committees', 'Membres', 'Comités'],
  ['people_work_packages', 'work_packages', 'work_package_id', 'team', 'people', 'person_id', 'work_packages', 'Équipe', 'Volets de travail'],
  ['articles_categories', 'articles', 'article_id', 'categories', 'categories', 'category_id', null, 'Catégories'],
  ['resources_categories', 'resources', 'resource_id', 'categories', 'categories', 'category_id', null, 'Catégories'],
  ['articles_resources', 'articles', 'article_id', 'resources', 'resources', 'resource_id', null, 'Ressources associées'],
  ['articles_media', 'articles', 'article_id', 'media', 'media', 'media_id', null, 'Médias associés'],
].map(([name, source, sourceField, sourceAlias, target, targetField, targetAlias, sourceLabel, targetLabel]) =>
  ({ name, source, sourceField, sourceAlias, target, targetField, targetAlias, sourceLabel, targetLabel }));

function table(name, en, fr, options, fields) {
  return {
    collection: name,
    schema: { name },
    meta: {
      translations: labels(en, fr), note: options.note, icon: options.icon,
      group: 'jumlage_' + options.group, hidden: options.hidden ?? false,
      singleton: options.singleton ?? false,
      ...(options.display && { display_template: '{{' + options.display + '}}' }),
      ...(options.sort && { sort_field: 'position' }),
    },
    fields,
  };
}

const refTable = table('languages', 'Languages', 'Langues', {
  group: 'reference_data', icon: 'translate', display: 'name', sort: true, note: 'Langues disponibles pour la traduction des contenus.',
}, [
  format('code', 'Code', 'Code', 'Code de langue ISO sur deux lettres.', '^[a-z]{2}$', { length: 2, required: true, primary: true }),
  shortText('name', 'Name', 'Nom', 'Nom de la langue pour le sélecteur de traduction.', { required: true }),
  choice('direction', 'Text direction', 'Sens du texte', 'Sens de lecture.', { ltr: 'Gauche à droite', rtl: 'Droite à gauche' }, 'ltr'),
  toggle('enabled', 'Enabled', 'Activée', 'Autorise l’éligibilité de cette langue à la diffusion.', true), position(),
]);

const files = table('file_assets', 'File approvals', 'Autorisations des fichiers', {
  group: 'library', icon: 'verified_user', display: 'label', note: 'Une fiche de droits par fichier Directus.',
}, [
  id(), shortText('label', 'Internal label', 'Nom interne', 'Nom de la fiche pour la sélection éditoriale.', { required: true }),
  reference('file_id', 'Private file', 'Fichier privé', 'Fichier dans la bibliothèque Directus, non diffusé anonymement.', 'directus_files',
    { required: true, unique: true }),
  shortText('credit', 'Credit', 'Crédit', 'Crédit du fichier à afficher si autorisé.'),
  text('rights_reference', 'Rights record', 'Justificatif des droits', 'Référence interne de l’autorisation. Réservée aux éditeurs.'),
  publication(), authorization(),
]);

const bases = definitions.map(d => {
  const fields = [id(), ...d.fields, translations(d)];
  if (d.name === 'work_packages') fields.push(alias('activities', 'Activities', 'Activités', 'Activités de ce volet.', 'list-o2m', 'o2m', { template: '{{key}}' }));
  for (const link of links) {
    if (link.source === d.name) fields.push(alias(link.sourceAlias, link.sourceAlias.replaceAll('_', ' '), link.sourceLabel,
      'Sélectionner des fiches existantes.', 'list-m2m', 'm2m'));
    if (link.target === d.name && link.targetAlias) fields.push(alias(link.targetAlias, link.targetAlias.replaceAll('_', ' '), link.targetLabel,
      'Affectations associées à cette fiche.', 'list-m2m', 'm2m'));
  }
  return table(d.name, d.en, d.fr, {
    ...d, display: d.display ?? 'key', sort: d.fields.some(f => f.field === 'position'),
    note: 'Les données communes sont ici. Les contenus éditoriaux se trouvent dans Traductions.',
  }, fields);
});

function localizedTable(defs) {
  const [first] = defs;
  const shared = defs.length > 1;
  const notes = 'Une version par langue et par fiche. Les champs spécialisés sont documentés dans leur aide.';
  const local = new Map();
  for (const def of defs) {
    for (const field of def.local ?? []) {
      if (!local.has(field.field)) local.set(field.field, { field, collections: [] });
      local.get(field.field).collections.push(def.fr);
    }
  }
  const fields = [
    id(), ...defs.map(def => reference(def.parent, def.en, def.fr, 'Fiche commune à toutes les traductions.', def.name,
      { required: !shared, studioRequired: false, hidden: true, onDelete: 'CASCADE', reverse: 'translations', junction: shared ? undefined : 'language_code' })),
    reference('language_code', 'Language', 'Langue', 'Langue de cette version du contenu.', 'languages',
      { required: true, studioRequired: shared, hidden: !shared, junction: shared ? undefined : first.parent, template: '{{name}}' }),
    shortText('title', 'Title', 'Titre', 'Titre dans la langue sélectionnée.', { required: true }),
    text('description', 'Description', 'Description', 'Résumé dans la langue sélectionnée.'),
    ...(defs.some(def => def.slug) ? [format('slug', 'URL slug', 'Segment URL', shared ?
      'Obligatoire pour les pages, volets, activités et catégories. Minuscules ASCII, chiffres et tirets.' :
      'Minuscules ASCII, chiffres et tirets. Unique par langue dans cette collection.',
      '^[a-z0-9]+(-[a-z0-9]+)*$', { required: !shared, studioRequired: false, length: 160 })] : []),
    ...Array.from(local.values(), ({ field, collections }) => shared ? {
      ...field, meta: { ...field.meta, note: field.meta.note + ' Fiches concernées — ' + collections.join(', ') + '.' },
    } : field),
    ...(first.name === 'media' ? [alias('gallery_entries', 'Gallery entries', 'Éléments de galerie',
      'Photos, textes alternatifs et légendes de cette version linguistique.', 'list-o2m', 'o2m', { template: '{{alt_text}}' })] : []),
    publication(), authorization(),
  ];
  return table(translationTable(first), shared ? 'Content translations' : first.en + ' translations',
    shared ? 'Traductions de contenu' : first.fr + ' — traductions', {
      group: shared ? 'reference_data' : first.group, icon: 'translate', display: 'title', hidden: true,
      note: shared ? notes : 'Une version par langue et par fiche.',
  }, fields);
}

const localized = [
  localizedTable(definitions.filter(def => !dedicatedTranslations.has(def.name))),
  ...definitions.filter(def => dedicatedTranslations.has(def.name)).map(def => localizedTable([def])),
];

const junctions = links.map(link => table(link.name, link.name.replaceAll('_', ' '), link.sourceLabel, {
  group: 'reference_data', icon: 'link', hidden: true, sort: true, note: 'Association réutilisable entre deux fiches.',
}, [
  id(), reference(link.sourceField, link.source.replaceAll('_', ' '), 'Fiche source', 'Fiche d’origine.', link.source, {
    required: true, onDelete: 'CASCADE', reverse: link.sourceAlias, junction: link.targetField, sort: 'position',
  }),
  reference(link.targetField, link.target.replaceAll('_', ' '), 'Fiche associée', 'Fiche liée à la source.', link.target, {
    required: true, onDelete: 'CASCADE', reverse: link.targetAlias, junction: link.sourceField, sort: link.targetAlias ? 'position' : undefined,
  }),
  ...(link.name === 'people_work_packages' ? [choice('assignment', 'Assignment', 'Affectation', 'Responsabilité dans ce volet.',
    { member: 'Membre', coordinator: 'Coordination' }, 'member')] : []),
  ...(['committee_members', 'people_work_packages'].includes(link.name) ? [
    toggle('visible', 'Approved association', 'Association autorisée', 'Activer après validation institutionnelle.', false),
  ] : []),
  ...(link.name === 'committee_members' ? [
    reference('representation_id', 'Represented institution', 'Institution représentée', 'Laisser vide si aucune représentation distincte.',
      'institutions', { template: '{{key}}' }),
    shortText('role_fr', 'Role in French', 'Fonction en français', 'Fonction autorisée pour cette association.'),
    shortText('role_en', 'Role in English', 'Fonction en anglais', 'Fonction autorisée pour cette association.'),
  ] : []),
  position(),
]));

const gallery = table('media_gallery_entries', 'Gallery entries', 'Éléments de galerie', {
  group: 'library', icon: 'collections', hidden: true, sort: true, display: 'alt_text', note: 'Éléments propres à une traduction de galerie.',
}, [
  id(), reference('media_translation_id', 'Media translation', 'Version du média', 'Traduction qui possède cette galerie.',
    'media_translations', { required: true, studioRequired: false, hidden: true, onDelete: 'CASCADE', reverse: 'gallery_entries', sort: 'position' }),
  reference('asset_id', 'Private file record', 'Fiche du fichier', 'Fiche d’autorisation du fichier.', 'file_assets',
    { required: true, template: '{{label}}' }),
  shortText('alt_text', 'Alternative text', 'Texte alternatif', 'Décrire le contenu utile de cette photo.', { required: true }),
  text('caption', 'Caption', 'Légende', 'Légende dans la langue de la galerie.'), position(),
]);

export const model = { groups, definitions, links, tables: [refTable, files, ...bases, ...localized, ...junctions, gallery] };
export const languages = [
  { code: 'fr', name: 'Français', direction: 'ltr', enabled: true, position: 1 },
  { code: 'en', name: 'English', direction: 'ltr', enabled: true, position: 2 },
];
