// The "Compare models" view of /models: every benchmark of a task with each model's result, taken from the cards
// (kernels; portable, else portable fp32, where a model has no kernels). Small enough for the list page, which loads
// no card.
//
//   node scripts/benchmarks.ts <data dir>   # rewrites <data dir>/benchmarks.json from its cards/, e.g. a snapshot
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Mode = 'kernels' | 'portable' | 'portable32';

export function writeBenchmarks(dataDir: string) {
	const cardsDir = resolve(dataDir, 'cards');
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
			results: Record<string, Record<string, { mode: Mode; metrics: Record<string, number> }>>;
		}
	> = {};
	for (const f of readdirSync(cardsDir).filter((f) => f.endsWith('.json') && f !== 'index.json')) {
		const card = JSON.parse(readFileSync(resolve(cardsDir, f), 'utf8')) as CardFile;
		const t = (byTask[card.task] ??= { datasets: [], results: {} });
		for (const v of card.variants)
			for (const q of v.quality) {
				// Some models record portable only in fp32, as its own mode.
				const mode = (['kernels', 'portable', 'portable32'] as const).find((k) => q.modes[k] && !q.modes[k].error);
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

if (import.meta.main) writeBenchmarks(resolve(process.argv[2]));
