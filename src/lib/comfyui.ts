// The ComfyUI example workflows of this build's data (scripts/comfyui.ts). Releases before 0.4.0 have none.
import type { Workflow } from '../../scripts/comfyui.ts';

type Index = { commit?: string; categories: string[]; workflows: Workflow[] };

const index = Object.values(import.meta.glob<Index>('#data/comfyui/index.json', { import: 'default', eager: true }))[0];
const urls = import.meta.glob<string>('#data/comfyui/files/*', {
	query: '?url&no-inline',
	import: 'default',
	eager: true
});
const url = new Map(Object.entries(urls).map(([path, u]) => [path.split('/').at(-1)!, u]));

/** The fastforks commit this data was read from. */
export const COMMIT = index?.commit;

export const CATEGORY_NAME: Record<string, string> = {
	depth: 'Depth and normals',
	preprocess: 'ControlNet preprocessors',
	segmentation: 'Segmentation',
	background: 'Background removal and matting',
	detection: 'Detection',
	pose: 'Pose',
	restoration: 'Upscaling, inpainting and photo effects',
	video: 'Video',
	'stereo-flow': 'Stereo and optical flow',
	'ocr-documents': 'Documents and codes',
	tagging: 'Tagging',
	'geometry-3d': 'Geometry and 3D'
};

export const WORKFLOWS = (index?.workflows ?? []).map((w) => ({
	...w,
	file: url.get(`${w.slug}.json`)!,
	image: url.get(`${w.slug}.jpg`)!
}));

export const GROUPS = (index?.categories ?? []).map((id) => ({
	id,
	name: CATEGORY_NAME[id] ?? id,
	workflows: WORKFLOWS.filter((w) => w.category === id)
}));
