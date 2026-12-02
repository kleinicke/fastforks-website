<script lang="ts">
	import { base } from '#lib/base.ts';
	import { RELEASE } from '#lib/cards.ts';
	import { COMMIT, GROUPS, WORKFLOWS } from '#lib/comfyui.ts';
	import CopyCommand from '#lib/components/CopyCommand.svelte';
	import { LINKS } from '#lib/site.ts';
	import { CURRENT } from '#lib/version.ts';

	const title = 'ComfyUI workflows · fastforks';
	const description = `Fast vision nodes for ComfyUI and ${WORKFLOWS.length} example workflows: depth, segmentation, background removal, upscaling, video, stereo, 3D and more.`;
	// /next shows the development branch: not in the registry, so pin the commit its data was read from
	const dev = CURRENT === 'next';
	const pack = `${LINKS.github}/tree/${dev ? COMMIT : `v${RELEASE}`}/integrations/comfyui`;
	const clone = dev ? `git clone ${LINKS.github} && git -C fastforks checkout ${COMMIT}` : `git clone ${LINKS.github}`;
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
</svelte:head>

<div class="wrap page">
	<p class="eyebrow">ComfyUI · fastforks {dev ? 'in development' : RELEASE}</p>
	<h1>ComfyUI workflows</h1>

	{#if !WORKFLOWS.length}
		<p>This release of fastforks has no example workflows. They start with 0.4.0.</p>
	{:else}
		<p class="lede">
			The fastforks node pack has one node per task with a model dropdown; weights download on first use. These
			{WORKFLOWS.length} workflows ship with it, and a note inside each one says what to change.
		</p>

		<h2 id="install">Install</h2>
		{#if !dev}
			<p>In ComfyUI Manager, search for <code>fastforks</code> and install it. Or with the Comfy CLI:</p>
			<div class="commands">
				<CopyCommand command="comfy node install fastforks" />
			</div>
			<p>From git instead: clone outside <code>custom_nodes</code>, link the pack in and use ComfyUI's Python:</p>
		{:else}
			<p>
				The Comfy registry has releases only. For this development state, clone outside <code>custom_nodes</code>, link
				the pack in and use ComfyUI's Python:
			</p>
		{/if}
		<div class="commands">
			<CopyCommand command={clone} />
			<CopyCommand command={'ln -s "$PWD/fastforks/integrations/comfyui" ComfyUI/custom_nodes/comfyui-fastforks'} />
			<CopyCommand command="pip install -r ComfyUI/custom_nodes/comfyui-fastforks/requirements.txt" />
		</div>
		<p>
			Restart ComfyUI. The workflows then show up in its template browser; you can also download one below and drag it
			into the window. Most load images such as <code>example.png</code> from ComfyUI's <code>input</code> folder; only
			that one ships with ComfyUI, so put your own files there under the other names.
		</p>
		<p>
			<a href="{base}/comfyui-nodes">Node reference, Windows install and licences →</a> ·
			<a href={pack}>The pack on GitHub ↗</a>
		</p>
		<p class="note">
			Some models are for non-commercial use only; their dropdown entries are tagged <code>[non-commercial]</code>. The
			<code>fastforks-commercial</code> pack has only models cleared for commercial use.
		</p>

		<nav class="jump" aria-label="Categories">
			{#each GROUPS as g (g.id)}<a href="#{g.id}">{g.name} <small>{g.workflows.length}</small></a>{/each}
		</nav>

		{#each GROUPS as g (g.id)}
			<section aria-labelledby={g.id}>
				<h2 id={g.id}>{g.name}</h2>
				<ul class="grid">
					{#each g.workflows as w (w.slug)}
						<li>
							<a class="shot" href={w.image}><img src={w.image} alt="Preview: {w.title}" loading="lazy" /></a>
							<h3>{w.title}</h3>
							{#if w.compares}<p class="tag">Includes another node pack for comparison</p>{/if}
							<details>
								<summary>What it does</summary>
								<p>{w.note}</p>
								{#if w.needs}<p><strong>Input files:</strong> {w.needs}</p>{/if}
							</details>
							<a class="button" href={w.file} download="{w.slug}.json">Download JSON</a>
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
	li {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.6rem;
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
		border-radius: 6px;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.tag {
		margin: 0;
		font-size: 0.78rem;
		color: var(--muted);
	}
	details {
		font-size: 0.88rem;
		overflow-wrap: anywhere;
	}
	summary {
		cursor: pointer;
	}
	li .button {
		margin-top: auto;
	}
</style>
