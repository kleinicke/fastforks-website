// Regenerates src/lib/data/models.json from a fastforks checkout.
//
//   pnpm sync                      # uses ../fastforks
//   FASTFORKS_REPO=/path pnpm sync
//   pnpm sync --out <dir>          # or DATA_OUT=<dir>; default src/lib/data (models.json, benchmarks.json, docs/, cards/)
//
// Speed numbers come from docs/overview.md (generated there by tools/gen_docs.py: one standard input per task,
// measured on the reference GPU), the other devices from docs/data/devices.toml and docs/data/speed/. Licences come from `fastforks list --format json`. Nothing here measures anything.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { syncComfyui } from './comfyui.ts';
import { renderDocs, type ModeRow } from './docs.ts';

const repo = resolve(process.env.FASTFORKS_REPO ?? '../fastforks');
// FASTFORKS_PYTHON=<python>: run the repo's tools with that interpreter (put the repo's src and tools on PYTHONPATH)
// instead of `uv run --project <repo>`, e.g. for a frozen snapshot that must not build an environment.
const py = process.env.FASTFORKS_PYTHON;
const pyCmd = (...args: string[]): [string, string[]] =>
	py
		? [py, args]
		: ['uv', ['run', '--project', repo, ...(args[0] === '-m' ? ['fastforks', ...args.slice(2)] : ['python', ...args])]];
const argOut = process.argv.indexOf('--out');
const dataDir = resolve((argOut >= 0 ? process.argv[argOut + 1] : undefined) ?? process.env.DATA_OUT ?? 'src/lib/data');
mkdirSync(dataDir, { recursive: true });
const out = resolve(dataDir, 'models.json');
// Docs pages rendered for the site (src/lib/data/docs/), plus each variant's per-backend time and memory.
const docs = renderDocs(repo, resolve(dataDir, 'docs'));
syncComfyui(repo, dataDir);
// Model cards (/models/<family>): structured per-family data from tools/site_data.py (card, licences, weights files,
// every measured speed / quality / device row). The site renders it; nothing is computed here.
const cardsDir = resolve(dataDir, 'cards');
rmSync(cardsDir, { recursive: true, force: true });
execFileSync(...pyCmd('tools/site_data.py', '--out', cardsDir), {
	cwd: repo,
	stdio: ['ignore', 'inherit', 'inherit']
});

