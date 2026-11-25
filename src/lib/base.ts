// The URL prefix this build is served under ('' for the latest release, /v/<tag> and /next for the others): the same
// BASE_PATH as kit.paths.base, injected by vite.config.ts (SvelteKit 3's `$app/paths` no longer exports `base`).
declare const __BASE__: string;
export const base: string = __BASE__;

/** Doc HTML with its site links under this build's base path; a link to a model's page that names a checkpoint
 * (`<a href="/models/s2m2"><code>s2m2-m</code></a>`) also selects it there (`?variant=s2m2-m`). */
export const rebase = (html: string): string =>
	html
		.replace(/href="\/models\/([\w.-]+)"><code>([\w.-]+)<\/code>/g, 'href="/models/$1?variant=$2"><code>$2</code>')
		.replaceAll('href="/', `href="${base}/`);
