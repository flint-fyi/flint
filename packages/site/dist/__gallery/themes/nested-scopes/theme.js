import { linkNeighbors, make, openExamples, pluginName, refine, root, rule, underlineReports, writeMessages } from "../../kits/structure/kit.js";

const content = document.querySelector(".sl-markdown-content");

// The name along a frame's left edge. It stays in sight for as long as any of its frame does.
const edge = (text, href) => make("div", { className: "n-edge not-content" }, make(href ? "a" : "span", { className: "n-name", textContent: text, ...(href && { href }) }));

// The page's title is already its heading, so its edge is only for people who can see it.
function nameEdges() {
	const frame = document.querySelector(".main-frame");
	if (root.dataset.hasSidebar === undefined || !frame) {
		return;
	}
	const { pagePath } = globalThis.gallery;
	const [section, href] = pagePath.startsWith("/rules/") ? ["Rules", "/rules/"] : pagePath.startsWith("/blog/") ? ["Blog", "/blog/"] : ["About", "/about/"];
	const plugin = rule && content.querySelector(":scope > .details a");
	const names = [edge(section, href)];
	names[0].classList.add("n-section");
	frame.prepend(names[0]);
	if (plugin) {
		const wrapper = document.querySelector(".main-pane").parentElement;
		const own = edge(pluginName(), plugin.getAttribute("href"));
		own.classList.add("n-plugin");
		wrapper.prepend(own);
	}
	const title = document.querySelector("h1#_top");
	const own = edge(title.textContent.trim().replace(/( \(and JavaScript\))? Plugin$/, ""));
	own.classList.add("n-page");
	own.setAttribute("aria-hidden", "true");
	document.querySelector(".main-pane").prepend(own);
}

// Puts each second-level heading and what follows it in a frame of its own.
function frameSections() {
	if (!content || root.dataset.hasToc === undefined) {
		return;
	}
	let part;
	for (const child of [...content.children]) {
		if (child.matches("footer")) {
			break;
		}
		if (child.matches(".sl-heading-wrapper.level-h2")) {
			part = make("section", { className: "n-part" });
			part.setAttribute("aria-labelledby", child.querySelector("h2").id);
			child.before(part);
		}
		part?.append(child);
	}
}

// Incorrect and Correct are frames too, with their name on the edge.
function nameExamples() {
	for (const verdict of document.querySelectorAll('[role="group"] > .verdict')) {
		const inside = make("div", { className: "n-examples" });
		inside.append(...[...verdict.parentElement.children].filter((child) => child !== verdict));
		verdict.after(inside);
	}
}

refine(nameEdges, openExamples, nameExamples, frameSections);
root.dataset.readyNestedScopes = "";
if (location.hash) {
	document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
}
linkNeighbors();
underlineReports().then(writeMessages);
