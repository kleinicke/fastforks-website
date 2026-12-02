<script lang="ts">
	import { base } from '#lib/base.ts';
	import '../app.css';
	import { afterNavigate, beforeNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { LINKS, SITE_URL } from '#lib/site.ts';
	import { WORKFLOWS } from '#lib/comfyui.ts';
	import { CURRENT, LATEST, VERSION_OPTIONS, versionBase } from '#lib/version.ts';

	let { children } = $props();
	// The header's height, so sticky table headers can sit right below it (any width, the header wraps on phones).
	let header = $state<HTMLElement>();
	$effect(() => {
		if (!header) return;
		const el = header;
		const set = () => document.documentElement.style.setProperty('--site-header-h', `${el.offsetHeight}px`);
		set();
		const ro = new ResizeObserver(set);
		ro.observe(el);
		return () => ro.disconnect();
	});
	// Smooth scrolling (app.css) is for jumps within a page: a new page starts at its top (or its saved position)
	// at once instead of animating there from the previous page's scroll position.
	beforeNavigate(({ from, to }) => {
		if (from?.url.pathname !== to?.url.pathname) document.documentElement.style.scrollBehavior = 'auto';
	});
	afterNavigate(() => {
		requestAnimationFrame(() => document.documentElement.style.removeProperty('scroll-behavior'));
	});
	// The page's path without the version prefix (/models/x), the same in every version.
	const path = $derived(page.url.pathname.slice(base.length) || '/');
	const canonical = $derived(SITE_URL + versionBase(CURRENT) + (path === '/' ? '/' : path));
	// Only the latest release is indexed; older releases and the development state are for people.
	const indexed = CURRENT === LATEST;
	// The header marks the part a page belongs to: the models (table and cards), or the docs (guides, tasks, devices).
	const section = $derived(
		path === '/models' || path.startsWith('/models/')
			? 'models'
			: ['/pipelines', '/sfm', '/stereo-geometry'].includes(path)
				? 'pipelines'
				: path === '/comfyui' || path === '/comfyui-nodes'
					? 'comfyui'
					: ['/', '/impressum', '/datenschutz'].includes(path)
					? null
					: 'docs'
	);
	// Same page in another version (a page that version lacks shows its not-found page, which links to its start page).
	const switchTo = (v: string) => {
		location.href = versionBase(v) + path + location.search + location.hash; // the live URL: pages set filters with replaceState
	};
</script>

<svelte:head>
	<link rel="canonical" href={canonical} />
	{#if !indexed}<meta name="robots" content="noindex" />{/if}
	<meta property="og:url" content={canonical} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="fastforks" />
	<meta property="og:image" content="{SITE_URL}/og.png" />
	<meta property="og:image:width" content="1200" />
	<meta property="og:image:height" content="630" />
	<meta property="og:image:alt" content="fastforks: inference time of five models, original code against fastforks kernels" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<a class="skip" href="#main">Skip to content</a>

<header class="site-header" bind:this={header}>
	<div class="wrap bar">
		<a class="logo" href="{base}/" aria-label="fastforks home">
			<svg viewBox="0 0 32 32" aria-hidden="true"
				><rect width="32" height="32" rx="7" /><path
					d="M10 7v8a6 6 0 0 0 12 0V7M16 21v5M16 7v8"
				/></svg
			>
			<span>fastforks</span>
		</a>
		<nav aria-label="Main">
			<a href="{base}/models" aria-current={section === 'models' ? 'page' : undefined}>Models</a>
			<a href="{base}/pipelines" aria-current={section === 'pipelines' ? 'page' : undefined}>Pipelines</a>
			{#if WORKFLOWS.length}
				<a href="{base}/comfyui" aria-current={section === 'comfyui' ? 'page' : undefined}>ComfyUI</a>
			{/if}
			<a href={LINKS.usage} aria-current={section === 'docs' ? 'page' : undefined}>Docs</a>
			<a href={LINKS.github}>GitHub ↗</a>
			{#if VERSION_OPTIONS.length > 1}
				<select class="version" aria-label="Site version" value={CURRENT} onchange={(e) => switchTo(e.currentTarget.value)}>
					{#each VERSION_OPTIONS as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
				</select>
			{/if}
		</nav>
	</div>
</header>
{#if !indexed && VERSION_OPTIONS.length > 1}
	<p class="notice">
		{#if CURRENT === 'next'}You are looking at the development state of fastforks: results that are not in a release yet.{:else}You
			are looking at an older release, {CURRENT}.{/if}
		<!-- A button, not a link: the latest release lives outside this build's base path, which prerendering rejects. -->
		<button type="button" onclick={() => LATEST && switchTo(LATEST)}>Go to the latest release{LATEST ? ` (${LATEST})` : ''}</button>
	</p>
{/if}

<main id="main">
	{@render children()}
</main>

<footer class="site-footer">
	<div class="wrap foot">
		<div>
			<p class="eyebrow">fastforks</p>
			<p>
				Faster versions of published vision models behind one API. Apache-2.0; vendored model code keeps
				its original licence.
			</p>
		</div>
		<div class="links">
			<a href={LINKS.github}>GitHub ↗</a>
			<a href={LINKS.pypi}>PyPI ↗</a>
			<a href={LINKS.usage}>Usage guide</a>
			<a href={LINKS.benchmarks}>Benchmark method</a>
		</div>
		<div class="links">
			<a href={LINKS.author}>Made by Florian Nick ↗</a>
			<a href={LINKS.impressum}>Impressum</a>
			<a href={LINKS.datenschutz}>Datenschutz</a>
			<span>No cookies</span>
		</div>
	</div>
</footer>

<style>
	.skip {
		position: fixed;
		top: 0;
		left: 1rem;
		z-index: 50;
		padding: 0.6rem 1rem;
		background: var(--ink);
		color: var(--bg);
		transform: translateY(-110%);
	}
	.skip:focus {
		transform: none;
	}
	.site-header {
		position: sticky;
		top: 0;
		z-index: 20;
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		backdrop-filter: blur(10px);
		border-bottom: 1px solid var(--line);
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1.5rem;
		min-height: 64px;
	}
	.logo {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		font: 700 1.02rem/1 var(--mono);
		letter-spacing: -0.02em;
		text-decoration: none;
	}
	.logo svg {
		width: 28px;
		height: 28px;
	}
	.logo rect {
		fill: var(--ink);
	}
	.logo path {
		fill: none;
		stroke: var(--accent);
		stroke-width: 2.6;
		stroke-linecap: round;
	}
	@media (prefers-color-scheme: dark) {
		.logo rect {
			fill: #222a25;
		}
	}
	nav {
		display: flex;
		gap: clamp(0.9rem, 2.5vw, 2rem);
		font-size: 0.88rem;
	}
	.version {
		font: inherit;
		font-size: 0.85rem;
		color: var(--ink);
		background: var(--surface);
		border: 1px solid var(--line);
		border-radius: 6px;
		padding: 0.15rem 0.4rem;
	}
	.notice {
		margin: 0;
		padding: 0.5rem 1rem;
		text-align: center;
		font-size: 0.9rem;
		background: var(--surface);
		border-bottom: 1px solid var(--line);
	}
	.notice button {
		font: inherit;
		color: inherit;
		background: none;
		border: 0;
		padding: 0;
		text-decoration: underline;
		cursor: pointer;
	}
	nav a {
		white-space: nowrap;
		text-decoration: none;
		color: var(--muted);
	}
	nav a:hover,
	nav a[aria-current='page'] {
		color: var(--ink);
		text-decoration: underline;
	}
	.site-footer {
		margin-top: 0;
		padding: clamp(3rem, 6vw, 4.5rem) 0;
		border-top: 1px solid var(--line);
		font-size: 0.9rem;
	}
	.foot {
		display: grid;
		grid-template-columns: 2fr 1fr 1fr;
		gap: 2rem;
	}
	.foot p:not(.eyebrow) {
		max-width: 420px;
		color: var(--muted);
	}
	.links {
		display: grid;
		align-content: start;
		gap: 0.5rem;
	}
	.links a,
	.links span {
		text-decoration: none;
		color: var(--muted);
	}
	.links a:hover {
		color: var(--ink);
		text-decoration: underline;
	}
	@media (max-width: 680px) {
		.bar {
			flex-wrap: wrap;
			justify-content: center;
			row-gap: 0.4rem;
			min-height: 0;
			padding-block: 0.6rem;
		}
		nav {
			flex-wrap: wrap;
			justify-content: center;
			row-gap: 0.4rem;
			font-size: 0.8rem;
			gap: 0.75rem;
		}
		.foot {
			grid-template-columns: 1fr;
		}
	}
</style>
