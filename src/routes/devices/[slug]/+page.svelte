<script lang="ts">
	import { base } from '#lib/base.ts';
	import DocPage from '#lib/components/DocPage.svelte';

	let { data } = $props();
</script>

<DocPage doc={data.doc}>
	{#snippet eyebrow()}<a href="{base}/other-gpus">Devices</a>{/snippet}
	{#snippet intro()}
		<p class="lede">
			The same numbers, filterable, in the <a href="{base}/models?device={data.doc.slug}">model table</a>.
		</p>
	{/snippet}
</DocPage>
