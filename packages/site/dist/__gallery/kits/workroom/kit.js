// Small changes to the page that CSS can't make, shared by this kit's themes. Each function is safe to call twice.
export const root = document.documentElement;
export const path = globalThis.gallery.pagePath;

const match = /^\/rules\/([\w-]+)\/([\w-]+)\/$/.exec(path);
export const rule = match && document.querySelector(".sl-markdown-content > .details") ? { plugin: match[1], slug: match[2] } : undefined;
export const plugin = rule?.plugin ?? /^\/rules\/([\w-]+)\/$/.exec(path)?.[1];

export function make(tag, properties = {}, ...children) {
	const element = Object.assign(document.createElement(tag), properties);
	element.append(...children);
	return element;
}

const verdicts = { "☑": "", "✅": "good", "❌": "bad" };

// Emoji for right and wrong become words that each theme styles with data-verdict, and `code` in tabs is set as code.
function readVerdicts() {
	for (const tab of document.querySelectorAll('.sl-markdown-content starlight-tabs [role="tab"]')) {
		const text = tab.firstChild;
		const found = text?.nodeType === Node.TEXT_NODE && /^\s*([✅❌])\uFE0F?\s*/u.exec(text.data);
		if (!found) {
			continue;
		}
		const label = text.data.slice(found[0].length);
		text.replaceWith(...label.split("`").map((part, index) => (index % 2 === 0 ? part : make("code", { textContent: part }))));
		const verdict = verdicts[found[1]];
		tab.dataset.verdict = verdict;
		const panel = panelOf(tab);
		if (panel) {
			panel.dataset.verdict = verdict;
		}
	}
	for (const cell of document.querySelectorAll(".sl-markdown-content td:nth-child(2)")) {
		const text = cell.firstChild;
		if (text?.nodeType === Node.TEXT_NODE) {
			text.data = text.data.replace(/^\s*[✅☑❌]\uFE0F?\s*(?=\S)/u, "");
		}
	}
}

export const panelOf = (tab) => document.getElementById(tab.getAttribute("aria-controls") ?? tab.hash.slice(1));

// Shows Incorrect and Correct at the same time instead of in tabs. Returns the groups it opened up.
export function openExamples() {
	const opened = [];
	for (const tabs of document.querySelectorAll("starlight-tabs:not([data-open])")) {
		const list = [...tabs.querySelectorAll(':scope > .tablist-wrapper [role="tab"]')];
		if (list.length !== 2 || !list.every((tab) => tab.dataset.verdict)) {
			continue;
		}
		tabs.dataset.open = "";
		for (const tab of list) {
			const panel = panelOf(tab);
			const label = make("p", { className: "verdict not-content", id: `${panel.id}-verdict` }, ...[...tab.childNodes].map((node) => node.cloneNode(true)));
			panel.setAttribute("role", "group");
			panel.setAttribute("aria-labelledby", label.id);
			panel.removeAttribute("tabindex");
			panel.prepend(label);
		}
		opened.push(tabs);
	}
	return opened;
}

// Adds About and Rules to the header's links and marks where you are. The homepages have them already.
function sectionLinks() {
	const group = document.querySelector(".right-group");
	const playground = group?.querySelector(".playground-link");
	if (!playground) {
		return;
	}
	if (!group.querySelector(".section-link")) {
		for (const [name, href] of [["About", "/about/"], ["Rules", "/rules/"]]) {
			playground.before(make("a", { className: "section-link", href, textContent: name }));
		}
	}
	const current = document.querySelector(".starlight-sidebar-topics-current")?.textContent.trim();
	for (const link of group.querySelectorAll(".section-link, .playground-link, .sl-blog-header-link")) {
		const href = new URL(link.href).pathname;
		if (path.startsWith(href) || link.textContent.trim() === current) {
			link.setAttribute("aria-current", path === href ? "page" : "true");
		}
	}
}

// Lets long camelCase names break between words, and nowhere else.
export const breakable = (name) => name.split(/(?<=[a-z\d])(?=[A-Z])/).flatMap((part, index) => (index === 0 ? [part] : [document.createElement("wbr"), part]));

function breakTitle() {
	const title = document.querySelector("h1#_top");
	if (title?.childElementCount === 0) {
		title.replaceChildren(...(rule ? breakable(title.textContent.trim()) : [title.textContent.trim().replace(" - ", "\u00A0- ")]));
	}
}

function breakTables() {
	const narrow = matchMedia("(width < 50rem)");
	const apply = () => {
		if (narrow.matches) {
			for (const name of document.querySelectorAll('[class*="_rulesTable_"] td > code a, [class*="_rulesTable_"] td > code:not(:has(a))')) {
				name.replaceChildren(...breakable(name.textContent));
			}
			narrow.removeEventListener("change", apply);
		}
	};
	narrow.addEventListener("change", apply);
	apply();
}

const beforeOptions = (element) => {
	const options = document.querySelector("#options");
	return !options || Boolean(element.compareDocumentPosition(options) & Node.DOCUMENT_POSITION_FOLLOWING);
};

