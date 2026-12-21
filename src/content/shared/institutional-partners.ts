import enva from '../../assets/logos/enva.png';
import oniris from '../../assets/logos/oniris.png';
import vetagro from '../../assets/logos/vetagro.jpg';
import enmv from '../../assets/logos/enmv.webp';
import envf from '../../assets/logos/envf.webp';
import envt from '../../assets/logos/envt.webp';
import omsa from '../../assets/logos/omsa.webp';
import type { Locale } from '../../i18n/navigation';
import { publicHref } from '../../lib/institutional';
import type { Institution } from '../../types/institutional';
import { officialInstitutionWebsite } from './institutions';

export const institutionalPartnerKeys = ['enmv', 'envf', 'envt', 'omsa'] as const;
const schoolKeys = ['enmv', 'envf', 'envt', 'enva', 'oniris', 'vetagro-sup'] as const;
type PartnerKey = keyof typeof logos;

const logos = {
	enva: { image: enva, name: { fr: 'EnvA – Alfort', en: 'EnvA – Alfort' } },
	oniris: { image: oniris, name: { fr: 'Oniris VetAgroBio – Nantes', en: 'Oniris VetAgroBio – Nantes' } },
	'vetagro-sup': { image: vetagro, name: { fr: 'VetAgro Sup – Lyon', en: 'VetAgro Sup – Lyon' } },
	enmv: { image: enmv, name: {
		fr: 'École nationale de médecine vétérinaire de Sidi Thabet (ENMV)',
		en: 'National School of Veterinary Medicine of Sidi Thabet (ENMV)',
	} },
	envf: { image: envf, name: {
		fr: 'Écoles nationales vétérinaires françaises (ENVF)',
		en: 'French National Veterinary Schools (ENVF)',
	} },
	envt: { image: envt, name: {
		fr: 'École nationale vétérinaire de Toulouse (ENVT)',
		en: 'National Veterinary School of Toulouse (ENVT)',
	} },
	omsa: { image: omsa, name: {
		fr: 'Organisation mondiale de la santé animale (OMSA)',
		en: 'World Organisation for Animal Health (WOAH)',
	} },
};

export function institutionLogo(key: string) {
	return Object.hasOwn(logos, key) ? logos[key as PartnerKey] : undefined;
}

export function institutionalPartners(locale: Locale, institutions: readonly Institution[]) {
	return partnerLinks(institutionalPartnerKeys, locale, institutions);
}

export function partnerSchools(locale: Locale, institutions: readonly Institution[]) {
	return partnerLinks(schoolKeys, locale, institutions);
}

function partnerLinks(keys: readonly PartnerKey[], locale: Locale, institutions: readonly Institution[]) {
	return keys.map(key => {
		const institution = institutions.find(item => item.key === key);
		const destination = institution?.website ?? officialInstitutionWebsite(key, locale);
		return {
			key,
			name: institution?.name ?? logos[key].name[locale],
			acronym: key === 'omsa' && locale === 'en' ? 'WOAH' : key.toUpperCase(),
			href: destination && publicHref(destination),
		};
	});
}
