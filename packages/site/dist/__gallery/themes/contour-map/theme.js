import { rule, underlineReports } from "../../kits/wayfinding/kit.mjs";

const { pagePath, reduced } = globalThis.gallery;
const root = document.documentElement;
const wide = 1280;
const tall = 920;
const element = (name, className, text) => {
	const made = document.createElement(name);
	if (className) {
		made.className = className;
	}
	if (text) {
		made.textContent = text;
	}
	return made;
};
const vector = (name, attributes = {}) => {
	const made = document.createElementNS("http://www.w3.org/2000/svg", name);
	for (const [key, value] of Object.entries(attributes)) {
		made.setAttribute(key, value);
	}
	return made;
};

/* The homepage: linger on a plugin, on the map or in its index, and the path up to it is walked for you. */
function guide() {
	const walk = document.querySelector(".m-walk");
	if (!walk) {
		return;
	}
	const square = walk.querySelector(".m-square");
	const pieces = 32;
	let group;
	let shown;
	let timer;
	const show = (id) => {
		if (shown === id) {
			return;
		}
		shown = id;
		for (const link of document.querySelectorAll(".m-land [data-plugin]")) {
			link.toggleAttribute("data-on", link.dataset.plugin === id);
		}
		square.removeAttribute("data-on");
		if (group) {
			const old = group;
			old.dataset.off = "";
			setTimeout(() => old.remove(), 1000);
			group = undefined;
		}
		const route = id && walk.querySelector(`[data-route="${id}"]`);
		if (!route) {
			return;
		}
		const total = route.getTotalLength();
		const made = vector("g");
		const seconds = reduced ? 0 : Math.min(2.6, 0.9 + total / 420);
		const points = [];
		for (let step = 0; step <= pieces * 6; step += 1) {
			const { x, y } = route.getPointAtLength((total * step) / (pieces * 6));
			points.push(`${x.toFixed(1)} ${y.toFixed(1)}`);
		}
		for (let piece = 0; piece < pieces; piece += 1) {
			const path = vector("path", { d: `M${points.slice(piece * 6, piece * 6 + 7).join("L")}` });
			path.style.setProperty("--at", ((piece / pieces) * seconds).toFixed(3));
			made.append(path);
		}
		walk.append(made);
		group = made;
		const target = document.querySelector(`.m-land [data-plugin="${id}"]`).style;
		square.setAttribute("x", Math.floor(target.getPropertyValue("--x") / 80) * 80);
		square.setAttribute("y", Math.floor(target.getPropertyValue("--y") / 80) * 80);
		made.getBoundingClientRect();
		made.dataset.on = "";
		square.dataset.on = "";
	};
	const later = (id, wait) => {
		clearTimeout(timer);
		timer = setTimeout(show, wait, id);
	};
	for (const link of document.querySelectorAll("[data-plugin]")) {
		const { plugin } = link.dataset;
		link.addEventListener("pointerenter", () => later(plugin, 260));
		link.addEventListener("pointerleave", () => later(undefined, 700));
		link.addEventListener("focus", () => link.matches(":focus-visible") && later(plugin, 260));
		link.addEventListener("blur", () => later(undefined, 700));
	}
	// On a phone the map is wider than the window, so it starts at the highest summit.
	const window = document.querySelector(".m-window");
	if (window.scrollWidth > window.clientWidth + 1) {
		window.scrollLeft = document.querySelector('.m-summit[data-plugin="ts"]').offsetLeft - window.clientWidth * 0.5;
	}
}

