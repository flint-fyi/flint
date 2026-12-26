import { keepMenu, linkNeighbors, make, openExamples, refine, root, underlineReports, whenLaidOut } from "../../kits/blueprint/kit.js";

refine(openExamples);
keepMenu();
linkNeighbors();

const drawing = "http://www.w3.org/2000/svg";
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const shape = (name, attributes, text) => {
	const element = document.createElementNS(drawing, name);
	for (const [key, value] of Object.entries(attributes)) {
		element.setAttribute(key, value);
	}
	if (text) {
		element.textContent = text;
	}
	return element;
};

// An arrowhead with its point at x, y.
const arrow = (x, y, dx, dy) => shape("path", { class: "arrow", d: `M${x} ${y}l${dx * 7 - dy * 2.5} ${dy * 7 - dx * 2.5}l${dy * 5} ${dx * 5}z` });

// A dimension line with its size written in a gap in the middle, or beside it when there's no room for that.
function across(x1, x2, y) {
	const size = number.format(x2 - x1);
	const middle = (x1 + x2) / 2;
	const room = size.length * 4 + 8;
	return x2 - x1 > room * 2 + 24
		? [shape("path", { d: `M${x1} ${y}H${middle - room}M${middle + room} ${y}H${x2}` }), arrow(x1, y, 1, 0), arrow(x2, y, -1, 0), shape("text", { "text-anchor": "middle", x: middle, y: y + 4.5 }, size)]
		: [shape("path", { d: `M${x1} ${y}H${x2}M${x1} ${y - 4}v8M${x2} ${y - 4}v8` }), shape("text", { "text-anchor": "middle", x: middle, y: y - 8 }, size)];
}
function down(y1, y2, x) {
	const size = number.format(y2 - y1);
	const middle = (y1 + y2) / 2;
	const room = size.length * 4 + 6;
	return [
		shape("path", { d: `M${x} ${y1}V${middle - room}M${x} ${middle + room}V${y2}` }),
		arrow(x, y1, 0, 1),
		arrow(x, y2, 0, -1),
		shape("text", { "text-anchor": "middle", transform: `translate(${x + 4.5} ${middle}) rotate(-90)` }, size),
	];
}

const sheet = document.querySelector(".d-sheet");

// Where each line of a heading starts and ends, and its baselines and cap height.
function readLines(heading, origin) {
	const style = getComputedStyle(heading);
	const context = new OffscreenCanvas(1, 1).getContext("2d");
	context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
	const cap = context.measureText("H").actualBoundingBoxAscent;
	const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = context.measureText("H");
	const range = document.createRange();
	range.selectNodeContents(heading);
	const lines = [];
	for (const { bottom, left, right, top } of range.getClientRects()) {
		const base = (top + bottom) / 2 + (ascent - descent) / 2 - origin.top;
		const line = lines.findLast((other) => Math.abs(other.base - base) < 4);
		if (line) {
			line.left = Math.min(line.left, left - origin.left);
			line.right = Math.max(line.right, right - origin.left);
		} else {
			lines.push({ base, cap, left: left - origin.left, right: right - origin.left });
		}
	}
	return lines;
}

function rowOf(output, text) {
	for (const line of output?.querySelectorAll(".ec-line") ?? []) {
		if (!line.textContent.includes(text)) {
			continue;
		}
		const spans = [...line.querySelectorAll("span")].filter((span) => span.childElementCount === 0 && span.textContent.trim());
		const range = document.createRange();
		range.selectNodeContents(spans.at(-1));
		return { end: range.getBoundingClientRect(), start: spans[0].getBoundingClientRect() };
	}
}

