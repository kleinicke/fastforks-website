// Site versions: "next" (the current state, live measurements) is served at the root; each older release, frozen in
// snapshots/<tag>/, under /v/<tag> (scripts/build-versions.ts writes versions.json and sets BASE_PATH /
// VITE_SITE_VERSION for each build).
import versionsJson from './versions.json';

const versions = versionsJson as { versions: string[] };

export const CURRENT: string = import.meta.env.VITE_SITE_VERSION || 'next';

/** The URL prefix a version is served under. */
export const versionBase = (v: string) => (v === 'next' ? '' : `/v/${v}`);

/** The picker's entries: the current state, then the older releases, newest first. */
export const VERSION_OPTIONS: { value: string; label: string }[] = [
	{ value: 'next', label: 'Current (next)' },
	...versions.versions.map((v) => ({ value: v, label: v }))
];
