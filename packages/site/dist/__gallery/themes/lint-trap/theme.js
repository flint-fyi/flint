import { linkNeighbors, openExamples, refine, root, underlineReports, whenLaidOut, writeMessages } from "../../kits/workroom/kit.js";
import { lint } from "../../kits/workroom/lint.js";
import { draw, fuzz, loop, thread, wander } from "../../kits/workroom/thread.js";

const { mode, pagePath, reduced } = globalThis.gallery;
const home = document.querySelector(".h-page");
const playground = document.querySelector("[class*='_playground_']");

const boxOf = (element) => {
	const { bottom, height, left, right, top, width } = element.getBoundingClientRect();
	return { bottom: bottom + scrollY, height, left, right, top: top + scrollY, width };
};
const wave = (from, to, y, by, every) => {
	const count = Math.round(Math.abs(to - from) / every) * 2;
	return Array.from({ length: count + 1 }, (_, index) => [from + ((to - from) * index) / count, y + (index % 2 ? by : -by)]);
};

// Down the right edge, once around the heart, along under the flame, then from side to side through the gaps between the pieces.
const heart = [[69.700, 126], [54, 118.500], [43.800, 101], [46, 87.500], [55, 83.500], [64, 86.500], [69.700, 93], [75.500, 86.500], [84.500, 83.500], [93, 87.500], [95, 101], [85.500, 118], [69.700, 126]];
function homeThread(width, header) {
	const flame = boxOf(document.querySelector(".h-flame"));
	const scale = flame.width / 780;
	const onFlame = ([x, y]) => [flame.left + (x * 6.55 - 68) * scale, flame.top + (y * 6.55 + 8) * scale];
	const wide = width >= 1024;
	const lane = wide ? Math.max(30, boxOf(home).left + Number.parseFloat(getComputedStyle(home).paddingLeft) * 0.42) : 11;
	const [left, right] = [lane, width - lane];
	const by = wide ? 9 : 3;
	const under = flame.bottom + (wide ? 4 : 0);
	const span = 131 * 6.55 * scale;
	const middle = flame.left + flame.width / 2;
	const points = [
		[width + 12, header + 26],
		...(wide ? [[right + 6, header + 74], ...wander([right + 6, header + 74], [right, flame.top + flame.height * 0.5], { by, seed: 3 })] : []),
		[right - (wide ? 0 : 2), flame.top + flame.height * 0.62],
		onFlame([112, 137]),
		onFlame([88, 134]),
		...heart.map(onFlame),
		onFlame([56, 135]),
		onFlame([51, 144]),
	];
	// It passes under the flame, then turns back below that as the squiggle.
	const far = wide ? Math.min(middle + span * 0.6, width - 26) : Math.min(middle + span * 0.6, width - 14);
	const low = under + (wide ? 44 : 26);
	points.push([middle - span * 0.12, under + (wide ? 4 : 2)], [middle + span * 0.25, under + (wide ? 2 : 1)], [far - 14, under + (wide ? 5 : 3)], [far, (under + low) / 2], [far - 16, low]);
	const waveTo = middle - span * (wide ? 0.56 : 0.4);
	points.push(...wave(middle + span * 0.46, waveTo, low, wide ? 14 : 8, span / 5));
	const sections = [...home.children].filter((child) => child !== sheet).map(boxOf);
	const hero = sections[0];
	let side = left;
	points.push(...wander([waveTo, low], [left + (wide ? 60 : 36), low + 4], { by: wide ? 11 : 4, every: 130, seed: 8 }), [left + (wide ? 40 : 18), low + 6], [left, low + (wide ? 66 : 40)]);
	for (const [index, box] of sections.entries()) {
		const next = sections[index + 1];
		if (index === 0 || !next) {
			continue;
		}
		const middleOfGap = (box.bottom + next.top) / 2 + (wide && index === 2 ? 26 : 0);
		const other = side === left ? right : left;
		const way = Math.sign(other - side);
		points.push(...wander(points.at(-1), [side, middleOfGap - 60], { by, every: 150, seed: 11 + index }), [side, middleOfGap - (wide ? 44 : 30)], [side + way * (wide ? 46 : 26), middleOfGap]);
		const loopAt = side + way * (right - left) * [0, 0.68, 0.24, 0.56][index];
		points.push(...wander(points.at(-1), [loopAt - way * 70, middleOfGap], { by: wide ? 10 : 5, every: 140, seed: 21 + index }));
		points.push(...loop(loopAt, middleOfGap + 4, (wide ? 36 : 17) * [0, 1.08, 0.8, 1][index], (wide ? 29 : 14) * [0, 1.08, 0.8, 1][index], way));
		points.push(...wander([loopAt + way * 70, middleOfGap], [other - way * 46, middleOfGap + 6], { by: wide ? 10 : 5, every: 140, seed: 31 + index }));
		points.push([other - way * (wide ? 40 : 22), middleOfGap + 8], [other, middleOfGap + (wide ? 56 : 36)]);
		side = other;
	}
	const end = sections.at(-1).bottom + (wide ? 66 : 44);
	const way = side === left ? 1 : -1;
	const curl = side + way * (right - left) * 0.3;
	points.push(...wander(points.at(-1), [side, end - 50], { by, every: 150, seed: 41 }), [side, end - 46], [side + way * 44, end]);
	points.push(...wander(points.at(-1), [curl - way * 70, end], { by: 6, every: 130, seed: 42 }), ...loop(curl, end + 4, 32, 26, way), [curl + way * 66, end - 2], [curl + way * 100, end - 14]);
	return points;
}