// The year of each checkpoint's paper: the paper that lists the checkpoint, else the family's first paper without a list.
// Example images are rendered elsewhere and copied to static/examples/: an example whose image (or input) is not
// there yet is left out instead of becoming a broken link, and reported.
const missingExamples: string[] = [];
for (const f of readdirSync(cardsDir).filter((f) => f.endsWith('.json') && f !== 'index.json')) {
	const path = resolve(cardsDir, f);
	const card = JSON.parse(readFileSync(path, 'utf8')) as {
		variants: { id: string; example?: { image: string | null; inputs: string[] } | null }[];
	};
	let changed = false;
	for (const v of card.variants) {
		const ex = v.example;
		if (!ex) continue;
		const files = [...(ex.image ? [ex.image] : []), ...ex.inputs];
		if (files.some((u) => !existsSync(resolve('static', u.replace(/^\//, ''))))) {
			missingExamples.push(v.id);
			v.example = null;
			changed = true;
		}
	}
	if (changed) writeFileSync(path, JSON.stringify(card) + '\n');
}
if (missingExamples.length)
	console.log(
		`${missingExamples.length} examples left out, image not in static/examples: ${missingExamples.join(', ')}`
	);

const yearOf: Record<string, number> = {};
const familyYear: Record<string, number> = {};
for (const f of readdirSync(cardsDir).filter((f) => f.endsWith('.json') && f !== 'index.json')) {
	const card = JSON.parse(readFileSync(resolve(cardsDir, f), 'utf8')) as {
		papers: { date: string; variants: string[] }[];
		variants: { id: string }[];
	};
	const first = card.papers.find((p) => !p.variants.length) ?? card.papers[0];
	if (first?.date) familyYear[f.replace(/\.json$/, '')] = Number(first.date.slice(0, 4));
	for (const v of card.variants) {
		const p = card.papers.find((p) => p.variants.includes(v.id)) ?? card.papers.find((p) => !p.variants.length);
		if (p?.date) yearOf[v.id] = Number(p.date.slice(0, 4));
	}
}

const TASK_ORDER_SYNC = [
	'stereo',
	'depth',
	'multiview',
	'matching',
	'promptable_segmentation',
	'segmentation',
	'detection',
	'ocr',
	'pose',
	'classification',
	'features',
	'retrieval',
	'calibration',
	'matting',
	'flow',
	'tracking',
	'interpolation',
	'restoration',
	'edges',
	'volume'
];

const TASK_IDS: Record<string, string> = {
	Stereo: 'stereo',
	'Monocular depth': 'depth',
	Classification: 'classification',
	Segmentation: 'segmentation',
	'Promptable segmentation': 'promptable_segmentation',
	Detection: 'detection',
	Ocr: 'ocr',
	Features: 'features',
	Multiview: 'multiview',
	Pose: 'pose',
	Flow: 'flow',
	Matching: 'matching',
	Matting: 'matting',
	Retrieval: 'retrieval',
	Calibration: 'calibration',
	Tracking: 'tracking',
	Interpolation: 'interpolation',
	Edges: 'edges',
	Volume: 'volume',
	Restoration: 'restoration'
};

type Row = {
	id: string;
	doc: string;
	commercial: string;
	accuracy: string | null;
	/** What `accuracy` measures (dataset and metric). */
	accuracy_metric: string | null;
	original_ms: number | null;
	original_size: string | null;
	/** 'OOM' where the original ran out of GPU memory at its size (no time), else null. */
	original_note: string | null;
	portable_ms: number | null;
	kernels_ms: number | null;
	speedup: number | null;
	speedup_vs: string | null;
	/** Year of the model's paper (null if the card gives none). */
	year: number | null;
	peak_mib: number | null;
	family: string;
	mem: { original: Mem; portable: Mem; kernels: Mem };
	/** portable + torch.compile and the fp16 TensorRT engine (reference GPU, one variant per family; else null). */
	compile: Extra;
	tensorrt: Extra;
};
/** A time, or why it failed; `part` = the part of the call the engine runs, if not all; `prep_s` = the one-time cost. */
type Extra = {
	ms: number | null;
	fails: string | null;
	part: string | null;
	prep_s: number | null;
	input: string | null;
} | null;
type Mem = { alloc: number; reserved: number | null } | null;

const num = (s: string): number | null => {
	const m = s.replaceAll(',', '').match(/-?\d+(\.\d+)?/);
	return m ? Number(m[0]) : null;
};
const cells = (line: string) =>
	line
		.trim()
		.replace(/^\||\|$/g, '')
		.split('|')
		.map((c) => c.trim());
const link = (cell: string) => {
	const m = cell.match(/\[`([^`]+)`\]\(([^)]+)\)/);
	if (!m) throw new Error(`no model link in ${cell}`);
	return { id: m[1], doc: docs.rewrite(m[2], 'overview.md') };
};

const md = readFileSync(resolve(repo, 'docs/overview.md'), 'utf8').split('\n');
const tasks: {
	id: string;
	title: string;
	input: string;
	accuracy_metric: string | null;
	picks: { label: string; id: string; doc: string; note: string }[];
	models: Row[];
}[] = [];

let task: (typeof tasks)[number] | null = null;
let header: string[] = [];
for (const line of md) {
	const h = line.match(/^## (.+)$/);
	if (h) {
		const id = TASK_IDS[h[1]];
		if (!id) throw new Error(`unknown task section "${h[1]}" in overview.md: add it to TASK_IDS`);
		task = { id, title: h[1], input: 'own input per model', accuracy_metric: null, picks: [], models: [] };
		tasks.push(task);
		header = [];
		continue;
	}
	if (!task) continue;
	const size = line.match(/^\d+ models; (.+)\.$/);
	if (size) task.input = size[1].startsWith('size ') ? size[1].slice(5) : 'own input per model';
	const pick = line.match(/^- ([^:]+): (\[`[^`]+`\]\([^)]+\)) \((.+)\)\.$/);
	if (pick) task.picks.push({ label: pick[1], ...link(pick[2]), note: pick[3] });
	if (line.startsWith('| model |')) {
		header = cells(line);
		const acc = header.find((c) => !/^(model|commercial use)$/.test(c) && !/time|speed-up|memory/.test(c));
		task.accuracy_metric = acc ?? null;
		continue;
	}
	if (header.length && line.startsWith('| [`')) {
		const c = cells(line);
		const col = (pred: (h: string) => boolean) => {
			const i = header.findIndex(pred);
			return i < 0 ? '–' : c[i];
		};
		const orig = col((h) => h.startsWith('original time'));
		const sp = col((h) => h.includes('speed-up'));
		const spm = sp.match(/^([\d.]+)x vs (\w+)/);
		const l = link(c[0]);
		const family = l.doc.replace(/^\/models\//, '');
		// Variants that share an architecture (other fine-tunes) get no row of their own in the family table: take
		// the listed variant whose kernels time matches.
		const kms = num(col((h) => h.startsWith('kernels time')));
		const twin = docs.families.get(family)?.variants.find((v) => {
			const k = docs.modes[v]?.find((r) => r.mode === 'kernels')?.ms;
			return k != null && kms != null && Math.abs(k - kms) <= 0.03 * kms;
		});
		// timm variants are listed with their weights tag (`resnet18.a1_in1k`), the overview by the architecture.
		const tagged = Object.keys(docs.modes).find((v) => v.startsWith(`${l.id}.`));
		const modes = docs.modes[l.id] ?? docs.modes[tagged ?? ''] ?? (twin ? docs.modes[twin] : []);
		const memOf = (pred: (r: ModeRow) => boolean): Mem => {
			const r = modes.find(pred);
			return r?.alloc_mib != null ? { alloc: r.alloc_mib, reserved: r.reserved_mib } : null;
		};
		const origMs = num(orig.split('(')[0]);
		task.models.push({
			...l,
			family,
			// The overview's original time is the faster of fp32 and the authors' half precision: its memory goes with it.
			mem: {
				original: memOf((r) => r.mode.startsWith('original') && r.ms === origMs) ?? memOf((r) => r.mode === 'original'),
				portable: memOf((r) => r.mode === 'portable'),
				kernels: memOf((r) => r.mode === 'kernels')
			},
			commercial: c[1],
			accuracy: task.accuracy_metric ? col((h) => h === task!.accuracy_metric) : null,
			accuracy_metric: null,
			original_ms: origMs,
			// The size this model's row was measured at: the original's, else the one the kernels cell names (a model whose
			// original did not run, or that has a fixed own size such as nnfoundation-vit at 192x192).
			original_size:
				orig.match(/\(([^)]+)\)/)?.[1] ?? col((h) => h.startsWith('kernels time')).match(/\(([^)]+)\)/)?.[1] ?? null,
			original_note: orig.startsWith('OOM') ? 'OOM' : null,
			portable_ms: num(col((h) => h.startsWith('portable time'))),
			kernels_ms: num(col((h) => h.startsWith('kernels time'))),
			speedup: spm ? Number(spm[1]) : null,
			speedup_vs: spm ? spm[2] : null,
			year: yearOf[l.id] ?? familyYear[family] ?? null,
			peak_mib: num(col((h) => h.includes('peak memory'))),
			compile: null,
			tensorrt: null
		});
	}
}

