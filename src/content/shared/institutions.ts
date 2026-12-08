import type { Locale } from '../../i18n/navigation';
import type { Institution } from '../../types/institutional';

const france = { fr: 'France', en: 'France' };
const schools: readonly Institution[] = [
	{ id: 'enmv', key: 'enmv', acronym: 'ENMV', name: 'ENMV Sidi Thabet', country: { fr: 'Tunisie', en: 'Tunisia' }, website: 'https://uma.rnu.tn/fr/university-establishments', partnerSchool: true },
	{ id: 'envt', key: 'envt', acronym: 'ENVT', name: 'ENVT Toulouse', country: france, website: 'https://envt.fr/', partnerSchool: true },
	{ id: 'enva', key: 'enva', acronym: 'EnvA', name: 'EnvA', country: france, website: 'https://www.vet-alfort.fr/', partnerSchool: true },
	{ id: 'oniris', key: 'oniris', acronym: 'Oniris', name: 'Oniris VetAgroBio Nantes', country: france, website: 'https://www.oniris-nantes.fr/', partnerSchool: true },
	{ id: 'vetagro-sup', key: 'vetagro-sup', acronym: 'VetAgro Sup', name: 'VetAgro Sup Lyon', country: france, website: 'https://www.vetagro-sup.fr/', partnerSchool: true },
];

const woah = {
	fr: { name: 'Organisation mondiale de la santé animale (OMSA)', website: 'https://www.woah.org/fr/accueil/' },
	en: { name: 'World Organisation for Animal Health (WOAH)', website: 'https://www.woah.org/en/home/' },
};

export function institutionsFor(locale: Locale): readonly Institution[] {
	return [...schools, {
		id: 'omsa', key: 'omsa', acronym: locale === 'fr' ? 'OMSA' : 'WOAH', country: { fr: '', en: '' }, ...woah[locale],
	}];
}

export function officialInstitutionWebsite(key: string, locale: Locale): string | undefined {
	if (key === 'envf') return 'https://envf.fr/';
	if (key === 'omsa') return woah[locale].website;
	return schools.find(item => item.key === (key === 'vetagro' ? 'vetagro-sup' : key))?.website;
}
