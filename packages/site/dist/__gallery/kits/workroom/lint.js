// Fluff that drifts in and settles by the pointer once it rests, and gets swept into the logo.
// Clumps are pictures moved by the browser's own animations, so nothing runs while nothing moves.
import { random } from "./noise.js";

const sizes = [[180, 150], [190, 115], [160, 160], [125, 100], [105, 85]];
const crowd = 26;
const perSpot = 7;
const speed = 62;

// Everything to stay clear of within an area of the page: lines of text, and anything that's looked at or clicked.
const solid = "img, svg:not(.fuzz, .t-sheet), canvas, input, select, button, textarea, iframe, video, .sl-link-button, .expressive-code, .install-command, .monaco-editor, [role='tab']";
function obstacles(area) {
	const found = [];
	const range = document.createRange();
	const visit = (element) => {
		if (element.closest(".fluff, .t-sheet, .fuzz, script, style, dialog")) {
			return;
		}
		if (element.matches(solid)) {
			found.push(element.getBoundingClientRect());
			return;
		}
		for (const child of element.childNodes) {
			if (child.nodeType === Node.TEXT_NODE && child.data.trim()) {
				range.selectNodeContents(child);
				found.push(...range.getClientRects());
			} else if (child.nodeType === Node.ELEMENT_NODE) {
				const box = child.getBoundingClientRect();
				// Text that's only for screen readers spills out of a box a pixel wide.
				const unseen = box.width > 0 && box.width < 3;
				if (!unseen && box.bottom >= area.top && box.top <= area.bottom && getComputedStyle(child).visibility !== "hidden") {
					visit(child);
				}
			}
		}
	};
	visit(document.querySelector(".page") ?? document.body);
	return found.filter((box) => box.width > 1 && box.bottom >= area.top && box.top <= area.bottom).map(({ bottom, left, right, top }) => ({ bottom: bottom + scrollY, left: left + scrollX, right: right + scrollX, top: top + scrollY }));
}

const clear = (boxes, x, y, width, height, gap = 15) =>
	boxes.every((box) => {
		// The clump is round, so the corners of its box don't count.
		const across = Math.max(box.left - x, 0, x - box.right) / (width / 2 + gap);
		const down = Math.max(box.top - y, 0, y - box.bottom) / (height / 2 + gap);
		return across ** 2 + down ** 2 > 1;
	});

