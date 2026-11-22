<script lang="ts">
	import { mib, ms, type StreamRow } from '#lib/cards.ts';

	let { rows }: { rows: StreamRow[] } = $props();

	const MODE: Record<string, string> = { portable: 'Portable', kernels: 'Kernels', upstream: 'Original' };

	// One line per input and backend: the stream-off and stream-on runs side by side (the latest run of each setting).
	const lines = $derived.by(() => {
		const byKey = new Map<string, { input: string; mode: string; off?: StreamRow; on?: StreamRow }>();
		for (const r of rows) {
			const key = `${r.input}|${r.mode}`;
			const line = byKey.get(key) ?? { input: r.input, mode: r.mode };
			line[r.options.stream ? 'on' : 'off'] = r;
			byKey.set(key, line);
		}
		return [...byKey.values()];
	});

	const cell = (r: StreamRow | undefined) => {
		if (!r) return null;
		if (r.status === 'oom') return 'out of memory';
		if (r.ms == null) return r.status ?? '–';
		return `${ms(r.ms)} ms`;
	};
	const memory = (r: StreamRow | undefined) => (r && r.peak_reserved_mb != null ? mib(r.peak_reserved_mb) : '–');
</script>

<div class="table">
	<table>
		<thead>
			<tr>
				<th>Backend</th>
				<th>Input</th>
				<th class="num">stream off</th>
				<th class="num">stream on</th>
				<th class="num">Peak GPU memory, off / on</th>
			</tr>
		</thead>
		<tbody>
			{#each lines as l (l.input + l.mode)}
				<tr>
					<td>{MODE[l.mode] ?? l.mode}</td>
					<td>{l.input}</td>
					<td class="num">{cell(l.off) ?? 'not measured'}</td>
					<td class="num">{cell(l.on) ?? 'not measured'}</td>
					<td class="num">{memory(l.off)} <span class="sep">/</span> {memory(l.on)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<p class="fine">
	Both settings are the same build, input and protocol on the reference GPU; memory is torch’s peak reserved, the same as
	the speed table. “Not measured” = only one setting was run for that input and backend.
</p>

<style>
	.sep {
		color: var(--muted);
	}
</style>
