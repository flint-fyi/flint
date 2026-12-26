// Shared by the optical themes. Runs once, however many themes import it.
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

// About and Rules join the header's links, as they already have on the homepage.
function addLinks() {
	const playground = document.querySelector(".right-group > .playground-link");
	if (playground && !document.querySelector('.right-group > [href="/rules/"]')) {
		for (const [name, href] of [["About", "/about/"], ["Rules", "/rules/"]]) {
			const link = playground.cloneNode();
			link.href = href;
			link.textContent = name;
			link.removeAttribute("aria-current");
			if (globalThis.gallery.pagePath.startsWith(href)) {
				link.setAttribute("aria-current", globalThis.gallery.pagePath === href ? "page" : "true");
			}
			playground.before(link);
		}
	}
}

if (!root.dataset.kitOptics) {
	try {
		addLinks();
		tidyEmoji();
		breakTitle();
	} finally {
		root.dataset.kitOptics = "";
	}
}

// Which plugin a page belongs to, and a number from a name that's always the same.
export const plugin = /^\/rules\/([\w-]+)\//.exec(globalThis.gallery.pagePath)?.[1];
export const hash = (text) => {
	let value = 2166136261;
	for (const character of text) {
		value = Math.imul(value ^ character.codePointAt(0), 16777619) >>> 0;
	}
	return value;
};

// Calls back once per frame until it returns false. Seconds since the last frame, never more than a twentieth.
export function animate(frame) {
	let last;
	let request;
	const tick = (now) => {
		const seconds = Math.min(0.05, (now - (last ?? now - 16)) / 1000);
		last = now;
		request = undefined;
		if (frame(seconds, now) !== false) {
			request = requestAnimationFrame(tick);
		} else {
			last = undefined;
		}
	};
	return () => {
		request ??= requestAnimationFrame(tick);
	};
}

// One step toward `to` that starts and stops softly, even when `to` jumps. Returns the new value and speed.
export function glide(from, to, speed, seconds, pace) {
	const away = from - to;
	const pull = (speed + pace * away) * seconds;
	const left = Math.exp(-pace * seconds);
	return [to + (away + pull) * left, (speed - pace * pull) * left];
}
