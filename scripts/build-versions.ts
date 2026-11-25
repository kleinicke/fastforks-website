// Builds every site version into dist/: the latest release at the root, older releases under /v/<tag>, the current
// development state under /next.
//
//   pnpm build:versions            # all versions
//   pnpm build:versions v0.2.0     # only this release (+ next)
//
// A release's data is frozen in snapshots/<tag>/ (written once by `pnpm sync --out snapshots/<tag>` against the
// fastforks tag); next uses src/lib/data/ (the working `pnpm sync`). The site code is shared, so a fix to it applies to
// every version. Every build gets its own BASE_PATH and DATA_DIR; nothing is swapped in place.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const only = process.argv.slice(2);
const key = (v: string) => v.replace(/^v/, '').split('.').map(Number);
const newestFirst = (a: string, b: string) => {
	const [x, y] = [key(a), key(b)];
	const i = x.findIndex((n, j) => n !== y[j]);
	return i < 0 ? 0 : y[i] - x[i];
};
const releases = existsSync('snapshots')
	? readdirSync('snapshots', { withFileTypes: true })
			.filter((d) => d.isDirectory() && /^v\d/.test(d.name))
			.map((d) => d.name)
			.sort(newestFirst)
	: [];
const latest = releases[0] ?? null;
const versionsFile = resolve('src/lib/versions.json');
const previous = readFileSync(versionsFile, 'utf8');
writeFileSync(versionsFile, JSON.stringify({ latest, versions: releases }) + '\n');

const dist = resolve('dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const builds = [
	...releases.map((v) => ({ version: v, data: `./snapshots/${v}`, base: v === latest ? '' : `/v/${v}` })),
	{ version: 'next', data: './src/lib/data', base: '/next' }
].filter((b) => !only.length || only.includes(b.version) || b.version === 'next');
try {
	for (const b of builds) {
		console.log(`\n== ${b.version} (base "${b.base}", data ${b.data})`);
		execFileSync('pnpm', ['exec', 'vp', 'build'], {
			stdio: 'inherit',
			env: {
				...process.env,
				BASE_PATH: b.base,
				DATA_DIR: b.data,
				VITE_SITE_VERSION: b.version,
				VITE_SITE_URL: process.env.VITE_SITE_URL ?? 'https://fastforks.dev'
			}
		});
		cpSync('build', resolve(dist, '.' + b.base), { recursive: true });
	}
} finally {
	writeFileSync(versionsFile, previous); // the checked-in file stays the dev default
}
