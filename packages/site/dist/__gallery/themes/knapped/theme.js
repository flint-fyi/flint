import { facts, redrawPluginLogos, rulePage, showAllExamples } from "/__gallery/kits/stone/rules.js";
import { seeded, seedFrom } from "/__gallery/kits/stone/strata.js";

const root = document.documentElement;
const REACH = 18;

// Cells of a grid get neighboring corners in common, so the seams between them slant and still meet.
function shareCorners(grid, seed) {
	const cells = [...grid.children];
	grid.classList.add("facets");
	let drawn = 0;
	const cut = () => {
		const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
		if (columns === drawn) {
			return;
		}
		drawn = columns;
		const rows = Math.ceil(cells.length / columns);
		const random = seeded(seed);
		const corners = Array.from({ length: rows + 1 }, (_, row) =>
			Array.from({ length: columns + 1 }, (_, column) => [
				(random() * 2 - 1) * (REACH - 4) * (column % columns === 0 ? 0.55 : 1),
				(random() * 2 - 1) * (REACH - 4) * (row % rows === 0 ? 0.55 : 1),
			]),
		);
		const near = (value) => `${(REACH + value).toFixed(1)}px`;
		const far = (value) => `calc(100% - ${(REACH - value).toFixed(1)}px)`;
		for (const [index, cell] of cells.entries()) {
			const row = Math.floor(index / columns);
			const column = index % columns;
			const [a, b, c, d] = [corners[row][column], corners[row][column + 1], corners[row + 1][column + 1], corners[row + 1][column]];
			cell.style.setProperty("--cut-out", `polygon(${near(a[0])} ${near(a[1])}, ${far(b[0])} ${near(b[1])}, ${far(c[0])} ${far(c[1])}, ${near(d[0])} ${far(d[1])})`);
		}
	};
	cut();
	new ResizeObserver(cut).observe(grid);
}

// Cuts both halves of a pair of examples along one crack.
function split(tabs) {
	const [left, right] = tabs.querySelectorAll(":scope > [data-kind]");
	const seed = seedFrom(left.textContent + globalThis.gallery.pagePath);
	const wide = matchMedia("(width >= 64rem)");
	const facings = [left, right].map((half) => {
		const facing = document.createElement("i");
		facing.className = "facing";
		half.prepend(facing);
		return facing;
	});
	let size = "";
	const cut = () => {
		const height = tabs.offsetHeight;
		const widths = [left.offsetWidth, right.offsetWidth];
		const next = `${wide.matches ? height : ""} ${widths} ${wide.matches}`;
		if (next === size) {
			return;
		}
		size = next;
		const random = seeded(seed);
		if (!wide.matches) {
			// One above the other, on a narrow window.
			const crack = Array.from({ length: 6 }, (_, index) => [index * 20, 2 + random() * 16]);
			left.style.clipPath = `polygon(0 0, 100% 0, ${crack.toReversed().map(([x, y]) => `${x}% calc(100% - ${(20 - y).toFixed(1)}px)`).join(", ")})`;
			right.style.clipPath = `polygon(${crack.map(([x, y]) => `${x}% ${(y + 4).toFixed(1)}px`).join(", ")}, 100% 100%, 12px 100%, 0 calc(100% - 10px))`;
			right.style.marginBlockStart = "-20px";
			right.style.paddingBlockStart = "2.5rem";
			for (const facing of facings) {
				facing.style.display = "none";
			}
			return;
		}
		right.style.marginBlockStart = "";
		right.style.paddingBlockStart = "";
		const crack = [[random() * 20 - 10, 0]];
		for (let y = 18 + random() * 30; y < height - 14; y += 16 + random() * 46) {
			crack.push([(crack.length % 2 ? 1 : -1) * (3 + random() * 17), y]);
		}
		crack.push([random() * 20 - 10, height]);
		const line = (points) => points.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(", ");
		// Each half reaches 24px past the middle, which is where the crack wanders.
		left.style.clipPath = `polygon(0 14px, 22px 0, ${line(crack.map(([x, y]) => [widths[0] - 24 + x - 2, y]))}, 12px ${height}px, 0 ${height - 20}px)`;
		right.style.clipPath = `polygon(${widths[1] - 30}px 0, ${widths[1]}px 18px, ${widths[1]}px ${height - 10}px, ${widths[1] - 16}px ${height}px, ${line(crack.toReversed().map(([x, y]) => [24 + x + 2, y]))})`;
		// The broken face just inside the crack catches the light.
		const depths = crack.map(() => 5 + random() * 15);
		for (const [index, facing] of facings.entries()) {
			facing.style.display = "";
			const edge = index === 0 ? widths[0] - 24 : 24;
			const inward = index === 0 ? -1 : 1;
			facing.style.clipPath = `polygon(${line(crack.map(([x, y]) => [edge + x, y]))}, ${line(crack.map(([x, y], point) => [edge + x + inward * depths[point], y]).toReversed())})`;
		}
	};
	cut();
	new ResizeObserver(cut).observe(tabs);
}

