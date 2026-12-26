<script lang="ts">
	import { stickyHead } from '#lib/sticky-head.ts';
	import { base } from '#lib/base.ts';
	import { onMount } from 'svelte';
	import DeviceCompare from '#lib/components/DeviceCompare.svelte';
	import ModelCompare from '#lib/components/ModelCompare.svelte';
	import { UPCOMING } from '#lib/cards.ts';
	import { CURRENT } from '#lib/version.ts';
	import EmptyRows from '#lib/components/EmptyRows.svelte';
	import {
		data,
		DEVICES,
		fmtMs,
		modelHref,
		licenceOf,
		REFERENCE,
		shortName,
		TASK_META,
		TASK_ORDER,
		timings,
		VENDORS,
		vendorOf,
		chipName,
		deviceBySlug,
		coverage,
		deviceSub,
		type Extra,
		type Timing
	} from '#lib/site.ts';

	type Mode = 'original' | 'portable' | 'compile' | 'tensorrt' | 'kernels' | 'mlx' | 'cpu';
	type MemMode = 'original' | 'portable' | 'kernels' | 'mlx';
	type MemKey = `mem_${MemMode}`;
	type Gain = 'original' | 'portable' | 'cpu';
	type GainKey = `gain_${Gain}`;
	type Row = Timing & { task: string; code: string; weights: string; rank: number } & Record<
			MemKey | GainKey | 'compile_ms' | 'tensorrt_ms' | 'mlx_ms',
			number | null
		>;
	type Key = 'rank' | 'id' | 'task' | `${Mode}_ms` | GainKey | MemKey;

	// Default order, the same on every device: by task, then family, then name (natural, so resnet18 before resnet101).
	const byName = new Intl.Collator('en', { numeric: true }).compare;
	const RANK = new Map(
		data.tasks
			.flatMap((t) => t.models.map((m) => ({ key: `${t.id}/${m.id}`, task: TASK_ORDER.indexOf(t.id), family: m.family, id: m.id })))
			.sort((a, b) => a.task - b.task || byName(a.family, b.family) || byName(a.id, b.id))
			.map((m, i) => [m.key, i])
	);

	let deviceSlug = $state(REFERENCE.slug);
	const device = $derived(DEVICES.find((d) => d.slug === deviceSlug)!);
	const taskIds = $derived(TASK_ORDER.filter((id) => device.tasks.includes(id)));
	const all: Row[] = $derived(
		data.tasks.flatMap((t) =>
			timings(device, t).map((m) => {
				const lic = licenceOf(m.id);
				return {
					...m,
					task: t.id,
					rank: RANK.get(`${t.id}/${m.id}`) ?? Infinity,
					code: lic?.code ?? '–',
					weights: lic?.weights ?? '–',
					// Kernels against the authors' code (only where it was timed) and against portable, the same weights in fastforks.
					// A survey device has no kernels for most models (Apple: Metal kernels only where they won), so there
					// it is fastforks' fastest mode, kernels or portable, against the authors' code. A Mac's is its MLX port.
					gain_original: device.reference
						? m.speedup_vs === 'original'
							? m.speedup
							: null
						: m.mlx
							? m.original_ms !== null && m.mlx.ms !== null
								? Math.round((m.original_ms / m.mlx.ms) * 10) / 10
								: null
							: m.original_ms !== null && (m.kernels_ms ?? m.portable_ms) !== null
							? Math.round((m.original_ms / Math.min(m.kernels_ms ?? Infinity, m.portable_ms ?? Infinity)) * 10) / 10
							: null,
					// The same chip's CPU (portable, fp32) against fastforks' fastest GPU mode.
					gain_cpu:
						m.cpu_ms !== null && (m.kernels_ms ?? m.portable_ms) !== null
							? Math.round((m.cpu_ms / Math.min(m.kernels_ms ?? Infinity, m.portable_ms ?? Infinity)) * 10) / 10
							: null,
					gain_portable:
						m.portable_ms !== null && m.kernels_ms !== null ? Math.round((m.portable_ms / m.kernels_ms) * 10) / 10 : null,
					mem_original: m.mem?.original?.alloc ?? null,
					mem_portable: m.mem?.portable?.alloc ?? null,
					mem_kernels: m.mem?.kernels?.alloc ?? null,
					mem_mlx: m.mlx?.mem?.alloc ?? null,
					mlx_ms: m.mlx?.ms ?? null,
					compile_ms: m.compile?.ms ?? null,
					tensorrt_ms: m.tensorrt?.ms ?? null
				};
			})
		)
	);

	let task = $state('all');
	let query = $state('');
	let commercialOnly = $state(false);
	// Variants not in the latest release (only in the repository): hidden on the latest release, shown on next by default.
	let upcoming = $state(CURRENT === 'next');
	let sortKey = $state<Key>('rank');
	let ascending = $state(true);
	type View = 'device' | 'compare' | 'models';
	let view = $state<View>('device');
	// The reference GPU also has the authors' code, torch.compile and TensorRT: on by default (`more=0` turns them off).
	let extra = $state(true);
	const more = $derived(device.reference && extra);
	// A survey device where the authors' code was also run (Apple silicon): its original column, always shown.
	/** The word for a mode without a time: why it has none, in one word. */
	const failLabel = (why: string | null) =>
		/unavailable/i.test(why ?? '') ? 'unavailable' : /^(oom|cuda out of memory)/i.test(why ?? '') ? 'OOM' : 'fails';
	const surveyOriginal = $derived(!device.reference && all.some((r) => r.original_ms !== null));

	onMount(() => {
		const q = new URLSearchParams(location.search);
		const d = deviceBySlug(q.get('device'));
		if (d) deviceSlug = d.slug;
		const t = q.get('task');
		if (t && TASK_ORDER.includes(t)) task = t;
		const v = q.get('view');
		if (v === 'compare' || v === 'models') setView(v);
		if (q.get('more') === '0') extra = false;
		if (q.get('upcoming') === '1') upcoming = true;
		if (q.get('upcoming') === '0') upcoming = false;
	});

	function setParam(key: string, value: string | null) {
		const url = new URL(location.href);
		if (value === null) url.searchParams.delete(key);
		else url.searchParams.set(key, value);
		history.replaceState(history.state, '', url);
	}
	function setTask(id: string) {
		task = id;
		setParam('task', id === 'all' ? null : id);
	}
	function setDevice(slug: string) {
		deviceSlug = slug;
		setParam('device', slug === REFERENCE.slug ? null : slug);
		if (task !== 'all' && !DEVICES.find((d) => d.slug === slug)!.tasks.includes(task)) setTask('all');
		keepSort();
	}
	/** Back to the default order when the table no longer has the column it was sorted by. */
	function keepSort() {
		const shown: Key[] = [
			'rank',
			'id',
			'task',
			...modes.map((m) => `${m}_ms` as const),
			...gains.map((g) => `gain_${g}` as const),
			...memModes.map((m) => `mem_${m}` as const)
		];
		if (!shown.includes(sortKey)) {
			sortKey = 'rank';
			ascending = true;
		}
	}
	function setView(v: View) {
		view = v;
		setParam('view', v === 'device' ? null : v);
		// Benchmarks differ per task, so this view has no "All".
		if (v === 'models' && task === 'all') setTask(MODEL_TASKS[0]);
	}
	const MODEL_TASKS = TASK_ORDER.filter((id) => REFERENCE.tasks.includes(id));
	function showExtra() {
		setView('device');
		setDevice(REFERENCE.slug);
		setExtra(true);
	}
	function setExtra(on: boolean) {
		extra = on;
		setParam('more', on ? null : '0');
		keepSort();
	}

	function setUpcoming(on: boolean) {
		upcoming = on;
		setParam('upcoming', on ? '1' : CURRENT === 'next' ? '0' : null);
	}
	const upcomingCount = $derived(all.filter((r) => UPCOMING.has(r.id)).length);
	// The headline counts what `pip install fastforks` has; upcoming variants are counted apart.
	const everyModel: { id: string; commercial: string }[] = data.tasks.flatMap((t) => t.models as { id: string; commercial: string }[]);
	const shipped = everyModel.filter((m) => !UPCOMING.has(m.id));
	const totals = {
		models: shipped.length,
		commercial: shipped.filter((m) => m.commercial === 'yes').length,
		upcoming: everyModel.length - shipped.length
	};

	function sortBy(key: Key) {
		if (sortKey === key) ascending = !ascending;
		else {
			sortKey = key;
			ascending = !key.startsWith('gain_');
		}
	}

	// Every filter but the upcoming toggle.
	const matching = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return all.filter(
			(r) =>
				(task === 'all' || r.task === task) &&
				(!commercialOnly || r.commercial === 'yes') &&
				(!q || r.id.includes(q) || r.code.toLowerCase().includes(q) || r.weights.toLowerCase().includes(q))
		);
	});
	// Per task chip: how many models the table shows with every filter but the task (released, and upcoming apart).
	// One device counts that device's rows; the compare views count the whole catalogue.
	const chipCounts = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const pool: { id: string; task: string; commercial: string; code?: string; weights?: string }[] =
			view === 'device' ? all : data.tasks.flatMap((t) => t.models.map((m) => ({ ...(m as { id: string; commercial: string }), task: t.id })));
		const out: Record<string, { shipped: number; soon: number }> = {};
		for (const r of pool) {
			if (commercialOnly && r.commercial !== 'yes') continue;
			if (q && !(r.id.includes(q) || r.code?.toLowerCase().includes(q) || r.weights?.toLowerCase().includes(q))) continue;
			const c = (out[r.task] ??= { shipped: 0, soon: 0 });
			if (UPCOMING.has(r.id)) c.soon++;
			else c.shipped++;
		}
		return out;
	});
	const chipTotal = (id: string | null) => {
		const cs = id ? [chipCounts[id]].filter(Boolean) : Object.values(chipCounts);
		return { shipped: cs.reduce((a, c) => a + c.shipped, 0), soon: cs.reduce((a, c) => a + c.soon, 0) };
	};
	// Upcoming models the toggle hides from the current filter: the empty table offers them.
	const hiddenUpcoming = $derived(upcoming ? 0 : matching.filter((r) => UPCOMING.has(r.id)).length);
	const rows = $derived.by(() => {
		const out = matching.filter((r) => upcoming || !UPCOMING.has(r.id));
		const dir = ascending ? 1 : -1;
		return out.sort((a, b) => {
			const x = a[sortKey];
			const y = b[sortKey];
			if (x === null || x === undefined) return 1;
			if (y === null || y === undefined) return -1;
			return (typeof x === 'string' ? x.localeCompare(y as string) : x - (y as number)) * dir;
		});
	});

	const current = $derived(task === 'all' ? null : data.tasks.find((t) => t.id === task)!);
	const arrow = (key: Key) => (sortKey === key ? (ascending ? ' ↑' : ' ↓') : '');
	const ariaSort = (key: Key) => (sortKey === key ? (ascending ? 'ascending' : 'descending') : 'none');
	const cpu = $derived(device.cpu ? (['cpu'] as const) : []);
	// A Mac runs fastforks through MLX: that is its main column, next to plain PyTorch on MPS. The Metal kernels
	// that run through PyTorch MPS are on the device page.
	const mac = $derived(!!device.mlx);
	const modes: Mode[] = $derived(
		more
			? ['original', 'portable', 'compile', 'tensorrt', 'kernels']
			: mac
				? [...(surveyOriginal ? (['original'] as const) : []), 'portable', 'mlx', ...cpu]
			: surveyOriginal
				? ['original', 'portable', 'kernels', ...cpu]
				: ['portable', 'kernels', ...cpu]
	);
	const memModes: MemMode[] = $derived([
		...(more || surveyOriginal ? (['original'] as const) : []),
		'portable',
		mac ? 'mlx' : 'kernels'
	]);
	/** The speed-up columns. */
	const gains: Gain[] = $derived(
		more
			? ['original', 'portable']
			: mac
				? ['original']
				: surveyOriginal
					? ['original', 'portable', ...cpu]
					: ['portable', ...cpu]
	);
	const LABEL: Record<Mode, string> = {
		original: 'Original',
		portable: 'Portable',
		compile: 'Compile',
		tensorrt: 'TensorRT',
		kernels: 'Kernels',
		mlx: 'MLX',
		cpu: 'CPU'
	};
	const label = (m: Mode) => (m === 'portable' && mac ? 'PyTorch MPS' : LABEL[m]);
	/** One-time cost of torch.compile or a TensorRT engine build, in s or min. */
	const prep = (s: number | null) => (s === null ? '?' : s >= 90 ? `${(s / 60).toFixed(1)} min` : `${Math.round(s)} s`);
	const footprint = $derived(device.memory_kind === 'process-footprint');
	const memTitle = $derived(footprint ? 'Peak memory (MiB, whole process)' : 'Peak memory (MiB)');
	/** A survey cell: the time, or why there is none. */
	const cell = (v: number | null, note: string | null) => (v === null ? (note ?? '–') : fmtMs(v));
