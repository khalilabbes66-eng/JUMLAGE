import type { APIRoute, GetStaticPaths } from 'astro';
import { renderPublicationAsset, type OutputAsset } from '../../../lib/publications/assets';
import { listPublicationAssets } from '../../../lib/publications';

export const prerender = true;

export const getStaticPaths: GetStaticPaths = async () => (await listPublicationAssets()).map(asset => ({
	params: { file: asset.file }, props: { asset },
}));

export const GET: APIRoute<{ asset: OutputAsset }> = async ({ props: { asset } }) => {
	const bytes = await renderPublicationAsset(asset);
	return new Response(new Uint8Array(bytes), { headers: { 'Content-Type': asset.type, 'X-Content-Type-Options': 'nosniff' } });
};
