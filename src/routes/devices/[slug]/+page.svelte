<script lang="ts">
	import { base, rebase } from '#lib/base.ts';
	import DocPage from '#lib/components/DocPage.svelte';
	import { data as site, deviceSub, fastest as best, REFERENCE, shortName, TASK_META, timings, vendorOf, type Timing } from '#lib/site.ts';

	let { data } = $props();
	const device = $derived(data.device);

	// The repo's page opens with how it was measured, then one section per task: the opening folds away under the
	// summary, the task tables stay.
	const cut = $derived(data.doc.html.indexOf('<h2'));
	const notes = $derived(cut > 0 ? rebase(data.doc.html.slice(0, cut)) : '');
	const tables = $derived(cut > 0 ? data.doc.html.slice(cut) : data.doc.html);
	// A Mac has two sets of tables, MLX and PyTorch MPS: one section each, their task headings a level down.
	const section = (id: string, title: string, about: string, html: string) =>
		`<h2 id="${id}">${title}</h2><p>${about}</p>` +
		html
			.replace(/<(\/?)h([23])\b/g, (_, end: string, n: string) => `<${end}h${+n + 1}`)
			.replace(/(<h[34] id=")/g, `$1${id}-`);
	const mlxHtml = $derived(data.mlxDoc?.html ?? '');
	const mlxCut = $derived(mlxHtml.indexOf('<h2'));
	const mlxNotes = $derived(mlxCut > 0 ? rebase(mlxHtml.slice(0, mlxCut)) : '');
	const doc = $derived({
		...data.doc,
		html: mlxHtml
			? section(
					'mlx',
					'MLX',
					'Every model through MLX: <code>portable</code> is the plain MLX port, <code>kernels</code> the same port with our Metal kernels.',
					mlxHtml.slice(Math.max(mlxCut, 0))
				) +
				section(
					'mps',
					'PyTorch MPS',
					"The authors' original code, our plain PyTorch port (<code>portable</code>) and our Metal kernels running through PyTorch (<code>kernels</code>).",
					tables
				)
			: tables
	});

	const median = (xs: number[]) => {
		const s = [...xs].sort((a, b) => a - b);
		return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
	};
	const summary = $derived.by(() => {
		if (!device) return null;
		const ref = new Map(site.tasks.flatMap((t) => timings(REFERENCE, t).map((m) => [m.id, m] as const)));
		const total = [...ref.values()].filter((m) => best(m) !== null).length;
		const tasks = site.tasks
			.map((t) => ({ id: t.id, n: timings(device, t).filter((m) => best(m) !== null).length }))
			.filter((t) => t.n);
		const rows = site.tasks.flatMap((t) => timings(device, t)).filter((m) => best(m) !== null);
		const kernels = median(
			device.mlx
				? rows.filter((m) => m.original_ms !== null && m.mlx?.ms).map((m) => m.original_ms! / m.mlx!.ms!)
				: rows.filter((m) => m.kernels_ms !== null && m.portable_ms !== null).map((m) => m.portable_ms! / m.kernels_ms!)
		);
		const vsRef = median(
			rows.flatMap((m) => {
				const r = ref.get(m.id);
				return r && best(r) !== null ? [best(m)! / best(r)!] : [];
			})
		);
		const vsMps = median(rows.filter((m) => m.portable_ms !== null && m.mlx?.ms).map((m) => m.portable_ms! / m.mlx!.ms!));
		return { n: rows.length, total, tasks, kernels, vsRef, vsMps };
	});
	const x = (v: number | null) => (v === null ? '–' : `${v >= 10 ? v.toFixed(0) : v.toFixed(1)}×`);
</script>

<DocPage {doc}>
	{#snippet eyebrow()}<a href="{base}/other-gpus">Devices</a>{#if device}{@const v = vendorOf(device)}{#if v}
				· {v.name}, {v.os}{/if}{/if}{/snippet}
	{#snippet intro()}
		{#if device && summary}
			<p class="lede">{device.details}. {device.software}.</p>
			{#if device.mlx}
				<div class="how">
					<h2 id="run">How to run it</h2>
					<p>
						On a Mac, use the MLX version: MLX is Apple's own framework, and most models are faster and need less memory
						there than in PyTorch. Install it next to fastforks:
					</p>
					<pre><code>pip install fastforks "fastforks-core[mlx]"</code></pre>
					<p>
						Then load a model as usual. By default (<code>mode="auto"</code>) fastforks takes MLX, with our Metal kernels
						where they are faster, and stays on PyTorch MPS for the models where that is the better choice, for example
						because the first MLX call would take long. <code>device="mlx"</code> always takes MLX:
					</p>
					<pre><code
							>{`from fastforks import depth

# picks the best path on this Mac
model = depth.load("depth-anything-v2-s")
# always MLX
model = depth.load("depth-anything-v2-s", device="mlx")`}</code
						></pre>
					<p>More in the <a href="{base}/usage#apple-silicon-mlx">usage guide</a>.</p>
				</div>
			{/if}
			<div class="stats">
				<div><b>{summary.n}</b><span>{device.mlx ? 'models timed' : `of ${summary.total} models timed`}</span></div>
				<div><b>{summary.tasks.length}</b><span>tasks</span></div>
				<div>
					<b>{x(summary.kernels)}</b><span
						>{device.mlx
							? "median speed-up of MLX over the authors' code here"
							: 'median speed-up of the kernels over portable here'}</span
					>
				</div>
				{#if device.mlx}
					<div><b>{x(summary.vsMps)}</b><span>median speed-up of MLX over PyTorch MPS</span></div>
				{/if}
				<div>
					<b>{x(summary.vsRef)}</b><span>median time as a multiple of the {shortName(REFERENCE)} (lower = faster)</span>
				</div>
			</div>
			<p class="meta">
				{[
					deviceSub(device),
					device.measured &&
						`measured ${device.measured.from}${device.measured.to !== device.measured.from ? ` to ${device.measured.to}` : ''}`,
					device.memory_kind === 'process-footprint' && "memory is the whole process's footprint"
				]
					.filter(Boolean)
					.join(' · ')}
			</p>
			<p class="tasks">
				{#each summary.tasks as t (t.id)}
					<a href="{base}/models?device={device.slug}&task={t.id}">{TASK_META[t.id]?.name ?? t.id} <small>{t.n}</small></a>
				{/each}
			</p>
			<p><a class="button" href="{base}/models?device={device.slug}">Open the {shortName(device)} in the model table</a></p>
			{#if notes || mlxNotes}
				<details class="notes">
					<summary>How it was measured</summary>
					<!-- Rendered at sync time from the fastforks repo's own Markdown (scripts/docs.ts), not user input. -->
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<div class="prose">{@html mlxNotes + notes}</div>
				</details>
			{/if}
		{:else}
			<p class="lede">
				The same numbers, filterable, in the <a href="{base}/models?device={data.doc.slug}">model table</a>.
			</p>
		{/if}
	{/snippet}
</DocPage>

<style>
	.how {
		margin: 1.5rem 0 2rem;
	}
	.how h2 {
		margin: 0 0 0.6rem;
		font-size: 1.35rem;
	}
	.how pre {
		overflow-x: auto;
		padding: 0.8rem 1rem;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
	}
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 0.75rem;
		margin: 1.25rem 0 0.75rem;
	}
	.stats div {
		border: 1px solid var(--line, #ddd);
		border-radius: 10px;
		padding: 0.75rem 0.9rem;
	}
	.stats b {
		display: block;
		font-size: 1.6rem;
		line-height: 1.1;
	}
	.stats span {
		font-size: 0.85rem;
		opacity: 0.75;
	}
	.meta {
		font-size: 0.9rem;
		opacity: 0.8;
	}
	.tasks {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.tasks a {
		border: 1px solid var(--line, #ddd);
		border-radius: 999px;
		padding: 0.15rem 0.6rem;
		font-size: 0.85rem;
		text-decoration: none;
	}
	.tasks small {
		opacity: 0.6;
	}
	.notes {
		margin: 1rem 0 1.5rem;
	}
	.notes summary {
		cursor: pointer;
		font-weight: 600;
	}
</style>
