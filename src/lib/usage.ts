/** The quickstart of a model card: a short example that can be copied and adapted, one statement per line. */

export type Line = { code: string; comment?: string };

type Output = { name: string; extra: boolean };
type Option = { name: string; default: unknown; effect: string };
type CardLike = {
	family: string;
	task: string;
	outputs: Output[];
	options: Option[];
	modes: string[];
};

const fmtDefault = (v: unknown) =>
	typeof v === 'string'
		? `"${v}"`
		: v === null
			? 'None'
			: v === true
				? 'True'
				: v === false
					? 'False'
					: JSON.stringify(v);

/** The call per task, with file paths as inputs (the API loads them) and the prompt where the task has one. */
function call(card: CardLike, id: string): { lines: Line[]; result: string } {
	const names = card.outputs.map((o) => o.name);
	const one = (arg: string, comment?: string): Line[] => [{ code: `result = model(${arg})`, comment }];
	switch (card.task) {
		case 'stereo':
			return { lines: one('"left.png", "right.png"', 'a rectified pair'), result: 'disparity' };
		case 'multiview': {
			const range = ['depthsplat', 'mvsplat', 'patchmatchnet'].includes(card.family);
			const cams = range || ['resplat', 'mvsanywhere'].includes(card.family);
			return {
				lines: one(
					cams
						? `["view1.jpg", "view2.jpg"], intrinsics=K, cam_to_world=poses${range ? ', depth_range=(0.5, 100.0)' : ''}`
						: '["view1.jpg", "view2.jpg", "view3.jpg"]',
					cams ? 'K: [views, 3, 3], poses: [views, 4, 4]' : 'several images of one scene'
				),
				result: 'depth'
			};
		}
		case 'depth': {
			const metric = id.includes('metric') ? 'depth' : '';
			if (['any2full', 'lingbot_depth', 'omni_dc', 'prompt_depth_anything'].includes(card.family))
				return {
					lines: one('"photo.jpg", prompt_depth=sparse_depth', 'sparse metric depth in metres, 0 = unknown'),
					result: 'depth'
				};
			if (card.family === 'video_depth_anything')
				return {
					lines: [{ code: 'result = model.video(["f0.png", "f1.png", "f2.png"])', comment: 'the frames in order' }],
					result: metric
				};
			return { lines: one('"photo.jpg"'), result: metric };
		}
		case 'restoration':
			return {
				lines:
					card.family === 'lama' ? one('"photo.jpg", mask="holes.png"', 'white = region to fill') : one('"photo.jpg"'),
				result: ''
			};
		case 'matching':
		case 'flow':
		case 'interpolation':
			return { lines: one('"image1.jpg", "image2.jpg"'), result: '' };
		case 'promptable_segmentation':
			if (names.includes('similarity'))
				return {
					lines: [
						{ code: 'mask = "cat_mask.png"', comment: 'mask of the object in the reference image' },
						...one(
							'"target.jpg", reference_images=["cat.jpg"], reference_masks=[mask]',
							'finds the same kind of object'
						)
					],
					result: 'masks'
				};
			if (names.includes('boxes'))
				return {
					lines: one(
						'"photo.jpg", text="a dog"',
						card.family === 'sam3' ? 'text= prompt, or input_boxes= examples' : 'text= prompt'
					),
					result: 'masks'
				};
			return {
				lines: one(
					'"photo.jpg", input_points=[[450, 600]], input_labels=[1]',
					'a click (x, y; label 1 = object), or input_boxes='
				),
				result: 'masks'
			};
		case 'segmentation':
			return { lines: one('"photo.jpg"', 'logits=True also returns the class scores'), result: 'labels' };
		case 'ocr':
			return { lines: one('"photo.jpg"'), result: 'texts' };
		case 'matting':
			if (card.family === 'matanyone')
				return {
					lines: [
						{
							code: 'result = model.video(["f0.png", "f1.png", "f2.png"], mask="mask0.png")',
							comment: 'mask of the object in frame 0'
						}
					],
					result: ''
				};
			return {
				lines: one(
					card.family === 'vitmatte'
						? '"photo.jpg", trimap="trimap.png"'
						: card.family === 'matanyone'
							? '"photo.jpg", mask="mask.png"'
							: '"photo.jpg"'
				),
				result: ''
			};
		case 'pose':
			if (['rfdetr_keypoint', 'retinaface', 'rtmo', 'yunet'].includes(card.family))
				return { lines: one('"photo.jpg"', 'finds the people or faces itself'), result: '' };
			return {
				lines: one('"photo.jpg", boxes=[[100, 50, 400, 700]]', 'person boxes (x0, y0, x1, y1)'),
				result: ''
			};
		case 'tracking':
			return {
				lines: [
					{ code: 'video = ["frame0.png", "frame1.png", "frame2.png"]', comment: 'the frames in order' },
					{ code: 'queries = [[0, 120, 80]]', comment: 'points to follow: (frame, x, y)' },
					{ code: 'result = model(video, queries)' }
				],
				result: ''
			};
		case 'volume': {
			const read = {
				code: 'ct, meta = volume.read_nifti("ct.nii.gz")',
				comment: 'CT in Hounsfield units and its voxel spacing'
			};
			if (card.family === 'nnfoundation')
				return {
					lines: [read, { code: 'result = model(ct)', comment: 'already at the card\u2019s spacing' }],
					result: ''
				};
			if (card.family === 'nninteractive')
				return {
					lines: [
						read,
						{
							code: 'result = model(ct, point=(60, 200, 256))',
							comment: 'a click in voxels (z, y, x); or box=, scribble='
						}
					],
					result: ''
				};
			return { lines: [read, { code: 'result = model(ct, meta=meta)' }], result: '' };
		}
		case 'detection':
			return {
				lines: ['grounding_dino', 'owlv2'].includes(card.family)
					? one('"photo.jpg", text=["a cat", "a dog"]', 'what to look for')
					: one('"photo.jpg", score_threshold=0.5'),
				result: ''
			};
		default:
			return { lines: one('"photo.jpg"'), result: '' };
	}
}

