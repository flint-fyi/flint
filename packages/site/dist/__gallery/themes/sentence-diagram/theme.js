import { fit, parse, render } from "/__gallery/kits/syntax/diagram.mjs";
import { lingering } from "/__gallery/kits/syntax/squiggle.mjs";

const root = document.documentElement;
const { pagePath, reduced } = globalThis.gallery;
const fonts = { literal: "'Sometype Mono'", literalScale: 0.8, weight: 500, word: "'Libre Caslon Condensed'" };

function makeSvg(viewBox, paths, stretch) {
	const holder = document.createElement("template");
	holder.innerHTML = `<svg aria-hidden="true" viewBox="${viewBox}"${stretch ? ' preserveAspectRatio="none"' : ""}>${paths.map((d) => `<path d="${d}"/>`).join("")}</svg>`;
	return holder.content.firstElementChild;
}

// A pencil ring: once round, and a little past where it began.
const ring = "M61 4C30 1 4 20 3 49c-1 29 24 47 52 47 27 1 43-20 42-47C96 22 77 5 44 7";

async function board(title) {
	const [, , plugin, rule] = pagePath.split("/");
	const response = await fetch(new URL(`./parses/${plugin}.json`, import.meta.url));
	const source = response.ok ? (await response.json())[rule] : undefined;
	if (!source) {
		return false;
	}
	await Promise.all([document.fonts.load("500 20px 'Libre Caslon Condensed'"), source.includes("`") && document.fonts.load("20px 'Sometype Mono'")]);
	const container = title.parentElement;
	const { textContent: name } = title;
	const context = document.createElement("canvas").getContext("2d");
	context.font = `500 100px ${fonts.word}`;
	const metrics = context.measureText(name);
	const draw = () => {
		const width = container.clientWidth;
		const wide = innerWidth >= 1152;
		let best;
		// The name is the subject, so it shares the baseline. It starts larger than the words after it, unless that squeezes them.
		for (const scale of [1.45, 1.25, 1.08]) {
			const tree = parse(`subject | ${source}`);
			tree.subject = { kind: "noun", modifiers: [], slot: (size) => (metrics.width / 100) * size * scale, text: name };
			const box = fit(tree, { fonts, height: wide ? 300 : 260, largest: wide ? 38 : 30, smallest: wide ? 19 : 17, width });
			if (box && (!best || box.size > best.size * 1.12)) {
				best = { ...box, scale };
			}
		}
		container.querySelector(".diagram")?.remove();
		container.classList.toggle("board", Boolean(best));
		container.classList.toggle("carried", !best);
		title.style.marginLeft = "";
		if (!best) {
			const tree = parse(`subject | ${source}`);
			tree.subject = { kind: "noun", modifiers: [], slot: () => 0.01, text: "" };
			const rest = fit(tree, { fonts, height: 300, largest: wide ? 32 : 26, smallest: 16, width });
			if (rest) {
				container.append(render(rest));
			}
			return Boolean(rest);
		}
		const size = best.size * best.scale;
		const rise = Math.max(best.up, size * 0.95);
		const svg = render({ ...best, up: rise });
		const middle = (size - ((metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent) / 100) * size) / 2;
		title.style.setProperty("--title-size", `${size}px`);
		title.style.setProperty("--title-top", `${rise - best.size * 0.24 - middle - (metrics.fontBoundingBoxAscent / 100) * size}px`);
		title.style.marginLeft = `${best.size * 0.4}px`;
		container.append(svg);
		return true;
	};
	let width = innerWidth;
	addEventListener("resize", () => {
		if (innerWidth !== width) {
			width = innerWidth;
			draw();
		}
	});
	return draw();
}

function marks() {
	for (const tab of document.querySelectorAll('starlight-tabs [role="tab"]')) {
		const [, sign] = /^\s*([❌✅])/u.exec(tab.textContent) ?? [];
		if (!sign) {
			continue;
		}
		tab.innerHTML = tab.innerHTML.replace(/[❌✅]\s*/u, "");
		const mark = makeSvg("0 0 24 24", sign === "❌" ? ["M4.500 5.200c4.800 4 9.600 8.700 14.600 14.300", "M19.300 4.300C13.600 9 8.700 14.200 4.200 20.200"] : ["M3.500 13.200c2 1.700 3.600 3.800 5 6.600C11.300 12.900 15.200 7.300 21 2.800"]);
		mark.classList.add("pencil");
		tab.prepend(mark);
	}
}

