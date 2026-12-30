import { animate, hash, plugin, underlineReports } from "../../kits/render/kit.mjs";
import { cell, dots, drawPicture, place, thresholds } from "./dither.js";

const { mode, reduced } = globalThis.gallery;
const root = document.documentElement;
const color = (name) => getComputedStyle(root).getPropertyValue(name).trim();
const ink = color("--dots");

// How each plugin's dots fade: u and v go from 0 to 1 across and down, and x and y count dots.
const wave = (value) => 0.5 + 0.5 * Math.sin(value);
const fades = {
	astro: ({ u, x, y }) => 1 - u * 1.1 - 0.35 * wave((x + y * 3) / 9),
	browser: ({ u, v, x }) => 1.05 - Math.hypot(((x % 48) - 14) / 24, v * 2 - 1) - u * 0.55,
	changesets: ({ u, x }) => (1 - u) * (1 - (x % 32) / 40),
	css: ({ u, v, x }) => 1.1 - u - 0.7 * Math.abs(v - 0.5 - 0.4 * Math.sin(x / 11)),
	flint: ({ u, v, x }) => 1.15 - u - 0.9 * Math.abs(v - 0.5 - 0.32 * Math.sin(x / 5)),
	json: ({ u, v }) => 1 - u - 0.6 * Math.abs(v - 0.5) * 2 + 0.15,
	jsx: ({ u, x, y }) => 1 - u * 1.05 - 0.45 * (((x + Math.abs(y - 12) * 1.5) % 36) / 36),
	md: ({ u, y }) => (y % 8 < 5 ? 1 - u * (0.8 + 0.7 * wave(Math.floor(y / 8) * 2.4)) : 0),
	node: ({ u, x, y }) => 1.05 - u - 0.6 * wave(x / 6) * wave(y / 4),
	"package-json": ({ u, x, y }) => 1 - u - 0.35 * ((Math.floor(x / 12) + Math.floor(y / 8)) % 2),
	performance: ({ u, v }) => 1 - u - v * 0.5,
	spelling: ({ u, x }) => 1 - u - 0.4 * wave(x / 14 + Math.sin(x / 37) * 3),
	svelte: ({ u, v, x }) => 1.1 - u - 0.6 * wave(x / 13 + v * 5),
	ts: ({ u, v }) => 1.08 - u * 1.08 - v * 0.42,
	vitest: ({ u, v, x }) => 1 - u - Math.max(0, v - 0.2 - 0.8 * ((x * 7) % 19 > 9 ? 1 - u : 0.4)),
	vue: ({ u, v, x }) => 1.1 - u - 0.8 * Math.abs(v - Math.abs(((x / 40) % 1) * 2 - 1)),
	yaml: ({ u, v, x }) => (v > (Math.floor(x / 20) % 4) / 5 ? 1 - u : 0),
};
const plain = ({ u, v }) => 1 - u * 1.15 - (1 - v) * 0.3;

function fade(canvas, name, width, height, across = width) {
	canvas.width = Math.max(1, Math.round(width / cell));
	canvas.height = Math.round(height / cell);
	canvas.style.width = `${canvas.width * cell}px`;
	canvas.style.height = `${canvas.height * cell}px`;
	const tone = (Object.hasOwn(fades, name) && fades[name]) || plain;
	const columns = across / cell;
	const shift = name ? hash(name) % 7 : 0;
	dots(canvas, ink, (x, y) => tone({ u: x / columns, v: (y + 0.5) / canvas.height, x: x + shift, y }));
	canvas.dataset.drawn = "";
}

function addBand() {
	const panel = document.querySelector(":root:not([data-has-hero]) main > .content-panel");
	if (!panel) {
		return;
	}
	const canvas = document.createElement("canvas");
	canvas.className = "d-band";
	canvas.setAttribute("aria-hidden", "true");
	panel.append(canvas);
	const measure = () => {
		const style = getComputedStyle(panel);
		return [panel.clientWidth - 2 * Number.parseFloat(style.paddingInlineStart), Number.parseFloat(style.paddingBlockEnd) - 28];
	};
	let last;
	new ResizeObserver(() => {
		const [width, height] = measure();
		if (width !== last) {
			last = width;
			fade(canvas, plugin, width, height);
		}
	}).observe(panel);
}