// The stone chips where the pointer rests, and the fracture spreads to its neighbors while it stays.
function strike(stone, hero) {
	const facets = [...stone.querySelectorAll("polygon")].map((polygon) => {
		const points = polygon.getAttribute("points").split(" ").map((point) => point.split(",").map(Number));
		const center = [0, 1].map((axis) => points.reduce((total, point) => total + point[axis], 0) / points.length);
		return { center, points, polygon };
	});
	const contains = ({ points }, x, y) => {
		let inside = false;
		for (let index = 0, before = points.length - 1; index < points.length; before = index, index += 1) {
			const [x1, y1] = points[index];
			const [x2, y2] = points[before];
			if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) {
				inside = !inside;
			}
		}
		return inside;
	};
	let current;
	let lit = [];
	let timers = [];
	const light = (facet, strength) => {
		if (!facet.overlay) {
			facet.overlay = facet.polygon.cloneNode();
			facet.overlay.setAttribute("class", "struck");
			facet.overlay.removeAttribute("style");
			stone.append(facet.overlay);
			facet.overlay.getBoundingClientRect();
		}
		facet.overlay.classList.add("on");
		facet.overlay.style.opacity = strength;
		lit.push(facet);
	};
	const rest = () => {
		for (const timer of timers) {
			clearTimeout(timer);
		}
		timers = [];
		for (const facet of lit) {
			facet.overlay.classList.remove("on");
			facet.overlay.style.opacity = 0;
		}
		lit = [];
		current = undefined;
	};
	hero.addEventListener("pointermove", (event) => {
		const box = stone.getBoundingClientRect();
		const x = ((event.clientX - box.left) / box.width) * 1600;
		const y = ((event.clientY - box.top) / box.height) * 700;
		const facet = facets.find((candidate) => contains(candidate, x, y));
		if (facet === current) {
			return;
		}
		rest();
		current = facet;
		if (!facet) {
			return;
		}
		const near = facets
			.filter((other) => other !== facet)
			.map((other) => [Math.hypot(other.center[0] - x, other.center[1] - y), other])
			.sort((a, b) => a[0] - b[0])
			.map(([, other]) => other);
		timers = [
			setTimeout(() => light(facet, 0.9), 250),
			...near.slice(0, 7).map((other, index) => setTimeout(() => light(other, 0.55 - index * 0.06), 1200 + index * 420)),
		];
	});
	hero.addEventListener("pointerleave", rest);
}

try {
	rulePage();
	showAllExamples();
	redrawPluginLogos(
		"0 0 100 126",
		'<path d="M50 2 62 28 82 52 85 74 68 98 50 101 32 98 15 72 19 52 33 27 44 40 44 34Z" fill="var(--plugin)"/><path d="M50 2 62 28 50 46 44 34ZM33 27 44 40 30 58 19 52Z" fill="#fff" opacity=".32"/><path d="M85 74 68 98 50 101 60 90 70 78ZM82 52 85 74 70 78 66 58Z" fill="#000" opacity=".35"/><path d="M50 61 42 53 34 57 33 67 50 88 67 67 66 57 58 53Z" fill="#fff"/><path d="M5 121 20 109l15 12 15-12 15 12 15-12 15 12" fill="none" stroke="currentcolor" stroke-width="7"/>',
	);

	const isHome = root.hasAttribute("data-has-hero");
	const isApp = Boolean(document.querySelector('[class*="_playground_"], astro-island[component-export="Playground"]'));
	for (const tabs of document.querySelectorAll("starlight-tabs[data-open]")) {
		tabs.dataset.open = String(tabs.querySelectorAll(":scope > [data-kind]").length);
	}

	if (isHome) {
		for (const [selector, seed] of [[".pack .grid", 12], [".trail-map .rules", 5], [".sponsors-list", 31]]) {
			shareCorners(document.querySelector(selector), seed);
		}
	} else if (!isApp) {
		const title = document.querySelector("h1#_top");
		const flake = document.createElement("div");
		flake.className = "flake";
		document.querySelector(".page").prepend(flake);
		if (facts) {
			root.dataset.rule = "";
			const blade = document.createElement("ul");
			blade.className = "blade";
			for (const link of [...document.querySelectorAll("starlight-toc nav > ul > li > a")].slice(1)) {
				const item = document.createElement("li");
				const copy = document.createElement("a");
				copy.href = link.hash;
				copy.textContent = link.textContent.trim();
				item.append(copy);
				blade.append(item);
			}
			facts.after(blade);
		}
		for (const cards of document.querySelectorAll('[class*="_pluginCards_"]')) {
			shareCorners(cards, seedFrom(cards.textContent));
		}
		const cover = () => {
			flake.style.setProperty("--flake-height", `${title.getBoundingClientRect().bottom + scrollY + 48}px`);
		};
		cover();
		new ResizeObserver(cover).observe(title);
	}
	for (const tabs of document.querySelectorAll('starlight-tabs[data-open="2"]')) {
		split(tabs);
	}
	if (isHome && !globalThis.gallery.reduced && matchMedia("(hover: hover)").matches) {
		strike(document.querySelector(".stone"), document.querySelector(".hero"));
	}
} finally {
	root.setAttribute("data-ready-knapped", "");
}