/* Every other page: the piece of the map it's on */
const spots = { about: [826, 604], blog: [1206, 560], discord: [446, 636], playground: [962, 662] };
const summits = { astro: [756, 330], browser: [770, 34], changesets: [738, 452], css: [716, 520], flint: [458, 26], json: [742, 206], jsx: [654, 746], md: [168, 38], node: [854, 752], "package-json": [282, 752], spelling: [640, 566], svelte: [556, 596], ts: [1042, 318], vitest: [1022, 828], vue: [150, 590], yaml: [1188, 736] };
function drawBand(frame, [x, y], { marked = true } = {}) {
	const band = element("div", "m-band m-crop");
	band.setAttribute("aria-hidden", "true");
	const width = frame.clientWidth;
	const height = Number.parseFloat(getComputedStyle(frame).getPropertyValue("--band")) * Number.parseFloat(getComputedStyle(root).fontSize);
	const scale = Math.max(1.5, width / 1100);
	const half = [width / 2 / scale, height / 2 / scale];
	// The sheet ends, so near its edges the mark moves off the middle instead.
	const middle = [Math.min(wide - half[0], Math.max(half[0], x)), Math.min(tall - half[1], Math.max(half[1], y))];
	band.style.cssText = `--k:${scale.toFixed(3)};--x:${middle[0].toFixed(1)};--y:${middle[1].toFixed(1)}`;
	if (marked) {
		const here = element("i", "m-here");
		here.style.cssText = `--dx:${((x - middle[0]) * scale).toFixed(1)}px;--dy:${((y - middle[1]) * scale).toFixed(1)}px`;
		band.append(here);
	}
	frame.prepend(band);
}
async function locate() {
	const frame = document.querySelector(".main-frame");
	if (root.hasAttribute("data-has-hero") || !frame || !document.querySelector(".sl-markdown-content")) {
		return;
	}
	const plugin = /^\/rules\/([\w-]+)\//.exec(pagePath)?.[1];
	if (!rule) {
		const known = summits[plugin] ?? spots[pagePath.split("/")[1]];
		drawBand(frame, known ?? (plugin === undefined && pagePath.startsWith("/rules") ? summits.ts : spots.about), { marked: Boolean(known) });
		return;
	}
	const response = await fetch(new URL("climbs.json", import.meta.url));
	const { at, names } = (await response.json())[rule.plugin];
	const place = names.findIndex((name) => name.toLowerCase() === rule.slug);
	if (place < 0) {
		drawBand(frame, summits[rule.plugin]);
		return;
	}
	const [x, y] = [at[place * 2], at[place * 2 + 1]];
	drawBand(frame, [x, y]);
	const plugins = document.querySelector(".details dd a")?.textContent ?? "";
	const square = `${"ABCDEFGHIJKLMNOP"[Math.min(15, Math.floor(x / 80))]}${Math.floor(y / 80) + 1}`;
	const way = element("p", "m-way not-content");
	const count = element("span");
	count.append("Rule ", element("b", "", String(place + 1)), ` of ${names.length} on the way up ${plugins}`);
	way.append(count, element("span", "", `Square ${square}`));
	document.querySelector("main h1").before(way);
	const next = element("nav", "m-next not-content");
	next.setAttribute("aria-label", "Rules on either side");
	for (const [step, label] of [[place - 1, "Just below"], [place + 1, "Just above"]]) {
		if (names[step]) {
			const link = element("a");
			link.href = `/rules/${rule.plugin}/${names[step].toLowerCase()}/`;
			link.append(element("span", "", label), names[step]);
			next.append(link);
		}
	}
	if (next.childElementCount) {
		document.querySelector(".sl-markdown-content").after(next);
	}
}

/* The contents as a path, walked as you read */
function route() {
	const panel = document.querySelector(".right-sidebar-panel nav");
	const links = [...(panel?.querySelectorAll("a[href^='#']") ?? [])];
	if (links.length < 2 || !panel.offsetParent) {
		return;
	}
	root.dataset.mRoute = "";
	const top = panel.getBoundingClientRect().top;
	const stops = links.map((link, at) => {
		const box = link.getBoundingClientRect();
		const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
		return { heading, sub: Number(getComputedStyle(link).getPropertyValue("--depth")) > 0, x: 7 + [0, 5, 1, 7, 3][at % 5], y: box.top - top + Math.min(box.height / 2, 14) };
	});
	const line = [];
	let previous;
	for (const stop of stops) {
		if (previous) {
			const height = stop.y - previous.y;
			const lean = (stop.x + previous.x) / 2 > 9 ? -5 : 6;
			line.push(`C${previous.x + lean} ${previous.y + height * 0.35} ${stop.x + lean} ${stop.y - height * 0.35} ${stop.x} ${stop.y}`);
		} else {
			line.push(`M${stop.x} ${stop.y}`);
		}
		previous = stop;
	}
	const size = { height: previous.y + 8, width: 24 };
	const drawing = () => {
		const svg = vector("svg", size);
		svg.append(vector("path", { d: line.join("") }));
		return svg;
	};
	const holder = element("div", "m-route");
	holder.setAttribute("aria-hidden", "true");
	const ahead = element("div", "m-ahead");
	ahead.append(drawing());
	const walked = element("div", "m-walked");
	walked.append(drawing());
	holder.append(ahead, walked);
	for (const stop of stops) {
		stop.mark = element("i");
		stop.mark.toggleAttribute("data-sub", stop.sub);
		stop.mark.style.cssText = `inset:${stop.y}px auto auto ${stop.x}px`;
		holder.append(stop.mark);
	}
	panel.append(holder);
	let heights;
	const measure = () => {
		heights = stops.map(({ heading }) => (heading?.id === "_top" ? 0 : (heading?.getBoundingClientRect().top ?? 0) + scrollY));
	};
	let waiting = false;
	const update = () => {
		waiting = false;
		const end = document.documentElement.scrollHeight - innerHeight;
		// The last sections can't reach the top of the window, so the reading line slides down toward the end.
		const share = end > 0 ? Math.min(1, scrollY / end) : 1;
		const reading = scrollY + 140 + share * (innerHeight - 180);
		let at = heights.findLastIndex((height) => height <= reading);
		at = Math.max(0, at);
		const next = stops[at + 1];
		const done = next ? stops[at].y + (next.y - stops[at].y) * Math.min(1, Math.max(0, (reading - heights[at]) / (heights[at + 1] - heights[at] || 1))) : size.height;
		holder.style.setProperty("--done", scrollY < 4 ? stops[0].y : done.toFixed(1));
		for (const [index, { mark }] of stops.entries()) {
			mark.toggleAttribute("data-past", index <= (scrollY < 4 ? 0 : at));
		}
	};
	const ask = () => {
		if (!waiting) {
			waiting = true;
			requestAnimationFrame(update);
		}
	};
	measure();
	update();
	addEventListener("scroll", ask, { passive: true });
	new ResizeObserver(() => {
		measure();
		ask();
	}).observe(document.querySelector("main"));
}

guide();
await Promise.allSettled([locate(), underlineReports()]);
(document.fonts.ready).then(route);
