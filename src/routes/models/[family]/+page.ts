import { error } from '@sveltejs/kit';
import { base } from '#lib/base.ts';
import { cardSlugs, loadCard } from '#lib/cards.ts';
import { loadDoc } from '#lib/docs.ts';
import type { EntryGenerator, PageLoad } from './$types';

export const entries: EntryGenerator = () => cardSlugs().map((family) => ({ family }));

export const load: PageLoad = async ({ params }) => {
	const [card, doc] = await Promise.all([loadCard(params.family), loadDoc('models', params.family)]);
	if (!card) error(404, 'Not found');
	// Example images are static files of this build, so they live under the version's prefix too.
	for (const v of card.variants) {
		const ex = v.example;
		if (ex) v.example = { ...ex, image: ex.image && base + ex.image, inputs: ex.inputs.map((u) => base + u) };
	}
	return { card, doc };
};
