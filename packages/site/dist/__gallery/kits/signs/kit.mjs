// Shared by Thumb Index, Wood Type Riot and Stern Scoutmaster. Runs once, however many themes import it.
const root = document.documentElement;

const isRulePage = /^\/rules\/([\w-]+)\/([\w-]+)\/$/.exec(globalThis.gallery.pagePath);
export const rule =
	isRulePage && document.querySelector(".details") ? { plugin: isRulePage[1], slug: isRulePage[2] } : undefined;

const marks = {
	bad: '<svg class="k-mark k-mark-bad" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
	good: '<svg class="k-mark k-mark-good" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.5 3.5L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
export const mark = (kind) => marks[kind];

// "❌ Incorrect" and "✅ Correct" keep their words and get a drawn mark. In the presets' table, the words are enough.
function tidyEmoji() {
	for (const tab of document.querySelectorAll('.sl-markdown-content [role="tab"]')) {
		const [, emoji, text] = /^\s*(❌|✅)\s*(.*)$/s.exec(tab.textContent) ?? [];
		if (emoji) {
			const kind = emoji === "❌" ? "bad" : "good";
			tab.innerHTML = marks[kind];
			tab.append(text);
			tab.closest("starlight-tabs").classList.add("k-verdicts");
			document.getElementById(tab.getAttribute("href").slice(1))?.classList.add(`k-${kind}`);
		}
	}
	for (const cell of document.querySelectorAll(".sl-markdown-content td:nth-child(2):nth-last-child(2)")) {
		if (/^\s*(✅|☑️)/.test(cell.textContent)) {
			cell.textContent = cell.textContent.replace(/^\s*(✅|☑️)\s*/, "").replace("When Ready", "When ready");
		}
	}
}

// Long rule names break between their words instead of inside one.
function breakTitle() {
	const title = document.querySelector("main h1");
	if (rule && !title.childElementCount) {
		title.replaceChildren(...title.textContent.split(/(?<=[a-z])(?=[A-Z])/).flatMap((word, index) => (index ? [document.createElement("wbr"), word] : [word])));
	}
}

// The Incorrect and Correct tabs of a rule, as opposed to tabs of something else.
export const verdictTabs = () => [...document.querySelectorAll(".sl-markdown-content starlight-tabs.k-verdicts")].filter((tabs) => tabs.querySelectorAll('[role="tab"]').length === 2);

// Both sets of examples at once, each under its word, instead of in tabs. Call underlineReports first: it goes by the tabs.
export function split(tabs) {
	return [...tabs.querySelectorAll(':scope > [role="tabpanel"]')].map((panel, index) => {
		const kind = index ? "good" : "bad";
		const pane = document.createElement("section");
		const title = pane.appendChild(document.createElement("p"));
		pane.className = `k-pane k-pane-${kind}`;
		title.className = "k-verdict not-content";
		title.innerHTML = marks[kind];
		title.append(index ? "Correct" : "Incorrect");
		pane.append(...panel.childNodes);
		return pane;
	});
}

// What comes after something on the page, leaving out the scripts and styles that components bring along.
export function next(element) {
	let after = element.nextElementSibling;
	while (after?.matches("script, style, link")) {
		after = after.nextElementSibling;
	}
	return after;
}

// Whether something is a heading of this level or above.
export const isHeading = (element, level = 4) => element.matches?.(".sl-heading-wrapper") && Number(/level-h(\d)/.exec(element.className)?.[1]) <= level;

const beforeOptions = (element) => {
	const options = document.querySelector("#options");
	return !options || Boolean(element.compareDocumentPosition(options) & Node.DOCUMENT_POSITION_FOLLOWING);
};

function linesOf(block) {
	return [...block.querySelectorAll(":scope .ec-line > .code")];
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
			const wrapper = document.createElement("span");
			wrapper.className = "k-squiggle";
			wrapper.append(range.extractContents());
			range.insertNode(wrapper);
			return;
		}
		offset = end;
	}
}

// Underlines what Flint really reports in each Incorrect example. The ranges in marks/ come from running each rule on its page's own examples, with its default options.
export async function underlineReports({ messages = false } = {}) {
	if (!rule) {
		return;
	}
	// Found before the wait, in case the theme moves them in the meantime.
	const blocks = [...document.querySelectorAll('.k-bad[role="tabpanel"] pre')].filter(beforeOptions);
	const panels = blocks.map((block) => block.closest('[role="tabpanel"]'));
	const response = await fetch(new URL(`marks/${rule.plugin}.json`, import.meta.url));
	const found = response.ok ? (await response.json())[rule.slug] : undefined;
	if (!found) {
		return;
	}
	if (blocks.length !== found.x.length) {
		return;
	}
	let previous;
	for (const [index, block] of blocks.entries()) {
		const [length, ...reports] = found.x[index] || [];
		const lines = linesOf(block);
		const texts = lines.map((line) => line.textContent.replace(/\n$/, ""));
		if (!reports.length || texts.join("\n").length !== length) {
			previous = undefined;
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
		for (const [number, parts] of spans.entries()) {
			// Reports that overlap share one wave. Going from the end keeps the earlier offsets right.
			const merged = [];
			for (const [from, to] of parts.sort((a, b) => a[0] - b[0])) {
				if (merged.length && from <= merged.at(-1)[1]) {
					merged.at(-1)[1] = Math.max(merged.at(-1)[1], to);
				} else {
					merged.push([from, to]);
				}
			}
			for (const [from, to] of merged.reverse()) {
				underline(lines[number], from, to);
			}
		}
		if (messages) {
			// The same message under one example after another says nothing new.
			const own = [...new Set(reports.map(([, , message]) => found.m[message]))];
			const list = own.join("\n");
			const panel = panels[index];
			if (previous?.list !== list || previous.panel !== panel) {
				const note = document.createElement("p");
				note.className = "k-message not-content";
				for (const [at, message] of own.entries()) {
					if (at) {
						note.append(document.createElement("br"));
					}
					for (const [part, text] of message.split("`").entries()) {
						const code = part % 2 ? note.appendChild(document.createElement("code")) : undefined;
						(code ?? note).append(text);
					}
				}
				block.closest(".expressive-code").append(note);
			}
			previous = { list, panel };
		}
	}
}

// The header gets the two links that only the sidebar has.
export function headerLinks() {
	const { pagePath } = globalThis.gallery;
	const playground = document.querySelector(".right-group .playground-link");
	for (const [href, name] of [["/about/", "About"], ["/rules/", "Rules"]]) {
		const link = playground.cloneNode(true);
		link.href = href;
		link.textContent = name;
		link.removeAttribute("aria-current");
		if (href === "/rules/" && pagePath.startsWith(href)) {
			link.setAttribute("aria-current", pagePath === href ? "page" : "true");
		}
		playground.before(link);
	}
}

// Goes with menu.css. On wide screens the site takes the sidebar's popover away when it starts, so this gives it back.
export async function keepMenu() {
	const pane = document.getElementById("starlight__sidebar");
	if (!pane) {
		return;
	}
	root.dataset.menu = "";
	await customElements.whenDefined("sl-sidebar-pane");
	const keep = () => {
		pane.popover = "auto";
	};
	keep();
	matchMedia("(min-width: 50em)").addEventListener("change", () => queueMicrotask(keep));
}

if (!root.dataset.signs) {
	try {
		tidyEmoji();
		breakTitle();
	} finally {
		root.dataset.signs = "";
	}
}
