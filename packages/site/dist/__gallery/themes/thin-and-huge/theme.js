import { isHeading, keepMenu, rule, split, underlineReports, verdictTabs } from "../../kits/poster/kit.mjs";

const root = document.documentElement;
const make = (className) => Object.assign(document.createElement("div"), { className });

// Puts a rule's page in three columns: its facts and contents, the text, and the examples.
// Each stretch of text shares a row with the code that comes after it.
function columns(content) {
	const side = make("k-side");
	const rows = make("k-lines");
	let row;
	const start = () => {
		row = make("k-line");
		row.append(make("k-words"));
		rows.append(row);
	};
	start();
	for (const element of [...content.childNodes]) {
		if (element.nodeType !== Node.ELEMENT_NODE) {
			continue;
		}
		if (element.matches("dl.details")) {
			side.append(element);
			continue;
		}
		if (element.matches(".k-pair")) {
			start();
			row.classList.add("k-line-pair");
			row.replaceChildren(...element.children);
			start();
			continue;
		}
		if (element.matches(".expressive-code, starlight-tabs, table")) {
			if (row.childElementCount > 1) {
				start();
			}
			row.append(element);
			if (element.matches("table")) {
				row.classList.add("k-line-wide");
				start();
			}
			continue;
		}
		if (isHeading(element, 3) || row.childElementCount > 1) {
			start();
		}
		row.firstElementChild.append(element);
	}
	for (const line of rows.querySelectorAll(".k-line:not(.k-line-pair)")) {
		if (line.childElementCount === 1 && !line.firstElementChild.childElementCount) {
			line.remove();
		}
	}
	const contents = document.querySelector(".right-sidebar-panel starlight-toc");
	if (contents) {
		side.append(contents);
	}
	content.prepend(side, rows);
}

const underlined = underlineReports();
try {
	const content = document.querySelector(".sl-markdown-content");
	if (rule && content) {
		for (const tabs of verdictTabs()) {
			const pair = make("k-pair");
			pair.append(...split(tabs));
			tabs.replaceWith(pair);
		}
		columns(content);
		const title = document.querySelector("h1#_top");
		title.style.setProperty("--letters", title.textContent.trim().length);
	}
} finally {
	root.dataset.readyThin = rule ? "rule" : "";
}
await Promise.all([keepMenu(), underlined]);
