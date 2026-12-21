<script lang="ts">
	import { base, rebase } from '#lib/base.ts';
	import DocPage from '#lib/components/DocPage.svelte';
	import { data as site, deviceSub, REFERENCE, shortName, TASK_META, timings, vendorOf, type Timing } from '#lib/site.ts';

	let { data } = $props();
	const device = $derived(data.device);

	// The repo's page opens with how it was measured, then one section per task: the opening folds away under the
	// summary, the task tables stay.
	const cut = $derived(data.doc.html.indexOf('<h2'));
	const notes = $derived(cut > 0 ? rebase(data.doc.html.slice(0, cut)) : '');
	const doc = $derived({ ...data.doc, html: cut > 0 ? data.doc.html.slice(cut) : data.doc.html });

	const best = (m: Timing) => m.kernels_ms ?? m.portable_ms;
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
			rows.filter((m) => m.kernels_ms !== null && m.portable_ms !== null).map((m) => m.portable_ms! / m.kernels_ms!)
		);
		const vsRef = median(
			rows.flatMap((m) => {
				const r = ref.get(m.id);
				return r && best(r) !== null ? [best(m)! / best(r)!] : [];
			})
		);
		return { n: rows.length, total, tasks, kernels, vsRef };
	});
	const x = (v: number | null) => (v === null ? '–' : `${v >= 10 ? v.toFixed(0) : v.toFixed(1)}×`);
</script>

<DocPage {doc}>
	{#snippet eyebrow()}<a href="{base}/other-gpus">Devices</a>{#if device}{@const v = vendorOf(device)}{#if v}
				· {v.name}, {v.os}{/if}{/if}{/snippet}
	{#snippet intro()}
		{#if device && summary}
			<p class="lede">{device.details}. {device.software}.</p>
			<div class="stats">
				<div><b>{summary.n}</b><span>of {summary.total} models timed</span></div>
				<div><b>{summary.tasks.length}</b><span>tasks</span></div>
				<div>
					<b>{x(summary.kernels)}</b><span>median speed-up of the kernels over portable here</span>
				</div>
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
			{#if notes}
				<details class="notes">
					<summary>How it was measured</summary>
					<!-- Rendered at sync time from the fastforks repo's own Markdown (scripts/docs.ts), not user input. -->
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<div class="prose">{@html notes}</div>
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
