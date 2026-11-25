<script lang="ts">
	import { base } from '#lib/base.ts';
	import { dt, mib, ms, type DeviceRows } from '#lib/cards.ts';
	import { VENDORS } from '#lib/site.ts';

	let { devices }: { devices: DeviceRows[] } = $props();

	// NVIDIA first (it has the reference device), then Apple silicon; each vendor with the systems it runs on.
	const groups = $derived(
		VENDORS.map((v) => ({ v, devices: devices.filter((d) => (v.backends as readonly string[]).includes(d.backend)) })).filter(
			(g) => g.devices.length
		)
	);
	const secs = (v: number | null | undefined) => (v === null || v === undefined ? '–' : v >= 100 ? v.toFixed(0) : v.toFixed(1));
	const MODE: Record<string, string> = { portable: 'Portable', kernels: 'Kernels', upstream: 'Original', 'upstream-default': 'Original fp32' };
	const golden = (g: string | null) => (g === 'pass' ? 'matches' : g === 'fail' ? 'differs' : g ? g : '–');
</script>

{#if !devices.length}
	<p class="missing">Not measured on other devices yet.</p>
{:else}
	<div class="table">
		<table>
			<thead>
				<tr>
					<th>Device</th>
					<th>Backend</th>
					<th>dtype</th>
					<th class="num">ms / call</th>
					<th class="num">Peak memory</th>
					<th class="num" title="Seconds: loading the weights / the first call (kernel loading, shader compilation)">Load / first call (s)</th>
					<th>Output vs reference</th>
					<th>Input</th>
				</tr>
			</thead>
			<tbody>
				{#each groups as g (g.v.id)}
					<tr class="vendor"><th colspan="8" scope="colgroup">{g.v.name} <span>runs on {g.v.os}</span></th></tr>
					{#each g.devices as d (d.slug)}
					{#each d.rows as r, i (r.mode + r.dtype)}
						<tr class:first={i === 0}>
							{#if i === 0}
								<th scope="rowgroup" rowspan={d.rows.length}>
									<a href="{base}/devices/{d.slug}">{d.name}</a>
									<small>{d.backend.toUpperCase()}, torch {d.torch}, {d.date}</small>
								</th>
							{/if}
							<td>{MODE[r.mode] ?? r.mode}</td>
							<td>{dt(r.dtype)}</td>
							{#if r.status !== 'ok'}
								<td class="num" colspan="2"><span class="tag">{r.status === 'oom' ? 'out of memory' : r.error ? `fails: ${r.error.slice(0, 80)}` : r.status === 'unsupported' ? (r.mode === 'kernels' ? 'not implemented' : 'cannot run here') : r.status}</span></td>
							{:else}
								<td class="num">{ms(r.ms)}</td>
								<td class="num">
									{#if r.memory_kind === 'process-footprint'}{mib(r.footprint)} <small>process</small>{:else}{mib(r.alloc)}{#if r.reserved}<span class="sep"> / </span>{mib(r.reserved)}{/if}{/if}
								</td>
							{/if}
							<td class="num" class:muted={r.load_s == null}>{r.load_s == null && r.first_call_s == null ? '–' : `${secs(r.load_s)} / ${secs(r.first_call_s)}`}</td>
							<td><span class={['golden', r.golden]}>{golden(r.golden)}</span></td>
							<td>{r.input ?? '–'}</td>
						</tr>
					{/each}
					{/each}
				{/each}
			</tbody>
		</table>
	</div>
	<p class="fine">
		CUDA memory is torch’s peak allocated / reserved; Apple has no such counter, so the Mac rows show the process
		footprint (weights, Python and torch included). “Output vs reference” compares the device’s output with the
		stored golden output under the card’s tolerance; – = not checked on that device. Kernels “not implemented” = no
		kernels for this model on that backend yet: it runs portable there.
	</p>
{/if}

<style>
	.vendor th {
		text-align: left;
		font-weight: 600;
		padding-top: 1rem;
	}
	.vendor th span {
		font-weight: 400;
		color: var(--muted);
	}
	.muted {
		color: var(--muted);
	}
	th[scope='rowgroup'] {
		color: var(--ink);
		font: 600 0.84rem/1.3 var(--sans);
		letter-spacing: 0;
		text-transform: none;
		vertical-align: top;
		border-top: 1px solid var(--line);
	}
	th small {
		display: block;
		margin-top: 0.15rem;
		color: var(--muted);
		font-weight: 400;
		font-size: 0.72rem;
	}
	.golden.pass {
		font-weight: 600;
	}
	.golden.fail {
		color: #c2412d;
		font-weight: 600;
	}
	.tag,
	small,
	.sep {
		color: var(--muted);
	}
	.tag {
		font-style: italic;
		font-size: 0.78rem;
	}
	.missing {
		color: var(--muted);
	}
</style>
