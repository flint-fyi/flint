const root = document.documentElement;
const wide = matchMedia("(width >= 72rem)").matches;

// Finding your way goes in the left margin, notes about the text in the right one.
function arrange() {
	const contents = document.querySelector("starlight-toc");
	const sidebar = document.querySelector(".sidebar-content");
	const content = document.querySelector(".sl-markdown-content");
	const details = content?.querySelector(":scope > .details");
	const plugin = details?.querySelector('dd a[href^="/rules/"]')?.getAttribute("href");

	if (sidebar) {
		const here = plugin && sidebar.querySelector(`.top-level a[href="${plugin}"]`);
		here?.setAttribute("aria-current", "true");
		for (const group of sidebar.querySelectorAll(".top-level > li > details")) {
			if (location.pathname.startsWith("/rules/")) {
				group.open = !!group.querySelector("[aria-current]");
			}
		}
	}
	if (!wide || !content) {
		return;
	}
	if (contents && sidebar) {
		sidebar.append(contents);
	}

	if (details) {
		details.classList.add("note");
		content.prepend(details);
		const opening = content.querySelector(":scope > .lede + p");
		const equivalents = sectionNote("equivalents-in-other-linters");
		if (equivalents) {
			for (const code of equivalents.querySelectorAll("code")) {
				code.innerHTML = code.textContent.replaceAll("/", "/<wbr>");
			}
			(opening ?? content.querySelector(":scope > .lede")).before(equivalents);
		}
		const options = sectionNote("options", (section) => section.length === 1 && section[0].textContent === "This rule is not configurable.");
		if (options) {
			content.querySelector(":scope > .sl-heading-wrapper")?.before(options);
		}
	}

	content.querySelector(":scope > .sl-blog-metadata:first-child")?.classList.add("note");
	for (const aside of content.querySelectorAll(":scope > .starlight-aside")) {
		if (aside.textContent.length < 260 && !aside.querySelector("pre, ul, ol, table")) {
			aside.classList.add("note");
		}
	}
}

/** Wraps a heading and everything up to the next one, if that passes the test. */
function sectionNote(id, test) {
	const heading = document.getElementById(id)?.closest(".sl-heading-wrapper");
	if (!heading) {
		return undefined;
	}
	const section = [];
	for (let next = heading.nextElementSibling; next && !next.matches(".sl-heading-wrapper"); next = next.nextElementSibling) {
		section.push(next);
	}
	if (test && !test(section)) {
		return undefined;
	}
	const note = document.createElement("section");
	note.className = "note";
	note.append(heading, ...section);
	return note;
}

try {
	arrange();
	for (const text of document.querySelectorAll('[role="tab"]')) {
		for (const node of text.childNodes) {
			if (node instanceof Text) {
				node.data = node.data.replace(/^[❌✅]\s*/u, "");
			}
		}
	}
	for (const cell of document.querySelectorAll(".sl-markdown-content td")) {
		if (/^[✅☑]/u.test(cell.textContent)) {
			cell.textContent = cell.textContent.replace(/^[✅☑]\uFE0F?\s*/u, "");
		}
	}
	const title = document.querySelector("main h1");
	if (title && !title.children.length) {
		const name = document.createElement("span");
		name.dataset.breaks = "";
		name.style.position = "relative";
		// A long name breaks between its words, not inside one.
		name.append(...title.textContent.split(/(?<=[a-z])(?=[A-Z])/).flatMap((word, i) => (i ? [document.createElement("wbr"), word] : [word])));
		title.replaceChildren(name);
	}
} finally {
	root.setAttribute("data-ready-long-read", "");
}

/*
Lingering wears things down. Each letter, and the flame, is a stack of stages from smooth to coarse.
A letter's level moves toward its goal at a fixed pace, so the pointer can jump around without anything snapping.
*/
const WAIT = 260;
const STAGES_PER_SECOND = 2.4;
const REACH_PER_SECOND = 1.1;
const FAMILIES = ["Redaction", "Redaction 20", "Redaction 35", "Redaction 50", "Redaction 70", "Redaction 100"];

const active = new Set();
let frame;
let last;

function show(cell) {
	const lower = Math.floor(cell.level);
	const part = cell.level - lower;
	cell.layers.forEach((layer, i) => {
		const opacity = i === lower ? 1 - Math.max(0, part - 0.5) * 2 : i === lower + 1 ? Math.min(1, part * 2) : 0;
		if (layer.shown !== opacity) {
			layer.shown = opacity;
			layer.element.style.opacity = opacity;
		}
	});
}

