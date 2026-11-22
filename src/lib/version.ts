// Site versions: one build per fastforks release (frozen data under snapshots/<tag>/) plus "next" (the development
// state). `latest` is served at the root, older releases under /v/<tag>, next under /next (scripts/build-versions.ts
// writes versions.json and sets BASE_PATH / VITE_SITE_VERSION for each build).
import versionsJson from './versions.json';

const versions = versionsJson as { latest: string | null; versions: string[] };

export const CURRENT: string = import.meta.env.VITE_SITE_VERSION || 'next';
export const LATEST: string | null = versions.latest;

/** The URL prefix a version is served under. */
export const versionBase = (v: string) => (v === 'next' ? '/next' : v === LATEST ? '' : `/v/${v}`);

/** The picker's entries: the releases, newest first, then the development state. */
export const VERSION_OPTIONS: { value: string; label: string }[] = [
	...versions.versions.map((v) => ({ value: v, label: v === LATEST ? `${v} (latest)` : v })),
	{ value: 'next', label: 'next (in development)' }
];
