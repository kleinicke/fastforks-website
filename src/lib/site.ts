import { base } from '#lib/base.ts';
import data from '#data/models.json';

/** Canonical origin; VITE_SITE_URL overrides it (e.g. for a staging copy). */
export const SITE_URL: string = import.meta.env.VITE_SITE_URL || 'https://fastforks.dev';

export const LINKS = {
	github: 'https://github.com/kleinicke/fastforks',
	usage: `${base}/usage`,
	benchmarks: `${base}/benchmarks`,
	export: `${base}/export`,
	otherGpus: `${base}/other-gpus`,
	pypi: 'https://pypi.org/project/fastforks/',
	author: 'https://f-kleinicke.de/',
	impressum: `${base}/impressum`,
	datenschutz: `${base}/datenschutz`
};

export type Model = (typeof data.tasks)[number]['models'][number];
export type Task = (typeof data.tasks)[number];

export const TASK_META: Record<string, { name: string; pkg: string; call: string; result: string; about: string }> = {
	stereo: {
		name: 'Stereo matching',
		pkg: 'stereo',
		call: 'model(left, right)',
		result: 'disparity',
		about:
			'Finds, for every pixel of the left image, how far it shifts in the right image of a calibrated pair; that shift (the disparity) gives depth.'
	},
	depth: {
		name: 'Monocular depth',
		pkg: 'depth',
		call: 'model(image)',
		result: 'depth or inverse depth',
		about: 'Estimates how far away every pixel is from a single image, either as relative depth or in metres.'
	},
	multiview: {
		name: 'Multi-view depth',
		pkg: 'multiview',
		call: 'model(images)',
		result: 'depth, points and cameras per view',
		about: 'Reconstructs depth, 3D points and camera poses from several images of the same scene at once.'
	},
	matching: {
		name: 'Dense matching',
		pkg: 'matching',
		call: 'model(image_a, image_b)',
		result: 'warp + certainty per pixel, sampled matches, relative pose',
		about:
			'Finds which pixel in image B belongs to each pixel in image A, with a certainty, across large changes of view; enough for relative camera pose.'
	},
	classification: {
		name: 'Classification',
		pkg: 'classification',
		call: 'model(image)',
		result: 'logits, top(k)',
		about: 'Names what is in an image: one score per class from a fixed label set such as ImageNet.'
	},
	segmentation: {
		name: 'Semantic segmentation',
		pkg: 'segmentation',
		call: 'model(image)',
		result: 'label map',
		about: 'Labels every pixel with a class (road, person, sky, …) so the image splits into regions.'
	},
	promptable_segmentation: {
		name: 'Promptable segmentation',
		pkg: 'promptable_segmentation',
		call: 'model(image, input_points=…)',
		result: 'masks + IoU scores (SAM, SAM 2, SAM 3 text prompts)',
		about: 'Cuts out the object you point at: click, box or text prompt in, a mask out.'
	},
	detection: {
		name: 'Object detection',
		pkg: 'detection',
		call: 'model(image)',
		result: 'boxes, labels, scores',
		about: 'Finds objects in an image and returns a box, a label and a score for each.'
	},
	pose: {
		name: 'Pose estimation',
		pkg: 'pose',
		call: 'model(image, boxes=…)',
		result: 'keypoints + scores per person',
		about: 'Finds people (or faces) in an image and returns their body or face keypoints.'
	},
	flow: {
		name: 'Optical flow',
		pkg: 'flow',
		call: 'model(frame1, frame2)',
		result: 'flow (dx, dy per pixel)',
		about: 'Estimates how every pixel moved between two video frames, as a motion vector per pixel.'
	},
	features: {
		name: 'Feature backbones',
		pkg: 'features',
		call: 'model(image)',
		result: 'token features, image embedding',
		about:
			'Turns an image into reusable feature vectors (per patch and per image) for retrieval, matching, segmentation or any downstream head.'
	},
	ocr: {
		name: 'Text recognition (OCR)',
		pkg: 'ocr',
		call: 'model(image)',
		result: 'the text in the image',
		about: 'Reads text from images: recognises a cropped word or finds and reads every line of text in a scene.'
	},
	matting: {
		name: 'Matting',
		pkg: 'matting',
		call: 'model(image)',
		result: 'foreground alpha per pixel',
		about:
			'Separates a foreground (person, object) from its background with a soft alpha value per pixel, hair included.'
	},
	retrieval: {
		name: 'Image retrieval',
		pkg: 'retrieval',
		call: 'model(image)',
		result: 'global descriptor',
		about:
			'Turns an image into one compact descriptor so that pictures of the same place or object can be found in a large collection.'
	},
	calibration: {
		name: 'Camera calibration',
		pkg: 'calibration',
		call: 'model(image)',
		result: 'intrinsics, gravity, roll, pitch',
		about:
			'Recovers camera intrinsics (focal length, distortion) and orientation (gravity, roll, pitch) from a single image.'
	},
	tracking: {
		name: 'Point tracking',
		pkg: 'tracking',
		call: 'model(video, queries)',
		result: 'tracks + visibility per frame',
		about:
			'Follows chosen points through a video and says where each one is, and whether it is visible, in every frame.'
	},
	interpolation: {
		name: 'Frame interpolation',
		pkg: 'interpolation',
		call: 'model(frame1, frame2)',
		result: 'the frame in between',
		about: 'Creates the frame that lies between two video frames, for slow motion and higher frame rates.'
	},
	restoration: {
		name: 'Image restoration',
		pkg: 'restoration',
		call: 'model(image)',
		result: 'restored / upscaled image',
		about: 'Repairs or upscales an image: super-resolution, face restoration, inpainting.'
	},
	vision_language: {
		name: 'Vision language',
		pkg: 'vision_language',
		call: "model(image, prompt='<CAPTION>')",
		result: 'generated text and a task-keyed answer (caption, OCR text, boxes)',
		about: 'Answers a task prompt about an image: describes it, reads its text or locates objects named in the prompt.'
	},
	edges: {
		name: 'Edges and lines',
		pkg: 'edges',
		call: 'model(image)',
		result: 'edge map, or line segments for M-LSD',
		about:
			'Draws the lines of an image: edge maps, line art and straight line segments, the preprocessors ControlNet takes as input.'
	},
	volume: {
		name: '3D volume segmentation',
		pkg: 'volume',
		call: 'model(volume, spacing)',
		result: 'a label per voxel',
		about: 'Labels organs and structures in 3D medical scans (CT, MR) voxel by voxel.'
	}
};

