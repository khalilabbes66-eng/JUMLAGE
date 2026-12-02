import assert from 'node:assert/strict';

// Synthetic solid-color 8×8 images. Their bytes and names carry no project data.
const images = {
  jpeg: '/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAIAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAQb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCAACef/9k=',
  png: 'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAEUlEQVQImWPQSAvAihiGlgQApgM3gTSXkkoAAAAASUVORK5CYII=',
  webp: 'UklGRi4AAABXRUJQVlA4ICIAAAAwAQCdASoIAAgAAUAmJZgAA3AA/vFNL//4Vr+Vr+Vq3wAA',
};
const published = { publication_status: 'published', authorization_status: 'granted' };
const withdrawn = { publication_status: 'archived', authorization_status: 'refused' };

function blankPdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 72 72] >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = body.length;
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const xref = body.length;
  body += 'xref\n0 4\n0000000000 65535 f \n';
  body += offsets.map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('');
  return Buffer.from(body + `trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n${xref}\n%%EOF\n`);
}

export async function verifyPrivateAssets({ app, cms, editor, create, http, fixture, onAuthorizedImage, afterImageWithdrawal }) {
  for (const format of ['webp', 'jpeg', 'png', 'pdf']) {
    const key = 'stabilization-' + fixture + '-' + format;
    const type = format === 'pdf' ? 'application/pdf' : 'image/' + format;
    const bytes = format === 'pdf' ? blankPdf() : Buffer.from(images[format], 'base64');
    const form = new FormData();
    form.append('file', new Blob([bytes], { type }), key + '.' + format);
    const uploaded = await create(editor, '/files', form);
    assert.equal(uploaded.type, type);
    const approval = await create(editor, '/items/file_assets', { label: key, file_id: uploaded.id });
    await create(editor, '/items/resources', { key, translations: { create: [{
      language_code: 'fr', title: key, slug: key, access_mode: 'download', asset_id: approval.id, ...published,
    }] } });
    const url = app + '/api/cms/assets/fr/' + approval.id;
    await http(url, 404);
    assert.ok([401,403,404].includes((await fetch(cms + '/assets/' + uploaded.id)).status));
    const setApproval = body => editor('/items/file_assets/' + approval.id, { method: 'PATCH', body });
    await setApproval(published);
    if (format === 'png') await onAuthorizedImage(approval.id);
    const download = await http(url, 200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);
    assert.equal(download.headers.get('content-type'), format === 'pdf' ? 'application/octet-stream' : type);
    assert.match(download.headers.get('cache-control') ?? '', /no-store/u);
    await http(app + '/api/cms/assets/en/' + approval.id, 404);
    await setApproval(withdrawn);
    await http(url, 404);
    if (format === 'png') await afterImageWithdrawal();
  }
  console.log('Passed private asset lifecycle for WebP, JPEG, PNG and PDF.');
}
