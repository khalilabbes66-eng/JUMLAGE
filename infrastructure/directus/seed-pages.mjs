import { withAdmin } from './client.mjs';

// Stable route labels already present in src/i18n/navigation.ts. No publication is implied.
const pages = [
  ['home', 'Accueil', 'Home', 'accueil', 'home'],
  ['project', 'Projet', 'Project', 'projet', 'project'],
  ['partners-and-governance', 'Partenaires et gouvernance', 'Partners and Governance', 'partenaires-et-gouvernance', 'partners-and-governance'],
  ['work-programme', 'Programme de travail', 'Work Programme', 'programme-de-travail', 'work-programme'],
  ['news-and-events', 'Actualités et événements', 'News and Events', 'actualites-et-evenements', 'news-and-events'],
  ['results-and-resources', 'Résultats et ressources', 'Results and Resources', 'resultats-et-ressources', 'results-and-resources'],
  ['communication-and-media', 'Communication et médias', 'Communication and Media', 'communication-et-medias', 'communication-and-media'],
  ['contact', 'Contact', 'Contact', 'contact', 'contact'],
];
try {
  await withAdmin(async api => {
    const current = await api('/items/pages?fields=key&limit=-1');
    const keys = new Set(current.map(row => row.key));
    let count = 0;
    for (const [position, [key, fr, en, frSlug, enSlug]] of pages.entries()) {
      if (keys.has(key)) continue;
      await api('/items/pages', { method: 'POST', body: {
        key, position, translations: [
          { language_code: 'fr', title: fr, slug: frSlug },
          { language_code: 'en', title: en, slug: enSlug },
        ],
      } });
      count++;
    }
    console.log('Created ' + count + ' missing page shells in draft for both languages.');
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
