import { headerLinks, isHeading, rule, split, underlineReports, verdictTabs } from "/__gallery/kits/signs/kit.mjs";

const root = document.documentElement;
const content = document.querySelector(".sl-markdown-content");
const element = (tag, className, ...children) => {
	const made = document.createElement(tag);
	made.className = className;
	made.append(...children);
	return made;
};

// Widths of the characters from space to ~, for a size of 100, in the wide and the condensed face.
const widths = {
	tall: [14, 19, 31, 51, 40, 57, 45, 16, 23, 23, 33, 35, 17, 28, 18, 25, 46, 25, 41, 43, 42, 42, 44, 37, 45, 44, 19, 19, 35, 35, 35, 38, 58, 45, 44, 44, 45, 40, 38, 46, 46, 20, 30, 42, 37, 60, 44, 47, 43, 47, 44, 42, 39, 46, 44, 67, 43, 42, 37, 23, 25, 23, 35, 31, 36, 40, 43, 39, 43, 40, 27, 42, 42, 19, 19, 39, 19, 61, 42, 41, 43, 43, 29, 37, 29, 41, 40, 58, 37, 38, 34, 26, 19, 26, 35],
	wide: [22, 30, 46, 84, 79, 107, 90, 25, 38, 38, 55, 59, 29, 48, 29, 59, 91, 48, 79, 83, 86, 81, 83, 72, 87, 84, 29, 30, 59, 59, 59, 77, 108, 90, 82, 90, 89, 76, 72, 94, 87, 32, 53, 82, 70, 120, 85, 91, 79, 91, 81, 83, 80, 85, 91, 130, 90, 95, 83, 39, 59, 39, 59, 56, 46, 69, 78, 72, 78, 74, 56, 72, 72, 30, 30, 70, 30, 107, 72, 76, 78, 78, 51, 69, 57, 72, 72, 109, 65, 70, 67, 46, 28, 46, 59],
};
const widthOf = (text, face) => [...text].reduce((sum, character) => sum + (widths[face][character.codePointAt(0) - 32] ?? 70), 0) / 100;

/** The name goes in wide letters when they fit on its plate at a good size, and in tall ones otherwise. */
function nameplate(title) {
	const text = title.textContent.trim();
	const face = widthOf(text, "wide") < 11.5 ? "wide" : "tall";
	const words = text.includes(" ") ? text.split(" ") : text.split(/(?<=[a-z])(?=[A-Z])/);
	title.classList.add(face);
	title.style.setProperty("--width", widthOf(text, face).toFixed(2));
	title.style.setProperty("--longest", Math.max(...words.map((word) => widthOf(word, face))).toFixed(2));
}

/** Each section becomes its own sign. Two short ones share a row. */
function signs() {
	const parts = [];
	let part = element("section", "sign white part");
	for (const node of [...content.childNodes]) {
		if (node instanceof Element && isHeading(node, 2)) {
			parts.push(part);
			part = element("section", "sign white part");
		}
		part.append(node);
	}
	parts.push(part);
	let waiting;
	for (const each of parts) {
		if (![...each.children].some((child) => !child.matches("script, style, link"))) {
			continue;
		}
		const small = Boolean(rule) && isHeading(each.firstElementChild, 2) && !each.querySelector("pre, table, .level-h3, starlight-tabs") && each.textContent.length < 520;
		each.classList.toggle("small", small);
		if (small && waiting) {
			waiting.classList.add("shared");
			each.classList.add("shared");
			waiting = undefined;
		} else {
			waiting = small ? each : undefined;
		}
		content.append(each);
	}
}

/** The verdicts: a prohibition and an instruction, each a painted field with its symbol. */
function verdicts() {
	for (const [index, tabs] of verdictTabs().entries()) {
		const panes = split(tabs);
		for (const [at, pane] of panes.entries()) {
			pane.classList.toggle("first", index === 0);
			const heading = pane.querySelector(".k-verdict");
			heading.replaceChildren(element("i", `symbol ${at ? "good" : "bad"}`), element("span", "word", heading.textContent));
		}
		tabs.replaceWith(element("div", "verdicts", ...panes));
	}
}

try {
	headerLinks();
	const title = root.hasAttribute("data-has-hero") || !content || location.pathname.startsWith("/playground") ? undefined : document.querySelector("main .content-panel h1");
	if (title) {
		root.dataset.wall = "";
		nameplate(title);
		const plate = title.closest(".sl-container");
		plate.classList.add("sign", "blue", "nameplate", "chips-2");
		if (rule) {
			plate.append(...content.querySelectorAll(":scope > .lede, :scope > .details"));
			plate.classList.add("sl-markdown-content");
		} else {
			plate.append(...content.querySelectorAll(":scope > .plugin-top-main"));
		}
		underlineReports();
		verdicts();
		const footer = document.querySelector("main footer");
		signs();
		if (footer && content.contains(footer)) {
			content.after(footer);
		}
		document.querySelector(".sidebar-content")?.classList.add("sign", "white");
		document.querySelector(".right-sidebar-panel .sl-container")?.classList.add("sign", "white");
	}
} finally {
	root.setAttribute("data-ready-stern-scoutmaster", "");
}