export function lint({ clean = false, folder, mode, reduced, still = [] }) {
	const layer = Object.assign(document.createElement("div"), { className: "fluff" });
	layer.setAttribute("aria-hidden", "true");
	document.body.append(layer);
	const next = random(94);
	const clumps = [];
	const logo = document.querySelector(".site-title");
	const button = Object.assign(document.createElement("button"), { className: "clean-up", hidden: true, textContent: "Clean up", type: "button" });
	logo.after(button);
	const status = Object.assign(document.createElement("p"), { className: "sr-only" });
	status.setAttribute("role", "status");
	button.after(status);

	const place = ({ angle, scale, x, y }) => `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${angle}deg) scale(${scale})`;
	function add(kind, spot, loose) {
		const [width, height] = sizes[kind];
		const image = Object.assign(new Image(width, height), { alt: "", decoding: "async", src: `${folder}fluff-${kind + 1}-${mode}.webp` });
		image.style.transform = place(spot);
		const clump = { ...spot, height: height * spot.scale, image, loose, width: width * spot.scale };
		clumps.push(clump);
		layer.append(image);
		button.hidden = false;
		return clump;
	}

	// The nearest place to a point where a clump fits, going round it in widening rings. Later ones pile a little onto earlier ones.
	function fit(boxes, x, y, area, { near = 34, far = 330 } = {}) {
		const order = [0, 1, 2, 3, 4].map((kind) => ({ kind, scale: 0.72 + next() * 0.34 })).sort((a, b) => a.scale * sizes[a.kind][0] - b.scale * sizes[b.kind][0]);
		const start = Math.floor(next() * 5);
		for (const { kind, scale } of [...order.slice(start), ...order.slice(0, start).reverse()]) {
			const [width, height] = sizes[kind].map((size) => size * scale * 0.8);
			const turn = next() * Math.PI * 2;
			for (let reach = near + width / 3; reach < far; reach += 22) {
				const steps = Math.ceil(reach / 9);
				for (let step = 0; step < steps; step += 1) {
					const at = turn + (step / steps) * Math.PI * 2;
					const [toX, toY] = [x + Math.cos(at) * reach, y + Math.sin(at) * reach];
					const inside = toX - width / 2 > area.left && toX + width / 2 < area.right && toY - height / 2 > area.top && toY + height / 2 < area.bottom;
					if (inside && clear(boxes, toX, toY, width, height) && clumps.every((other) => Math.hypot(other.x - toX, other.y - toY) > (other.width + width) * 0.3)) {
						return { kind, spot: { angle: (next() - 0.5) * 70, scale, x: toX, y: toY } };
					}
				}
			}
		}
	}

	// The way in that passes over the fewest words.
	function wayIn(boxes, { x, y }) {
		const [left, right, top, bottom] = [scrollX - 110, scrollX + innerWidth + 110, scrollY - 110, scrollY + innerHeight + 110];
		const starts = [-260, -120, 0, 120, 260].flatMap((shift) => [[left, y + shift], [right, y + shift], [x + shift, top], [x + shift, bottom]]);
		return starts
			.map(([fromX, fromY]) => {
				let words = 0;
				for (let step = 1; step < 16; step += 1) {
					words += clear(boxes, fromX + ((x - fromX) * step) / 16, fromY + ((y - fromY) * step) / 16, 70, 60, 0) ? 0 : 1;
				}
				return { cost: words * 190 + Math.hypot(fromX - x, fromY - y) + next() * 120, from: [fromX, fromY] };
			})
			.sort((a, b) => a.cost - b.cost)[0].from;
	}

	function drift(clump, [fromX, fromY]) {
		const { angle, image, scale, x, y } = clump;
		const length = Math.hypot(x - fromX, y - fromY);
		const across = [-(y - fromY) / length, (x - fromX) / length];
		const sway = (14 + next() * 26) * (next() < 0.5 ? -1 : 1);
		const spin = (50 + next() * 70) * (next() < 0.5 ? -1 : 1);
		const waves = Math.max(1, Math.round(length / 420));
		const steps = 28;
		// Slows down as it lands, with no change of pace on the way.
		const frames = Array.from({ length: steps + 1 }, (_, index) => {
			const time = index / steps;
			const share = 1 - (1 - time) ** 1.9;
			const side = Math.sin(share * Math.PI * waves) * sway * (1 - share * 0.4);
			return { transform: place({ angle: angle - spin * (1 - share), scale: scale * (1 + 0.16 * (1 - share)), x: fromX + (x - fromX) * share + across[0] * side, y: fromY + (y - fromY) * share + across[1] * side }) };
		});
		image.animate(frames, { duration: Math.min(15000, Math.max(5000, (length / speed) * 1000 * 1.35)) });
	}

	// Still clumps, there from the start, wherever the page has room for them.
	let anchors = clean ? [] : still;
	function settle() {
		for (const clump of clumps.splice(0)) {
			clump.image.remove();
		}
		button.hidden = true;
		const page = { bottom: document.documentElement.scrollHeight - 4, left: 4, right: document.documentElement.clientWidth - 4, top: 70 };
		for (const anchor of anchors) {
			const point = anchor();
			if (!point) {
				continue;
			}
			const [x, y, kind, scale, angle = 0] = point;
			const [width, height] = sizes[kind].map((size) => size * scale * 0.84);
			const boxes = obstacles({ bottom: y + height - scrollY, top: y - height - scrollY });
			if (y + height / 2 < page.bottom && clear(boxes, x, y, width, height, 10)) {
				add(kind, { angle, scale, x, y }, false);
			}
		}
	}

	let resting;
	let quietUntil = 0;
	let pointer;
	function gather() {
		if (!pointer || document.hidden || document.querySelector("dialog[open]")) {
			return;
		}
		const x = pointer.x + scrollX;
		const y = pointer.y + scrollY;
		const wait = quietUntil - performance.now();
		if (wait > 0) {
			resting = setTimeout(gather, wait);
			return;
		}
		if (clumps.filter((clump) => clump.loose && Math.hypot(clump.x - x, clump.y - y) < 360).length >= perSpot) {
			return;
		}
		const area = { bottom: scrollY + innerHeight - 6, left: scrollX + 6, right: scrollX + document.documentElement.clientWidth - 6, top: scrollY + 72 };
		const boxes = obstacles({ bottom: innerHeight, top: 0 });
		const found = fit(boxes, x, y, area);
		if (found) {
			const loose = clumps.filter((clump) => clump.loose);
			if (loose.length >= crowd) {
				const far = loose.sort((a, b) => Math.hypot(b.x - x, b.y - y) - Math.hypot(a.x - x, a.y - y))[0];
				clumps.splice(clumps.indexOf(far), 1);
				far.image.animate({ opacity: 0 }, { duration: 1200, easing: "ease-in-out" }).finished.then(() => far.image.remove(), () => undefined);
			}
			drift(add(found.kind, found.spot, true), wayIn(boxes, found.spot));
		}
		resting = setTimeout(gather, 1300 + next() * 900);
	}
	function rest(event) {
		if (pointer && resting && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 7) {
			return;
		}
		pointer = { x: event.clientX, y: event.clientY };
		clearTimeout(resting);
		resting = setTimeout(gather, 700);
	}
	const leave = () => {
		pointer = undefined;
		clearTimeout(resting);
	};
	if (!reduced) {
		addEventListener("pointermove", rest, { passive: true });
		addEventListener("pointerdown", rest, { passive: true });
		// The same place in the window is another place on the page once it scrolls.
		addEventListener("scroll", () => pointer && (clearTimeout(resting), (resting = setTimeout(gather, 900))), { passive: true });
		document.documentElement.addEventListener("pointerleave", (event) => event.pointerType !== "touch" && leave());
		document.addEventListener("visibilitychange", () => document.hidden && leave());
	}

	function sweep() {
		quietUntil = performance.now() + 15000;
		anchors = [];
		button.hidden = true;
		status.textContent = "All the fluff is gone.";
		const mark = logo.querySelector("img").getBoundingClientRect();
		const [toX, toY] = [mark.left + mark.width / 2 + scrollX, mark.top + mark.height / 2 + scrollY];
		const swept = clumps.splice(0);
		if (reduced) {
			swept.forEach(({ image }) => image.remove());
			return;
		}
		layer.classList.add("sweeping");
		const seen = [];
		for (const clump of swept) {
			const box = clump.image.getBoundingClientRect();
			if (box.bottom < 0 || box.top > innerHeight) {
				clump.image.remove();
				continue;
			}
			seen.push({ away: Math.hypot(box.left + box.width / 2 + scrollX - toX, box.top + box.height / 2 + scrollY - toY), from: getComputedStyle(clump.image).transform, image: clump.image, x: box.left + box.width / 2 + scrollX, y: box.top + box.height / 2 + scrollY });
		}
		seen.sort((a, b) => a.away - b.away);
		const moves = seen.map(({ from, image, x, y }, index) => {
			image.getAnimations().forEach((animation) => animation.cancel());
			const matrix = new DOMMatrix(from);
			const steps = Array.from({ length: 13 }, (_, step) => {
				const share = step / 12;
				const [offX, offY] = [(toX - x) * share, (toY - y) * share + Math.sin(share * Math.PI) * 46];
				return { opacity: share < 0.8 ? 1 : (1 - share) * 5, transform: `translate(${offX}px, ${offY}px) ${matrix} rotate(${share * 150}deg) scale(${1 - share * 0.82})` };
			});
			return image.animate(steps, { delay: Math.min(index * 70, 700), duration: 1150, easing: "cubic-bezier(0.5, 0, 0.35, 1)", fill: "both" }).finished.then(() => image.remove(), () => image.remove());
		});
		Promise.all(moves).then(() => layer.classList.remove("sweeping"));
	}

	button.addEventListener("click", () => {
		sweep();
		logo.focus({ focusVisible: false, preventScroll: true });
	});
	logo.addEventListener("click", (event) => {
		if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
			return;
		}
		if (globalThis.gallery.pagePath !== "/") {
			sessionStorage.setItem("lint-trap-clean", "yes");
		} else if (clumps.length > 0) {
			event.preventDefault();
			sweep();
		}
	});

	return { settle };
}