function addBars() {
	const bars = [...document.querySelectorAll(".d-bar canvas")];
	if (!bars.length) {
		return;
	}
	const most = Math.max(...bars.map(({ dataset }) => Number(dataset.count)));
	const draw = () => {
		const width = bars[0].parentElement.clientWidth;
		for (const canvas of bars) {
			const own = Math.max(cell, (width * canvas.dataset.count) / most);
			fade(canvas, canvas.dataset.plugin, own, 24, own * 1.6);
		}
	};
	draw();
	let last = innerWidth;
	addEventListener("resize", () => {
		if (last !== innerWidth) {
			last = innerWidth;
			draw();
		}
	});
}

const reach = 250;

async function addPicture() {
	const box = document.querySelector(".d-picture");
	if (!box) {
		return;
	}
	const [canvas] = box.children;
	const image = new Image();
	image.src = new URL(`tone-${mode}.webp`, import.meta.url);
	await image.decode();
	let size;
	let spot;
	let tones;
	// The dots thin out toward the words, so nothing is printed behind them.
	const words = [...document.querySelector(".k-hero .k-copy").children].slice(1);
	let clear;
	const paint = () => {
		const [width, height] = [box.clientWidth, box.clientHeight];
		if (size?.width === width && size.height === height) {
			return;
		}
		size = { height, width };
		spot = place(width, height, image);
		const bounds = box.getBoundingClientRect();
		const rects = words.map((element) => element.getBoundingClientRect());
		const wide = rects.slice(0, 2);
		const [left, right, top, bottom] = [
			Math.min(...wide.map((rect) => rect.left)) - bounds.left,
			Math.max(...wide.map((rect) => rect.right)) - bounds.left,
			rects[0].top - bounds.top,
			rects.at(-1).bottom - bounds.top,
		];
		const title = document.createRange();
		title.selectNodeContents(document.querySelector(".k-hero h1"));
		const boxes = [
			{ bottom, left, reach: 110, right, top },
			...[...title.getClientRects()].map((line) => ({
				bottom: line.bottom - bounds.top,
				left: line.left - bounds.left,
				reach: 56,
				right: line.right - bounds.left,
				top: line.top - bounds.top,
			})),
		];
		clear = (x, y) => {
			let least = 1;
			for (const item of boxes) {
				const across = x < item.left ? item.left - x : x > item.right ? x - item.right : 0;
				const down = y < item.top ? item.top - y : y > item.bottom ? y - item.bottom : 0;
				const far = item.reach + 12;
				if (across >= far || down >= far) {
					continue;
				}
				const part = Math.min(1, Math.max(0, (Math.sqrt(across * across + down * down) - 12) / item.reach));
				least = Math.min(least, part * part * (3 - 2 * part));
			}
			return least;
		};
		drawPicture(canvas, image, { ...size, clear, ink, mode, spot });
		canvas.dataset.drawn = "";
		tones = undefined;
	};
	paint();
	let waiting;
	new ResizeObserver(() => {
		clearTimeout(waiting);
		waiting = setTimeout(paint, 60);
	}).observe(box);
	if (reduced || !matchMedia("(hover: hover)").matches) {
		return;
	}

	// Around the pointer the same picture is drawn again with smaller dots, and at the middle with none.
	const lens = document.createElement("canvas");
	lens.className = "d-lens";
	lens.width = lens.height = reach * 2;
	box.append(lens);
	const pen = lens.getContext("2d");
	const parts = [1, 3, 5].map((at) => [Number.parseInt(color("--page").slice(at, at + 2), 16), Number.parseInt(ink.slice(at, at + 2), 16)]);
	const shades = Uint32Array.from({ length: 256 }, (_, tone) => {
		const [red, green, blue] = parts.map(([from, to]) => Math.round(from + ((to - from) * tone) / 255));
		return ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
	});
	const output = pen.createImageData(lens.width, lens.height);
	const pixels = new Uint32Array(output.data.buffer);
	const limits = thresholds.map((threshold) => threshold * 255);
	const readTones = () => {
		const full = document.createElement("canvas");
		full.width = size.width;
		full.height = size.height;
		const reader = full.getContext("2d", { willReadFrequently: true });
		reader.imageSmoothingQuality = "high";
		reader.drawImage(image, spot.x, spot.y, spot.w, spot.h);
		const { data } = reader.getImageData(0, 0, size.width, size.height);
		tones = new Uint8Array(size.width * size.height);
		for (let y = 0, at = 0; y < size.height; y += 1) {
			for (let x = 0; x < size.width; x += 1, at += 1) {
				tones[at] = (mode === "light" ? 255 - data[at * 4] : data[at * 4]) * clear(x, y);
			}
		}
	};
	const block = 6;
	const paintLens = (centerX, centerY, amount) => {
		const left = Math.round((centerX - reach) / block) * block;
		const top = Math.round((centerY - reach) / block) * block;
		pixels.fill(0);
		const { height, width } = size;
		for (let by = 0; by < reach * 2; by += block) {
			for (let bx = 0; bx < reach * 2; bx += block) {
				const column = (left + bx) / block;
				const row = (top + by) / block;
				const away = Math.hypot(left + bx + 3 - centerX, top + by + 3 - centerY) + (thresholds[(row & 7) * 8 + (column & 7)] - 0.5) * 56;
				const near = amount * (reach - 30) - away;
				if (near <= 0) {
					continue;
				}
				const dot = near < 50 ? 2 : near < 100 ? 1 : 0;
				for (let y = Math.max(0, -top - by); y < block && by + y < reach * 2; y += 1) {
					const pageY = top + by + y;
					if (pageY >= height) {
						break;
					}
					for (let x = Math.max(0, -left - bx); x < block && bx + x < reach * 2; x += 1) {
						const pageX = left + bx + x;
						if (pageX >= width) {
							break;
						}
						const at = (by + y) * reach * 2 + bx + x;
						if (dot) {
							const [cellX, cellY] = [Math.floor(pageX / dot), Math.floor(pageY / dot)];
							pixels[at] = shades[tones[cellY * dot * width + cellX * dot] > limits[(cellY & 7) * 8 + (cellX & 7)] ? 255 : 0];
						} else {
							pixels[at] = shades[tones[pageY * width + pageX]];
						}
					}
				}
			}
		}
		pen.putImageData(output, 0, 0);
		lens.style.transform = `translate(${left}px, ${top}px)`;
	};

	const now = { amount: 0, x: 0, y: 0 };
	const goal = { amount: 0, x: 0, y: 0 };
	const run = animate((seconds) => {
		const step = seconds / (goal.amount > now.amount ? 1.1 : 0.9);
		now.amount += Math.max(-step, Math.min(step, goal.amount - now.amount));
		const follow = 1 - Math.exp(-seconds * 7);
		now.x += (goal.x - now.x) * follow;
		now.y += (goal.y - now.y) * follow;
		if (now.amount === 0) {
			delete lens.dataset.drawn;
			return false;
		}
		tones ?? readTones();
		paintLens(now.x, now.y, now.amount * now.amount * (3 - 2 * now.amount));
		lens.dataset.drawn = "";
		return now.amount !== goal.amount || Math.hypot(goal.x - now.x, goal.y - now.y) > 0.5;
	});
	const hero = box.parentElement;
	let entering;
	const leave = () => {
		clearTimeout(entering);
		entering = undefined;
		goal.amount = 0;
		run();
	};
	hero.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch") {
			return;
		}
		const bounds = box.getBoundingClientRect();
		goal.x = event.clientX - bounds.left;
		goal.y = event.clientY - bounds.top;
		if (goal.amount) {
			run();
			return;
		}
		entering ??= setTimeout(() => {
			entering = undefined;
			if (now.amount === 0) {
				now.x = goal.x;
				now.y = goal.y;
			}
			goal.amount = 1;
			run();
		}, 220);
	}, { passive: true });
	hero.addEventListener("pointerleave", leave);
}

addBand();
addBars();
addPicture();
underlineReports();