// torch.compile and TensorRT (docs/benchmarks.md, generated from docs/data/speed_compile.jsonl): one variant per
// family at the task's standard size on the reference GPU. Its portable and kernels columns are the overview's.
{
	const bench = readFileSync(resolve(repo, 'docs/benchmarks.md'), 'utf8');
	const block = bench.match(/<!-- compile:begin[^\n]*\n([\s\S]*?)<!-- compile:end -->/)?.[1];
	if (!block) throw new Error('no compile block in docs/benchmarks.md');
	const lines = block.split('\n').filter((l) => l.startsWith('|'));
	const head = cells(lines[0]);
	const at = (name: string) => {
		const i = head.findIndex((h) => h.startsWith(name));
		if (i < 0) throw new Error(`compile table has no "${name}" column`);
		return i;
	};
	const [iC, iT, iCs, iTs] = [at('compile'), at('TensorRT'), at('preparation'), at('ONNX + engine')];
	const byId = new Map(tasks.flatMap((t) => t.models.map((m) => [m.id, m] as const)));
	const extra = (cell: string, prep: string, input: string | null): Extra => {
		if (cell === '–') return null;
		if (cell.startsWith('fails: ')) return { ms: null, fails: cell.slice(7), part: null, prep_s: null, input };
		// "planned for 0.2.1": the mode is gated in this release, there is no time (the version number is not one).
		if (cell.startsWith('planned')) return { ms: null, fails: cell, part: null, prep_s: null, input };
		// Text without a time ("public API unavailable", "OOM"): shown as the status it is, not as a missing number.
		if (num(cell) === null) return { ms: null, fails: cell, part: null, prep_s: null, input };
		return { ms: num(cell), fails: null, part: cell.match(/\(([^)]+) only\)/)?.[1] ?? null, prep_s: num(prep), input };
	};
	// The row at the overview's own input is the model's number.
	const iIn = at('input');
	const taskInput = new Map(tasks.flatMap((t) => t.models.map((m) => [m.id, t.input] as const)));
	const rowsOf = lines.slice(2).map(cells);
	const modelOf = (c: string[]) => byId.get(c[0]) ?? byId.get(c[0].split('.')[0]);
	// Where the table's own input has no time (a dash or a failure), and another input has one, the cell says where the
	// time was measured instead: "only tested for <input>", after the failure if there is one. The other size is not shown
	// as a number, since it is not comparable.
	const noted = new Set<string>();
	for (const c of rowsOf) {
		const m = modelOf(c);
		if (m && c[iIn] === (m.original_size ?? taskInput.get(m.id))) {
			m.compile = extra(c[iC], c[iCs], null);
			m.tensorrt = extra(c[iT], c[iTs], null);
		}
	}
	for (const c of rowsOf) {
		const m = modelOf(c);
		if (!m || c[iIn] === (m.original_size ?? taskInput.get(m.id))) continue;
		const cells_: ['compile' | 'tensorrt', string, string][] = [
			['compile', c[iC], c[iCs]],
			['tensorrt', c[iT], c[iTs]]
		];
		for (const [key, cell, prep] of cells_) {
			const cur = m[key];
			if (noted.has(`${m.id} ${key}`) || cur?.ms != null) continue;
			const other = extra(cell, prep, null);
			if (other?.ms == null) continue;
			const note = `only tested for ${c[iIn]}`;
			m[key] = { ms: null, fails: cur?.fails ? `${cur.fails}; ${note}` : note, part: null, prep_s: null, input: null };
			noted.add(`${m.id} ${key}`);
		}
	}
}