export const TASK_ORDER = [
	'stereo',
	'depth',
	'multiview',
	'matching',
	'promptable_segmentation',
	'segmentation',
	'detection',
	'ocr',
	'pose',
	'classification',
	'features',
	'retrieval',
	'calibration',
	'matting',
	'flow',
	'tracking',
	'interpolation',
	'restoration',
	'edges',
	'vision_language',
	'volume'
].filter((id) => data.tasks.some((t) => t.id === id)); // an older release's data lacks the newer tasks

export { data };

export const fmtMs = (ms: number | null) => (ms === null ? '–' : ms.toFixed(ms >= 100 ? 0 : 1));

/** `training`: the card's training dataset ids (`fastforks list`'s training_data). */
type Licence = { task: string; tier: string; code: string; weights: string; training?: string[] };
const LICENCES = data.licences as Record<string, Licence>;
const bare = (k: string) => k.split('@')[0];

/** Licence entry for a model id. Registry keys carry a version (`id@1`); timm ids also a tag (`alexnet.tv_in1k@1`). */
export const licenceOf = (id: string): Licence | undefined =>
	LICENCES[id] ??
	Object.entries(LICENCES).find(([k]) => bare(k) === id)?.[1] ??
	Object.entries(LICENCES).find(([k]) => bare(k).split('.')[0] === id)?.[1];

type Cell =
	| {
			ms: number;
			dtype: string;
			alloc: number | null;
			reserved: number | null;
			load_s: number | null;
			first_call_s: number | null;
	  }
	| { status: string; why?: string };
type Times = Record<string, { task: string; original?: Cell; portable?: Cell; kernels?: Cell; cpu?: Cell }>;
export type Device = {
	slug: string;
	name: string;
	/** The chip without the backend (Apple: the MPS and MLX entries share it). Missing in snapshots before 0.4.2. */
	chip?: string;
	backend: string;
	memory: string;
	details: string;
	software: string;
	reference: boolean;
	page: string;
	measured: { from: string; to: string; rows: number } | null;
	/** `torch-peak` (allocated / reserved by PyTorch) or `process-footprint` (Apple: the whole process). */
	memory_kind: string | null;
	tasks: string[];
	/** The same chip's CPU cores, where they were surveyed too (Apple silicon): their portable time is `times[id].cpu`. */
	cpu: { name: string; details: string } | null;
	times: Times | null;
	/** A Mac's MLX survey, merged into its MPS entry (`mergeMlx`): the times fastforks is shown with there. */
	mlx?: { slug: string; times: Times };
};

