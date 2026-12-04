import { timingSafeEqual } from 'node:crypto';
import { getSecret } from 'astro:env/server';
import { defineMiddleware } from 'astro:middleware';
import { CmsDeliveryError, cmsConfig, readCms, readCmsPreview } from './lib/cms/client';
import { mapCms } from './lib/cms/content';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const preview = getSecret('JUMLAGE_PREVIEW_MODE') === 'local';
  const localizedPage = /^\/(?:fr|en)(?:\/|$)/.test(pathname);
  const asset = pathname.startsWith('/api/cms/assets/');
  if (!localizedPage && !(preview && asset)) return next();
  if (preview) {
    if (!['127.0.0.1','localhost'].includes(context.url.hostname)) return new Response(null, { status: 404 });
    const password = getSecret('JUMLAGE_PREVIEW_PASSWORD') ?? '';
    const token = getSecret('JUMLAGE_PREVIEW_TOKEN') ?? '';
    if (password.length < 32 || token.length < 32 || password === token) return new Response(null, { status: 503 });
    const expected = Buffer.from('Basic ' + Buffer.from('editor:' + password).toString('base64'));
    const supplied = Buffer.from(context.request.headers.get('Authorization') ?? '');
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return new Response(null, {
      status: 401, headers: { 'WWW-Authenticate': 'Basic realm="JUMLAGE preview", charset="UTF-8"', 'Cache-Control': 'private, no-store' },
    });
    if (asset) return next();
    context.locals.preview = true;
    try {
      context.locals.cms = { content: mapCms(await readCmsPreview(token)) };
    } catch {
      context.locals.cms = { unavailable: true };
    }
  } else {
    if (!cmsConfig().enabled) return next();

    try {
      context.locals.cms = { content: mapCms(await readCms()) };
    } catch (error) {
      console.error('JUMLAGE CMS delivery unavailable', error instanceof CmsDeliveryError
        ? { reason: error.reason, upstreamStatus: error.upstreamStatus }
        : { reason: 'invalid-payload' });
      context.locals.cms = { unavailable: true };
    }
  }
  const response = await next();
  response.headers.set('Cache-Control', 'private, no-store');
  if (!context.locals.cms.unavailable) return response;
  response.headers.set('Retry-After', '30');
  return new Response(response.body, { status: 503, headers: response.headers });
});
