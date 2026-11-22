// The URL prefix this build is served under ('' for the current state, /v/<tag> for a frozen release): the same
// BASE_PATH as kit.paths.base, injected by vite.config.ts (SvelteKit 3's `$app/paths` no longer exports `base`).
declare const __BASE__: string;
export const base: string = __BASE__;
