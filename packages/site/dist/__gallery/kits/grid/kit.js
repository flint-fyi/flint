// Shared by the ruled grid themes. Runs once per page, however many times it's imported.
const root = document.documentElement;
const [, plugin, slug] = /^\/rules\/([^/]+)\/([^/]+)\/$/.exec(globalThis.gallery.pagePath) ?? [];
export const rule = slug ? { plugin, slug } : undefined;
export const pluginPage = /^\/rules\/([^/]+)\/$/.exec(globalThis.gallery.pagePath)?.[1];

const kinds = [
	[/^\s*❌\s*/u, "incorrect"],
	[/^\s*✅\s*/u, "correct"],
	[/^\s*☑️?\s*/u, "later"],
];
function takeEmoji(element) {
	const first = element.firstChild;
	if (first?.nodeType !== Node.TEXT_NODE) {
		return undefined;
	}
	for (const [pattern, kind] of kinds) {
		if (pattern.test(first.data)) {
			first.data = first.data.replace(pattern, "");
			return kind;
		}
	}
}

try {
	if (rule) {
		root.dataset.rulePage = rule.plugin;
	}
	if (pluginPage) {
		root.dataset.pluginPage = pluginPage;
	}
	for (const tab of document.querySelectorAll(".sl-markdown-content [role=tab]")) {
		const kind = takeEmoji(tab);
		if (kind) {
			tab.dataset.verdict = kind;
		}
	}
	for (const cell of document.querySelectorAll(".sl-markdown-content td:nth-child(2)")) {
		const kind = takeEmoji(cell);
		if (kind) {
			const mark = document.createElement("span");
			mark.dataset.verdict = kind;
			mark.append(...cell.childNodes);
			cell.append(mark);
		}
	}
	// Long names break between their words, not inside them.
	const title = rule && document.querySelector("h1#_top");
	if (title) {
		title.replaceChildren(
			...title.textContent.split(/(?=[A-Z])/).flatMap((word, index) => (index ? [document.createElement("wbr"), word] : [word])),
		);
	}
} finally {
	root.dataset.kit42 = "";
}
