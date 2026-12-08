import type { Locale } from '../../i18n/navigation';
import { isPublic } from '../../lib/institutional';
import type { GovernanceMembership, Localized, Person } from '../../types/institutional';

type Membership = Omit<GovernanceMembership, 'personId' | 'role'> & { role?: Partial<Localized<string>> };

type ProfileRecord = Omit<Person, 'assignments' | 'committees' | 'institution' | 'workPackages'> & {
	institution?: string;
	locales: readonly Locale[];
	memberships: readonly Membership[];
	workPackages: readonly { id: string; assignment: 'member' | 'coordinator' }[];
};

// Add only profiles, fields and representations cleared for public repository distribution.
const profiles: readonly ProfileRecord[] = [];

export function governanceFor(locale: Locale) {
	const records = profiles.filter(record => isPublic(record) && record.locales.includes(locale));
	return governanceFromProfiles(locale, records);
}

export function governanceFromProfiles(locale: Locale, records: readonly ProfileRecord[]) {
	const people = records.map(({ locales, memberships, workPackages, ...person }): Person => {
		const assignments: Person['assignments'][number][] = [];
		if (memberships.some(entry => entry.group === 'team')) assignments.push('twinning-team');
		if (memberships.some(entry => entry.group === 'coordination')) assignments.push('coordination');
		if (workPackages.some(entry => entry.assignment === 'coordinator')) assignments.push('work-package-coordinator');
		return { ...person, institution: person.institution ?? '', assignments, workPackages: workPackages.map(entry => entry.id),
			committees: [...new Set(memberships.filter(entry => entry.group !== 'team' && entry.group !== 'coordination').map(entry => entry.group))] };
	});
	const governance = records.flatMap(record => record.memberships.map(({ role, ...membership }): GovernanceMembership =>
		({ ...membership, personId: record.id, role: role?.[locale] })));
	const leadersFor = (id: string) => records.filter(record =>
		record.workPackages.some(entry => entry.id === id && entry.assignment === 'coordinator')).map(record => record.id);
	return { people, governance, leadersFor };
}