// The overview's original column can show a dash although the model's card holds the authors' run at the very input
// the row is measured at (the docs' overview misses it for models with an own native size). Take it from the card:
// the faster of its fp32 and half-precision run, as the overview defines it, and the speed-up against it.
{
	const variants = new Map<
		string,
		{
			id: string;
			speed: {
				inputs: {
					input: string;
					modes: Record<
						string,
						{
							ms?: number | null;
							peak_alloc_mb?: number | null;
							peak_reserved_mb?: number | null;
							comparison_scope?: string;
						}
					>;
				}[];
			} | null;
		}
	>();
	for (const f of readdirSync(cardsDir).filter((f) => f.endsWith('.json') && f !== 'index.json'))
		for (const v of JSON.parse(readFileSync(resolve(cardsDir, f), 'utf8')).variants) variants.set(v.id, v);
	const filled: string[] = [];
	for (const t of tasks)
		for (const m of t.models) {
			if (m.original_ms !== null || m.original_note) continue;
			const v = variants.get(m.id) ?? [...variants.values()].find((x) => x.id.split('.')[0] === m.id);
			const size = m.original_size ?? t.input;
			const row = v?.speed?.inputs.find((i) => i.input === size);
			const runs = Object.entries(row?.modes ?? {}).filter(
				([k, r]) => k.startsWith('original') && typeof r.ms === 'number'
			);
			if (!runs.length) continue;
			const [, best] = runs.reduce((a, b) => (b[1].ms! < a[1].ms! ? b : a));
			m.original_ms = Math.round(best.ms! * 10) / 10;
			m.original_size = size;
			if (best.peak_alloc_mb != null)
				m.mem.original = { alloc: best.peak_alloc_mb, reserved: best.peak_reserved_mb ?? null };
			if (m.kernels_ms !== null || m.portable_ms !== null) {
				const fast = m.kernels_ms ?? m.portable_ms!;
				m.speedup = Math.round((m.original_ms / fast) * 10) / 10;
				m.speedup_vs = 'original';
			}
			filled.push(m.id);
		}
	if (filled.length) console.log(`${filled.length} original times taken from the cards: ${filled.join(', ')}`);

	// The docs give no ratio against the original where the two were timed on different input images of the same size.
	// The site shows it anyway, but not where the timings start or end at different points (comparison_scope).
	let shown = 0;
	for (const t of tasks)
		for (const m of t.models) {
			if (m.speedup_vs === 'original' || m.original_ms === null || m.kernels_ms === null) continue;
			const v = variants.get(m.id) ?? [...variants.values()].find((x) => x.id.split('.')[0] === m.id);
			const row = v?.speed?.inputs.find((i) => i.input === (m.original_size ?? t.input));
			const scopes = Object.entries(row?.modes ?? {})
				.filter(([k]) => k === 'kernels' || k.startsWith('original'))
				.map(([, r]) => r.comparison_scope)
				.filter(Boolean);
			if (new Set(scopes).size > 1) continue;
			m.speedup = Math.round((m.original_ms / m.kernels_ms) * 10) / 10;
			m.speedup_vs = 'original';
			shown++;
		}
	console.log(`${shown} speed-ups against an original timed on another input image`);
}

