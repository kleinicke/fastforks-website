<script lang="ts">
	import { base } from '#lib/base.ts';
	import { RELEASE } from '#lib/cards.ts';
	import { COMMIT, GROUPS, WORKFLOWS } from '#lib/comfyui.ts';
	import CopyCommand from '#lib/components/CopyCommand.svelte';
	import { data, DEVICES, LINKS, modelHref, REFERENCE, shortName, type Model } from '#lib/site.ts';
	import { CURRENT } from '#lib/version.ts';

	const title = 'ComfyUI workflows · fastforks';
	const description = `Fast vision nodes for ComfyUI and ${WORKFLOWS.length} example workflows: depth, segmentation, background removal, upscaling, video, stereo, 3D and more.`;
	// /next shows the development branch: not in the registry, so pin the commit its data was read from
	const dev = CURRENT === 'next';
	const pack = `${LINKS.github}/tree/${dev ? COMMIT : `v${RELEASE}`}/integrations/comfyui`;
	const clone = dev ? `git clone ${LINKS.github} && git -C fastforks checkout ${COMMIT}` : `git clone ${LINKS.github}`;

	// The models a workflow is set to, as the model table has them (other widget values, e.g. file names, drop out).
	const MODELS = new Map<string, Model>(data.tasks.flatMap((t) => t.models.map((m) => [m.id, m] as const)));
	const modelsOf = (ids: string[]) => ids.flatMap((id) => (MODELS.has(id) ? [MODELS.get(id)!] : []));
	const used = new Set(WORKFLOWS.flatMap((w) => modelsOf(w.models ?? []).map((m) => m.id)));
	const nodeTypes = new Set(WORKFLOWS.flatMap((w) => w.nodes ?? []));
	const vs = data.totals.vs_original;
	const ms = (v: number) => (v >= 100 ? v.toFixed(0) : v.toFixed(1));
	// The note's first sentence is the card's summary; the rest folds away.
	const split = (note: string) => {
		const m = note.match(/^(.+?[.!?])\s+(?=[A-Z])(.*)$/s);
		return m ? [m[1], m[2]] : [note, ''];
	};
	const device = (slug: string) => DEVICES.find((d) => d.slug === slug);
	const windows = device('rtx-5060-ti-windows-16gb');
	const mac = device('apple-m1-pro-16gb');
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
</svelte:head>

