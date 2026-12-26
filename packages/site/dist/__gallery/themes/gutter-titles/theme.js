import { pluginPage, rule } from "../../kits/grid/kit.js";

// Every section after the title becomes a row: its heading in the gutter, and everything under it in the wide column.
const root = document.documentElement;
try {
	const content = !root.hasAttribute("data-has-hero") && document.querySelector(".sl-markdown-content");
	if (content) {
		const rows = [];
		let row;
		for (const child of [...content.childNodes]) {
			if (!row || (child.nodeType === Node.ELEMENT_NODE && child.matches(".sl-heading-wrapper.level-h2"))) {
				const section = document.createElement("section");
				const body = document.createElement("div");
				const gutter = document.createElement("div");
				section.className = "row";
				gutter.className = "gutter";
				body.className = "wide";
				section.append(gutter, body);
				rows.push(section);
				row = { body, gutter };
				if (rows.length > 1) {
					gutter.append(child);
					continue;
				}
			}
			row.body.append(child);
		}
		// The gutter is narrow, so a long name in a title breaks between its words.
		for (const code of rows.flatMap((section) => [...section.firstElementChild.querySelectorAll("h2 code")])) {
			code.replaceChildren(...code.textContent.split(/(?=[A-Z])/).flatMap((word, index) => (index ? [document.createElement("wbr"), word] : [word])));
		}
		// With no contents column, a section with parts of its own lists them under its title.
		for (const section of rows) {
			const parts = [...section.querySelectorAll(":scope > .wide > .level-h3 > h3[id]")];
			if (parts.length > 1) {
				const list = document.createElement("ul");
				list.className = "parts";
				list.append(
					...parts.map((part) => {
						const item = document.createElement("li");
						const link = document.createElement("a");
						link.href = `#${part.id}`;
						link.textContent = part.textContent;
						item.append(link);
						return item;
					}),
				);
				section.firstElementChild.append(list);
			}
		}
		// The first row's gutter holds a rule's facts, or a plugin's flame, or a post's date and author.
		const first = rows[0]?.firstElementChild;
		const aside = rule
			? rows[0]?.querySelector(".details")
			: pluginPage
				? rows[0]?.querySelector(".plugin-top-main > svg")
				: rows[0]?.querySelector(":scope > .wide > .sl-blog-metadata");
		if (first && aside) {
			first.append(aside);
		}
		content.replaceChildren(...rows);
	}
} finally {
	root.dataset.readyGutterTitles = "";
}
