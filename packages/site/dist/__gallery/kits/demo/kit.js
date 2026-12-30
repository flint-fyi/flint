// Shared by the "product as the picture" themes, on every page. It changes the page once, however many themes import it.
const root = document.documentElement;
const { gallery } = globalThis;

const isRulePage = /^\/rules\/([\w-]+)\/([\w-]+)\/$/.exec(gallery.pagePath);
export const rule = isRulePage && document.querySelector("dl.details") ? { plugin: isRulePage[1], slug: isRulePage[2] } : undefined;
export const isHome = gallery.pagePath === "/";

export function element(tag, properties = {}, ...children) {
	const { data, ...rest } = properties;
	const made = Object.assign(document.createElement(tag), rest);
	Object.assign(made.dataset, data);
	made.append(...children.filter((child) => child !== undefined));
	return made;
}

// `code` in Flint's messages and descriptions becomes an element.
export const inline = (text) => text.split("`").map((part, index) => (index % 2 ? element("code", { textContent: part }) : part));
export const breakable = (name) => name.split(/(?<=[a-z\d])(?=[A-Z])/).flatMap((part, index) => (index ? [document.createElement("wbr"), part] : [part]));

// "❌ Incorrect" and "✅ Correct" keep their words, and themes style them with data-verdict.
function readVerdicts() {
	for (const tab of document.querySelectorAll('starlight-tabs [role="tab"]')) {
		const text = tab.firstChild;
		const found = text?.nodeType === Node.TEXT_NODE && /^\s*([✅❌])\uFE0F?\s*/u.exec(text.data);
		if (!found) {
			continue;
		}
		text.replaceWith(...inline(text.data.slice(found[0].length)));
		tab.dataset.verdict = found[1] === "✅" ? "good" : "bad";
		const panel = document.getElementById(tab.hash.slice(1));
		if (panel) {
			panel.dataset.verdict = tab.dataset.verdict;
		}
	}
	for (const cell of document.querySelectorAll(".sl-markdown-content td:nth-child(2)")) {
		const text = cell.firstChild;
		if (text?.nodeType === Node.TEXT_NODE) {
			text.data = text.data.replace(/^\s*[✅☑❌]\uFE0F?\s*(?=\S)/u, "");
		}
	}
}

// Long camelCase names break between their words, and nowhere else.
function breakNames() {
	const title = document.querySelector("h1#_top");
	if (rule && title?.childElementCount === 0) {
		title.replaceChildren(...breakable(title.textContent.trim()));
	}
	const narrow = matchMedia("(width < 50rem)");
	const breakTables = () => {
		if (!narrow.matches) {
			return;
		}
		for (const name of document.querySelectorAll('[class*="_rulesTable_"] td > code a, [class*="_rulesTable_"] td > code:not(:has(a))')) {
			name.replaceChildren(...breakable(name.textContent));
		}
		narrow.removeEventListener("change", breakTables);
	};
	narrow.addEventListener("change", breakTables);
	breakTables();
}

// The docs and the rules belong in the header too. Homepages have these in their HTML already.
function sectionLinks() {
	const group = document.querySelector(".right-group");
	const playground = group?.querySelector(".playground-link");
	if (!playground) {
		return;
	}
	if (!group.querySelector(".section-link")) {
		playground.before(...[["Docs", "/about/"], ["Rules", "/rules/"]].map(([textContent, href]) => element("a", { className: "section-link", href, textContent })));
	}
	const topic = document.querySelector(".starlight-sidebar-topics-current")?.textContent.trim().replace("About", "Docs");
	for (const link of group.querySelectorAll(".section-link, .playground-link, .sl-blog-header-link")) {
		if (gallery.pagePath.startsWith(new URL(link.href).pathname) || link.textContent.trim() === topic) {
			link.setAttribute("aria-current", "true");
		}
	}
}

// The first two tabs of Incorrect and Correct, and nothing from a rule's options.
export function examples() {
	const options = document.querySelector("#options");
	return [...document.querySelectorAll('starlight-tabs:has(> [data-verdict="bad"])')].filter(
		(tabs) => !options || tabs.compareDocumentPosition(options) & Node.DOCUMENT_POSITION_FOLLOWING,
	);
}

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
			const wrapper = element("span", { className: "d-mark" });
			wrapper.append(range.extractContents());
			range.insertNode(wrapper);
			return;
		}
		offset = end;
	}
}

