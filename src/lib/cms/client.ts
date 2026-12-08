import { getSecret } from 'astro:env/server';
import { createDirectus, customEndpoint, rest } from '@directus/sdk';
import type { CmsPayload } from './content';

export class CmsDeliveryError extends Error {
  constructor(readonly reason: 'configuration' | 'upstream-http' | 'timeout' | 'network' | 'invalid-payload',
    readonly upstreamStatus?: number) {
    super('CMS delivery failed');
  }
}

export function cmsConfig() {
  const urlValue = getSecret('JUMLAGE_CMS_URL');
  const token = getSecret('JUMLAGE_DELIVERY_TOKEN');
  // A hosted deployment always fails closed if the CMS settings are missing.
  const enabled = !import.meta.env.DEV || Boolean(urlValue || token || getSecret('JUMLAGE_CMS_REQUIRED') === 'true');
  const url = URL.canParse(urlValue ?? '') ? new URL(urlValue!) : undefined;
  if (url && (url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))))) {
    return { enabled };
  }
  return { enabled, url: url?.origin, token: token && token.length >= 32 ? token : undefined };
}

export async function readCms() {
  const { url, token } = cmsConfig();
  if (!url || !token) throw new CmsDeliveryError('configuration');
  const sdk = createDirectus(url, {
    globals: {
      fetch: async (input, init) => {
        // Give the hosted CMS time to respond when Render is slow to wake.
        const signal = AbortSignal.timeout(25000);
        let response: Response;
        try {
          response = await fetch(input, {
            ...init,
            headers: new Headers([...(new Headers(init?.headers)).entries(), ['X-JUMLAGE-Delivery', token]]),
            redirect: 'error',
            cache: 'no-store',
            signal,
          });
        } catch {
          throw new CmsDeliveryError(signal.aborted ? 'timeout' : 'network');
        }
        if (!response.ok) {
          await response.body?.cancel().catch(() => {});
          throw new CmsDeliveryError('upstream-http', response.status);
        }
        return response;
      },
    },
  }).with(rest());
  const payload = await sdk.request(customEndpoint<CmsPayload>({ path: '/jumlage-delivery/content', method: 'GET' }));
  if (!payload || ![payload.rows, payload.links, payload.gallery, payload.files].every(Array.isArray)) {
    throw new CmsDeliveryError('invalid-payload');
  }
  return payload;
}

export async function readCmsPreview(token: string) {
  const { url } = cmsConfig();
  if (url !== 'http://127.0.0.1:8056' || token.length < 32) throw new Error('Isolated CMS preview is unavailable.');
  const response = await fetch(url + '/jumlage-delivery/preview-content', {
    headers: { 'X-JUMLAGE-Preview': token }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Isolated CMS preview is unavailable.');
  return (await response.json()).data as CmsPayload;
}

export async function readCmsFile(locale: 'fr' | 'en', id: string) {
  const { url, token } = cmsConfig();
  if (!url || !token) return undefined;
  return fetch(url + '/jumlage-delivery/files/' + locale + '/' + id, {
    headers: { 'X-JUMLAGE-Delivery': token },
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
}
