import { workPackages } from '../../i18n/homepage';
import type { Locale } from '../../i18n/navigation';
import type { Localized, WorkPackage } from '../../types/institutional';

type Translation = Partial<Localized<string>>;
type ProgrammeCopy = {
	description?: Translation;
	fundingScope?: Translation;
	activities?: readonly { id: string; title: Translation; description?: Translation }[];
};
type Code = (typeof workPackages)[number]['code'];

// Only publicly cleared institutional copy belongs here. Use the stable WP keys for associations.
const copy: Partial<Record<Code, ProgrammeCopy>> = {};

export function programmeFor(locale: Locale, leadersFor: (id: string) => string[]): readonly WorkPackage[] {
	return workPackages.map(({ code, fr, en }) => {
		const id = code.toLowerCase();
		const details = copy[code];
		const activities = details?.activities?.flatMap(({ id, title, description }) => title[locale] ? [
			{ id, title: { fr: title.fr ?? '', en: title.en ?? '' }, description: description?.[locale] },
		] : []) ?? [];
		return { id, code, title: { fr, en }, activities, leaderIds: leadersFor(id),
			description: details?.description?.[locale], fundingScope: details?.fundingScope?.[locale] };
	});
}
