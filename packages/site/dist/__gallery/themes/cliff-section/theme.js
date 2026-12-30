import { flame, love, redrawPluginLogos, rulePage, showAllExamples, squiggle } from "/__gallery/kits/stone/rules.js";
import { edge, seedFrom, seeded } from "/__gallery/kits/stone/strata.js";

const root = document.documentElement;
const make = (tag, className, html = "") => {
	const element = document.createElement(tag);
	element.className = className;
	element.innerHTML = html;
	return element;
};

// Which bed each section of a page lies in, from the top of the cliff down.
const deep = ["clay", "slate", "shale", "coal", "oil"];
const pale = ["marl", "sage", "mist", "rose", "marl"];

function layBeds(text) {
	const isRule = Boolean(text.querySelector(":scope > dl.details"));
	text.classList.toggle("many", text.querySelectorAll("[data-examples]").length > 1);
	const beds = [make("section", "bed")];
	for (const child of [...text.childNodes]) {
		if (child.nodeType === Node.ELEMENT_NODE && child.matches(".sl-heading-wrapper.level-h2")) {
			beds.push(make("section", "bed"));
		}
		beds.at(-1).append(child);
	}
	const title = document.querySelector("h1#_top");
	beds[0].prepend(title);
	text.append(...beds);

	const colors = isRule ? deep : pale;
	const rest = beds.slice(1).filter((bed) => !isRule || !bed.querySelector("#examples"));
	beds[0].dataset.bed = "chalk";
	for (const bed of beds.slice(1)) {
		bed.dataset.bed = "marl";
	}
	for (const [index, bed] of rest.entries()) {
		bed.dataset.bed = isRule ? colors[Math.min(colors.length - 1, Math.floor((index * colors.length) / Math.max(colors.length, rest.length)))] : colors[index % colors.length];
	}

	// The table of contents is the drawing's key: every bed's color with its name.
	const contents = document.querySelector("starlight-toc");
	if (contents && beds.length > 1) {
		for (const link of contents.querySelectorAll("nav > ul > li > a")) {
			const bed = document.getElementById(decodeURIComponent(link.hash.slice(1)))?.closest(".bed");
			if (bed) {
				link.style.setProperty("--swatch", bed.querySelector("#examples") && isRule ? (text.matches(".many") ? "linear-gradient(var(--rose) 50%, var(--sage) 50%)" : "linear-gradient(var(--red) 50%, var(--green) 50%)") : `var(--${bed.dataset.bed})`);
			}
		}
		const key = make("aside", "key not-content");
		key.classList.toggle("long", contents.querySelectorAll("a").length > 20);
		key.append(contents);
		beds[0].append(key);
	}
	// Tables and code may be wider than a line of reading.
	for (const tabs of text.querySelectorAll("starlight-tabs[data-open]")) {
		// What follows the examples lies on the page's own bed again.
		let next = tabs.nextElementSibling;
		while (next?.matches("script, style")) {
			next = next.nextElementSibling;
		}
		const bed = tabs.closest(".bed");
		if (next && !next.matches("starlight-tabs[data-open]")) {
			const resume = make("div", "resume");
			resume.dataset.bed = bed.dataset.bed;
			tabs.after(resume);
		} else if (!next) {
			bed.classList.add("ends-in-examples");
		}
	}
	return beds;
}

