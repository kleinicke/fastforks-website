import { error } from '@sveltejs/kit';
import { loadDoc } from '#lib/docs.ts';
import { DEVICES } from '#lib/site.ts';
import type { EntryGenerator, PageLoad } from './$types';

// Every published device but the reference (its page is /benchmarks) gets a page: a summary of its rows, then the
// repo's notes where docs/devices/<slug>.md exists.
export const entries: EntryGenerator = () => DEVICES.filter((d) => !d.reference).map((d) => ({ slug: d.slug }));

export const load: PageLoad = async ({ params }) => {
	const device = DEVICES.find((d) => d.slug === params.slug && !d.reference) ?? null;
	const doc = await loadDoc('devices', params.slug);
	if (!device && !doc) error(404, 'Not found');
	return {
		device,
		doc: doc ?? {
			kind: 'devices',
			slug: params.slug,
			title: device!.name,
			description: `fastforks speed on the ${device!.name} (${device!.details}).`,
			html: ''
		}
	};
};
