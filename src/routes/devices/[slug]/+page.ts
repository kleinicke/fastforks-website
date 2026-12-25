import { error, redirect } from '@sveltejs/kit';
import { base } from '#lib/base.ts';
import { loadDoc } from '#lib/docs.ts';
import { DEVICES, deviceBySlug } from '#lib/site.ts';
import type { EntryGenerator, PageLoad } from './$types';

// Every published device but the reference (its page is /benchmarks) gets a page: a summary of its rows, then the
// repo's notes where docs/devices/<slug>.md exists. A Mac's MLX survey is on the Mac's page, its old address leads there.
export const entries: EntryGenerator = () =>
	DEVICES.filter((d) => !d.reference).flatMap((d) => [{ slug: d.slug }, ...(d.mlx ? [{ slug: d.mlx.slug }] : [])]);

export const load: PageLoad = async ({ params }) => {
	const device = deviceBySlug(params.slug) ?? null;
	if (device && device.slug !== params.slug) redirect(308, `${base}/devices/${device.slug}`);
	const doc = await loadDoc('devices', params.slug);
	if ((!device || device.reference) && !doc) error(404, 'Not found');
	return {
		device: device?.reference ? null : device,
		mlxDoc: device?.mlx ? await loadDoc('devices', device.mlx.slug) : null,
		doc: doc ?? {
			kind: 'devices',
			slug: params.slug,
			title: device!.name,
			description: `fastforks speed on the ${device!.name} (${device!.details}).`,
			html: ''
		}
	};
};