// Every plugin or page from the sidebar, as shingle at the foot of the cliff.
function layBeach(footer) {
	const lists = [...document.querySelectorAll("#starlight__sidebar .top-level > li:not(:has(.sl-blog-mobile-link))")];
	if (lists.length === 0) {
		return;
	}
	const beach = make("nav", "bed beach not-content");
	beach.dataset.bed = "beach";
	beach.setAttribute("aria-label", "Pages");
	const random = seeded(1066);
	const pebbles = make("div", "face pebbles");
	const loose = [];
	for (const item of lists) {
		const links = [...item.querySelectorAll("a")];
		const group = item.querySelector(".group-label");
		const list = make("ul", "");
		for (const link of links) {
			const pebble = make("li", "");
			const copy = make("a", `pebble stone-${1 + Math.floor(random() * 5)}`, `<i></i><span>${link.textContent.trim()}</span>`);
			copy.href = link.getAttribute("href");
			if (link.getAttribute("aria-current")) {
				copy.setAttribute("aria-current", "page");
			}
			const corner = () => Math.round(33 + random() * 34);
			const [a, b, c, d] = [corner(), corner(), corner(), corner()];
			copy.style.setProperty("--shape", `${a}% ${100 - a}% ${b}% ${100 - b}% / ${c}% ${d}% ${100 - d}% ${100 - c}%`);
			copy.style.setProperty("--room", `${(0.65 + random() ** 2 * 1.25).toFixed(2)}rem ${(1.35 + random() * 1.1).toFixed(2)}rem`);
			copy.style.setProperty("--vein", `${Math.round(random() * 180)}deg`);
			copy.style.setProperty("--drop", `${Math.round(random() * 14 - 7)}px`);
			pebble.append(copy);
			(group ? list : (loose[0] ?? (loose[0] = make("ul", "")))).append(pebble);
		}
		if (group) {
			const section = make("div", "drift");
			section.append(make("h2", "", group.textContent.trim()), list);
			pebbles.append(section);
		}
	}
	if (loose[0]) {
		const section = make("div", "drift");
		section.append(loose[0]);
		pebbles.prepend(section);
	}
	beach.append(pebbles);
	footer.before(beach);
	return beach;
}

try {
	rulePage();
	showAllExamples();
	redrawPluginLogos("0 0 100 124", `<path d="${flame}" fill="var(--plugin)"/><path d="${love}" fill="var(--sl-color-black)"/><path d="${squiggle}" fill="none" stroke="currentcolor" stroke-width="7" stroke-linecap="round"/>`);

	const header = document.querySelector("header.header");
	const playground = document.querySelector("a.playground-link");
	for (const [name, href] of [["Rules", "/rules/"], ["About", "/about/"]]) {
		const link = make("a", "playground-link", name);
		link.href = href;
		(playground.previousElementSibling?.matches(".playground-link") ? playground.previousElementSibling : playground).before(link);
	}
	header.append(make("div", "turf"));

	const text = document.querySelector(".sl-markdown-content");
	const footer = document.querySelector("main footer");
	const isApp = Boolean(document.querySelector('[class*="_playground_"], astro-island[component-export="Playground"]'));
	if (!root.hasAttribute("data-has-hero") && text && !isApp) {
		root.dataset.beds = "";
		layBeds(text);
		layBeach(footer);
	}
	if (!isApp) {
		footer.classList.add("sea");
		footer.prepend(make("div", "tide"));
		const page = seedFrom(globalThis.gallery.pagePath);
		const bands = [...document.querySelectorAll(".bed, .resume, [data-examples][data-open] > [data-kind]")];
		const faults = [260, -330, 120, -120];
		for (const [index, band] of bands.entries()) {
			if (index === 0) {
				continue;
			}
			const many = Boolean(document.querySelector(".many"));
			const name = (element) => element.dataset.bed ?? (element.dataset.kind === "correct" ? (many ? "sage" : "green") : many ? "rose" : "red");
			const isHome = root.hasAttribute("data-has-hero");
			const thin = !band.matches(".bed") && document.querySelectorAll("[data-examples]").length > 1;
			band.prepend(
				make("div", "", edge({
					above: `var(--${name(bands[index - 1])})`,
					below: `var(--${name(band)})`,
					fault: !thin && (isHome || index % 3 === 1) ? { slip: (index % 2 ? 1 : -1) * (isHome ? 34 : 18), x: faults[index % 4] } : undefined,
					height: isHome ? 150 : thin ? 34 : 84,
					layers: isHome ? 5 : thin ? 1 : 3,
					seed: page + index * 101,
					wild: thin ? 1.6 : 1,
				})).firstChild,
			);
		}
	}
} finally {
	root.setAttribute("data-ready-cliff-section", "");
}