function draw() {
	const home = sheet.parentElement;
	const origin = home.getBoundingClientRect();
	const wide = origin.width >= 1152;
	const heading = home.querySelector("h1");
	const lines = readLines(heading, origin);
	const logo = home.querySelector(".d-logo").getBoundingClientRect();
	const output = [...home.querySelectorAll(".k-output > div")].find((part) => part.offsetHeight > 0);
	const pointers = wide
		? [...home.querySelectorAll("[data-points-to]")].map((label) => {
				const title = document.createRange();
				title.selectNodeContents(label.firstElementChild);
				return { box: title.getBoundingClientRect(), left: Boolean(label.closest(".d-left")), row: rowOf(output, label.dataset.pointsTo) };
			})
		: [];
	const spans = [...home.querySelectorAll(".d-span span")].map((span) => [span, span.parentElement.offsetWidth]);
	const margin = Number.parseFloat(getComputedStyle(heading.parentElement).paddingLeft);

	const marks = [];
	const width = origin.width;
	const [first] = lines;
	const last = lines.at(-1);
	marks.push(shape("path", { class: "faint", d: [`M0 ${first.base - first.cap}H${width}`, ...lines.map(({ base }) => `M0 ${base}H${width}`)].join("") }));
	const longest = lines.reduce((best, line) => (line.right > best.right ? line : best));
	const below = last.base + first.cap * (wide ? 0.52 : 0.75);
	const start = margin;
	marks.push(shape("path", { class: "faint", d: `M${start} ${last.base + 6}V${below + 10}M${longest.right} ${longest.base + 6}V${below + 10}` }), ...across(start, longest.right, below));
	if (wide) {
		marks.push(...down(first.base - first.cap, first.base, width - margin / 2));
		for (const [index, line] of lines.slice(1).entries()) {
			marks.push(...down(lines[index].base, line.base, width - margin / 2));
		}
		marks.push(...across(0, start, below));
		const box = { bottom: logo.bottom - origin.top, left: logo.left - origin.left, right: logo.right - origin.left, top: logo.top - origin.top };
		marks.push(
			shape("path", { class: "faint", d: `M${box.left} ${box.bottom + 6}v26M${box.right} ${box.bottom + 6}v26M${box.left - 32} ${box.top}h26M${box.left - 32} ${box.bottom}h26` }),
			...across(box.left, box.right, box.bottom + 24),
			...down(box.top, box.bottom, box.left - 24),
		);
	}
	for (const [index, { box, left, row }] of pointers.entries()) {
		if (!row) {
			continue;
		}
		const from = { x: (left ? box.right + 12 : box.left - 12) - origin.left, y: (box.top + box.bottom) / 2 - origin.top };
		const target = left ? row.start : row.end;
		const to = { x: (left ? target.left - 10 : target.right + 10) - origin.left, y: (target.top + target.bottom) / 2 - origin.top };
		const turn = from.x + (left ? 1 : -1) * (22 + (index % 3) * 9);
		marks.push(shape("path", { d: `M${from.x} ${from.y}H${turn}V${to.y}H${to.x}` }), shape("circle", { class: "dot", cx: to.x, cy: to.y, r: 2.5 }));
	}
	sheet.replaceChildren(...marks);
	for (const [span, size] of spans) {
		span.textContent = number.format(size);
	}
}

if (sheet) {
	whenLaidOut(draw);

	// Resting the pointer on something measures it.
	const probe = make("div", { ariaHidden: "true", className: "d-probe" }, make("i"), make("i"), make("i"), make("i"), make("span"));
	sheet.after(probe);
	const measured = ".d-hero h1, h2, h3, .install-command, .sl-link-button, .d-logo, .k-output, .d-rules li a, .d-end li a";
	let current;
	let timer;
	const show = (target) => {
		const origin = sheet.parentElement.getBoundingClientRect();
		const box = target.getBoundingClientRect();
		probe.style.width = `${box.width}px`;
		probe.style.height = `${box.height}px`;
		probe.style.transform = `translate(${box.left - origin.left}px, ${box.top - origin.top}px)`;
		probe.lastChild.textContent = `${number.format(box.width)} × ${number.format(box.height)}`;
		probe.dataset.on = "";
	};
	sheet.parentElement.addEventListener("pointerover", ({ pointerType, target }) => {
		const next = pointerType === "mouse" ? target.closest(measured) : undefined;
		if (next === current) {
			return;
		}
		current = next;
		clearTimeout(timer);
		const wait = probe.dataset.on === undefined ? 320 : 620;
		delete probe.dataset.on;
		if (next) {
			timer = setTimeout(show, wait, next);
		}
	});
	sheet.parentElement.addEventListener("pointerleave", () => {
		current = undefined;
		clearTimeout(timer);
		delete probe.dataset.on;
	});
}