// Underlines what Flint reports in each Incorrect example, and adds its message. The ranges in marks/ come from running each rule on its page's own examples.
// Where they don't fit the page exactly, nothing is marked.
export async function markReports({ messages = true } = {}) {
	if (!rule) {
		return;
	}
	const blocks = examples().flatMap((tabs) => [...tabs.querySelectorAll(':scope > [data-verdict="bad"] pre')]);
	const response = blocks.length ? await fetch(new URL(`marks/${rule.plugin}.json`, import.meta.url)).catch(() => undefined) : undefined;
	const found = response?.ok ? (await response.json())[rule.slug] : undefined;
	if (found?.x.length !== blocks.length) {
		return;
	}
	let previous;
	for (const [index, block] of blocks.entries()) {
		const [length, ...reports] = found.x[index] || [];
		const lines = [...block.querySelectorAll(".ec-line > .code")];
		const texts = lines.map((line) => line.textContent.replace(/\n$/, ""));
		if (!reports.length || texts.join("\n").length !== length) {
			previous = undefined;
			continue;
		}
		let start = 0;
		const spans = texts.map((text) => {
			const parts = [];
			for (const [begin, end] of [...reports].sort((a, b) => a[0] - b[0])) {
				const from = Math.max(begin - start, text.length - text.trimStart().length);
				const to = Math.min(end - start, text.trimEnd().length);
				const last = parts.at(-1);
				if (from >= to) {
					continue;
				}
				// Reports that overlap share one squiggle.
				if (last && from <= last[1]) {
					last[1] = Math.max(last[1], to);
				} else {
					parts.push([from, to]);
				}
			}
			start += text.length + 1;
			return parts;
		});
		for (const [number, parts] of spans.entries()) {
			for (const [from, to] of parts.reverse()) {
				underline(lines[number], from, to);
			}
		}
		if (messages) {
			// The same message under one example after another says nothing new.
			const own = [...new Set(reports.map(([, , message]) => found.m[message]))];
			const text = own.join("\n");
			if (previous !== text) {
				block.closest(".expressive-code").append(element("div", { className: "d-messages not-content" }, ...own.map((message) => element("p", { className: "d-message" }, ...inline(message)))));
			}
			previous = text;
		}
	}
	root.dataset.marked = "";
}

// Copies the text an element names, and says so for a moment.
export function copyButton(button, text) {
	const label = button.textContent;
	button.addEventListener("click", async () => {
		await navigator.clipboard.writeText(text());
		button.textContent = "Copied";
		setTimeout(() => (button.textContent = label), 1600);
	});
}

// Arrow keys, Home and End move between a row or column of tabs, and moving selects.
export function tabList(list, select) {
	const tabs = [...list.querySelectorAll('[role="tab"]')];
	const choose = (tab, focus) => {
		for (const other of tabs) {
			other.setAttribute("aria-selected", String(other === tab));
			other.tabIndex = other === tab ? 0 : -1;
			const panel = document.getElementById(other.getAttribute("aria-controls"));
			if (panel) {
				panel.hidden = other !== tab;
			}
		}
		if (focus) {
			tab.focus({ preventScroll: true });
		}
		select?.(tab, tabs.indexOf(tab));
	};
	list.addEventListener("click", (event) => {
		const tab = event.target.closest('[role="tab"]');
		if (tab) {
			choose(tab);
		}
	});
	list.addEventListener("keydown", (event) => {
		const at = tabs.indexOf(document.activeElement);
		const next = { ArrowDown: at + 1, ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at - 1, End: tabs.length - 1, Home: 0 }[event.key];
		if (at >= 0 && next !== undefined && !event.metaKey && !event.ctrlKey && !event.altKey) {
			event.preventDefault();
			// The gallery flips themes with the left and right arrows.
			event.stopPropagation();
			choose(tabs[(next + tabs.length) % tabs.length], true);
		}
	});
	return { choose, tabs };
}

// Applies and undoes the fixes that Flint makes to the examples in a [data-fixes] list.
export function fixes(container) {
	const button = container.querySelector("[data-fix]");
	button?.addEventListener("click", () => {
		const fixed = container.toggleAttribute("data-fixed");
		button.setAttribute("aria-pressed", String(fixed));
	});
}

// The package manager picked in one place changes every command.
export function packageManagers(scope) {
	for (const list of scope.querySelectorAll("[data-managers]")) {
		tabList(list, (tab) => {
			scope.dataset.manager = tab.dataset.manager;
			for (const output of scope.querySelectorAll("[data-command]")) {
				output.textContent = JSON.parse(output.dataset.command)[tab.dataset.manager];
			}
			for (const other of scope.querySelectorAll("[data-managers]")) {
				for (const twin of other.querySelectorAll('[role="tab"]')) {
					const same = twin.dataset.manager === tab.dataset.manager;
					twin.setAttribute("aria-selected", String(same));
					twin.tabIndex = same ? 0 : -1;
				}
			}
		});
	}
	for (const button of scope.querySelectorAll("[data-copy]")) {
		copyButton(button, () => scope.querySelector(button.dataset.copy).textContent);
	}
}

export const loadRules = async () => (await fetch(new URL("rules.json", import.meta.url))).json();

// Rules whose names, plugins or descriptions have every word that was typed, best matches first.
export function search(data, text, limit) {
	const words = text.toLowerCase().split(/[\s/]+/).filter(Boolean);
	const found = [];
	for (const plugin of data.plugins) {
		for (const [name, about, presets] of plugin.rules) {
			const id = `${plugin.id}/${name}`;
			const [where, all] = [id.toLowerCase(), `${id} ${plugin.name} ${about}`.toLowerCase()];
			if (words.every((word) => all.includes(word))) {
				found.push({ about, href: `/rules/${plugin.id}/${name.toLowerCase()}/`, id, name, plugin, presets, score: words.filter((word) => where.includes(word)).length });
			}
		}
	}
	return found.sort((a, b) => b.score - a.score).slice(0, limit);
}

if (!root.dataset.demo) {
	try {
		readVerdicts();
		breakNames();
		sectionLinks();
	} finally {
		root.dataset.demo = "ready";
	}
}