/**
 * The data has two entries per Mac, one surveyed through PyTorch MPS and one through MLX. The site shows one device:
 * the MPS entry (it also has the authors' code and the CPU) with the MLX times on it. A release without MLX data keeps
 * its MPS entry as it is.
 */
function mergeMlx(all: Device[]): Device[] {
	const partner = (d: Device) =>
		d.backend === 'mps'
			? all.find((m) => m.backend === 'mlx' && (m.chip ? m.chip === (d.chip ?? d.name) : m.name.startsWith(d.name)))
			: undefined;
	const merged = new Set(all.map(partner));
	return all
		.filter((d) => !merged.has(d))
		.map((d) => {
			const m = partner(d);
			if (!m?.times) return d;
			const [a, b] = [d.measured, m.measured];
			return {
				...d,
				software: m.software,
				tasks: [...new Set([...d.tasks, ...m.tasks])],
				measured:
					a && b
						? { from: a.from < b.from ? a.from : b.from, to: a.to > b.to ? a.to : b.to, rows: a.rows + b.rows }
						: (a ?? b),
				mlx: { slug: m.slug, times: m.times }
			};
		});
}
export const DEVICES = mergeMlx(data.devices as Device[]);
/** A device by its slug; the slug of a merged MLX entry finds its Mac (old links). */
export const deviceBySlug = (slug: string | null) => DEVICES.find((d) => d.slug === slug || d.mlx?.slug === slug);

/** Who makes the device and where fastforks runs on it (a new vendor, e.g. AMD, is one more entry). */
const isJetson = (d: { slug: string }) => d.slug.startsWith('jetson-');
export const VENDORS = [
	{
		id: 'nvidia',
		name: 'NVIDIA GPUs',
		os: 'Linux and Windows',
		has: (d: DeviceLike) => d.backend === 'cuda' && !isJetson(d)
	},
	{ id: 'jetson', name: 'NVIDIA Jetson', os: 'JetPack (Linux on Arm)', has: (d: DeviceLike) => isJetson(d) },
	{
		id: 'apple',
		name: 'Apple silicon',
		os: 'macOS',
		has: (d: DeviceLike) => d.backend === 'mps' || d.backend === 'mlx'
	}
] as const;
type DeviceLike = { slug: string; backend: string };
export const vendorOf = (d: DeviceLike) => VENDORS.find((v) => v.has(d));
/** How a device's button reads under its vendor: a Mac without MLX times names its backend, NVIDIA the OS where it is not Linux. */
export const deviceSub = (d: Device) => {
	const extra =
		d.backend === 'mlx' ? 'MLX' : d.backend === 'mps' && !d.mlx ? 'MPS' : /windows/.test(d.slug) ? 'Windows' : '';
	return [d.memory, extra].filter(Boolean).join(' · ');
};
/** How many models a device has times for (the reference: every timed model of the overview). */
export const coverage = (d: Device) =>
	d.times ? data.tasks.flatMap((t) => timings(d, t)).filter((m) => fastest(m) !== null).length : null;
export const REFERENCE = DEVICES.find((d) => d.reference)!;

/** Peak MiB of one run; reserved is null where only a process footprint exists (Apple). */
export type Mem = { alloc: number; reserved: number | null };

