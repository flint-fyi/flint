// Small changes to the page that CSS can't make, shared by the light and color themes. Each function is safe to call twice.
const root = document.documentElement;

const marks = { "☑": "", "✅": "good", "❌": "bad" };

// Emoji for right and wrong become words that each theme styles with data-verdict, and `code` in tabs is set as code.
function readVerdicts() {
	for (const tab of document.querySelectorAll('starlight-tabs [role="tab"]')) {
		const text = tab.firstChild;
		const found = text?.nodeType === Node.TEXT_NODE && /^\s*([✅❌])\uFE0F?\s*/u.exec(text.data);
		if (!found) {
			continue;
		}
		const label = text.data.slice(found[0].length);
		text.replaceWith(...label.split("`").map((part, index) => (index % 2 === 0 ? part : Object.assign(document.createElement("code"), { textContent: part }))));
		const verdict = marks[found[1]];
		tab.dataset.verdict = verdict;
		const panel = document.getElementById(tab.getAttribute("aria-controls") ?? tab.hash.slice(1));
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

// Shows Incorrect and Correct one after the other instead of in tabs.
export function stackExamples() {
	for (const tabs of document.querySelectorAll("starlight-tabs:not([data-stacked])")) {
		const list = [...tabs.querySelectorAll(':scope > .tablist-wrapper [role="tab"]')];
		if (list.length === 0 || !list.every((tab) => tab.dataset.verdict)) {
			continue;
		}
		tabs.dataset.stacked = "";
		for (const tab of list) {
			const panel = document.getElementById(tab.getAttribute("aria-controls") ?? tab.hash.slice(1));
			const label = document.createElement("p");
			label.className = "verdict not-content";
			label.id = `${panel.id}-verdict`;
			label.append(...[...tab.childNodes].map((node) => node.cloneNode(true)));
			panel.setAttribute("role", "group");
			panel.setAttribute("aria-labelledby", label.id);
			panel.removeAttribute("tabindex");
			panel.prepend(label);
		}
	}
}

// Adds About and Rules to the header's links and marks where you are.
export function sectionLinks() {
	const group = document.querySelector(".right-group");
	const playground = group?.querySelector(".playground-link");
	if (!playground) {
		return;
	}
	if (!group.querySelector(".section-link")) {
		for (const [name, href] of [["About", "/about/"], ["Rules", "/rules/"]]) {
			const link = document.createElement("a");
			link.className = "section-link";
			link.href = href;
			link.textContent = name;
			playground.before(link);
		}
	}
	const current = document.querySelector(".starlight-sidebar-topics-current")?.textContent.trim();
	const path = globalThis.gallery?.pagePath ?? location.pathname;
	for (const link of group.querySelectorAll(".section-link, .playground-link, .sl-blog-header-link")) {
		const href = new URL(link.href).pathname;
		if (path.startsWith(href) || link.textContent.trim() === current) {
			link.setAttribute("aria-current", path === href ? "page" : "true");
		}
	}
}

export const rulePage = () => {
	const details = document.querySelector(".sl-markdown-content > dl.details");
	return details ? { details, lede: document.querySelector(".sl-markdown-content > .lede"), title: document.querySelector("h1#_top") } : undefined;
};

// Lets long camelCase names break between words, and nowhere else.
function breakNames(names) {
	for (const name of names) {
		if (name.childElementCount > 0) {
			continue;
		}
		const parts = name.textContent.split(/(?<=[a-z\d])(?=[A-Z])/);
		name.replaceChildren(...parts.flatMap((part, index) => (index === 0 ? [part] : [document.createElement("wbr"), part])));
	}
}

// A dash in a title stays at the end of its line.
function breakTitle() {
	const title = document.querySelector("h1#_top");
	if (title?.childElementCount === 0) {
		title.textContent = title.textContent.trim().replace(" - ", "\u00A0- ");
	}
	if (rulePage()) {
		breakNames([title]);
	}
}

// The rules tables only need their names broken on narrow screens, so nothing is done to them until then.
function breakTables() {
	const narrow = matchMedia("(width < 50rem)");
	const apply = () => {
		if (narrow.matches) {
			breakNames(document.querySelectorAll('[class*="_rulesTable_"] td > code a, [class*="_rulesTable_"] td > code:not(:has(a))'));
			narrow.removeEventListener("change", apply);
		}
	};
	narrow.addEventListener("change", apply);
	apply();
}

// A page's title, and a rule's summary and facts, as one block that each theme can set as a whole.
export function gatherTitle({ contents = false } = {}) {
	const title = document.querySelector("main h1#_top");
	const holder = title?.parentElement;
	if (!holder || holder.classList.contains("k-title")) {
		return;
	}
	holder.classList.add("k-title");
	const found = rulePage();
	if (found) {
		const facts = document.createElement("div");
		facts.className = "k-facts sl-markdown-content";
		facts.append(...[found.lede, found.details].filter(Boolean));
		holder.append(facts);
	}
	const toc = contents && document.querySelector(".right-sidebar-panel starlight-toc");
	if (toc) {
		holder.append(toc);
		root.dataset.contents = "title";
	}
}

// Hands the height of the title's panel to CSS, for contents that start below it.
export function measureTitle() {
	const panel = document.querySelector(".content-panel:has(.k-title)");
	if (panel) {
		new ResizeObserver(() => root.style.setProperty("--title-height", `${Math.round(panel.offsetHeight)}px`)).observe(panel);
	}
}

// At the top of a page nothing is marked as current yet, so the first entry is, until the site's own script marks one.
function markFirst() {
	const toc = document.querySelector("starlight-toc");
	const first = toc?.querySelector("a");
	if (!first || toc.querySelector("[aria-current]")) {
		return;
	}
	first.setAttribute("aria-current", "true");
	new MutationObserver((_, observer) => {
		const current = [...toc.querySelectorAll('[aria-current="true"]')];
		if (current.length > 1) {
			first.removeAttribute("aria-current");
			observer.disconnect();
		}
	}).observe(toc, { attributeFilter: ["aria-current"], subtree: true });
}

export function refine(...steps) {
	try {
		readVerdicts();
		breakTitle();
		breakTables();
		for (const step of steps) {
			step();
		}
		markFirst();
	} finally {
		root.dataset.refined = "";
	}
}
