import type { APIRoute } from 'astro';
import { getSecret } from 'astro:env/server';
import { finishGitHubOAuth, oauthConfig } from '../../../lib/auth/github-oauth';

export const prerender = false;
export const GET: APIRoute = ({ request }) => finishGitHubOAuth(request, oauthConfig(getSecret));
