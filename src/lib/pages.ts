// Every indexable page with its title and description, for sitemap.xml and llms.txt (build time only).
import { WORKFLOWS } from './comfyui.ts';
import type { Doc } from './docs.ts';
import { DEVICES } from './site.ts';

const docs = import.meta.glob<Doc>('#data/docs/*/*.json', { import: 'default', eager: true });

export type PageEntry = { path: string; kind: string; title: string; description: string; task?: string };

const PATH: Record<string, (slug: string) => string> = {
	pages: (s) => `/${s}`,
	tasks: (s) => `/tasks/${s}`,
	devices: (s) => `/devices/${s}`,
	models: (s) => `/models/${s}`
};

const PIPELINES: PageEntry = {
	path: '/pipelines',
	kind: 'pages',
	title: 'Pipelines',
	description:
		'Structure from motion, calibrated stereo with rectification, two-view and absolute pose with GPU RANSAC, camera calibration.'
};

const COMFYUI: PageEntry = {
	path: '/comfyui',
	kind: 'pages',
	title: 'ComfyUI workflows',
	description: 'Fast vision nodes for ComfyUI and their example workflows, with thumbnails and JSON downloads.'
};

// A Mac's MLX survey is part of the Mac's page; its own address only redirects there.
const merged = new Set(DEVICES.map((d) => d.mlx?.slug));

export const docPages: PageEntry[] = [
	...Object.values(docs)
		.filter((d) => d.kind !== 'devices' || !merged.has(d.slug))
		.map((d) => ({
			path: PATH[d.kind](d.slug),
			kind: d.kind,
			title: d.title,
			description: d.description,
			task: d.task
		})),
	PIPELINES,
	...(WORKFLOWS.length ? [COMFYUI] : [])
].sort((a, b) => a.path.localeCompare(b.path));

export const allPaths = ['/', '/models', ...docPages.map((p) => p.path)];
