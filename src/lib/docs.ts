// Docs pages rendered from the fastforks repo by scripts/docs.ts (`pnpm sync`), one JSON file each. Loaded lazily,
// so a page's bundle carries only its own document.
export type Doc = { kind: string; slug: string; title: string; description: string; task?: string; html: string };

// The keys of a glob over an alias differ by build (relative, root-absolute, /@fs/...), so kind and slug come from the tail.
const files = new Map(
	Object.entries(import.meta.glob<Doc>('#data/docs/*/*.json', { import: 'default' })).map(([k, load]) => {
		const [, kind, slug] = k.match(/([^/]+)\/([^/]+)\.json$/)!;
		return [`${kind}/${slug}`, load] as const;
	})
);

/** Every slug of a kind, for the prerender entries. */
export const slugs = (kind: string) =>
	[...files.keys()].filter((k) => k.startsWith(`${kind}/`)).map((k) => k.slice(kind.length + 1));

export async function loadDoc(kind: string, slug: string): Promise<Doc | null> {
	const f = files.get(`${kind}/${slug}`);
	return f ? await f() : null;
}