// Accuracy of the other tasks: the overview has a column only for depth and stereo, the model pages have every
// variant's golden check ("| variant | dataset | original fp32 | original fp16 | portable | kernels | note |").
{
	const byId = new Map(tasks.flatMap((t) => t.models.map((m) => [m.id, m] as const)));
	for (const t of tasks)
		for (const m of t.models) if (m.accuracy && m.accuracy !== '–') m.accuracy_metric = t.accuracy_metric;
	for (const f of readdirSync(resolve(repo, 'docs/models')).filter((f) => f.endsWith('.md'))) {
		let head: string[] = [];
		for (const line of readFileSync(resolve(repo, 'docs/models', f), 'utf8').split('\n')) {
			if (!line.startsWith('|')) {
				head = [];
				continue;
			}
			const c = cells(line);
			if (c[0] === 'variant' && c[1] === 'dataset') {
				head = c;
				continue;
			}
			if (!head.length || /^-+$/.test(c[0])) continue;
			// Families without a kernels build have no kernels column: their golden check is the portable one.
			const k = head.indexOf('kernels') >= 0 ? head.indexOf('kernels') : head.indexOf('portable');
			const v = c[0].replace(/`/g, '');
			const m = byId.get(v) ?? byId.get(v.split('.')[0]);
			if (!m || m.accuracy_metric || !c[k] || c[k] === '–') continue;
			m.accuracy = c[k];
			m.accuracy_metric = c[1].replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
		}
	}
}

// Licences for every model (also the ones the overview leaves out).
const list = JSON.parse(
	execFileSync(...pyCmd('-m', 'fastforks', 'list', '--format', 'json'), {
		cwd: repo,
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'inherit']
	})
) as {
	id: string;
	task: string;
	tier: string;
	commercial: string;
	code_licence: string;
	weights_licence: string;
	training_data: string[];
}[];

const commit = execFileSync('git', ['-C', repo, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const ref = readFileSync(resolve(repo, 'docs/overview.md'), 'utf8').match(/Measured on one (.+?) at the size/)?.[1];

// Other devices: docs/data/devices.toml lists them, docs/data/speed/<slug>.jsonl holds their survey rows. The
// reference device's numbers are the overview's (above); a survey device gets, per model and mode, its fastest
// passing row over all dtypes (the rule of the device pages: ok and not a golden fail), else the reason it has none.
// The authors' original code (`upstream` rows) only where it was run on that device, so far Apple silicon.
// Memory of the fastest row: torch peak allocated / reserved on CUDA, the process footprint on Apple (no reserved).
// `load_s` / `first_call_s`: the one-time cost of the same row (loading the weights, the first call incl. kernel loading).
type Cell =
	| {
			ms: number;
			dtype: string;
			alloc: number | null;
			reserved: number | null;
			load_s: number | null;
			first_call_s: number | null;
	  }
	| { status: string; why?: string };
type SurveyRow = {
	note?: string;
	ref: string;
	input?: string | null;
	task: string;
	mode: string;
	dtype: string;
	ms?: number;
	load_s?: number;
	first_call_s?: number;
	status: string;
	golden?: string;
	date: string;
	peak_alloc_mb?: number;
	peak_reserved_mb?: number;
	peak_footprint_mb?: number;
	memory_kind?: string;
};
const DTYPE: Record<string, string> = { float16: 'fp16', bfloat16: 'bf16', float32: 'fp32' };
const toml: Record<string, Record<string, string | boolean>> = {};
let section: Record<string, string | boolean> | null = null;
for (const line of readFileSync(resolve(repo, 'docs/data/devices.toml'), 'utf8').split('\n')) {
	const h = line.match(/^\[([\w-]+)\]\s*$/);
	if (h) toml[h[1]] = section = {};
	const kv = line.match(/^(\w+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|(true|false))\s*(#.*)?$/);
	if (kv && section) section[kv[1]] = kv[2] !== undefined ? kv[2].replace(/\\(.)/g, '$1') : kv[3] === 'true';
}
const modelIds = new Set(tasks.flatMap((t) => t.models.map((m) => m.id)));
// Survey rows use full timm ids (`alexnet.tv_in1k`), the overview the bare architecture (`alexnet`).
const modelId = (ref: string) => (modelIds.has(ref) ? ref : ref.split('.')[0]);
type Times = Record<string, { task: string; original?: Cell; portable?: Cell; kernels?: Cell; cpu?: Cell }>;
/** A survey device's rows and, per model and mode, its fastest passing row (else the reason it has none). With `dtype`
 * (devices.toml), only that dtype's rows count, e.g. the 16-bit runs of an MLX device. */
function survey(slug: string, dtype?: string): { rows: SurveyRow[]; times: Times } {
	const all = readFileSync(resolve(repo, `docs/data/speed/${slug}.jsonl`), 'utf8')
		.split('\n')
		.filter(Boolean)
		.map((l) => JSON.parse(l) as SurveyRow);
	const rows = all.filter((r) => !dtype || r.dtype === dtype);
	const times = timesOf(slug, rows);
	// A model with no passing row at `dtype` (an MLX port measured in float32 only) takes its other-dtype time, which
	// the cell then labels with its dtype; the requested dtype's rows always win.
	if (dtype) {
		const other = timesOf(
			slug,
			all.filter((r) => r.dtype !== dtype)
		);
		for (const [id, e] of Object.entries(other))
			for (const key of ['original', 'portable', 'kernels'] as const)
				if (e[key] && 'ms' in e[key] && !(times[id]?.[key] && 'ms' in times[id][key]!)) {
					times[id] ??= { task: e.task };
					times[id][key] = e[key];
				}
	}
	return { rows, times };
}
/** The per-model, per-mode cells of survey rows (see `survey`). */
function timesOf(slug: string, rows: SurveyRow[]): Times {
	const times: Times = {};
	const KEY: Record<string, 'original' | 'portable' | 'kernels'> = {
		upstream: 'original',
		portable: 'portable',
		kernels: 'kernels'
	};
	for (const r of rows) {
		const key = KEY[r.mode];
		if (!key) continue;
		const id = modelId(r.ref);
		if (!modelIds.has(id)) throw new Error(`${slug}: survey row for unknown model ${r.ref}`);
		const entry = (times[id] ??= { task: r.task });
		const prev = entry[key];
		if (r.status === 'ok' && r.golden !== 'fail' && typeof r.ms === 'number') {
			if (!prev || !('ms' in prev) || r.ms < prev.ms)
				entry[key] = {
					ms: r.ms,
					dtype: DTYPE[r.dtype] ?? r.dtype,
					alloc: r.peak_alloc_mb ?? r.peak_footprint_mb ?? null,
					reserved: r.peak_reserved_mb ?? null,
					load_s: r.load_s ?? null,
					first_call_s: r.first_call_s ?? null
				};
		} else if (!prev)
			entry[key] = {
				status: r.golden === 'fail' ? 'golden fail' : r.status,
				...(r.note ? { why: r.note } : {})
			};
	}
	return times;
}

// The cards list each survey row of other devices; the same rows' load and first-call times (loading the weights, the
// first call: kernel loading, shader compilation) are added from the survey files, matched by model, input and time.
{
	const speed = new Map<string, SurveyRow[]>();
	for (const f of readdirSync(cardsDir).filter((f) => f.endsWith('.json') && f !== 'index.json')) {
		const path = resolve(cardsDir, f);
		const card = JSON.parse(readFileSync(path, 'utf8')) as {
			variants: {
				id: string;
				devices?: {
					slug: string;
					rows: { input: string | null; ms: number | null; load_s?: number | null; first_call_s?: number | null }[];
				}[];
			}[];
		};
		let changed = false;
		for (const v of card.variants)
			for (const d of v.devices ?? []) {
				if (!speed.has(d.slug)) speed.set(d.slug, survey(d.slug).rows);
				const mine = speed.get(d.slug)!.filter((r) => r.ref === v.id);
				for (const row of d.rows) {
					const r = mine.find((r) => r.ms === row.ms && (r.input ?? null) === row.input);
					if (!r) continue;
					row.load_s = r.load_s ?? null;
					row.first_call_s = r.first_call_s ?? null;
					changed = true;
				}
			}
		if (changed) writeFileSync(path, JSON.stringify(card) + '\n');
	}
}

// `hidden = true`: measured and kept in the repo, but not published (the docs give it no page either).
const devices = Object.entries(toml)
	.filter(([, d]) => d.hidden !== true)
	.map(([slug, d]) => {
		const base = {
			slug,
			name: String(d.name),
			backend: String(d.backend),
			memory: String(d.memory),
			details: String(d.details ?? ''),
			software: String(d.software ?? ''),
			reference: d.reference === true,
			page: d.reference === true ? '/benchmarks' : `/devices/${slug}`
		};
		if (base.reference)
			return {
				...base,
				measured: null,
				memory_kind: 'torch-peak',
				tasks: tasks.map((t) => t.id),
				cpu: null,
				times: null
			};
		const { rows, times } = survey(slug, d.dtype === undefined ? undefined : String(d.dtype));
		// The same chip's CPU cores (a hidden device of the same `match`): its portable time next to the GPU's.
		const cpu = Object.entries(toml).find(
			([s, x]) => s !== slug && x.backend === 'cpu' && x.match === d.match && d.backend !== 'cpu'
		);
		if (cpu)
			for (const [id, t] of Object.entries(survey(cpu[0]).times))
				if (times[id] && t.portable) times[id].cpu = t.portable;
		const dates = rows.map((r) => r.date).sort();
		return {
			...base,
			measured: { from: dates[0], to: dates.at(-1), rows: rows.length },
			memory_kind: rows.find((r) => r.memory_kind)?.memory_kind ?? null,
			tasks: TASK_ORDER_SYNC.filter((t) => Object.values(times).some((e) => e.task === t)),
			cpu: cpu ? { name: String(cpu[1].name), details: String(cpu[1].details ?? '') } : null,
			times
		};
	});

// Headline numbers only against the original authors' code (the overview falls back to portable where it has none).
const speedups = tasks.flatMap((t) =>
	t.models.filter((m) => m.speedup_vs === 'original').map((m) => m.speedup as number)
);
speedups.sort((a, b) => a - b);

const data = {
	source: { repo: 'https://github.com/kleinicke/fastforks', commit, reference_gpu: ref ?? 'RTX 5060 Ti 16 GB' },
	totals: {
		models: list.length,
		families: new Set(tasks.flatMap((x) => x.models).map((m) => m.doc)).size,
		tasks: new Set(list.map((m) => m.task)).size,
		commercial: list.filter((m) => m.commercial === 'yes').length,
		vs_original: {
			models: speedups.length,
			median: speedups[Math.floor(speedups.length / 2)],
			max: speedups.at(-1)
		}
	},
	tasks,
	devices,
	licences: Object.fromEntries(
		list.map((m) => [
			m.id,
			{
				task: m.task,
				tier: m.tier,
				code: m.code_licence,
				weights: m.weights_licence,
				training: m.training_data ?? []
			}
		])
	)
};
writeFileSync(out, JSON.stringify(data, null, '\t') + '\n');
console.log(
	`wrote ${out}: ${tasks.length} tasks, ${tasks.reduce((n, t) => n + t.models.length, 0)} timed rows, ` +
		`${list.length} models, ${devices.length} devices, commit ${commit}`
);

// The "Compare models" view of /models: every benchmark of a task with each model's result, taken from the cards
// (kernels; portable where a model has no kernels). Small enough for the list page, which loads no card.
{
	type Metric = { key: string; format: string; optional: boolean; lower: boolean };
	type Run = { dtype: string | null; metrics: Record<string, number>; error: string | null } | null;
	type Quality = {
		id: string;
		title: string;
		noun: string;
		overlap: string | null;
		metrics: Metric[];
		modes: Record<string, Run>;
	};
	type CardFile = { task: string; variants: { id: string; quality: Quality[] }[] };
	const byTask: Record<
		string,
		{
			datasets: (Omit<Quality, 'modes'> & { count: number })[];
			results: Record<string, Record<string, { mode: 'kernels' | 'portable'; metrics: Record<string, number> }>>;
		}
	> = {};
	for (const f of readdirSync(cardsDir).filter((f) => f.endsWith('.json') && f !== 'index.json')) {
		const card = JSON.parse(readFileSync(resolve(cardsDir, f), 'utf8')) as CardFile;
		const t = (byTask[card.task] ??= { datasets: [], results: {} });
		for (const v of card.variants)
			for (const q of v.quality) {
				const mode =
					q.modes.kernels && !q.modes.kernels.error
						? 'kernels'
						: q.modes.portable && !q.modes.portable.error
							? 'portable'
							: null;
				if (!mode) continue;
				let d = t.datasets.find((x) => x.id === q.id);
				if (!d)
					t.datasets.push((d = { id: q.id, title: q.title, noun: q.noun, overlap: q.overlap, metrics: [], count: 0 }));
				d.count += 1;
				const run = q.modes[mode]!;
				// Optional metrics only where some model reports them.
				for (const m of q.metrics)
					if (!d.metrics.some((x) => x.key === m.key) && (!m.optional || m.key in run.metrics)) d.metrics.push(m);
				(t.results[v.id] ??= {})[q.id] = { mode, metrics: run.metrics };
			}
	}
	// Most widely measured benchmark first.
	for (const t of Object.values(byTask)) t.datasets.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
	const benchOut = resolve(dataDir, 'benchmarks.json');
	writeFileSync(benchOut, JSON.stringify(byTask) + '\n');
	console.log(`wrote ${benchOut}: ${Object.values(byTask).reduce((n, t) => n + t.datasets.length, 0)} benchmarks`);
}
