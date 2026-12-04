import sanitizeHtml, { type Tag } from 'sanitize-html';

export function editorialHtml(markup: string | null | undefined, eligibleImages: ReadonlySet<string>) {
  if (!markup?.trim()) return undefined;
  const content = sanitizeHtml(markup, {
    allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li',
      'blockquote', 'a', 'figure', 'figcaption', 'img', 'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'],
    allowedAttributes: {
      a: ['href'], img: ['src', 'alt', 'loading', 'decoding'], ol: ['start'],
      th: ['scope', 'colspan', 'rowspan'], td: ['colspan', 'rowspan'],
    },
    allowedSchemes: ['https', 'mailto'],
    allowProtocolRelative: false,
    nonTextTags: ['script', 'style', 'textarea', 'option', 'iframe', 'svg', 'math'],
    transformTags: {
      h1: 'h2',
      img: (_tag, { src, alt }): Tag => ({
        tagName: 'img',
        attribs: src && eligibleImages.has(src) ? { src, alt: alt ?? '', loading: 'lazy', decoding: 'async' } : {},
      }),
      a: (_tag, { href }): Tag => {
        const url = href && URL.parse(href, 'https://local.invalid');
        let path = '';
        try { if (url) path = decodeURIComponent(url.pathname); } catch { return { tagName: 'a', attribs: {} }; }
        const privateAsset = /^\/(api\/cms\/assets|assets|uploads)(\/|$)/i.test(path);
        return { tagName: 'a', attribs: url && (!privateAsset || eligibleImages.has(href)) ? { href } : {} };
      },
    },
    exclusiveFilter: frame => frame.tag === 'img' && !frame.attribs.src,
  }).trim();
  return content || undefined;
}
