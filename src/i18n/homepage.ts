import type { Locale } from './navigation';

export interface KeyFigure {
	value: number;
	label: string;
	detail?: string;
	icon: 'calendar' | 'globe' | 'graduation-cap' | 'layers';
}

export const projectPeriod = '2025–2028';

export const workPackages = [
	{ code: 'WP1', fr: 'Formation initiale', en: 'Initial veterinary training' },
	{ code: 'WP2', fr: 'Enseignement clinique', en: 'Clinical teaching' },
	{ code: 'WP3', fr: 'Organisation et communication', en: 'Organisation and communication' },
] as const;

export const homepageText = {
	fr: {
		heroPhotoAlt: 'Sculpture à tête de cheval devant la façade blanche d’un bâtiment.',
		theme: 'Formation vétérinaire',
		countries: 'Tunisie · France',
		exploreProject: 'Découvrir le projet',
		photoUnavailable: 'Photographie à venir',
		figures: 'Le projet en chiffres',
		figureLabels: { years: 'ans', countries: 'pays', schools: 'écoles vétérinaires', packages: 'volets de travail' },
		aboutHeading: 'À propos du jumelage',
		partnersLink: 'Voir les partenaires et la gouvernance',
		workPackages: 'Volets de travail',
		programmeLink: 'Voir le programme de travail',
		latestNews: 'Dernières actualités',
		newsEmpty: 'Aucune actualité n’a encore été publiée en français.',
		newsLink: 'Voir les actualités et événements',
		resources: 'Ressources',
		resourcesEmpty: 'Aucune ressource n’a encore été publiée en français.',
		resourcesLink: 'Voir les résultats et ressources',
		exploreSite: 'Explorer le site',
	},
	en: {
		heroPhotoAlt: 'Horse-head sculpture in front of a white building.',
		theme: 'Veterinary education',
		countries: 'Tunisia · France',
		exploreProject: 'Explore the project',
		photoUnavailable: 'Photograph forthcoming',
		figures: 'The project in figures',
		figureLabels: { years: 'years', countries: 'countries', schools: 'veterinary schools', packages: 'work packages' },
		aboutHeading: 'About the twinning project',
		partnersLink: 'See partners and governance',
		workPackages: 'Work packages',
		programmeLink: 'See the work programme',
		latestNews: 'Latest news',
		newsEmpty: 'No news has been published in English yet.',
		newsLink: 'See news and events',
		resources: 'Resources',
		resourcesEmpty: 'No resources have been published in English yet.',
		resourcesLink: 'See results and resources',
		exploreSite: 'Explore the site',
	},
};

export function getKeyFigures(locale: Locale): readonly KeyFigure[] {
	const labels = homepageText[locale].figureLabels;

	return [
		{ value: 3, label: labels.years, detail: projectPeriod, icon: 'calendar' },
		{ value: 2, label: labels.countries, icon: 'globe' },
		{ value: 5, label: labels.schools, icon: 'graduation-cap' },
		{ value: workPackages.length, label: labels.packages, icon: 'layers' },
	];
}
