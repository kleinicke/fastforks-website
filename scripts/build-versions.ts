// Builds every site version into dist/: the latest release at the root, older releases under /v/<tag>, the current
// development state under /next.
//
//   pnpm build:versions            # all versions
//   pnpm build:versions v0.2.0     # only this release (+ next)
//
// A release's data is frozen in snapshots/<tag>/ (written once by `pnpm sync --out snapshots/<tag>` against the
// fastforks tag); next uses src/lib/data/ (the working `pnpm sync`). Every build gets its own BASE_PATH and DATA_DIR;
// nothing is swapped in place.
//
// Site code: next is built from the working tree. The releases are built from the site commit in snapshots/site-ref
// (a temporary git worktree), so site changes show on /next first and the published releases stay as they were. With a
// release, bump that file to a commit that has the new snapshot and the site code the release should show. Without the
// file, every version is built from the working tree.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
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
const versionsJson = JSON.stringify({ latest, versions: releases }) + '\n';
const versionsFile = resolve('src/lib/versions.json');
const previous = readFileSync(versionsFile, 'utf8');

const refFile = resolve('snapshots/site-ref');
const ref = existsSync(refFile) ? readFileSync(refFile, 'utf8').trim() : null;
const pinned = resolve('.release-site');

const dist = resolve('dist');
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const builds = [
	...releases.map((v) => ({ version: v, data: `./snapshots/${v}`, base: v === latest ? '' : `/v/${v}`, pin: !!ref })),
	{ version: 'next', data: './src/lib/data', base: '/next', pin: false }
].filter((b) => !only.length || only.includes(b.version) || b.version === 'next');

function build(b: (typeof builds)[number], cwd: string) {
	console.log(`\n== ${b.version} (base "${b.base}", data ${b.data}, site ${b.pin ? ref : 'working tree'})`);
	if (!existsSync(resolve(cwd, b.data)))
		throw new Error(`${b.data} is not in site commit ${ref}: bump snapshots/site-ref to a commit that has it`);
	execFileSync('pnpm', ['exec', 'vp', 'build'], {
		cwd,
		stdio: 'inherit',
		env: {
			...process.env,
			BASE_PATH: b.base,
			DATA_DIR: b.data,
			VITE_SITE_VERSION: b.version,
			VITE_SITE_URL: process.env.VITE_SITE_URL ?? 'https://fastforks.dev'
		}
	});
	cpSync(resolve(cwd, 'build'), resolve(dist, '.' + b.base), { recursive: true });
}

try {
	writeFileSync(versionsFile, versionsJson);
	if (builds.some((b) => b.pin)) {
		rmSync(pinned, { recursive: true, force: true });
		execFileSync('git', ['worktree', 'prune']);
		execFileSync('git', ['worktree', 'add', '--detach', pinned, ref!], { stdio: 'inherit' });
		symlinkSync(resolve('node_modules'), resolve(pinned, 'node_modules'));
		// The pinned code's version picker lists today's releases too.
		writeFileSync(resolve(pinned, 'src/lib/versions.json'), versionsJson);
	}
	for (const b of builds) build(b, b.pin ? pinned : process.cwd());
} finally {
	writeFileSync(versionsFile, previous); // the checked-in file stays the dev default
	if (existsSync(pinned)) execFileSync('git', ['worktree', 'remove', '--force', pinned]);
}