function step(now) {
	const elapsed = Math.min(0.05, (now - (last ?? now)) / 1000);
	last = now;
	for (const thing of active) {
		thing.reach = thing.pointer ? Math.min(thing.widest, thing.reach + elapsed * REACH_PER_SECOND * thing.size) : Math.max(0, thing.reach - elapsed * REACH_PER_SECOND * thing.size);
		let still = !thing.pointer;
		for (const cell of thing.cells) {
			let goal = cell.rest;
			if (thing.pointer) {
				const near = Math.max(0, 1 - Math.hypot(cell.x - thing.pointer.x, (cell.y - thing.pointer.y) * 1.3) / Math.max(1, thing.reach));
				goal = cell.rest + (cell.far - cell.rest) * Math.min(1, near * 1.7);
			}
			const change = goal - cell.level;
			const most = elapsed * STAGES_PER_SECOND;
			cell.level += Math.max(-most, Math.min(most, change));
			still &&= Math.abs(goal - cell.level) < 0.001;
			show(cell);
		}
		if (still) {
			active.delete(thing);
			thing.done?.();
		}
	}
	frame = active.size ? requestAnimationFrame(step) : undefined;
	if (!frame) {
		last = undefined;
	}
}

function linger(element, make) {
	let thing;
	let timer;
	let pointer;
	const at = (event) => {
		const box = element.getBoundingClientRect();
		return { x: event.clientX - box.left, y: event.clientY - box.top };
	};
	element.addEventListener("pointermove", (event) => {
		pointer = at(event);
		if (thing?.pointer) {
			thing.pointer = pointer;
		}
	});
	const enter = (event) => {
		if (event.pointerType === "touch" || globalThis.gallery?.reduced) {
			return;
		}
		pointer = at(event);
		const ready = Promise.all(FAMILIES.map((family) => document.fonts.load(`40px "${family}"`)));
		clearTimeout(timer);
		timer = setTimeout(async () => {
			await ready;
			if (!element.matches(":hover")) {
				return;
			}
			if (!thing || !active.has(thing)) {
				thing = make();
				active.add(thing);
			}
			thing.pointer = pointer;
			frame ??= requestAnimationFrame(step);
		}, WAIT);
	};
	element.addEventListener("pointerenter", enter);
	element.addEventListener("pointerleave", () => {
		clearTimeout(timer);
		if (thing) {
			thing.pointer = undefined;
		}
	});
	return enter;
}

// The real text stays where it is, transparent, under a copy that's placed letter by letter.
function letters(element) {
	const box = element.getBoundingClientRect();
	const range = document.createRange();
	const places = [];
	const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		for (let i = 0; i < node.data.length; i += 1) {
			range.setStart(node, i);
			range.setEnd(node, i + 1);
			const { height, left, top, width } = range.getBoundingClientRect();
			if (width && node.data[i].trim()) {
				places.push({ letter: node.data[i], height, width, x: left - box.left, y: top - box.top });
			}
		}
	}
	const { color } = getComputedStyle(element);
	const copy = document.createElement("span");
	copy.className = "worn";
	copy.ariaHidden = "true";
	copy.style.color = color;
	const cells = places.map(({ height, letter, width, x, y }) => ({
		far: 5,
		layers: FAMILIES.map((family) => {
			const span = document.createElement("span");
			span.textContent = letter;
			span.style.cssText = `font-family:"${family}";left:${x}px;top:${y}px;line-height:${height}px`;
			copy.append(span);
			return { element: span };
		}),
		level: 0,
		rest: 0,
		x: x + width / 2,
		y: y + height / 2,
	}));
	cells.forEach(show);
	element.dataset.breaking = "";
	element.append(copy);
	return {
		cells,
		done() {
			copy.remove();
			delete element.dataset.breaking;
		},
		reach: 0,
		size: Number.parseFloat(getComputedStyle(element).fontSize) * 1.6,
		widest: Number.parseFloat(getComputedStyle(element).fontSize) * 5,
	};
}

for (const element of document.querySelectorAll("[data-breaks]")) {
	linger(element, () => letters(element));
}

// The table has hundreds of names, so each one only starts listening once it's pointed at.
document.querySelector('table[class*="_rulesTable_"]')?.addEventListener("pointerover", (event) => {
	const name = event.target.closest?.("td > code > a");
	if (name && !name.dataset.breaks) {
		name.dataset.breaks = "name";
		name.style.position = "relative";
		name.style.display = "inline-block";
		linger(name, () => letters(name))(event);
	}
});

// The flame rests worn, and lingering mends it.
const mark = document.querySelector(".home-content .mark");
if (mark) {
	const mode = globalThis.gallery?.mode ?? root.dataset.theme;
	const images = ["", "-48", "-32", "-26"].map((size) => {
		const image = new Image();
		image.src = new URL(`./mark-${mode}${size}.svg`, import.meta.url).href;
		image.alt = "";
		return image;
	});
	Promise.all(images.map((image) => image.decode())).then(() => {
		const cell = { far: 0, layers: images.map((element) => ({ element })), level: 3, rest: 3, x: 0, y: 0 };
		show(cell);
		mark.append(...images);
		linger(mark, () => {
			const { height, width } = mark.getBoundingClientRect();
			cell.x = width / 2;
			cell.y = height / 2;
			return { cells: [cell], reach: 0, size: width * 2, widest: width * 3 };
		});
	});
}
