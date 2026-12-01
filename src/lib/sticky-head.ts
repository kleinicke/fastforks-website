/**
 * A wide table in its own horizontal scroll box, with its header kept under the site header while the page scrolls.
 * The box scrolls sideways only, so the page itself never moves sideways. While the real header is scrolled out of
 * view, a copy of it is shown fixed under the site header, scrolled to the same position as the table. A click on
 * the copy clicks the real header button, so sorting works from either.
 */
export function stickyHead(box: HTMLElement) {
	const table = box.querySelector('table');
	if (!table) return { destroy() {} };

	const clone = document.createElement('div');
	clone.className = 'hclone';
	clone.hidden = true;
	box.append(clone);

	let frame = 0;
	const update = () => {
		frame = 0;
		const head = table.tHead;
		const first = table.tBodies[0]?.rows[0];
		if (!head || !first) return;
		const siteH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-h')) || 0;
		const boxRect = box.getBoundingClientRect();
		const headRect = head.getBoundingClientRect();
		const show = headRect.top < siteH && boxRect.bottom > siteH + headRect.height;
		clone.hidden = !show;
		if (!show) return;
		// Column widths from the first body row, so the copy lines up with the table under it (fixed layout).
		const cols = [...first.cells].map((c) => c.getBoundingClientRect().width);
		const copy = document.createElement('table');
		copy.className = table.className;
		copy.style.width = `${table.getBoundingClientRect().width}px`;
		copy.style.tableLayout = 'fixed';
		copy.innerHTML = `<colgroup>${cols.map((w) => `<col style="width:${w}px">`).join('')}</colgroup>`;
		copy.append(head.cloneNode(true));
		clone.replaceChildren(copy);
		clone.style.top = `${siteH}px`;
		clone.style.left = `${boxRect.left + box.clientLeft}px`;
		clone.style.width = `${box.clientWidth}px`;
		clone.scrollLeft = box.scrollLeft;
	};
	const schedule = () => {
		if (!frame) frame = requestAnimationFrame(update);
	};
	const onBoxScroll = () => {
		clone.scrollLeft = box.scrollLeft;
	};
	const onClick = (e: MouseEvent) => {
		const button = (e.target as Element).closest('button');
		if (!button) return;
		const i = [...clone.querySelectorAll('button')].indexOf(button);
		table.tHead?.querySelectorAll('button')[i]?.click();
		schedule();
	};
	// Sideways wheel or trackpad movement over the copy moves the table, as over the table itself.
	const onWheel = (e: WheelEvent) => {
		if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
		e.preventDefault();
		box.scrollLeft += e.deltaX;
	};

	const resize = new ResizeObserver(schedule);
	resize.observe(box);
	window.addEventListener('scroll', schedule, { passive: true });
	window.addEventListener('resize', schedule);
	box.addEventListener('scroll', onBoxScroll, { passive: true });
	clone.addEventListener('click', onClick);
	clone.addEventListener('wheel', onWheel, { passive: false });
	update();

	return {
		destroy() {
			cancelAnimationFrame(frame);
			resize.disconnect();
			window.removeEventListener('scroll', schedule);
			window.removeEventListener('resize', schedule);
			box.removeEventListener('scroll', onBoxScroll);
			clone.remove();
		}
	};
}
