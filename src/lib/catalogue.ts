const normalize = (value: string, locale?: string) => value.toLocaleLowerCase(locale).normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();

export function initCatalogue(catalogue: HTMLElement) {
	const form = catalogue.querySelector('form');
	const enhanced = catalogue.querySelector<HTMLElement>('[data-enhanced]');
	const entries = [...catalogue.querySelectorAll<HTMLElement>('[data-catalogue-entry]')];
	const status = catalogue.querySelector<HTMLElement>('[data-status]');
	const empty = catalogue.querySelector<HTMLElement>('[data-no-matches]');
	const pager = catalogue.querySelector<HTMLElement>('[data-pagination]');
	const pageNumber = catalogue.querySelector<HTMLElement>('[data-page-number]');
	const buttons = [...catalogue.querySelectorAll<HTMLButtonElement>('[data-page-step]')];
	const pageSize = Number(catalogue.dataset.pageSize);
	const locale = catalogue.dataset.locale;
	let page = 1;

	if (!form || !enhanced || !status || !empty || !pager || !pageNumber) return;
	enhanced.hidden = false;

	const update = (fields: FormData) => {
		const search = normalize(String(fields.get('search') ?? ''), locale);
		const selections = [...fields].filter(([key, value]) => key !== 'search' && value !== '');
		const matches = entries.filter((entry) =>
			selections.every(([key, value]) => key === 'workpackage'
				? typeof value === 'string' && entry.dataset[key]?.split(' ').includes(value)
				: entry.dataset[key] === value)
			&& (!search || normalize(entry.dataset.search ?? '', locale).includes(search)),
		);
		const pages = Math.max(1, Math.ceil(matches.length / pageSize));
		page = Math.min(pages, Math.max(1, page));
		const visible = new Set(matches.slice((page - 1) * pageSize, page * pageSize));
		for (const entry of entries) entry.hidden = !visible.has(entry);
		empty.hidden = matches.length > 0 || entries.length === 0;
		pager.hidden = pages < 2;
		pageNumber.textContent = catalogue.dataset.pageLabel + ' ' + page + ' ' + catalogue.dataset.of + ' ' + pages;
		status.textContent = catalogue.dataset.matches + ' · ' + matches.length + (pages > 1 ? ' · ' + pageNumber.textContent : '');
		for (const button of buttons) {
			const unavailable = button.dataset.pageStep === '-1' ? page === 1 : page === pages;
			button.setAttribute('aria-disabled', String(unavailable));
			button.classList.toggle('opacity-60', unavailable);
		}
	};

	form.addEventListener('submit', (event) => {
		event.preventDefault();
		page = 1;
		update(new FormData(form));
	});
	form.addEventListener('reset', () => {
		requestAnimationFrame(() => {
			page = 1;
			update(new FormData(form));
		});
	});
	for (const button of buttons) {
		button.addEventListener('click', () => {
			if (button.getAttribute('aria-disabled') === 'true') return;
			page += Number(button.dataset.pageStep);
			update(new FormData(form));
			catalogue.querySelector<HTMLElement>('[tabindex="-1"]')?.focus();
		});
	}
	update(new FormData(form));
}
