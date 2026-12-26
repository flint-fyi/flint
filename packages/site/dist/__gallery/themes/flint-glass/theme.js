import { animate, glide, underlineReports } from "../../kits/optics/kit.mjs";

const { reduced } = globalThis.gallery;
const root = document.documentElement;
underlineReports();

const stops = getComputedStyle(root).getPropertyValue("--spectrum").split(",").map((color) => color.trim().slice(1).match(/../g).map((part) => Number.parseInt(part, 16)));
// The spectrum's color at a place from 0, red, to 1, violet.
function colorAt(place) {
	const at = Math.max(0, Math.min(0.9999, place)) * (stops.length - 1);
	const from = Math.floor(at);
	return `rgb(${stops[from].map((value, channel) => Math.round(value + (stops[from + 1][channel] - value) * (at - from))).join(" ")})`;
}

// Contents as lines of a spectrum: a line for each paragraph, list and example, lit while it's on the screen.
function addLines() {
	const links = [...document.querySelectorAll(".right-sidebar starlight-toc a")];
	const content = document.querySelector("main .sl-markdown-content");
	if (!links.length || !content || root.hasAttribute("data-has-hero")) {
		return;
	}
	const sections = new Map(links.map((link) => [link.hash.slice(1), []]));
	let current = sections.get("_top") ?? sections.values().next().value;
	const lengths = { DL: 0.5, OL: 0.6, STARLIGHT: 0.8, UL: 0.6 };
	const add = (element, long) => current.push({ element, long });
	for (const element of content.children) {
		const heading = element.matches(".sl-heading-wrapper, h2, h3") ? (element.querySelector("[id]") ?? element) : undefined;
		if (heading) {
			current = sections.get(heading.id) ?? current;
		} else if (element.matches("starlight-tabs")) {
			for (const block of element.querySelectorAll('[role="tabpanel"]:not([hidden]) > *')) {
				add(block, 0.8);
			}
		} else if (element.matches("ul, ol")) {
			for (const item of element.children) {
				add(item, 0.45);
			}
		} else if (element.matches("table, [class*='_rulesTable_'], :has(> table)")) {
			for (const row of [...element.querySelectorAll("tr")].slice(0, 400)) {
				add(row, 0.35);
			}
		} else if (!element.matches("link, script, style")) {
			add(element, lengths[element.tagName] ?? 1);
		}
	}
	const all = [...sections.values()].flat();
	// Long pages get closer lines, and very long ones leave some out.
	const room = innerHeight - 200 - links.length * 6;
	const gap = Math.max(3, Math.min(6, Math.floor(room / all.length)));
	const every = Math.max(1, Math.ceil((all.length * gap) / Math.max(room, 200)));
	const lines = new Map();
	let count = 0;
	for (const link of links) {
		const blocks = sections.get(link.hash.slice(1));
		const box = document.createElement("span");
		box.className = "f-lines";
		box.setAttribute("aria-hidden", "true");
		let at = 0;
		let line;
		for (const [index, { element, long }] of blocks.entries()) {
			if (index % every === 0) {
				line = document.createElement("i");
				line.style.cssText = `--at:${at * gap};--long:${long};--color:${colorAt(count / all.length)}`;
				line.on = 0;
				box.append(line);
				at += 1;
			}
			lines.set(element, line);
			count += 1;
		}
		link.style.setProperty("--tall", `${at * gap + 12}px`);
		link.append(box);
	}
	const watcher = new IntersectionObserver((entries) => {
		for (const { isIntersecting, target } of entries) {
			const line = lines.get(target);
			if (target.lit !== isIntersecting) {
				line.on += isIntersecting ? 1 : target.lit ? -1 : 0;
				target.lit = isIntersecting;
				line.classList.toggle("f-lit", line.on > 0);
			}
		}
	}, { rootMargin: "-64px 0px 0px" });
	for (const { element } of all) {
		watcher.observe(element);
	}
	const panel = document.querySelector(".right-sidebar starlight-toc");
	const small = document.createElement("div");
	small.className = "f-small";
	small.setAttribute("aria-hidden", "true");
	const rays = Array.from({ length: 9 }, (_, at) => `<path d="M${42 + at * 2} 62L${3 + at * 4.2} 96" stroke="${colorAt(at / 8)}"/>`).join("");
	small.innerHTML = `<svg viewBox="0 0 112 92" stroke-width="1"><path d="M112 -34L74 38" stroke="var(--ink)"/>${rays}</svg>`;
	panel?.prepend(small);
	root.dataset.spectrum = "";
}
addLines();

