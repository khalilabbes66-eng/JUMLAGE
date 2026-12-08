import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { preparePublicationImage, preparePublicationPdf, renderPublicationAsset } from '../src/lib/publications/assets.ts';
import { safePublicationHtml } from '../src/lib/publications/markdown.ts';

test('Markdown output preserves editorial formatting and blocks private and unsafe links and images', () => {
  const result = safePublicationHtml(`<h1>Editorial heading</h1><p><strong>Text</strong>
    <a href="/fr/projet/">Project</a><a href="https://example.org/article">Reference</a>
    <a href="/src/assets/editorial/private-file.pdf">Private PDF</a>
    <a href="https://jumlage.vercel.app/%73rc/assets/editorial/private-file.pdf">Encoded path</a>
    <a href="/media/publications/file.pdf">Manual media link</a>
    <a href="&#106;avascript:alert(1)">Unsafe link</a>
    <img src="/src/assets/editorial/private-image.png" onerror="alert(1)">
    <script>alert(1)</script><iframe src="https://example.org/"></iframe></p>`);
  assert.match(result, /<h2>Editorial heading<\/h2>/);
  assert.match(result, /<strong>Text<\/strong>/);
  assert.match(result, /href="\/fr\/projet\/"/);
  assert.match(result, /href="https:\/\/example.org\/article"/);
  assert.doesNotMatch(result, /private-file|private-image|file\.pdf|alert\(1\)|<img|<script|<iframe/u);
});

test('publication media validates staging bounds and actual file type and emits optimized WebP', async t => {
  const root = await mkdtemp(join(tmpdir(), 'jumlage-publication-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'src', 'assets', 'editorial');
  await mkdir(directory, { recursive: true });
  const png = await sharp({ create: { width: 650, height: 330, channels: 3, background: '#23674f' } }).png().toBuffer();
  await writeFile(join(directory, 'image.png'), png);
  await writeFile(join(directory, 'disguised.jpg'), png);
  await writeFile(join(directory, 'too-large.png'), png);
  await truncate(join(directory, 'too-large.png'), 5 * 1024 * 1024 + 1);
  await writeFile(join(directory, 'disguised.pdf'), png);
  const pdf = Buffer.from('%PDF-1.4\n%%EOF\n');
  await writeFile(join(directory, 'attachment.pdf'), pdf);

  const image = await preparePublicationImage('/src/assets/editorial/image.png', root);
  assert.deepEqual(image.widths, [320, 640, 650]);
  const rendered = await sharp(await renderPublicationAsset(image.outputs[0], root)).metadata();
  assert.equal(rendered.format, 'webp');
  assert.equal(rendered.width, 320);
  assert.deepEqual(await renderPublicationAsset(await preparePublicationPdf('/src/assets/editorial/attachment.pdf', root), root), pdf);
  await assert.rejects(() => preparePublicationImage('/src/assets/editorial/../image.png', root), /staging|repository paths/i);
  await assert.rejects(() => preparePublicationImage('/src/assets/editorial/disguised.jpg', root), /type/i);
  await assert.rejects(() => preparePublicationImage('/src/assets/editorial/too-large.png', root), /5 MB/);
  await assert.rejects(() => preparePublicationPdf('/src/assets/editorial/disguised.pdf', root), /PDF files/);

  await writeFile(join(directory, 'image.png'), Buffer.concat([png, Buffer.from([13])]));
  await assert.rejects(() => renderPublicationAsset(image.outputs[0], root), /changed during the build/i);
});