// Wraps part of a line, splitting only the tokens at its ends.
function underline(line, from, to) {
	const range = document.createRange();
	const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
	let offset = 0;
	let started = false;
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const end = offset + node.length;
		if (!started && from < end) {
			range.setStart(node, from - offset);
			started = true;
		}
		if (started && to <= end) {
			range.setEnd(node, to - offset);
			const wrapper = make("span", { className: "k-squiggle" }, range.extractContents());
			range.insertNode(wrapper);
			return wrapper;
		}
		offset = end;
	}
}

export const inline = (text) => text.split("`").map((part, index) => (index % 2 === 0 ? part : make("code", { textContent: part })));

// Underlines what Flint really reports in each Incorrect example. The ranges in marks/ come from running each rule
// on its page's own examples, with its default options. Resolves to what it found: the block, its underlines and the messages.
export async function underlineReports() {
	if (!rule) {
		return [];
	}
	const blocks = [...document.querySelectorAll('[data-verdict="bad"] pre')].filter(beforeOptions);
	const response = blocks.length > 0 && (await fetch(new URL(`marks/${rule.plugin}.json`, import.meta.url)).catch(() => undefined));
	const found = response?.ok ? (await response.json())[rule.slug] : undefined;
	if (!found || blocks.length !== found.x.length) {
		return [];
	}
	const results = [];
	for (const [index, block] of blocks.entries()) {
		const [length, ...reports] = found.x[index] || [];
		const lines = [...block.querySelectorAll(":scope .ec-line > .code")];
		const texts = lines.map((line) => line.textContent.replace(/\n$/, ""));
		if (reports.length === 0 || texts.join("\n").length !== length) {
			continue;
		}
		const spans = lines.map(() => []);
		for (const [begin, end] of reports) {
			let start = 0;
			for (const [number, text] of texts.entries()) {
				const from = Math.max(begin - start, text.length - text.trimStart().length);
				const to = Math.min(end - start, text.trimEnd().length);
				if (from < to) {
					spans[number].push([from, to]);
				}
				start += text.length + 1;
			}
		}
		const underlines = [];
		for (const [number, parts] of spans.entries()) {
			// Reports that overlap share one wave. Going from the end keeps the earlier offsets right.
			const merged = [];
			for (const [from, to] of parts.sort((a, b) => a[0] - b[0])) {
				if (merged.length > 0 && from <= merged.at(-1)[1]) {
					merged.at(-1)[1] = Math.max(merged.at(-1)[1], to);
				} else {
					merged.push([from, to]);
				}
			}
			const wrapped = merged.reverse().map(([from, to]) => underline(lines[number], from, to));
			underlines.push(...wrapped.reverse().filter(Boolean));
		}
		results.push({ block, frame: block.closest(".expressive-code"), messages: [...new Set(reports.map(([, , message]) => found.m[message]))], underlines });
	}
	return results;
}

// Puts what Flint says under each example. The same message under one example after another says nothing new.
export function writeMessages(results) {
	let previous;
	for (const { frame, messages } of results) {
		const list = messages.join("\n");
		if (list !== previous) {
			frame.append(make("div", { className: "k-message not-content" }, ...messages.map((message) => make("p", {}, ...inline(message)))));
		}
		previous = list;
	}
}

// Every rule of a plugin that has a page: name, description as HTML, and presets.
export async function rulesOf(id) {
	const response = await fetch(new URL(`rules/${id}.json`, import.meta.url)).catch(() => undefined);
	return response?.ok ? (await response.json()).map(([name, about, presets]) => ({ about, href: `/rules/${id}/${name.toLowerCase()}/`, name, presets, slug: name.toLowerCase() })) : [];
}

export const pluginName = () => document.querySelector(".sl-markdown-content > .details a")?.textContent.trim();

export function refine(...steps) {
	try {
		readVerdicts();
		breakTitle();
		breakTables();
		sectionLinks();
		for (const step of steps) {
			step();
		}
	} finally {
		root.dataset.refined = "";
	}
}

// With menu.css, the site's menu is the popover it is on phones at every width. It takes the popover away on wide screens when it starts.
export async function keepMenu() {
	const pane = document.getElementById("starlight__sidebar");
	if (!pane) {
		return;
	}
	await customElements.whenDefined("sl-sidebar-pane");
	const keep = () => {
		pane.popover = "auto";
	};
	keep();
	matchMedia("(min-width: 50em)").addEventListener("change", () => queueMicrotask(keep));
}

// Calls back with how the page is laid out: now, and whenever its size changes or its fonts arrive.
export function whenLaidOut(callback) {
	let waiting;
	const run = () => {
		waiting ??= requestAnimationFrame(() => {
			waiting = undefined;
			callback();
		});
	};
	new ResizeObserver(run).observe(document.body);
	document.fonts.ready.then(run);
	addEventListener("resize", run);
}

// Puts links to the rules before and after this one where guides have theirs.
export async function linkNeighbors() {
	const links = document.querySelector(".pagination-links");
	if (!rule || !links || links.childElementCount > 0) {
		return;
	}
	const rules = await rulesOf(rule.plugin);
	const at = rules.findIndex(({ slug }) => slug === rule.slug);
	for (const [rel, text, other] of [["prev", "Previous rule", rules[at - 1]], ["next", "Next rule", rules[at + 1]]]) {
		if (at >= 0 && other) {
			links.append(make("a", { href: other.href, rel }, make("span", {}, text, make("br"), make("span", { className: "link-title" }, ...breakable(other.name)))));
		}
	}
}
