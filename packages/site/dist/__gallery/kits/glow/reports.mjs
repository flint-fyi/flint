// Underlines what Flint reports in a rule page's Incorrect examples.

const isRulePage = /^\/rules\/([\w-]+)\/([\w-]+)\/$/.exec(globalThis.gallery.pagePath);
export const rule =
	isRulePage && document.querySelector(".details") ? { plugin: isRulePage[1], slug: isRulePage[2] } : undefined;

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
	const blocks = [...document.querySelectorAll('[data-verdict="bad"][id^="tab-panel"] pre')].filter(beforeOptions);
	const panels = blocks.map((block) => block.closest('[id^="tab-panel"]'));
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

