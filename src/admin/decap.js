import CMS from 'decap-cms-app';

CMS.registerEventListener({
  name: 'preSave',
  handler: ({ entry }) => {
    let data = entry.get('data');
    if (!data.get('translationKey')) data = data.set('translationKey', crypto.randomUUID());
    for (const field of ['publicationDate', 'eventDate']) {
      if (data.get(field) == null || data.get(field) === '') data = data.delete(field);
    }
    if (data.get('publicationStatus') === 'published' && data.get('authorizationStatus') === 'authorized') {
      const required = [['summary', 'le résumé'], ['publicationDate', 'la date de publication'], ['body', 'le texte']];
      if (data.get('cover')) required.push(['coverAlt', 'le texte alternatif de la couverture']);
      if (['event', 'workshop'].includes(data.get('category'))) {
        required.push(['eventDate', 'la date de l’événement'], ['location', 'le lieu de l’événement']);
      }
      const missing = required.filter(([field]) => !data.get(field)?.trim()).map(([, label]) => label);
      if (missing.length) throw new Error('Avant publication, renseignez ' + missing.join(', ') + '.');
    }
    return data;
  },
});

CMS.init();
