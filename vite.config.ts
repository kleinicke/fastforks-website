import { resolve } from 'node:path';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite-plus';

// One build per site version (scripts/build-versions.ts): DATA_DIR is that version's data (default: the current state,
// "next"), BASE_PATH the URL prefix it is served under ('' for the latest release).
const dataDir = process.env.DATA_DIR ?? './src/lib/data';
const base = (process.env.BASE_PATH ?? '') as '' | `/${string}`;

export default defineConfig({
	// `#data` is this build's data directory (types: tsconfig paths, which always point at the current state).
	define: { __BASE__: JSON.stringify(base) },
	resolve: { alias: { '#data': resolve(dataDir) } },
	plugins: [
		sveltekit({
			adapter: adapter({ fallback: '404.html' }),
			paths: { base, relative: false },
			// sitemap.xml and llms.txt are linked from nowhere, so the crawler needs them named.
			prerender: { handleHttpError: 'fail', handleMissingId: 'ignore', entries: ['*', '/sitemap.xml', '/llms.txt'] }
		})
	],
	fmt: {
		ignorePatterns: [
			'build/**',
			'dist/**',
			'.wrangler/**',
			'.svelte-kit/**',
			'src/lib/data/**',
			'snapshots/**',
			'pnpm-lock.yaml'
		],
		useTabs: true,
		singleQuote: true,
		trailingComma: 'none',
		printWidth: 120
	},
	lint: {
		ignorePatterns: ['build/**', 'dist/**', '.wrangler/**', '.svelte-kit/**', 'snapshots/**'],
		options: { typeAware: true, typeCheck: true }
	}
});
