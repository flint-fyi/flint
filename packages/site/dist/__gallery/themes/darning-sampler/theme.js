import { piece } from "/__gallery/kits/cloth/darn.mjs";
import { openExamples } from "/__gallery/kits/cloth/examples.mjs";
import { cells, columns, fill, rows, stringWidth } from "/__gallery/kits/cloth/flame-darn.mjs";
import { breakNames, fitName } from "/__gallery/kits/cloth/names.mjs";
import { plugins } from "/__gallery/kits/cloth/plugins.mjs";

const root = document.documentElement;
const { mode, pagePath, reduced } = globalThis.gallery;
const art = (name) => new URL(`./art/${name}.webp`, import.meta.url).href;
const imageOf = (name, className) => {
	const image = Object.assign(new Image(), { alt: "", className, src: art(name) });
	image.setAttribute("aria-hidden", "true");
	return image;
};

// Each plugin has its own darn, which stands beside its rules and mends their examples.
const slug = /^\/rules\/([^/]+)\//.exec(pagePath)?.[1];
const plugin = plugins.find((entry) => entry.slug === slug);
const darn = `darn-${plugin?.slug ?? "flint"}`;
const title = document.querySelector(".content-panel h1#_top:not(.flint-display)");
const content = document.querySelector(".sl-markdown-content:has(> .details)");
const details = document.querySelector(".sl-markdown-content > .details");
const contents = document.querySelector(".right-sidebar-panel .sl-container");

try {
	breakNames('main h1:not(.flint-display), [class*="_rulesTable_"] code a');
	if (title) {
		fitName(title, 0.56, details ? 68 : 56);
	}
	if (details && contents) {
		const wide = matchMedia("(width >= 72rem)");
		const lede = details.previousElementSibling;
		const label = document.createElement("div");
		label.className = "label";
		label.append(imageOf(darn, "label-darn"));
		const place = () => {
			if (wide.matches) {
				contents.prepend(label);
				label.append(details);
			} else {
				lede.after(details);
				title.before(label);
			}
		};
		place();
		wide.addEventListener("change", place);

		for (const [index, { sides }] of openExamples(content).entries()) {
			const [incorrect, correct] = sides;
			const hole = imageOf(`hole-${mode}`, "corner");
			hole.style.setProperty("--turn", `${(index % 4) * 90}deg`);
			incorrect.panel.append(hole);
			correct.panel.append(imageOf(darn, "corner"));
		}
	} else if (plugin && title && /^\/rules\/[^/]+\/$/.test(pagePath)) {
		const logo = document.querySelector(".plugin-top-main svg");
		logo?.replaceWith(imageOf(darn, "plugin-darn"));
	}
	for (const card of document.querySelectorAll('[class*="_pluginCard_"]')) {
		const name = /\/rules\/([^/]+)\//.exec(card.querySelector("a")?.getAttribute("href"))?.[1];
		if (plugins.some((entry) => entry.slug === name)) {
			card.querySelector("svg")?.replaceWith(imageOf(`darn-${name}`, "card-darn"));
		}
	}
} finally {
	root.setAttribute("data-ready-darning-sampler", "");
}

// Rest on the hole and blue thread is woven in from there, row by row. Leave, and it's drawn back out.
const hole = document.querySelector(".hole");
if (hole && !reduced && matchMedia("(hover: hover)").matches) {
	const pitch = 15;
	const string = mode === "light" ? "#dfe3ea" : "#8b929e";
	const thin = pitch * stringWidth;
	const lines = cells.map((line) => line.flatMap((color, column) => (color === "strung" ? [column] : [])));
	const progress = new Float32Array(rows);
	const drawn = new Int16Array(rows);
	let context;
	let center;
	let pointer;
	let entered = 0;
	let last = 0;
	let reach = 0;
	let running = false;

	const drawRow = (row) => {
		const line = lines[row];
		const count = Math.round(progress[row] * line.length);
		if (count === drawn[row]) {
			return;
		}
		// Every other row is woven back the other way.
		const at = (index) => line[row % 2 ? line.length - 1 - index : index];
		for (let index = Math.min(count, drawn[row]); index < drawn[row]; index += 1) {
			context.clearRect(at(index) * pitch - 1, row * pitch, pitch + 2, pitch);
		}
		for (let index = drawn[row]; index < count; index += 1) {
			const column = at(index);
			const x = column * pitch;
			piece(context, x - 1, row * pitch + 0.75, pitch + 2, pitch * 0.9, fill, false);
			if (column % 2 === 0 && (column / 2 + row) % 2 === 0) {
				piece(context, x + pitch / 2 - thin / 2, row * pitch, pitch, thin, string, true);
			}
		}
		drawn[row] = count;
	};
	const frame = (now) => {
		const elapsed = Math.min(0.05, (now - last) / 1000);
		last = now;
		const linger = pointer === undefined ? 0 : Math.max(0, now - entered - 300) / 1000;
		if (pointer !== undefined) {
			center += Math.max(-10 * elapsed, Math.min(10 * elapsed, pointer - center));
		}
		const goal = pointer === undefined || linger === 0 ? 0 : rows;
		const speed = goal ? 6 * Math.min(1, 0.3 + linger / 1.5) : 9;
		// No further than the whole hole, so leaving starts to draw it back at once.
		reach = Math.min(reach, Math.max(center, rows - center) + 6);
		const before = reach;
		reach = goal > reach ? reach + speed * elapsed : Math.max(0, reach - speed * elapsed);
		const limit = Math.max(center, rows - center) + 6;
		let moving = pointer === undefined ? reach > 0 : Math.min(reach, limit) !== Math.min(before, limit) || linger < 1 || Math.abs(pointer - center) > 0.05;
		for (let row = 0; row < rows; row += 1) {
			const target = Math.max(0, Math.min(1, (reach - Math.abs(row - center)) / 6));
			const change = Math.max(-1.1 * elapsed, Math.min(1.1 * elapsed, target - progress[row]));
			if (change !== 0) {
				progress[row] += change;
				moving = true;
			}
			drawRow(row);
		}
		running = moving && !document.hidden;
		if (running) {
			requestAnimationFrame(frame);
		}
	};
	const start = () => {
		if (!running) {
			running = true;
			last = performance.now();
			requestAnimationFrame(frame);
		}
	};
	const track = (event) => {
		const box = hole.getBoundingClientRect();
		pointer = ((event.clientY - box.top) / box.height) * rows;
	};
	hole.addEventListener("pointerenter", (event) => {
		if (!context) {
			const canvas = Object.assign(document.createElement("canvas"), { height: rows * pitch, width: columns * pitch });
			context = canvas.getContext("2d");
			hole.append(canvas);
		}
		track(event);
		if (reach === 0) {
			center = pointer;
		}
		entered = performance.now();
		start();
	});
	hole.addEventListener("pointermove", (event) => {
		track(event);
		start();
	});
	hole.addEventListener("pointerleave", () => {
		pointer = undefined;
		start();
	});
}
