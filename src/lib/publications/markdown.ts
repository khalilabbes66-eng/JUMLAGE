import sanitizeHtml, { type Tag } from 'sanitize-html';

function publicLink(href?: string) {
	if (!href || href !== href.trim() || /[\s\\\x00-\x1f]/u.test(href)) return undefined;
	if (/^#[a-z0-9._:-]+$/iu.test(href)) return href;
	if (/^mailto:[^@/?#]+@[^@/?#]+\.[^@/?#]+$/iu.test(href)) return href;
	if (!href.startsWith('https://') && !href.startsWith('/')) return undefined;
	if (href.startsWith('//')) return undefined;
	const url = URL.parse(href, 'https://jumlage.vercel.app');
	if (!url || url.username || url.password) return undefined;
	let path: string;
	try { path = decodeURIComponent(url.pathname); } catch { return undefined; }
	if (/[\\\x00-\x1f]/u.test(path) || /(?:\/private-inputs|\/src\/assets|\/media\/publications)(?:\/|$)/iu.test(path)) return undefined;
	if (url.hostname === 'jumlage.vercel.app' && !/^\/(?:fr|en)(?:\/|$)/u.test(path)) return undefined;
	return href;
}

export function safePublicationHtml(markup: string) {
	return sanitizeHtml(markup, {
		allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'del', 'ul', 'ol', 'li', 'blockquote',
			'a', 'pre', 'code', 'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'hr'],
		allowedAttributes: { a: ['href'], ol: ['start'], th: ['scope', 'colspan', 'rowspan'], td: ['colspan', 'rowspan'] },
		allowedSchemes: ['https', 'mailto'],
		allowProtocolRelative: false,
		nonTextTags: ['script', 'style', 'textarea', 'option', 'iframe', 'svg', 'math'],
		transformTags: {
			h1: 'h2',
			a: (_tag, { href }): Tag => {
				const link = publicLink(href);
				return { tagName: 'a', attribs: link ? { href: link } : {} };
			},
		},
	}).trim();
}
