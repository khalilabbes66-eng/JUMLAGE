// @ts-check
import { env } from 'node:process';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';

// https://astro.build/config
export default defineConfig({
	output: 'server',
	adapter: env.VERCEL || env.JUMLAGE_ADAPTER === 'vercel' ? vercel() : node({ mode: 'standalone' }),
	vite: {
		plugins: [tailwindcss()],
	},
	i18n: {
		defaultLocale: 'fr',
		locales: ['fr', 'en'],
		routing: {
			prefixDefaultLocale: true,
		},
	},
	redirects: {
		'/': '/fr/',
	},
});