/** One model's timings on one device. `*_note` says why a time is missing (unsupported, failed, OOM, not tested). */
export type Timing = Pick<Model, 'id' | 'doc' | 'commercial'> & {
	original_ms: number | null;
	original_note: string | null;
	/** Why the authors' code did not run here, e.g. a CUDA-only extension. */
	original_why: string | null;
	portable_ms: number | null;
	/** Portable on the same chip's CPU cores (only where `device.cpu`); `cpu_note` its dtype or why it is missing. */
	cpu_ms: number | null;
	cpu_note: string | null;
	kernels_ms: number | null;
	/** The model's MLX port on a Mac, the faster of plain MLX and MLX with our Metal kernels (`kernels`); null elsewhere. */
	mlx: { ms: number | null; note: string | null; kernels: boolean; mem: Mem | null } | null;
	/** One-time cost of the same row as the time: loading the weights and the first call (survey devices only). */
	start: Record<
		'original' | 'portable' | 'kernels',
		{ load_s: number | null; first_call_s: number | null } | null
	> | null;
	portable_note: string | null;
	kernels_note: string | null;
	speedup: number | null;
	speedup_vs: string | null;
	year: number | null;
	peak_mib: number | null;
	/** Peak MiB per backend: the docs' variant tables on the reference GPU, the fastest survey row elsewhere. */
	mem: Record<'original' | 'portable' | 'kernels', Mem | null> | null;
	/** Reference GPU only (null elsewhere): torch.compile, the TensorRT engine and the golden-check accuracy. */
	compile: Extra;
	tensorrt: Extra;
	accuracy: string | null;
	accuracy_metric: string | null;
};
/** A time, or why it failed; `part` = the part of the call a TensorRT engine runs, if not all; `prep_s` = one-time cost. */
/** `input`: the WxH the time was measured at when it is not the table's input (else null). */
export type Extra = {
	ms: number | null;
	fails: string | null;
	part: string | null;
	prep_s: number | null;
	input: string | null;
} | null;

const ms = (c: Cell | undefined) => (c && 'ms' in c ? c.ms : null);
const start = (c: Cell | undefined) => (c && 'ms' in c ? { load_s: c.load_s, first_call_s: c.first_call_s } : null);
const mem = (c: Cell | undefined) =>
	c && 'ms' in c && c.alloc !== null ? { alloc: c.alloc, reserved: c.reserved } : null;
// "unsupported" = no kernels path on that backend: kernels were only written where they beat portable there.
const STATUS: Record<string, string> = { oom: 'OOM', unsupported: 'portable only' };
const note = (c: Cell | undefined) => (!c ? 'not tested' : 'status' in c ? (STATUS[c.status] ?? c.status) : c.dtype);
// For the authors' code "unsupported" means it cannot run on this device at all (CUDA-only extensions, MPS limits),
// unless there is no local adapter for the family: then the code was not run here, which is "not run", not "incompatible".
const originalNote = (c: Cell) => {
	if (!('status' in c) || c.status !== 'unsupported') return note(c);
	const why = 'why' in c ? (c.why ?? '') : '';
	return /adapter|not run/i.test(why) ? 'not run' : 'incompatible';
};

/** The faster of a model's two MLX modes (its kernels do not win everywhere), or why it has no MLX time. */
function mlxTiming(t: Times[string] | undefined): NonNullable<Timing['mlx']> {
	const p = ms(t?.portable);
	const k = ms(t?.kernels);
	const kernels = k !== null && (p === null || k < p);
	const c = kernels ? t?.kernels : t?.portable;
	return { ms: ms(c), note: note(c), kernels, mem: mem(c) };
}

/** fastforks' time for a model on a device: MLX on a Mac, else the kernels, else portable. */
export const fastest = (m: Timing) => m.mlx?.ms ?? m.kernels_ms ?? m.portable_ms;

/** The models of a task on a device: the reference device has the overview's numbers, a survey device its own. */
export function timings(device: Device, task: Task): Timing[] {
	if (!device.times)
		return task.models.map(
			(m) =>
				({
					...m,
					original_why: null,
					start: null,
					mlx: null,
					cpu_ms: null,
					cpu_note: null,
					portable_note: null,
					kernels_note: null
				}) as Timing
		);
	const times = device.times;
	const mlxTimes = device.mlx?.times;
	const ranOriginal = Object.values(times).some((t) => t.original);
	return task.models
		.filter((m) => times[m.id] || mlxTimes?.[m.id])
		.map((m) => {
			const t = times[m.id] ?? { task: task.id };
			const p = ms(t.portable);
			const k = ms(t.kernels);
			return {
				id: m.id,
				doc: m.doc,
				commercial: m.commercial,
				// The authors' code where it was run on this device (Apple silicon); 'not run' where it was run for other models.
				original_ms: ms(t.original),
				original_note: t.original ? originalNote(t.original) : ranOriginal ? 'not run' : null,
				original_why: t.original && 'why' in t.original ? (t.original.why ?? null) : null,
				portable_ms: p,
				cpu_ms: ms(t.cpu),
				cpu_note: device.cpu ? (t.cpu ? note(t.cpu) : 'not run') : null,
				kernels_ms: k,
				mlx: mlxTimes ? mlxTiming(mlxTimes[m.id]) : null,
				portable_note: note(t.portable),
				kernels_note: note(t.kernels),
				speedup: p !== null && k !== null ? Math.round((p / k) * 10) / 10 : null,
				speedup_vs: p !== null && k !== null ? 'portable' : null,
				year: null,
				peak_mib: null,
				start: { original: start(t.original), portable: start(t.portable), kernels: start(t.kernels) },
				mem: { original: mem(t.original), portable: mem(t.portable), kernels: mem(t.kernels) },
				compile: null,
				tensorrt: null,
				accuracy: null,
				accuracy_metric: null
			};
		});
}

