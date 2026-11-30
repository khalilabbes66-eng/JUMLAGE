import type { APIRoute } from 'astro';
import { readCmsFile } from '../../../../../lib/cms/client';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; sandbox",
};

export const GET: APIRoute = async ({ params }) => {
  const { locale, id } = params;
  if ((locale !== 'fr' && locale !== 'en') || !id || !uuid.test(id)) return new Response(null, { status: 404, headers });
  try {
    const upstream = await readCmsFile(locale, id);
    if (!upstream?.ok || !upstream.body) return new Response(null, { status: upstream && upstream.status >= 500 ? 503 : 404, headers });
    const result = new Headers(headers);
    for (const header of ['content-type', 'content-disposition']) {
      const value = upstream.headers.get(header);
      if (value) result.set(header, value);
    }
    return new Response(upstream.body, { headers: result });
  } catch {
    return new Response(null, { status: 503, headers });
  }
};
