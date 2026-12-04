import assert from 'node:assert/strict';
import test from 'node:test';
import { editorialHtml } from '../src/lib/cms/editorial-html.ts';

test('preserves document structure and accepts only eligible inline images', () => {
  const image = '/api/cms/assets/fr/27cbc6ca-994f-4669-8a3b-99c9463d2d9e';
  const rendered = editorialHtml(`<h1>Editorial section</h1><ol><li>Entry</li></ol>
    <blockquote>Quotation</blockquote><table><caption>Results</caption><tr><th scope="col">Year</th><td>2026</td></tr></table>
    <figure><img src="${image}" alt="Example"><figcaption>Caption</figcaption></figure>
    <img src="${image.replace('/fr/', '/en/')}"><img src="https://example.org/image.png">`, new Set([image]));
  assert.match(rendered, /<h2>Editorial section<\/h2>/);
  assert.match(rendered, /<th scope="col">/);
  assert.match(rendered, /<figcaption>Caption<\/figcaption>/);
  assert.equal(rendered.match(/<img /g)?.length, 1);
  assert.ok(rendered.includes(image));
});

test('strips executable markup and links to unapproved files', () => {
  const rendered = editorialHtml(`<p onclick="alert(1)">Copy</p><script>doNotRender()</script>
    <a href="javascript:alert(1)">Link</a><a href="/%61ssets/raw">Raw asset</a>
    <a href="https://example.org/path">Official link</a><a href="https://[">Malformed</a>`, new Set());
  assert.doesNotMatch(rendered, /onclick|doNotRender|javascript|href="\/%61ssets|https:\/\/\[/);
  assert.match(rendered, /href="https:\/\/example.org\/path"/);
});