// Along the right edge of the page, then back under the end of it.
function pageThread(width, header) {
	const wide = width >= 800;
	const right = width - (wide ? 24 : 7);
	const footer = document.querySelector("footer");
	const height = document.documentElement.scrollHeight;
	const pane = document.querySelector(".main-pane, main");
	const left = pane.getBoundingClientRect().left;
	const end = Math.min(height - 20, footer ? boxOf(footer).bottom + 62 : height - 24);
	const by = wide ? 8 : 2.5;
	const points = [[width + 12, header + 30], [right, header + 92]];
	points.push(...wander(points.at(-1), [right, end - 64], { by, every: 170, seed: 51 }), [right, end - 54], [right - (wide ? 50 : 24), end]);
	const curl = right - (right - left) * 0.5;
	points.push(...wander(points.at(-1), [curl + 70, end], { by: wide ? 7 : 3, every: 130, seed: 52 }), ...loop(curl, end + 4, wide ? 32 : 16, wide ? 26 : 13, -1), [curl - 66, end - 2], [curl - 100, end - 14]);
	return points;
}

// The same thread's other end, along the bottom of the header.
function headerThread(header) {
	const width = document.documentElement.clientWidth;
	const height = header.offsetHeight;
	const mark = header.querySelector(".site-title img").getBoundingClientRect();
	const from = mark.right + 4;
	const y = height - 5;
	return [[mark.left - 60, y + 1], [mark.left - 10, y], ...wander([from, y], [width - 60, y], { by: 2.6, every: 90, seed: 61 }), [width - 40, y], [width + 14, y + 3]];
}

const sheet = draw("svg", { "aria-hidden": "true", class: "t-sheet", height: 1, width: 1 });
const lining = draw("svg", { "aria-hidden": "true", class: "t-sheet", height: 1, width: 1 });
function lay() {
	const header = document.querySelector("header.header");
	const width = document.documentElement.clientWidth;
	const edge = header.offsetHeight;
	const points = home ? homeThread(width, edge) : playground ? undefined : pageThread(width, edge);
	const start = home && boxOf(home);
	sheet.style.translate = home ? `${-start.left}px ${-start.top}px` : "";
	const along = headerThread(header);
	sheet.replaceChildren(...(points ? [thread(points)] : []));
	lining.replaceChildren(thread(along, { seed: 6 }));
	fuzz([...document.querySelectorAll(".felt")]);
}

// Where a page has collected some fluff already: [x, y, which clump, size, angle], from the top left of the page.
const width = () => document.documentElement.clientWidth;
const near = (selector, spot) => () => {
	const element = document.querySelector(selector);
	return element && spot(boxOf(element));
};
const still = home
	? [
			near(".h-hero", (box) => [width() - 74, box.bottom - 6, 0, 0.9, 12]),
			near(".h-hero", (box) => [width() - 178, box.bottom + 32, 4, 0.8, -20]),
			near(".h-try", (box) => [box.left - 8, box.bottom + 22, 1, 0.85, 14]),
			near(".h-features", (box) => [box.right - 60, box.top + 90, 2, 0.95, 25]),
			near(".h-features", (box) => [box.left + 40, box.top + 20, 3, 0.8, -16]),
			near(".h-rules", (box) => [box.right - 10, box.bottom + 34, 0, 0.95, -24]),
			near(".h-end", (box) => [box.left + 60, box.bottom + 10, 3, 1, 30]),
		]
	: [
			near('.r-sheet[data-verdict="bad"]', (box) => (width() < 800 ? [box.right - 46, box.top + 8, 3, 0.75, 8] : [box.right - 92, box.top + 12, 1, 0.95, 6])),
			near('.r-sheet[data-verdict="bad"]', (box) => width() >= 800 && [box.right + 14, box.top + 70, 4, 0.85, -14]),
			() => !(playground && width() < 800) && [width() - 62, innerHeight - 90, 3, 0.8, 30],
			near("footer", (box) => [box.right - 40, box.bottom + 20, 0, 0.7, -12]),
		];

try {
	refine(...(home ? [] : [openExamples]));
	if (!home) {
		// Each set of examples is on a piece of felt of its own, and the incorrect ones have caught some lint.
		for (const panel of document.querySelectorAll("starlight-tabs[data-open] > [data-verdict]")) {
			panel.classList.add("felt", "r-sheet");
		}
		linkNeighbors();
		await underlineReports().then(writeMessages);
	}
	(home ?? document.body).prepend(sheet);
	document.querySelector("header.header").prepend(lining);
	const clean = sessionStorage.getItem("lint-trap-clean") && pagePath === "/";
	sessionStorage.removeItem("lint-trap-clean");
	const fluff = lint({ clean, folder: "/__gallery/themes/lint-trap/art/", mode, reduced, still });
	let size = "";
	whenLaidOut(() => {
		const now = `${document.documentElement.clientWidth} ${document.documentElement.scrollHeight}`;
		if (now !== size) {
			size = now;
			lay();
			fluff.settle();
		}
	});
} finally {
	root.setAttribute("data-ready-lint-trap", "");
}