/*
Stay on a word in the sentence, or in its diagram, and a pencil rings the same word in both.
Words are matched in order, so the second "case" finds the second "case".
*/
function pairWords(sentence, diagrams) {
	const clean = (text) => text.toLowerCase().replace(/[“”"',.()]|’(?=t\b)/g, "");
	const spans = [];
	const walker = document.createTreeWalker(sentence, NodeFilter.SHOW_TEXT);
	const texts = [];
	while (walker.nextNode()) {
		texts.push(walker.currentNode);
	}
	for (const text of texts) {
		const pieces = text.data.split(/(\s+)/).map((piece) => {
			if (!piece.trim()) {
				return piece;
			}
			const span = document.createElement("span");
			span.className = "sentence-word";
			span.textContent = piece;
			spans.push(span);
			return span;
		});
		text.replaceWith(...pieces);
	}
	const pairs = new Map();
	const used = new Map();
	for (const span of spans) {
		const key = clean(span.textContent);
		const nth = used.get(key) ?? 0;
		used.set(key, nth + 1);
		for (const diagram of diagrams) {
			const word = [...diagram.querySelectorAll(".diagram-word")].filter((each) => clean(each.textContent) === key)[nth];
			if (word) {
				pairs.set(span, [...(pairs.get(span) ?? []), word]);
				pairs.set(word, [...(pairs.get(word) ?? []), span]);
			}
		}
	}
	return pairs;
}

function note(target, delay) {
	// getBBox is the word before it's tilted, so the ring can be tilted with it.
	const layer = document.createElement("div");
	layer.className = "pencil-note";
	layer.setAttribute("aria-hidden", "true");
	const svg = makeSvg("0 0 100 100", [ring], true);
	layer.append(svg);
	const place = (x, y, width, height, matrix) => {
		const [padX, padY] = [Math.max(7, height * 0.28), height * 0.06];
		layer.style.cssText = `left:0;top:0;width:${width + padX * 2}px;height:${height + padY * 2}px;transform-origin:0 0;--mark:${getComputedStyle(target).getPropertyValue("--pencil")}`;
		const move = matrix ? `matrix(${matrix.a},${matrix.b},${matrix.c},${matrix.d},${matrix.e + scrollX},${matrix.f + scrollY})` : `translate(${scrollX}px,${scrollY}px)`;
		layer.style.transform = `${move} translate(${x - padX}px,${y - padY}px)`;
	};
	if (target instanceof SVGElement) {
		const box = target.getBBox();
		const matrix = target.getScreenCTM();
		place(box.x, box.y + box.height * 0.12, box.width, box.height * 0.8, matrix);
	} else {
		const box = target.getBoundingClientRect();
		place(box.x, box.y, box.width, box.height);
	}
	document.body.append(layer);
	svg.animate({ opacity: [0, 1], transform: ["scale(0.94) rotate(-2deg)", "none"] }, { delay, duration: 1000, easing: "cubic-bezier(0.3, 0, 0.2, 1)", fill: "backwards" });
	return layer;
}

function ringPairs(pairs) {
	let layers = [];
	let current;
	let timer;
	const clear = () => {
		clearTimeout(timer);
		for (const layer of layers) {
			layer.animate({ opacity: [1, 0] }, { duration: 1000, easing: "ease-in-out", fill: "forwards" }).finished.then(() => layer.remove());
		}
		layers = [];
		current = undefined;
	};
	document.addEventListener("pointerover", ({ pointerType, target }) => {
		const word = pointerType === "mouse" && target instanceof Element ? target.closest(".sentence-word, .diagram-word") : undefined;
		if (word && word === current) {
			return;
		}
		clear();
		const others = word && pairs.get(word)?.filter((other) => other.getClientRects().length > 0);
		if (!others?.length) {
			return;
		}
		current = word;
		timer = setTimeout(() => {
			layers = [note(word, 0), ...others.map((other) => note(other, 350))];
		}, 260);
	});
}

function ringCurrentPage() {
	const label = document.querySelector('#starlight__sidebar .top-level a[aria-current="page"] > span');
	if (!label) {
		return;
	}
	const holder = document.createElement("span");
	holder.className = "ring";
	holder.append(makeSvg("0 0 100 100", [ring], true));
	label.append(holder);
}

try {
	for (const title of document.querySelectorAll(":root[data-has-sidebar] main h1")) {
		title.innerHTML = title.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	marks();
	ringCurrentPage();
	const lede = document.querySelector(".sl-markdown-content > .lede");
	const title = document.querySelector("main h1");
	if (lede && title && (await board(title)) && !reduced) {
		ringPairs(pairWords(lede, [title.parentElement.querySelector(".diagram")]));
	}
} finally {
	root.setAttribute("data-ready-sentence-diagram", "");
}

const hero = document.querySelector(".hero");
if (hero && !reduced) {
	ringPairs(pairWords(hero.querySelector("h1"), hero.querySelectorAll(".diagram")));
}

const rules = document.querySelector(".trail-map .rules");
if (rules) {
	const draw = () => {
		rules.querySelector("svg")?.remove();
		const { height, top } = rules.getBoundingClientRect();
		const width = Number.parseFloat(getComputedStyle(rules).paddingInlineStart);
		const lines = [...rules.querySelectorAll(".rule-heading")].map((heading) => heading.getBoundingClientRect().bottom - top - 0.9);
		const middle = (lines[0] + lines.at(-1)) / 2;
		const svg = makeSvg(`0 0 ${width} ${height}`, [lines.map((y) => `M0 ${middle}L${width} ${y}`).join("")]);
		svg.firstElementChild.setAttribute("class", "diagram-lines");
		svg.insertAdjacentHTML("beforeend", `<path class="diagram-dots" d="M${width} ${lines[0]}V${lines.at(-1)}"/>`);
		svg.style.fill = "none";
		rules.prepend(svg);
	};
	draw();
	new ResizeObserver(draw).observe(rules);
}

if (!reduced) {
	// Pencil lines aren't quite straight. This one drifts the same way every time.
	lingering({
		color: "var(--pencil)",
		exclude: ".pagination-links, .hero, .site-title, .social-icons, .sl-anchor-link, .sl-link-button, [aria-current], [class*='_playground_'], [role='tab']",
		line({ size, width }) {
			const thickness = 2.2;
			const height = 10;
			const svg = makeSvg(`0 -5 ${width} ${height}`, [`M1 0.600C${width * 0.3} -1.900 ${width * 0.62} 2 ${width - 1} -0.900`]);
			svg.setAttribute("width", width);
			svg.setAttribute("height", height);
			svg.style.cssText = "fill:none;stroke:currentColor;stroke-linecap:round";
			svg.firstElementChild.setAttribute("stroke-width", thickness);
			return { height, svg, y: -height / 2 + size * 0.02 };
		},
		selector: "main a, #starlight__sidebar .top-level a",
	});
}