// The ray, and the line of every rule that its colors land on.
function addLight() {
	const canvas = document.querySelector(".f-light");
	if (!canvas) {
		return;
	}
	const hero = canvas.closest(".k-hero");
	const context = canvas.getContext("2d");
	const names = [...hero.querySelectorAll(".f-land a")].map((element) => ({ count: Number(element.dataset.count), element }));
	const total = names.reduce((sum, { count }) => sum + count, 0);
	const css = getComputedStyle(root);
	const [edge, ink] = ["--edge", "--ink"].map((name) => css.getPropertyValue(name));
	const colors = Array.from({ length: 128 }, (_, at) => colorAt(at / 127));
	let at = 0.62;
	let target = at;
	let speed = 0;
	let place;
	let rows;

	const measure = () => {
		const box = hero.getBoundingClientRect();
		const glass = hero.querySelector(".f-glass").getBoundingClientRect();
		const caption = hero.querySelector(".f-land > p");
		const words = caption.getBoundingClientRect();
		const padding = Number.parseFloat(getComputedStyle(caption).paddingBottom);
		const [left, right] = [words.left, words.right];
		const ratio = Math.min(devicePixelRatio, 1.5);
		const wide = right - left;
		// Two rows where one line each wouldn't fit in one.
		const each = wide < 700 ? 2 : 1;
		const height = words.bottom - box.top;
		canvas.width = Math.round(box.width * ratio);
		canvas.height = Math.round(height * ratio);
		canvas.style.cssText = `block-size:${canvas.height / ratio}px;inline-size:${canvas.width / ratio}px`;
		const point = (x, y) => [glass.left - box.left + ((x - 14) / 110) * glass.width, glass.top - box.top + (y / 141) * glass.height];
		rows = each === 1 ? [names] : [names.slice(0, 1), names.slice(1)];
		const most = Math.max(...rows.map((row) => row.reduce((sum, { count }) => sum + count, 0) + (row.length - 1) * 4));
		const pitch = Math.max(1, Math.floor((wide / most) * ratio)) / ratio;
		const top = words.bottom - box.top - padding + 14;
		const tall = (padding - 28 - (each - 1) * 10) / each;
		const marks = [];
		for (const [number, row] of rows.entries()) {
			const used = row.reduce((sum, { count }) => sum + count, 0) * pitch;
			const between = row.length > 1 ? Math.floor(((wide - used) / (row.length - 1)) * ratio) / ratio : 0;
			let x = left;
			for (const plugin of row) {
				plugin.from = (x - left) / wide;
				for (let rule = 0; rule < plugin.count; rule += 1) {
					marks.push({ plugin, x: Math.round(x * ratio) / ratio, y: top + number * (tall + 10) });
					x += pitch;
				}
				plugin.to = (x - left) / wide;
				x += between;
			}
		}
		const heading = hero.querySelector("h1").getBoundingClientRect();
		place = { box, enter: point(112.5, 74), height, left, marks, narrow: each > 1, out: [point(78, 131), point(104, 122)], pitch, ratio, tall, wide, words: heading.top - box.top };
	};
	const draw = () => {
		const { box, enter, height, left, marks, narrow, out, pitch, ratio, tall, wide, words } = place;
		const line = 1 / ratio;
		const half = narrow ? 0.3 : 0.12;
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		context.clearRect(0, 0, box.width, height);
		const [from, to] = [left + (at - half) * wide, left + (at + half) * wide];
		// One ray of white light comes in from above. It leans the way its colors go.
		const start = [enter[0] + (narrow ? 60 : 210) - (at - 0.5) * 240, 0];
		context.strokeStyle = ink;
		context.lineWidth = 1.25;
		context.beginPath();
		context.moveTo(...start);
		context.lineTo(...enter);
		context.stroke();
		const lit = new Set();
		// On narrow screens the words come between the glass and the lines, so the colors only set out.
		const reach = narrow ? words : height;
		let row;
		let before;
		for (const { plugin, x, y } of marks) {
			const part = (x - from) / (to - from);
			const on = part >= 0 && part <= 1;
			if (on) {
				lit.add(plugin.element);
				const color = colors[Math.round(part * 127)];
				row ??= y;
				if (y === row && (before === undefined || x - before > 4.9)) {
					// Red has turned least and violet most, so the colors never cross.
					context.strokeStyle = color;
					context.globalAlpha = 0.8;
					context.lineWidth = 1;
					context.beginPath();
					const from = [0, 1].map((axis) => out[0][axis] + (out[1][axis] - out[0][axis]) * part);
					const share = Math.min(1, (reach - from[1]) / (y - from[1]));
					context.moveTo(...from);
					context.lineTo(from[0] + (x + line / 2 - from[0]) * share, from[1] + (y - from[1]) * share);
					context.stroke();
					context.globalAlpha = 1;
					before = x;
				}
				context.fillStyle = color;
				context.fillRect(x, y, pitch * 0.75, tall);
			} else {
				context.fillStyle = edge;
				context.globalAlpha = 0.6;
				context.fillRect(x, y + tall * 0.3, Math.max(line, 0.75), tall * 0.7);
				context.globalAlpha = 1;
			}
		}
		if (narrow) {
			const fade = context.createLinearGradient(0, out[0][1], 0, reach);
			fade.addColorStop(0, "transparent");
			fade.addColorStop(1, "#000");
			context.globalCompositeOperation = "destination-out";
			context.fillStyle = fade;
			context.fillRect(0, out[0][1], box.width, reach - out[0][1] + 2);
			context.globalCompositeOperation = "source-over";
		}
		for (const { element } of names) {
			element.classList.toggle("f-lit", lit.has(element));
		}
	};
	const run = animate((seconds) => {
		if (reduced) {
			at = target;
			speed = 0;
		}
		[at, speed] = glide(at, target, speed, seconds, 1.8);
		draw();
		return Math.abs(target - at) > 0.0008 || Math.abs(speed) > 0.0008;
	});
	const least = () => (place.narrow ? 0.3 : 0.22);
	const aim = (part) => {
		target = Math.max(least(), Math.min(1 - (place.narrow ? 0.3 : 0.12), part));
		run();
	};
	measure();
	draw();
	document.fonts.ready.then(() => {
		measure();
		draw();
	});
	addEventListener("resize", () => {
		measure();
		draw();
	});
	let waiting;
	hero.addEventListener("pointermove", ({ clientX, pointerType, target: over }) => {
		if (pointerType === "touch" || reduced || over.closest(".f-land a")) {
			return;
		}
		clearTimeout(waiting);
		waiting = setTimeout(() => aim((clientX - place.left) / place.wide), 200);
	});
	hero.addEventListener("pointerleave", () => clearTimeout(waiting));
	// Pointing at a plugin, or reaching it with the keyboard, puts its rules in the light.
	for (const { element } of names) {
		const show = () => {
			const plugin = names.find((name) => name.element === element);
			clearTimeout(waiting);
			waiting = setTimeout(() => aim((plugin.from + plugin.to) / 2), 200);
		};
		element.addEventListener("pointerenter", show);
		element.addEventListener("focus", show);
	}
}
addLight();