</script>

<svelte:head>
	<title>All {totals.models} models · fastforks</title>
	<meta
		name="description"
		content="Every fastforks model with its speed on the reference GPU, speed-up over the authors' code, peak memory and code and weights licences."
	/>
</svelte:head>

<section class="section head">
	<div class="wrap">
		<p class="eyebrow">Models</p>
		<h1>
			{totals.models} models, {totals.commercial} commercially usable.{#if totals.upcoming}<span class="more-soon"
					>+ {totals.upcoming} upcoming</span
				>{/if}
		</h1>
		<p class="lede">
			{#if view === 'compare'}
				Every model on every device, side by side: pick a task, then sort by a device or open a model for its bars.
				All devices ran the same models at the same inputs; torch.compile and TensorRT only on the {REFERENCE.name},
				the authors' code on it and on Apple silicon (pick that device under One device) (<button type="button" class="link" onclick={showExtra}>its extra columns</button>).
			{:else if view === 'models'}
				Every model of one task on the benchmarks its golden checks ran, with the kernels time and peak memory on the
				{REFERENCE.name}: pick a task, then sort by any benchmark to see what each millisecond buys.
			{:else if device.reference}
				Times are medians of warm runs on the {device.name}, the reference GPU, at each task's standard input:
				portable is the model in plain PyTorch, kernels the same weights with the custom kernels. This GPU also has
				the authors' original code, torch.compile and TensorRT in the extra columns; accuracy on every benchmark is
				under <button type="button" class="link" onclick={() => setView('models')}>Compare models</button>. Click a
				model for its variants and limitations; the method is on the <a href="{base}/benchmarks">benchmarks page</a>. Data
				from fastforks <code>{data.source.commit}</code>.
			{:else}
				A survey on the {device.name} ({device.memory}, {device.details}; {device.software}), measured
				{device.measured?.to}: {all.length} models.
				{#if mac}
					On a Mac fastforks runs through MLX, Apple's own framework, with our Metal kernels where they are faster.
					Next to it: the same model in plain PyTorch on MPS{surveyOriginal ? ", and the authors' original code" : ''}. How to
					run it is on the <a href="{base}{device.page}">device page</a>.
				{:else}
					Each time is the fastest passing dtype of that mode{surveyOriginal
						? ", and the authors' original code ran here too"
						: ''}. Details on the <a href="{base}{device.page}">device page</a>.
				{/if}
			{/if}
		</p>

		<p class="pipes">
			Looking for more than one model? <a href="{base}/pipelines">Pipelines</a> chain them:
			<a href="{base}/sfm">structure from motion</a>, <a href="{base}/stereo-geometry">calibrated stereo and rectification</a>,
			<a href="{base}/pipelines#pose">two-view pose with GPU RANSAC</a>.
		</p>

		<div class="controls">
			<div class="views" role="tablist" aria-label="View">
				<button type="button" role="tab" aria-selected={view === 'device'} onclick={() => setView('device')}
					>One device</button
				>
				<button type="button" role="tab" aria-selected={view === 'compare'} onclick={() => setView('compare')}
					>Compare devices</button
				>
				<button type="button" role="tab" aria-selected={view === 'models'} onclick={() => setView('models')}
					>Compare models</button
				>
			</div>
			{#if view === 'device'}
				<div class="filter">
					<span class="lab" id="lab-device">Device</span>
					<div class="vendors" role="group" aria-labelledby="lab-device">
						{#each VENDORS.filter((v) => DEVICES.some((d) => v.has(d))) as v (v.id)}
							<div class="vendor">
								<p class="vname">{v.name} <span>runs on {v.os}</span></p>
								<div class="devices">
									{#each DEVICES.filter((d) => vendorOf(d) === v) as d (d.slug)}
										<button type="button" aria-pressed={deviceSlug === d.slug} onclick={() => setDevice(d.slug)}>
											<b>{chipName(d)}</b>
											<span>{deviceSub(d)}{d.reference ? ' · reference' : ''}{coverage(d) !== null ? ` · ${coverage(d)} models` : ''}</span>
										</button>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				</div>
			{/if}
			<div class="filter">
				<span class="lab" id="lab-task">Task</span>
				<div class="chips" role="group" aria-labelledby="lab-task">
					{#if view !== 'models'}
						{@const c = chipTotal(null)}
						<button type="button" aria-pressed={task === 'all'} onclick={() => setTask('all')}
							>All<small>{c.shipped}</small>{#if upcoming && c.soon}<small class="chip-soon">+{c.soon}</small>{/if}</button
						>
					{/if}
					{#each view === 'device' ? taskIds : view === 'models' ? MODEL_TASKS : TASK_ORDER as id (id)}
						{@const c = chipTotal(id)}
						<button type="button" aria-pressed={task === id} onclick={() => setTask(id)}
							>{TASK_META[id].name}<small>{c.shipped}</small>{#if upcoming && c.soon}<small class="chip-soon"
									>+{c.soon}</small
								>{/if}</button
						>
					{/each}
				</div>
			</div>
			<div class="row">
				<label class="search">
					<span class="sr-only">Search models or licences</span>
					<input type="search" placeholder="Search id or licence…" bind:value={query} />
				</label>
				<label class="toggle">
					<input type="checkbox" bind:checked={commercialOnly} />
					Commercially usable only
				</label>
				{#if upcomingCount}
					<label class="toggle">
						<input type="checkbox" checked={upcoming} onchange={(e) => setUpcoming(e.currentTarget.checked)} />
						Show upcoming ({upcomingCount})
					</label>
				{/if}
				{#if view === 'device'}
					{#if device.reference}
						<label class="toggle">
							<input type="checkbox" checked={extra} onchange={(e) => setExtra(e.currentTarget.checked)} />
							Extra columns: original code, torch.compile, TensorRT
						</label>
					{/if}
					<span class="count" aria-live="polite">{rows.length} shown</span>
				{/if}
			</div>
		</div>

		{#if current}
			<p class="taskinfo">
				<span class="about">{TASK_META[task].about}</span><br />
				<code>{TASK_META[task].pkg}.load(…) → {TASK_META[task].call}</code> · input {current.input}
				{#if current.picks.length}
					<br />
					{#each current.picks as p, i (p.label)}
						{i ? ' · ' : ''}{p.label}: <a href="{base}{p.doc}">{p.id}</a> <span class="muted">({p.note})</span>
					{/each}
				{/if}
			</p>
		{/if}

		{#if view === 'models'}
			<ModelCompare {task} {query} {commercialOnly} {upcoming} onupcoming={() => setUpcoming(true)} />
		{:else if view === 'compare'}
			<DeviceCompare {task} {query} {commercialOnly} {upcoming} rank={RANK} onupcoming={() => setUpcoming(true)} />
		{:else}
			<div class="table" use:stickyHead>
				<table class:wide={more}>
					<thead>
						<tr class="groups">
							<th scope="colgroup" colspan={task === 'all' ? 2 : 1}></th>
							<th scope="colgroup" colspan={modes.length} class="grp">Time (ms)</th>
							<th scope="colgroup" colspan={gains.length} class="grp">{mac ? 'MLX speed-up vs' : surveyOriginal ? 'Speed-up vs' : 'Kernels speed-up vs'}</th>
							<th scope="colgroup" colspan={memModes.length} class="grp">{memTitle}</th>
							<th scope="col" rowspan="2">Licence (code / weights)</th>
						</tr>
						<tr>
							{#snippet sortable(key: Key, text: string, num: boolean, first = false)}
								<th scope="col" class:num class:first aria-sort={ariaSort(key)}>
									<button type="button" onclick={() => sortBy(key)}>
										{text}<span aria-hidden="true">{arrow(key)}</span>
									</button>
								</th>
							{/snippet}
							{@render sortable('id', 'Model', false)}
							{#if task === 'all'}{@render sortable('task', 'Task', false)}{/if}
							{#each modes as m, i (m)}{@render sortable(`${m}_ms`, label(m), true, i === 0)}{/each}
							{#each gains as m, i (m)}{@render sortable(`gain_${m}`, label(m), true, i === 0)}{/each}
							{#each memModes as m, i (m)}{@render sortable(`mem_${m}`, label(m), true, i === 0)}{/each}
						</tr>
					</thead>
					<tbody>
						{#snippet ext(x: Extra, what: string)}
							{#if !x}–{:else if x.ms === null}{#if x.fails?.startsWith('planned')}planned<span class="sub why" title={x.fails}>{x.fails.slice(8)}</span>{:else if x.fails?.startsWith('only tested')}only tested<span class="sub why" title={x.fails}>{x.fails.slice(12)}</span>{:else}{failLabel(x.fails)}<span class="sub why" title={x.fails}>{x.fails?.replace(/^public API unavailable: /, '')}</span>{/if}{:else}{fmtMs(
									x.ms
								)}{#if x.input}<span class="sub">({x.input})</span>{/if}<span class="sub">+ {prep(x.prep_s)} {what}</span>{#if x.part}<span class="sub">{x.part} only</span>{/if}{/if}
						{/snippet}
						{#each rows as r (r.task + r.id)}
							<tr class:upcoming={UPCOMING.has(r.id)}>
								<th scope="row"
									><a href={modelHref(r.doc, r.id)} title={r.id}><code>{r.id}</code></a>{#if r.year}<span class="yr" title="Year of the model's paper">{r.year}</span>{/if}{#if UPCOMING.has(r.id)}<span class="soon">upcoming</span>{/if}</th
								>
								{#if task === 'all'}<td class="task">{TASK_META[r.task].name}</td>{/if}
								{#if more}
									<td class="num first" class:muted={r.original_ms === null}>{cell(r.original_ms, r.original_note)}</td>
									<td class="num">{fmtMs(r.portable_ms)}</td>
									<td class="num ext" class:muted={r.compile_ms === null}>{@render ext(r.compile, 'compile')}</td>
									<td class="num ext" class:muted={r.tensorrt_ms === null}>{@render ext(r.tensorrt, 'build')}</td>
									<td class="num strong">{fmtMs(r.kernels_ms)}</td>
								{:else if device.reference}
									<td class="num first">{fmtMs(r.portable_ms)}</td>
									<td class="num strong">{fmtMs(r.kernels_ms)}</td>
								{:else}
									{#if surveyOriginal}
										<td class="num first" class:muted={r.original_ms === null} title={r.original_why ?? undefined}>
											{cell(r.original_ms, r.original_note)}{#if r.original_ms !== null}<small>{r.original_note}</small>{/if}
										</td>
									{/if}
									<td class="num" class:first={!surveyOriginal} class:muted={r.portable_ms === null}>
										{cell(r.portable_ms, r.portable_note)}{#if r.portable_ms !== null}<small>{r.portable_note}</small>{/if}
									</td>
									{#if r.mlx}
										<td class="num strong" class:muted={r.mlx.ms === null}>
											{cell(r.mlx.ms, r.mlx.note)}{#if r.mlx.ms !== null && (r.mlx.kernels || r.mlx.note !== 'fp16')}<small
													>{[r.mlx.kernels && 'kernels', r.mlx.note !== 'fp16' && r.mlx.note].filter(Boolean).join(' ')}</small
												>{/if}
										</td>
									{:else}
										<td class="num strong" class:muted={r.kernels_ms === null}>
											{cell(r.kernels_ms, r.kernels_note)}{#if r.kernels_ms !== null}<small>{r.kernels_note}</small>{/if}
										</td>
									{/if}
									{#if device.cpu}
										<td class="num" class:muted={r.cpu_ms === null}>{cell(r.cpu_ms, r.cpu_note)}</td>
									{/if}
								{/if}
								{#each gains as m, i (m)}
									{@const g = r[`gain_${m}`]}
									<td class="num" class:first={i === 0} class:strong={g !== null && g >= 1.5}
										>{g === null ? '–' : `${g.toFixed(1)}×`}</td
									>
								{/each}
								{#each memModes as m, i (m)}
									<td class="num" class:first={i === 0} class:strong={m === 'kernels' || m === 'mlx'}>
										{r[`mem_${m}`] ?? '–'}
									</td>
								{/each}
								<td class="lic">
									<span class="badge" class:yes={r.commercial === 'yes'}
										>{r.commercial === 'yes' ? 'commercial' : 'non-commercial'}</span
									>
									{r.code} / {r.weights}
								</td>
							</tr>
						{:else}
							<tr><td colspan={(task === 'all' ? 3 : 2) + modes.length + gains.length + memModes.length} class="empty"
								><EmptyRows hidden={hiddenUpcoming} onshow={() => setUpcoming(true)} /></td
							></tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="note">
				Rows keep the reference GPU's kernels-time order on every device; click a header to sort by it. Times are
				milliseconds per call; – means not timed or not available{more
					? ". Original is the faster of the authors' code in fp32 and in its own half precision. The speed-up against it is shown even where the two ran on different input images of the same size, and left out where their timings start or end at different points. Compile is portable with model.compile() and TensorRT the fp16 engine of portable, both run for one variant per family; under each time is its one-time cost (compile or engine build), and where it fails, why. Memory is the peak allocated by PyTorch"
					: device.reference
						? '. Memory is the peak allocated by PyTorch'
						: mac
							? `. PyTorch MPS and MLX are both fastforks: MLX is the faster of the model's plain MLX port and the same port with our Metal kernels (marked kernels), in fp16 unless marked; PyTorch MPS is our plain PyTorch port, in the dtype below the time.${surveyOriginal ? " Original is the authors' own code run on this Mac; not run = not measured here yet; incompatible = it cannot run here (hover for why). The speed-up is MLX against it." : ''}${device.cpu ? ` CPU is plain PyTorch in fp32 on the same chip's CPU (${device.cpu.details || device.cpu.name}).` : ''} Memory is the peak footprint of the whole process, so it includes the framework itself; compare it within a device, not across devices`
						: `; the small text is the dtype; portable only = no kernels implemented for this model on this backend yet, failed = it raised, OOM = out of memory.${surveyOriginal ? " Original is the authors' own code run on this device; not run = not measured here yet; incompatible = it cannot run here (hover for why: CUDA-only extensions, compiled ops not built for macOS, MPS limits); speed-up vs original is fastforks' faster mode (kernels, else portable) against it, vs portable is that of kernels." : ''}${device.cpu ? ` CPU is portable in fp32 on the same chip's CPU (${device.cpu.details || device.cpu.name}); not run = not measured yet; speed-up vs CPU is fastforks' fastest GPU mode against it.` : ''} Memory is that of the fastest dtype's run, ${footprint ? 'the peak footprint of the whole process (Apple has no PyTorch allocator peak), so it includes PyTorch itself' : 'the peak allocated by PyTorch'}; compare it within a device, not across devices`}. Licence data comes from the model registry and is not legal advice.
			</p>
		{/if}
	</div>
</section>

<style>
	.head h1 {
		margin: 0 0 1rem;
		font-size: clamp(2rem, 4.5vw, 3.4rem);
		letter-spacing: -0.04em;
		line-height: 1.02;
	}
	.head :global(.lede code) {
		font-size: 0.88em;
	}
	.head :global(.controls) {
		display: grid;
		gap: 1rem;
		margin: 2rem 0 1rem;
	}
	.head :global(button.link) {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-decoration: underline;
		cursor: pointer;
	}
	.head :global(.views) {
		display: inline-flex;
		justify-self: start;
		padding: 3px;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
	}
	.head :global(.views button) {
		min-height: 34px;
		padding: 0 1rem;
		border: 0;
		border-radius: 6px;
		background: none;
		color: var(--muted);
		font: 600 0.84rem/1 var(--sans);
		cursor: pointer;
	}
	.head :global(.views button[aria-selected='true']) {
		background: var(--ink);
		color: var(--bg);
	}
	.head :global(table.wide) {
		min-width: 1380px;
	}
	.head :global(.filter) {
		display: grid;
		grid-template-columns: 4.5rem 1fr;
		align-items: start;
		gap: 0.5rem;
	}
	.head :global(.lab) {
		padding-top: 0.6rem;
		color: var(--muted);
		font: 600 0.68rem/1 var(--mono);
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.head :global(.vendors) {
		display: grid;
		gap: 0.75rem;
	}
	.head :global(.vname) {
		margin: 0 0 0.35rem;
		font-weight: 600;
	}
	.head :global(.vname span) {
		font-weight: 400;
		color: var(--muted, inherit);
		opacity: 0.7;
	}
	.head :global(.devices) {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
		gap: 0.4rem;
	}
	.head :global(.devices button) {
		display: grid;
		gap: 0.25rem;
		padding: 0.55rem 0.75rem;
		border: 1px solid var(--line);
		border-radius: 6px;
		background: var(--surface);
		color: var(--ink);
		text-align: left;
		cursor: pointer;
	}
	.head :global(.devices b) {
		font: 700 0.86rem/1.15 var(--sans);
	}
	.head :global(.devices span) {
		color: var(--muted);
		font: 500 0.68rem/1.2 var(--mono);
	}
	.head :global(.devices button:hover) {
		border-color: var(--strong-line);
	}
	.head :global(.devices button[aria-pressed='true']) {
		border-color: var(--ink);
		box-shadow: inset 0 0 0 1px var(--ink);
		background: color-mix(in srgb, var(--accent) 22%, var(--surface));
	}
	.head :global(.ext .sub) {
		display: block;
		max-width: 12rem;
		margin-left: auto;
		margin-top: 0.15rem;
		color: var(--muted);
		font: 500 0.64rem/1.25 var(--mono);
		white-space: normal;
	}
	.head :global(.ext .sub:not(.why)) {
		white-space: nowrap;
	}
	/* A failure reason can be a sentence: three lines in the cell, the whole of it on hover. */
	.head :global(.ext .why) {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow: hidden;
	}
	@media (max-width: 640px) {
		.head :global(.filter) {
			grid-template-columns: 1fr;
		}
		.head :global(.lab) {
			padding-top: 0;
		}
	}
	.head :global(.chips) {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.head :global(.chips button) {
		min-height: 36px;
		padding: 0 0.85rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		color: var(--muted);
		font: 600 0.8rem/1 var(--sans);
		cursor: pointer;
	}
	.head :global(.chips button:hover) {
		color: var(--ink);
		border-color: var(--strong-line);
	}
	.head :global(.chips small) {
		margin-left: 0.4em;
		font-weight: 500;
		opacity: 0.7;
	}
	.head :global(.chips small.chip-soon) {
		margin-left: 0.25em;
		font-style: italic;
		opacity: 0.55;
	}
	.head :global(td.muted) {
		color: var(--muted);
		font-weight: 400;
	}
	.head :global(.chips button[aria-pressed='true']) {
		background: var(--ink);
		border-color: var(--ink);
		color: var(--bg);
	}
	.head :global(.row) {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1.5rem;
	}
	.head :global(.search input) {
		width: min(320px, 100%);
		min-height: 40px;
		padding: 0 0.8rem;
		border: 1px solid var(--line);
		border-radius: 6px;
		background: var(--surface);
		color: var(--ink);
		font: 500 0.88rem/1 var(--sans);
	}
	.head :global(.search) {
		flex: 1 1 240px;
		max-width: 320px;
	}
	.head :global(.search input:focus) {
		outline: 2px solid var(--blue);
		outline-offset: 1px;
	}
	/* Upcoming: in the repository, not in the latest release. Greyed, still readable and linked. */
	.head :global(tr.upcoming > *) {
		color: var(--muted);
	}
	.head :global(tr.upcoming code) {
		opacity: 0.75;
	}
	.more-soon {
		display: block;
		margin-top: 0.4rem;
		color: var(--muted);
		font-size: 0.4em;
		font-weight: 500;
		letter-spacing: 0;
	}
	.head :global(.yr) {
		display: block;
		margin: 0.1rem 0 0;
		color: var(--muted);
		font-size: 0.78rem;
		font-weight: 400;
	}
	.head :global(.inp) {
		color: var(--muted);
		font-weight: 400;
	}
	.head :global(.soon) {
		display: inline-block;
		margin-left: 0.45rem;
		padding: 0 0.35rem;
		border: 1px dashed var(--line);
		border-radius: 3px;
		color: var(--muted);
		font: 500 0.68rem/1.5 var(--sans);
		letter-spacing: 0.02em;
		text-transform: uppercase;
		vertical-align: middle;
	}
	.head :global(.toggle) {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.88rem;
		cursor: pointer;
	}
	.head :global(.toggle input) {
		width: 18px;
		height: 18px;
		accent-color: var(--ink);
	}
	.head :global(.count) {
		color: var(--muted);
		font: 500 0.75rem/1 var(--mono);
	}
	.head :global(.taskinfo) {
		margin: 0 0 1rem;
		color: var(--ink);
		font-size: 0.86rem;
		line-height: 1.8;
	}
	.head :global(.taskinfo .about) {
		font-weight: 500;
	}
	.head :global(.taskinfo code) {
		color: var(--blue);
	}
	.head :global(.muted) {
		color: var(--muted);
	}
	/* The table scrolls sideways inside its box; while the header is out of view, a copy is fixed under the site header (stickyHead). */
	.head :global(.table) {
		--grp-h: 1.6rem;
		overflow-x: auto;
		border: 1px solid var(--line);
		border-radius: 8px;
		background: var(--surface);
	}
	.head :global(.hclone) {
		position: fixed;
		z-index: 10;
		overflow: hidden;
		background: var(--surface);
		border-bottom: 1px solid var(--strong-line);
	}
	/* The copy never scrolls vertically, so its header rows stick at their own place (top: the row above). */
	.head :global(.hclone thead th) {
		top: 0;
	}
	.head :global(.hclone thead tr:not(.groups) th) {
		top: var(--grp-h);
	}
	/* The sticky name and task columns stay on top of the scrolled columns, as in the table. */
	.head :global(.hclone thead th:nth-child(2)) {
		z-index: 3;
	}
	.head :global(.hclone thead th:first-child) {
		z-index: 4;
	}
	.head :global(table) {
		width: 100%;
		min-width: 1080px;
		border-collapse: collapse;
		font-size: 0.86rem;
	}
	/* Sticky only sideways (the name column). No vertical stick: the table box scrolls sideways, so a top offset would be measured from the box and push the header down; the stickyHead copy takes over vertically. */
	.head :global(thead th) {
		position: sticky;
		top: auto;
		z-index: 2;
		background: var(--surface);
		border-bottom: 1px solid var(--strong-line);
		color: var(--muted);
		font: 600 0.68rem/1.2 var(--mono);
		letter-spacing: 0.06em;
		text-align: left;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.head :global(thead th) {
		padding: 0.7rem 0.8rem;
	}
	.head :global(thead th:has(button)) {
		padding: 0;
	}
	.head :global(thead button) {
		width: 100%;
		padding: 0.7rem 0.8rem;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		letter-spacing: inherit;
		text-align: inherit;
		text-transform: inherit;
		cursor: pointer;
	}
	/* Two header rows: the group row is exactly --grp-h tall, the second row sits right below it. */
	.head :global(.groups th) {
		height: var(--grp-h);
		box-sizing: border-box;
		padding: 0 0.8rem;
		border-bottom: 0;
	}
	.head :global(thead tr:not(.groups) button) {
		padding-top: 0.15rem;
		padding-bottom: 0.35rem;
	}
	.head :global(.groups th.grp) {
		border-left: 1px solid var(--line);
		color: var(--ink);
		text-align: center;
	}
	.head :global(.groups th[rowspan]) {
		vertical-align: bottom;
		border-bottom: 1px solid var(--strong-line);
	}
	.head :global(th.first),
	.head :global(td.first) {
		border-left: 1px solid var(--line);
	}
	.head :global(thead button:hover) {
		color: var(--ink);
	}
	.head :global(th.num),
	.head :global(td.num) {
		text-align: right;
	}
	.head :global(tbody th),
	.head :global(tbody td) {
		padding: 0.6rem 0.8rem;
		border-top: 1px solid var(--line);
		text-align: left;
		font-weight: 400;
		vertical-align: top;
	}
	.head :global(tbody tr:hover) {
		background: color-mix(in srgb, var(--accent) 10%, var(--surface));
	}
	.head :global(tbody th a) {
		text-decoration: none;
	}
	.head :global(tbody th a:hover) {
		text-decoration: underline;
	}
	/* The model-name column is wide enough for the full id, which wraps at its hyphens; the year sits below. */
	.head :global(tbody th:first-child),
	.head :global(thead tr:not(.groups) th:first-child:not(.exp)) {
		width: 13rem;
		min-width: 13rem;
	}
	.head :global(tbody th > a) {
		overflow-wrap: anywhere;
	}
	.head :global(tbody th code) {
		white-space: normal;
		overflow-wrap: anywhere;
		font-size: 0.82rem;
		font-weight: 600;
	}
	.head :global(td.num) {
		font-family: var(--mono);
		font-size: 0.8rem;
		white-space: nowrap;
	}
	.head :global(td.strong) {
		font-weight: 700;
	}
	.head :global(td.strong.muted) {
		font-weight: 400;
	}
	.head :global(td small) {
		margin-left: 0.25em;
		color: var(--muted);
		font-size: 0.68rem;
	}
	.head :global(td.task) {
		color: var(--muted);
		white-space: nowrap;
	}
	.head :global(td.lic) {
		color: var(--muted);
		font-size: 0.78rem;
		min-width: 260px;
	}
	.head :global(.badge) {
		display: inline-block;
		margin-right: 0.4rem;
		padding: 0.15rem 0.4rem;
		border: 1px solid var(--line);
		border-radius: 3px;
		color: var(--muted);
		font: 600 0.64rem/1.3 var(--mono);
	}
	.head :global(.badge.yes) {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--accent-ink);
	}
	.head :global(.empty) {
		padding: 2rem;
		color: var(--muted);
		text-align: center;
	}
	.head :global(.note) {
		margin: 0.8rem 0 0;
		color: var(--muted);
		font: 500 0.72rem/1.5 var(--mono);
	}
	.pipes {
		margin: 0.2rem 0 1rem;
		font-size: 0.9rem;
		color: var(--muted);
	}
</style>