/** The quickstart as lines of code with their comments. `pkg` is the task package, `id` the checkpoint. */
export function quickstart(card: CardLike, pkg: string, id: string): Line[] {
	const { lines, result } = call(card, id);
	const known = card.outputs.filter((o) => !o.extra).map((o) => o.name);
	const sam = card.task === 'promptable_segmentation' && known.includes('pred_masks');
	const main = result && (known.includes(result) || sam || result === 'labels') ? result : (known[0] ?? 'backend');
	const fields = [main, ...(sam ? ['iou_scores', 'pred_masks'] : known).filter((n) => n !== main)];
	const np = fields.find(
		(n) => !['texts', 'gaussians', 'hidden_states', ...(card.task === 'volume' ? ['features'] : [])].includes(n)
	);
	const out: Line[] = [
		{ code: `from fastforks import ${pkg}` },
		{ code: '' },
		{ code: `model = ${pkg}.load("${id}")`, comment: 'fastest backend that runs here' },
		...lines,
		{ code: '' },
		{ code: `# result fields: ${fields.join(', ')}` },
		{
			code: `${main} = result.${main}`,
			comment:
				main === 'texts'
					? 'list of strings'
					: card.task === 'volume' && main === 'features'
						? 'tuple of tensors, finest first'
						: 'a torch tensor'
		},
		{ code: 'arrays = result.numpy()', comment: `the tensor fields as NumPy arrays${np ? `: arrays["${np}"]` : ''}` },
		{ code: 'result.backend', comment: 'what ran: mode, device, dtype' }
	];
	return out;
}

/** A few lines on how to run the model differently: backend, precision, the card's own options. */
export function runOptions(card: CardLike, pkg: string, id: string): { label: string; code: string }[] {
	const rows: { label: string; code: string }[] = [];
	if (card.modes.length > 1)
		rows.push({
			label: 'Backend',
			code: `${pkg}.load("${id}", mode="${card.modes.includes('kernels') ? 'kernels' : 'portable'}")  # or "portable", "auto" (default)`
		});
	rows.push({
		label: 'Precision',
		code: `${pkg}.load("${id}", dtype="float32")  # full precision: slower, portable only`
	});
	const opts = [...card.options]
		.sort((a, b) => Number(a.effect === 'speed') - Number(b.effect === 'speed'))
		.slice(0, 4);
	if (opts.length)
		rows.push({
			label: 'Options',
			code: `${pkg}.load("${id}", options={${opts.map((o) => `"${o.name}": ${fmtDefault(o.default)}`).join(', ')}})`
		});
	return rows;
}