<div class="wrap page">
	<p class="eyebrow">ComfyUI · fastforks {dev ? 'next (unreleased)' : RELEASE}</p>
	<h1>ComfyUI workflows</h1>

	{#if !WORKFLOWS.length}
		<p>This release of fastforks has no example workflows. They start with 0.4.0.</p>
	{:else}
		<p class="lede">
			These {WORKFLOWS.length} workflows are examples. The node pack runs every fastforks model, with the same custom-kernel
			speed-ups as the library: pick another one in a node's <code>model</code> dropdown and run again, or
			<a href="{base}/models">browse all supported models</a>. Weights download on first use, and the workflows show up
			in ComfyUI's template browser.
		</p>
		<p class="lede">
			Some of them are drop-in replacements for workflows built on other node packs (RMBG, controlnet_aux, Depth Anything
			V2, SAM 2, frame interpolation, face restoration) or on ComfyUI's own upscaling: the same task, much faster and mostly
			with less memory.
		</p>
		{#if WORKFLOWS[0]?.models}
			<p class="stats">
				<span><b>{data.totals.models}</b> models</span>
				<span><b>{data.totals.tasks}</b> tasks</span>
				<span><b>{WORKFLOWS.length}</b> workflows</span>
				<span title="Median over {vs.models} models, {shortName(REFERENCE)}"
					><b>{vs.median}×</b> median speed-up over the original code</span
				>
			</p>
		{/if}
		<div class="setup">
			<div>
				<h2 id="install">Install</h2>
				{#if !dev}
					<p>
						In ComfyUI Manager, search for <code>fastforks</code> and install it (<a href="https://registry.comfy.org/nodes/fastforks">the pack on the Comfy
						registry ↗</a>). Or with the Comfy CLI:
					</p>
					<div class="commands">
						<CopyCommand command="comfy node install fastforks" />
					</div>
				{:else}
					<p>
						The <a href="https://registry.comfy.org/nodes/fastforks">Comfy registry ↗</a> has releases only. For this development state, clone outside <code>custom_nodes</code>, link
						the pack in and use ComfyUI's Python:
					</p>
				{/if}
				{#snippet git()}
					<div class="commands">
						<CopyCommand command={clone} />
						<CopyCommand command={'ln -s "$PWD/fastforks/integrations/comfyui" ComfyUI/custom_nodes/comfyui-fastforks'} />
						<CopyCommand command="pip install -r ComfyUI/custom_nodes/comfyui-fastforks/requirements.txt" />
					</div>
				{/snippet}
				{#if dev}
					{@render git()}
				{:else}
					<details class="git">
						<summary>Install from git instead</summary>
						<p>Clone outside <code>custom_nodes</code>, link the pack in and use ComfyUI's Python:</p>
						{@render git()}
					</details>
				{/if}
				<p>
					Restart ComfyUI: the workflows show up in its template browser, or drag a downloaded one into the window. They
					load their images from ComfyUI's <code>input</code> folder, which ships only <code>example.png</code>; put your own
					files there under the other names.
				</p>
				<p>
					<a href="{base}/comfyui-nodes">Node reference, Windows install and licences →</a> ·
					<a href={pack}>The pack on GitHub ↗</a> ·
					<a href="https://registry.comfy.org/nodes/fastforks">On the Comfy registry ↗</a>
				</p>
				<p class="note">
					Some models are for non-commercial use only; their dropdown entries are tagged <code>[non-commercial]</code>.
				</p>
			</div>
			{#if WORKFLOWS[0]?.models}
				<div>
					<h2 id="platforms">Where it runs</h2>
					<ul class="platforms">
						<li>
							<b>NVIDIA on Windows and Linux</b>
							<span
								>CUDA, with our kernels where they are faster than plain PyTorch. Times are measured on Linux and on
								{#if windows}<a href="{base}/devices/{windows.slug}">Windows 11</a>{:else}Windows 11{/if} with an RTX 5060 Ti
								16 GB.</span
							>
						</li>
						<li>
							<b>Apple silicon on macOS</b>
							<span
								>PyTorch MPS, our Metal kernels, or the model's MLX port, whichever measured fastest
								{#if mac}(<a href="{base}/devices/{mac.slug}">M1 Pro times</a>){/if}. Memory is shared with the system.</span
							>
						</li>
						<li>
							<b>Any machine</b>
							<span>The <code>portable</code> backend is plain PyTorch and runs on the CPU too, only slower.</span>
						</li>
					</ul>
					<p class="note">
						Every node has a <code>backend</code> dropdown: <code>auto</code> picks what measured fastest on the machine; set
						<code>portable</code>, <code>kernels</code> or (on a Mac) <code>mlx</code> to choose.
					</p>
				</div>
			{/if}
		</div>

		<nav class="jump" aria-label="Categories">
			{#each GROUPS as g (g.id)}<a href="#{g.id}">{g.name} <small>{g.workflows.length}</small></a>{/each}
		</nav>
		{#if WORKFLOWS[0]?.models}
			<p class="note">
				Chips: the model the workflow is set to and its speed-up over the model's original code on the
				{shortName(REFERENCE)}; hover for the time per call, click for benchmarks and accuracy.
			</p>
		{/if}

		{#each GROUPS as g (g.id)}
			<section aria-labelledby={g.id}>
				<h2 id={g.id}>{g.name}</h2>
				<ul class="grid">
					{#each g.workflows as w (w.slug)}
						{@const [lead, rest] = split(w.note)}
						{@const models = modelsOf(w.models ?? [])}
						<li class="card">
							<a class="shot" href={w.image}><img src={w.image} alt="Result of {w.title}" loading="lazy" /></a>
							<h3>{w.title}</h3>
							{#if w.compares}<p class="tag">Compared with another node pack</p>{/if}
							<p class="lead">{lead}</p>
							{#if models.length}
								<ul class="models" aria-label="Models">
									{#each models as m (m.id)}
										{@const t = m.kernels_ms ?? m.portable_ms}
										{@const x = m.speedup && m.speedup_vs === 'original' ? m.speedup : null}
										<li>
											<a
												href={modelHref(m.doc, m.id)}
												title={t ? `${ms(t)} ms per call on the ${shortName(REFERENCE)}` : undefined}>{m.id}</a
											>{#if x}<span class="x">{x}×</span>{:else if t}<small>{ms(t)} ms</small>{/if}
										</li>
									{/each}
								</ul>
							{/if}
							<div class="foot">
								{#if rest || w.needs || w.nodes?.length}
									<details>
										<summary>Details</summary>
										{#if rest}<p>{rest}</p>{/if}
										{#if w.nodes?.length}<p><strong>Nodes:</strong> {w.nodes.join(', ')}</p>{/if}
										{#if w.needs}<p><strong>Input files:</strong> {w.needs}</p>{/if}
									</details>
								{/if}
								<a class="download" href={w.file} download="{w.slug}.json">Download workflow ↓</a>
							</div>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
</div>

<style>
	.page {
		padding-block: clamp(2.5rem, 6vw, 4rem);
	}
	h2 {
		margin-top: 2.5rem;
		scroll-margin-top: 80px;
	}
	.lede {
		max-width: 62rem;
	}
	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 1.5rem;
		color: var(--muted);
	}
	.stats b {
		color: var(--ink);
		font-size: 1.15rem;
	}
	.commands {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 0.5rem;
		min-width: 0;
	}
	.commands > :global(*) {
		max-width: 100%;
	}
	.note {
		font-size: 0.9rem;
		color: var(--muted);
	}
	.jump {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem 1.2rem;
		margin-top: 2rem;
		font-size: 0.9rem;
	}
	.jump small {
		color: var(--muted);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
		gap: 1.25rem;
		margin: 1rem 0 0;
		padding: 0;
		list-style: none;
	}
	.card,
	.platforms li {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.55rem;
		min-width: 0;
		padding: 0.75rem;
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 10px;
	}
	.shot {
		align-self: stretch;
	}
	img {
		display: block;
		width: 100%;
		aspect-ratio: 3 / 2;
		object-fit: contain;
		background: #111;
		border-radius: 6px;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
		line-height: 1.3;
	}
	.tag {
		margin: -0.25rem 0 0;
		font-size: 0.75rem;
		color: var(--muted);
	}
	.lead {
		margin: 0;
		font-size: 0.88rem;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.models {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.models li {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35rem;
		padding: 0.1rem 0.5rem;
		font-size: 0.78rem;
		border: 1px solid var(--line);
		border-radius: 999px;
	}
	.models .x {
		padding: 0 0.35rem;
		font-weight: 600;
		color: var(--accent-ink);
		background: var(--accent);
		border-radius: 999px;
	}
	.models small {
		color: var(--muted);
	}
	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		align-self: stretch;
		margin-top: auto;
		padding-top: 0.4rem;
		font-size: 0.85rem;
	}
	details {
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}
	details[open] {
		flex-basis: 100%;
		order: 1;
	}
	summary {
		cursor: pointer;
		color: var(--muted);
	}
	.download {
		font-weight: 600;
	}
	.setup {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
		gap: 0 2.5rem;
		align-items: start;
	}
	.setup h2 {
		margin-top: 1.75rem;
	}
	.platforms {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.platforms li {
		gap: 0.2rem;
		padding: 0.55rem 0.75rem;
	}
	.platforms span {
		font-size: 0.9rem;
	}
</style>
