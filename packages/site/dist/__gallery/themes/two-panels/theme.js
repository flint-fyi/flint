import { rule, underlineReports } from "../../kits/product/kit.mjs";

const root = document.documentElement;
const limit = 3;

// Turns a pair of Incorrect and Correct tabs into two panels, both visible.
function pair(tabs) {
	const pairs = document.createElement("div");
	pairs.className = "k-panes k-pair not-content";
	for (const [index, panel] of [...tabs.querySelectorAll(':scope > [role="tabpanel"]')].entries()) {
		const kind = index ? "good" : "bad";
		const pane = document.createElement("section");
		pane.className = `k-pane k-pane-${kind}`;
		const title = pane.appendChild(document.createElement("h3"));
		title.textContent = index ? "Correct" : "Incorrect";
		const examples = [...panel.childNodes];
		pane.append(...examples);
		const count = pane.querySelectorAll(":scope > .expressive-code").length;
		if (count > limit + 1) {
			pane.dataset.more = "";
			const more = pane.appendChild(document.createElement("button"));
			more.className = "k-more";
			more.type = "button";
			more.textContent = `Show all ${count} examples`;
			more.addEventListener("click", () => {
				delete pane.dataset.more;
				const next = pane.querySelectorAll(":scope > .expressive-code")[limit].querySelector("pre");
				more.remove();
				next.tabIndex = 0;
				next.focus({ preventScroll: true });
			});
		}
		pairs.append(pane);
	}
	return pairs;
}

function moveContents(content, after) {
	const toc = document.querySelector(".right-sidebar-panel starlight-toc");
	const body = document.createElement("div");
	const text = body.appendChild(document.createElement("div"));
	body.className = "k-body";
	while (after.nextSibling) {
		text.append(after.nextSibling);
	}
	if (toc) {
		toc.classList.add("k-contents", "not-content");
		body.append(toc);
	}
	content.append(body);
}

if (rule) {
	// Its ranges go by the tabs, so it looks for them before they're gone.
	const underlined = underlineReports();
	try {
		const content = document.querySelector(".sl-markdown-content");
		const options = content.querySelector("#options");
		const groups = [...content.querySelectorAll("starlight-tabs.k-verdicts")].filter((tabs) => tabs.querySelectorAll('[role="tab"]').length === 2);
		const heading = content.querySelector("#examples")?.closest(".sl-heading-wrapper");
		// Rules with one set of examples get it right under the summary. The rest keep theirs under the headings that explain them.
		const first = heading?.nextElementSibling === groups[0] && groups.filter((tabs) => !options || tabs.compareDocumentPosition(options) & Node.DOCUMENT_POSITION_FOLLOWING).length === 1 ? groups[0] : undefined;
		const details = content.querySelector(".details");
		for (const tabs of groups) {
			const panes = pair(tabs);
			if (tabs === first) {
				const title = content.querySelector("#examples");
				title.classList.add("sr-only");
				tabs.remove();
				heading.remove();
				details.after(title, panes);
				moveContents(content, panes);
			} else {
				tabs.replaceWith(panes);
			}
		}
		if (!first) {
			moveContents(content, details);
			// These pages have panels all the way down, so the contents go above the text instead of beside it.
			content.querySelector(".k-body").dataset.wide = "";
		}
		root.dataset.pairTwoPanels = "";
	} finally {
		root.dataset.readyTwoPanels = "";
	}
	await underlined;
}
