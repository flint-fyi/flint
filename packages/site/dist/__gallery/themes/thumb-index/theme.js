import { headerLinks, isHeading, keepMenu, rule, split, underlineReports, verdictTabs } from "/__gallery/kits/signs/kit.mjs";
import { plugins } from "./plugins.js";

const root = document.documentElement;
const { pagePath } = globalThis.gallery;
const current = /^\/rules\/([\w-]+)\//.exec(pagePath)?.[1];
const content = document.querySelector(".sl-markdown-content");
const element = (tag, className, ...children) => {
	const made = document.createElement(tag);
	made.className = className;
	made.append(...children);
	return made;
};

function thumbs() {
	const nav = element("nav", "thumbs print:hidden");
	nav.setAttribute("aria-label", "Plugins");
	for (const [slug, name] of plugins) {
		const link = element("a", "", element("span", "", name));
		link.href = `/rules/${slug}/`;
		link.dataset.plugin = slug;
		if (slug === current) {
			link.setAttribute("aria-current", pagePath === link.getAttribute("href") ? "page" : "true");
		}
		nav.append(link);
	}
	document.querySelector(".page").append(nav);
}

/** The name, the facts and the definition as one run of text, with the page's title moved in to lead it. */
function entry(...parts) {
	const title = document.querySelector("main h1");
	const block = element("div", "entry", title, ...parts);
	content.prepend(block);
	return block;
}

// Dictionaries put the first and last word of a page over it. Here they're the rule before and the rule after.
async function guideWords(block) {
	const row = element("nav", "guide not-content");
	row.setAttribute("aria-label", "Neighboring rules");
	block.before(row);
	const response = await fetch(new URL(`words/${rule.plugin}.json`, import.meta.url));
	const names = await response.json();
	const at = names.findIndex((name) => name.toLowerCase() === rule.slug);
	for (const [name, label] of [[names[at - 1], "Previous rule: "], [names[at + 1], "Next rule: "]]) {
		if (at < 0 || !name) {
			row.append(document.createElement("span"));
			continue;
		}
		const link = element("a", "", element("span", "sr-only", label), ...name.split(/(?<=[a-z])(?=[A-Z])/).flatMap((word, index) => (index ? [document.createElement("wbr"), word] : [word])));
		link.href = `/rules/${rule.plugin}/${name.toLowerCase()}/`;
		row.append(link);
	}
}

/** Short sections sit two to a row, and ones with code get the whole width. */
function sections() {
	const parts = [];
	let part = element("section", "part intro");
	for (const node of [...content.childNodes]) {
		if (node instanceof Element && (node.matches(".entry, .contents, .guide, footer") || node.parentElement !== content)) {
			continue;
		}
		if (node instanceof Element && isHeading(node, 2)) {
			parts.push(part);
			part = element("section", "part");
		}
		part.append(node);
	}
	parts.push(part);
	for (const each of parts) {
		if (!each.childElementCount) {
			continue;
		}
		const wide = Boolean(each.querySelector(".spread, .expressive-code, table, starlight-tabs, .level-h3")) || each.textContent.length > 1100;
		each.classList.toggle("wide", wide);
		if (each.matches(".intro")) {
			each.classList.toggle("columns", !each.querySelector(".expressive-code, table, .starlight-aside") && each.querySelectorAll(":scope > p").length > 1);
		}
		content.append(each);
	}
	// A short section with nothing to sit beside takes the whole row.
	let waiting;
	for (const each of content.querySelectorAll(":scope > .part:not(.intro)")) {
		if (each.matches(".wide")) {
			waiting?.classList.add("wide");
			waiting = undefined;
		} else {
			waiting = waiting ? undefined : each;
		}
	}
	waiting?.classList.add("wide");
}

/** Each initial gets its own few columns, under its first and last words. */
function dictionary(table) {
	const body = table.tBodies[0];
	const rows = [...body.rows].map((row) => ({ name: row.querySelector("code")?.textContent ?? "", row }));
	for (const { row } of rows) {
		const name = row.querySelector("code a, code");
		name.innerHTML = name.innerHTML.replace(/([a-z])(?=[A-Z])/g, "$1<wbr>");
	}
	if (rows.some(({ name }) => name.includes("/"))) {
		return;
	}
	rows.sort((a, b) => a.name.localeCompare(b.name, "en"));
	const groups = rows.length < 40 ? [rows] : Object.values(Object.groupBy(rows, ({ name }) => name[0].toUpperCase()));
	for (const group of groups) {
		const part = document.createElement("tbody");
		if (groups.length > 1) {
			const words = element("tr", "span");
			for (const name of new Set([group[0].name, group.at(-1).name])) {
				words.append(element("th", "", name));
			}
			part.append(words);
		}
		part.append(...group.map(({ row }) => row));
		table.append(part);
	}
	body.remove();
}

try {
	thumbs();
	headerLinks();
	const table = content?.querySelector('table[class*="_rulesTable_"]');
	if (rule) {
		root.dataset.entry = "rule";
		keepMenu();
		const facts = content.querySelector(":scope > .details");
		const block = entry(facts, content.querySelector(":scope > .lede"));
		const contents = document.querySelector("starlight-toc");
		if (contents) {
			block.after(element("div", "contents", contents));
		}
		guideWords(block);
		underlineReports();
		for (const tabs of verdictTabs()) {
			tabs.replaceWith(element("div", "spread", ...split(tabs)));
		}
		sections();
	} else if (table && current) {
		root.dataset.entry = "plugin";
		keepMenu();
		const top = content.querySelector(".plugin-top-main");
		entry(...(top ? [top] : []));
		dictionary(table);
	}
} finally {
	root.setAttribute("data-ready-thumb-index", "");
}
