import { defineMiddleware } from 'astro:middleware';
import { cmsConfig, readCms } from './lib/cms/client';
import { mapCms } from './lib/cms/content';

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  if (!/^\/(?:fr|en)(?:\/|$)/.test(pathname) || !cmsConfig().enabled) return next();

  try {
    context.locals.cms = { content: mapCms(await readCms()) };
  } catch {
    // Render navigation and safe empty states. Do not serve cached CMS records after a failure.
    context.locals.cms = { unavailable: true };
  }
  const response = await next();
  response.headers.set('Cache-Control', 'private, no-store');
  if (!context.locals.cms.unavailable) return response;
  response.headers.set('Retry-After', '30');
  return new Response(response.body, { status: 503, headers: response.headers });
});