/** A device's name without the vendor prefix, for narrow column headers. */
export const shortName = (d: Device) => d.name.replace(/^NVIDIA /, '');
/** The picker's label: the chip alone, its backend or OS goes in `deviceSub`. */
export const chipName = (d: Device) => (d.chip ?? d.name).replace(/^NVIDIA /, '').replace(/, Windows$/, '');

// What each CUDA / Metal kernel library is, in plain words (shown on the model page; the names are internal).
export const KERNEL_LIBS: Record<string, string> = {
	fastbb:
		'fast backbone kernels: flash attention, window attention, instance norm and rotary embeddings for ViT and similar backbones',
	dpt_fused: 'fused fp16 matrix multiplies and convolutions for DINOv2 backbones and DPT depth heads',
	cudnn_hacc: 'convolutions with fp16 accumulation (cuDNN)',
	cutlass_conv: 'CUTLASS convolutions with the recurrent update (GRU) fused in',
	deform_conv: 'deformable convolution fused into one kernel',
	fvm_conv: 'fused convolutions for image classifiers',
	fvm_extra: 'fused transformer row operations (rotary split, SwiGLU with LayerNorm)',
	fvm_mb: 'fused MBConv blocks (MobileNet and EfficientNet families)',
	fvm_r3: 'further fused classifier blocks',
	fvm_seg: 'fused kernels for Mask2Former and OneFormer',
	seg_conv: 'fused convolutions for segmentation CNNs',
	seg_up: 'fused resize and argmax of segmentation scores',
	stereo_ops: 'stereo building blocks: cost volume, soft-argmax, upsampling',
	igev: 'IGEV stereo: convolution epilogues, correlation lookups, GRU gates',
	igevpp: 'IGEV++ and GREAT-IGEV: correlation volume, lookups, attention',
	raft: 'RAFT-Stereo: normalisation, GRU gates, correlation, upsampling',
	raft_flow: 'RAFT optical flow kernels',
	fs: 'FoundationStereo: fused epilogues, geometry lookups, GRU gates',
	fs_cutlass: 'FoundationStereo: CUTLASS convolutions with fused epilogues',
	ffs_cutlass: 'Fast-FoundationStereo: fused CUTLASS convolutions',
	cfs: 'C-FoundationStereo-S transformer kernels',
	crestereo: 'CREStereo: fused adaptive group correlation',
	hitnet: 'HITNet: cost initialisation, tile and warp matching',
	hitnet_conv: 'HITNet: fused convolutions',
	mocha: 'MoCha-Stereo: fused LSTM gate update',
	mvsanywhere: 'MVSAnywhere: fused cost-volume MLP',
	patchmatchnet: 'PatchmatchNet: fused cost, weights and aggregation',
	s2m2: 'S2M2: attention and optimal-transport kernels',
	s2m2_cutlass: 'S2M2: CUTLASS convolutions',
	romav2: 'RoMa v2: local correlation without the sampled window tensor',
	sparse_conv: 'MoGe-3: sparse 3D convolution',
	vggt_omega: 'VGGT-Omega: fused LayerNorm, residual and rotary kernels',
	vol_norm: 'instance norm and LeakyReLU on 3D volumes',
	gsraster: '3D Gaussian splatting rasteriser',
	ransac: 'RANSAC for matching and pose estimation',
	flow_metal: 'Metal: RAFT correlation lookup without a volume',
	pose_metal: 'Metal: top-down pose decoders and crops',
	sparse_metal: 'Metal: sparse 3D convolution',
	stereo_metal: 'Metal: stereo kernels',
	vggt_metal: 'Metal: VGGT rotary embeddings',
	vit_metal: 'Metal: vision transformer rotary embeddings'
};

/** Link to a model's page with the checkpoint preselected; the query goes before a `#section` anchor. */
export const modelHref = (doc: string, id: string) => {
	const [path, hash] = doc.split('#');
	return `${base}${path}?variant=${encodeURIComponent(id)}${hash ? `#${hash}` : ''}`;
};
