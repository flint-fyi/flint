import "../../kits/grid/kit.js";

// The metal warms where the pointer rests: a hotter copy of the picture, seen through one soft round window.
const metal = document.querySelector(".metal");
const window_ = metal?.querySelector(".heat");
if (window_ && !globalThis.gallery.reduced && matchMedia("(hover: hover)").matches) {
	const picture = window_.firstElementChild;
	const area = metal.parentElement;
	let [x, y, targetX, targetY, last] = [0, 0, 0, 0, 0];
	let frame = 0;
	let wait = 0;
	let cooled = -Infinity;
	let bounds;

	const place = () => {
		window_.style.transform = `translate(${x}px, ${y}px)`;
		picture.style.transform = `translate(${-x}px, ${-y}px)`;
	};
	const step = (now) => {
		const share = 1 - Math.exp(-Math.min(64, now - last) / 600);
		last = now;
		x += (targetX - x) * share;
		y += (targetY - y) * share;
		place();
		frame = Math.hypot(targetX - x, targetY - y) > 0.4 ? requestAnimationFrame(step) : 0;
	};
	area.addEventListener("pointerenter", () => {
		bounds = undefined;
	});
	const cool = () => {
		clearTimeout(wait);
		wait = 0;
		if (area.dataset.warm !== undefined) {
			cooled = performance.now();
			delete area.dataset.warm;
		}
	};
	area.addEventListener("pointermove", (event) => {
		// Over the panel, it cools where it was.
		if (event.target.closest(".sheet")) {
			cool();
			return;
		}
		bounds ??= { left: metal.getBoundingClientRect().left + scrollX, top: metal.getBoundingClientRect().top + scrollY };
		targetX = event.pageX - bounds.left;
		targetY = event.pageY - bounds.top;
		if (area.dataset.warm === undefined) {
			wait ||= setTimeout(() => {
				wait = 0;
				area.dataset.warm = "";
			}, 250);
			// While it's still fading out, it travels rather than jumps.
			if (performance.now() - cooled > 1400) {
				[x, y] = [targetX, targetY];
				place();
				return;
			}
		}
		if (!frame) {
			last = performance.now();
			frame = requestAnimationFrame(step);
		}
	});
	area.addEventListener("pointerleave", cool);
}
