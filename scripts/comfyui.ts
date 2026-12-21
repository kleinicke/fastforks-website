// The example workflows of the fastforks ComfyUI pack (integrations/comfyui/example_workflows) for the /comfyui page:
// each workflow and its thumbnail are copied to <data>/comfyui/files/, and <data>/comfyui/index.json lists them with
// the title from the table in docs/comfyui.md and the text of the workflow's note node. A checkout without that folder
// (releases before 0.4.0) gets no comfyui/ data, and that version of the site no page.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export type Workflow = {
	slug: string;
	category: string;
	title: string;
	/** What the note node in the workflow says, without its input list and the third-party hint. */
	note: string;
	/** File names the workflow loads from ComfyUI's input folder, as the note writes them. */
	needs: string;
	/** Carries a branch of another node pack for comparison. */
	compares: boolean;
	/** The fastforks node types it uses, without the "Fastforks" prefix, in graph order. */
	nodes: string[];
	/** The model each fastforks node is set to (its first widget), as written; the page links the ones it knows. */
	models: string[];
};

type RawNode = {
	id: number;
	type: string;
	pos?: number[] | Record<string, number>;
	widgets_values?: unknown[];
};
type Raw = { nodes: RawNode[] };

const xy = (v: RawNode['pos'], dx: number, dy: number): [number, number] =>
	Array.isArray(v) ? [v[0] ?? dx, v[1] ?? dy] : v ? [v['0'] ?? dx, v['1'] ?? dy] : [dx, dy];
const plain = (s: string) => s.replace(/\*\*|`/g, '').trim();
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function syncComfyui(repo: string, dataDir: string) {
	const out = join(dataDir, 'comfyui');
	rmSync(out, { recursive: true, force: true });
	const src = resolve(repo, 'integrations/comfyui/example_workflows');
	if (!existsSync(src)) return;
	mkdirSync(join(out, 'files'), { recursive: true });

	// docs/comfyui.md, "Example workflows": | `depth` | 01 depth vs controlnet_aux, 02 backend compare (...), ... |
	const titles: Record<string, string> = {};
	const categories: string[] = [];
	const doc = readFileSync(resolve(repo, 'docs/comfyui.md'), 'utf8');
	const section = doc.split('\n## Example workflows')[1]?.split('\n## ')[0] ?? '';
	for (const m of section.matchAll(/^\| `([\w-]+)` \| (.+?) \|$/gm)) {
		categories.push(m[1]);
		for (const entry of m[2].split(/,\s*(?=\d\d )/)) titles[`${m[1]}-${entry.slice(0, 2)}`] = capital(entry.slice(3));
	}

	const workflows: Workflow[] = [];
	for (const f of readdirSync(src)
		.filter((f) => f.endsWith('.json'))
		.sort()) {
		const slug = f.slice(0, -'.json'.length);
		const m = slug.match(/^(.+)-(\d\d)_(.+)$/);
		const image = `${slug}.jpg`;
		if (!m || !existsSync(join(src, image))) throw new Error(`unexpected example workflow ${f}`);
		const title = titles[`${m[1]}-${m[2]}`];
		if (!title) throw new Error(`${f} is missing in the table of docs/comfyui.md`);
		const graph = JSON.parse(readFileSync(join(src, f), 'utf8')) as Raw;
		const ff = [...graph.nodes]
			.filter((n) => n.type.startsWith('Fastforks'))
			.sort((a, b) => xy(a.pos, 0, 0)[1] - xy(b.pos, 0, 0)[1] || xy(a.pos, 0, 0)[0] - xy(b.pos, 0, 0)[0]);
		const paragraphs = graph.nodes
			.filter((n) => n.type === 'Note' || n.type === 'MarkdownNote')
			.flatMap((n) => ((n.widgets_values?.[0] ?? '') as string).split(/\n\s*\n/))
			.map((p) => p.trim())
			.filter(Boolean);
		const needs = paragraphs.find((p) => p.startsWith('**Needs'));
		workflows.push({
			slug,
			category: m[1],
			title,
			note: plain(
				paragraphs
					.filter((p) => !p.startsWith('**Needs') && !p.startsWith('**Orange group'))
					.join(' ')
					.replace(/\s+/g, ' ')
			),
			needs: needs ? plain(needs.replace(/^\*\*Needs[^*]*\*\*/, '')) : '',
			compares: paragraphs.some((p) => p.startsWith('**Orange group')),
			nodes: [...new Set(ff.map((n) => n.type.slice('Fastforks'.length)))],
			models: [
				...new Set(
					ff
						.map((n) => n.widgets_values?.[0])
						.filter((v): v is string => typeof v === 'string' && /^[\w.+-]+( \[non-commercial\])?$/.test(v))
						.map((v) => v.replace(/ \[non-commercial\]$/, ''))
				)
			]
		});
		for (const name of [f, image]) copyFileSync(join(src, name), join(out, 'files', name));
	}
	const commit = execFileSync('git', ['rev-parse', '--short=9', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim();
	workflows.sort((a, b) => categories.indexOf(a.category) - categories.indexOf(b.category));
	writeFileSync(join(out, 'index.json'), JSON.stringify({ commit, categories, workflows }) + '\n');
	console.log(`${workflows.length} ComfyUI workflows -> ${out}`);
}