// Ties each report to the code it's about.
function drawLeaders(results) {
	const read = results
		.filter(({ frame }) => frame.querySelector(":scope > .k-message"))
		.map(({ frame, underlines }) => {
			const note = frame.querySelector(":scope > .k-message");
			const beside = getComputedStyle(note).position === "absolute";
			return { beside, box: frame.getBoundingClientRect(), frame, height: note.offsetHeight, marks: [underlines[0]].map((mark) => mark.getBoundingClientRect()), note: note.getBoundingClientRect() };
		});
	for (const { beside, box, frame, height, marks, note } of read) {
		frame.style.minHeight = beside ? `${height + 30}px` : "";
		let svg = frame.querySelector(":scope > .d-leader");
		if (!svg) {
			svg = shape("svg", { "aria-hidden": "true", class: "d-leader" });
			frame.append(svg);
		}
		const end = note.left - box.left - 12;
		const y = note.top - box.top + 11;
		svg.replaceChildren(
			...marks.flatMap((mark) => {
				const x = Math.min(mark.right - box.left, box.width - 8) + 5;
				const from = mark.bottom - box.top + 1;
				return [shape("path", { d: `M${x} ${from}H${end - 28}L${end - 16} ${y}H${end}` }), shape("circle", { cx: x, cy: from, r: 2 })];
			}),
		);
	}
}

// Contents as a ruler: every heading sits where it is on the page, to scale.
const panel = document.querySelector(".right-sidebar-panel");
const wide = matchMedia("(width >= 72rem)");
let here;
let scale;
function rule() {
	if (!wide.matches) {
		return;
	}
	const links = [...panel.querySelectorAll("a")];
	const height = panel.clientHeight - 48;
	const page = document.documentElement.scrollHeight;
	const tops = links.map((link) => (link.hash === "#_top" ? 0 : (document.getElementById(decodeURIComponent(link.hash.slice(1)))?.getBoundingClientRect().top ?? 0) + scrollY));
	const gap = 23;
	if (links.length * gap > height || height < 100) {
		delete panel.dataset.ruled;
		return;
	}
	scale = height / page;
	const places = tops.map((top) => top * scale);
	for (let index = 1; index < places.length; index += 1) {
		places[index] = Math.max(places[index], places[index - 1] + gap);
	}
	let limit = height - 14;
	for (let index = places.length - 1; index >= 0; index -= 1) {
		places[index] = Math.min(places[index], limit);
		limit = places[index] - gap;
	}
	panel.dataset.ruled = "";
	panel.style.setProperty("--tick", `${scale * 100}px`);
	// The number only shows where the name leaves room for it.
	const roomy = links.map((link) => link.firstElementChild.scrollWidth < 124);
	for (const [index, link] of links.entries()) {
		link.style.transform = `translateY(${places[index] + 24 - 9}px)`;
		const size = link.querySelector("small") ?? link.appendChild(make("small", { ariaHidden: "true" }));
		size.textContent = number.format(tops[index]);
		size.hidden = !roomy[index] || index === 0;
	}
	here ??= panel.appendChild(make("span", { ariaHidden: "true", className: "d-here" }));
	follow();
}
function follow() {
	if (here && scale) {
		here.style.transform = `translateY(${scrollY * scale}px) scaleY(${(innerHeight * scale) / 100})`;
	}
}

if (panel && root.hasAttribute("data-has-sidebar")) {
	whenLaidOut(rule);
	addEventListener("scroll", follow, { passive: true });
}

underlineReports().then((results) => {
	let previous;
	for (const { frame, messages } of results) {
		const list = messages.join("\n");
		if (list !== previous) {
			const note = make("div", { className: "k-message not-content" });
			for (const message of messages) {
				note.append(make("p", {}, ...message.split("`").map((part, index) => (index % 2 === 0 ? part : make("code", { textContent: part })))));
			}
			frame.append(note);
		}
		previous = list;
	}
	if (results.length > 0) {
		whenLaidOut(() => {
			drawLeaders(results);
		});
	}
});
